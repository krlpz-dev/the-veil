import { BufferGeometry, BufferAttribute, DynamicDrawUsage, ShaderMaterial, CustomBlending, AddEquation, OneFactor, OneMinusSrcAlphaFactor, DoubleSide, Mesh } from 'three';
import { lightUniforms, LIGHT_GLSL } from './lighting.js';

// What the eye keeps of a blade: a thin sheet between base and tip over the last hundredths of a second.
const KEYS = 14, HIST = 20, SUB = 3, SLICES = (HIST - 1) * SUB + 1, LIFE = 0.085;
const VERTS = KEYS * SLICES * 2;

const VERT = /* glsl */`
attribute vec4 aInfo;   // age 0..1, along the blade 0..1, strength, style
varying vec4 vI; varying vec3 vP;
void main() { vI = aInfo; vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`;
const FRAG = /* glsl */`
#define LIT_PLAIN
${LIGHT_GLSL}
varying vec4 vI; varying vec3 vP;
float th(float n) { return fract(sin(n * 91.7) * 4375.5); }
void main() {
  float age = vI.x, v = vI.y, s = vI.z, k;
  if (vI.w < .5) {                                                            // a sword: the point draws a line, the last third leaves a few hairs of light
    float id = floor(v * 38.), br = th(id + 3.), old = floor(age * 24.);
    k = smoothstep(.50, .95, v) * .30 * step(.35, br) * step(age, .10 + .46 * br * v);
    float w = .050 * (1. - age) * (1. - age) + .010;                          // the line gets thinner, then breaks
    k = max(k, step(1. - w, v) * (age < .22 ? 1. : age < .5 ? .62 : .30) * step(age - .55, th(old + 5.) * .5));
  } else {                                                                    // fingers: three thin lines
    float q = abs(fract(v * 3.) - .5);
    k = step(q, .062 * (1.05 - age)) * (age < .3 ? .78 : age < .65 ? .46 : .22);
  }
  if (k < .02) discard;
  vec3 l = min(lightAt(vP), vec3(1.15));
  vec3 steel = vec3(.60, .70, .78) * (mix(vec3(dot(l, vec3(.4))), l, .55) * .9 + vec3(.040, .048, .056));
  gl_FragColor = vec4(toScreen(steel) * k * s, .25 * k * s);
}`;

export class Trails {
  constructor() {
    this.pos = new Float32Array(VERTS * 3); this.info = new Float32Array(VERTS * 4);
    const g = this.geometry = new BufferGeometry(), idx = new Uint16Array(KEYS * (SLICES - 1) * 6); let o = 0;
    for (let k = 0; k < KEYS; k++) for (let i = 0; i < SLICES - 1; i++) { const a = (k * SLICES + i) * 2; idx[o++] = a; idx[o++] = a + 1; idx[o++] = a + 2; idx[o++] = a + 1; idx[o++] = a + 3; idx[o++] = a + 2; }
    this.aPos = new BufferAttribute(this.pos, 3); this.aInfo = new BufferAttribute(this.info, 4); this.aPos.setUsage(DynamicDrawUsage); this.aInfo.setUsage(DynamicDrawUsage);
    g.setAttribute('position', this.aPos); g.setAttribute('aInfo', this.aInfo); g.setIndex(new BufferAttribute(idx, 1));
    this.material = new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...lightUniforms }, transparent: true, depthWrite: false, side: DoubleSide, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor });
    this.mesh = new Mesh(g, this.material); this.mesh.frustumCulled = false; this.mesh.renderOrder = 48; this.mesh.visible = false; this.mesh.name = 'trails';
    this.tracks = Array.from({ length: KEYS }, () => ({ key: null, n: 0, fresh: 0, style: 0, idle: 0, h: new Float32Array(HIST * 8) }));  // bx by bz tx ty tz age strength, newest first
  }
  add(key, b, t, strength = 1, style = 0) {
    let k = null, free = null;
    for (const q of this.tracks) { if (q.key === key) { k = q; break; } if (q.key === null && !free) free = q; }
    if (!k) { k = free; if (!k) return; k.key = key; k.n = k.fresh = 0; }
    k.style = style; k.idle = 0;
    const h = k.h;
    if (k.n > 0) {
      const dx = t.x - h[3], dy = t.y - h[4], dz = t.z - h[5], d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > 9) k.n = k.fresh = 0;                                  // teleport: a new trail
      else if (d2 < 1e-4 && k.n > 1) { h[0] = b.x; h[1] = b.y; h[2] = b.z; h[3] = t.x; h[4] = t.y; h[5] = t.z; return; }
    }
    const n = Math.min(k.n, HIST - 1); h.copyWithin(8, 0, n * 8); k.n = n + 1; k.fresh = Math.min(k.n, k.fresh + 1);
    h[0] = b.x; h[1] = b.y; h[2] = b.z; h[3] = t.x; h[4] = t.y; h[5] = t.z; h[6] = 0; h[7] = strength;
  }
  clear() { for (const k of this.tracks) { k.key = null; k.n = k.fresh = 0; } }
  update(dt) {
    let any = false; const P = this.pos, I = this.info;
    for (let q = 0; q < KEYS; q++) {
      const k = this.tracks[q], h = k.h; let o = q * SLICES * 2;
      if (k.key !== null) {
        for (let i = 0; i < k.n; i++) h[i * 8 + 6] = i < k.fresh ? (dt * i) / k.fresh : h[i * 8 + 6] + dt;     // several samples per picture share its time
        k.fresh = 0;
        while (k.n > 0 && h[(k.n - 1) * 8 + 6] > LIFE * 1.25) k.n--;
        if (k.n < 2 && (k.idle += dt) > 0.3) { k.key = null; k.n = 0; }
      }
      if (k.n < 2) { if (k.drawn) { for (let i = 0; i < SLICES * 2; i++) I[(o + i) * 4 + 2] = 0, P[(o + i) * 3] = P[(o + i) * 3 + 1] = P[(o + i) * 3 + 2] = 0; k.drawn = false; any = true; } continue; }
      any = true; k.drawn = true;
      for (let s = 0; s < SLICES; s++) {
        const f = Math.min(s / SUB, k.n - 1.0001), i1 = Math.floor(f), u = f - i1, i0 = Math.max(0, i1 - 1), i2 = Math.min(k.n - 1, i1 + 1), i3 = Math.min(k.n - 1, i1 + 2);
        const u2 = u * u, u3 = u2 * u, a = -0.5 * u3 + u2 - 0.5 * u, b = 1.5 * u3 - 2.5 * u2 + 1, c = -1.5 * u3 + 2 * u2 + 0.5 * u, d = 0.5 * u3 - 0.5 * u2;
        for (let e = 0; e < 2; e++) {
          const j = e * 3, v = (o + s * 2 + e) * 3, w = (o + s * 2 + e) * 4;
          for (let x = 0; x < 3; x++) P[v + x] = h[i0 * 8 + j + x] * a + h[i1 * 8 + j + x] * b + h[i2 * 8 + j + x] * c + h[i3 * 8 + j + x] * d;
          I[w] = Math.min(1, (h[i1 * 8 + 6] * (1 - u) + h[i2 * 8 + 6] * u) / LIFE); I[w + 1] = e; I[w + 2] = h[i1 * 8 + 7] * (1 - u) + h[i2 * 8 + 7] * u; I[w + 3] = k.style;
        }
      }
    }
    this.mesh.visible = any; if (any) { this.aPos.needsUpdate = true; this.aInfo.needsUpdate = true; }
  }
}
