import { BufferGeometry, BufferAttribute, DynamicDrawUsage, ShaderMaterial, CustomBlending, AddEquation, OneFactor, OneMinusSrcAlphaFactor, DoubleSide, Mesh, Group } from 'three';
import { clamp } from '../../core/mathx.js';
import { COS, SIN } from '../camera.js';

// A loaded blow that is a true one opens the air itself: one stroke of an engraver along the way the blade went, far past the one it has struck. A white edge, black hatching behind it, and it comes apart from its tail.
// It is made once, when the blow lands, and then only its age moves: one small sheet for a third of a second. It goes on while everything else is held still by the blow.
const N = 36, POOL = 3, DUR = 0.36, FROM = -1.75, TO = 1.15;                     // slices; seconds; radians before and after the wound
const LONG = [0.9, 2.5], WIDE = 0.62, SPIKE = [1.2, 2.3, 0.52];                   // metres: how far from him the edge goes at least and at most; how wide the stroke is. A thrust: behind the wound, beyond it, how wide

const VERT = /* glsl */`
attribute vec2 aAt; varying vec2 vAt;
void main() { vAt = aAt; vec4 v = viewMatrix * vec4(position, 1.); v.z += .30; gl_Position = projectionMatrix * v; }`;
const FRAG = /* glsl */`
uniform float uAge, uSeed, uThrust; varying vec2 vAt;                            // along the stroke 0..1, across it 0 (inside) .. 1 (the edge)
float h(float n) { return fract(sin(n * 91.7 + uSeed) * 4375.5); }
float worn(float x) { float i = floor(x), f = fract(x); return mix(h(i), h(i + 1.), f * f * (3. - 2. * f)); }
void main() {
  float s = vAt.x, head = 1. - pow(1. - min(uAge / .26, 1.), 3.), tail = smoothstep(.22, 1., uAge); if (s > head) discard;
  float body = pow(sin(3.14159 * pow(clamp(s / max(head, .05), 0., 1.), 1.35)), .75) * (1. - .55 * tail);      // widest a little after its middle, a point at both ends
  float d = uThrust > .5 ? abs(vAt.y - .5) * 2. : 1. - vAt.y; if (d > body) discard;                           // 0 on the edge, 1 where it ends
  float bent = d + (worn(s * 7.) - .5) * .05, line = floor(bent * 34.), hair = h(line + 3.), q = d / max(body, .05);
  float left = worn(s * 8. + line * 7.3) * .55 + worn(s * 37. + line * 3.1) * .30 + .15 * hair;                 // each line of the hatching goes away at its own pace, from the tail
  if (left < tail * 1.25 - s * .28) discard;
  float edge = (uThrust > .5 ? .12 : .075) * (1. - .7 * tail) * smoothstep(0., .25, body) * (.65 + .7 * worn(s * 23.));
  if (d < edge) { gl_FragColor = vec4(vec3(.93, .95, .92) * mix(1., .55, tail), 1.); return; }
  float run = worn(s * 13. + line * 11.7), pale = step(mix(.60, 1.02, sqrt(q)), hair * .45 + run * .62);          // strokes of a graver, short and broken, fewer and fewer away from the edge
  if (pale > .5) { gl_FragColor = vec4(vec3(.62, .66, .63) * mix(1., .35, q) * (1. - .5 * tail), 1.); return; }
  if (run < q * 1.15 - .25) discard;
  gl_FragColor = vec4(vec3(.010, .011, .012), .88);
}`;

export class Cleaves {
  constructor() {
    this.mesh = new Group(); this.mesh.name = 'cleaves'; this.next = 0;
    const idx = []; for (let i = 0; i < N - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    this.list = Array.from({ length: POOL }, () => {
      const g = new BufferGeometry(), at = new Float32Array(N * 4), pos = new BufferAttribute(new Float32Array(N * 6), 3).setUsage(DynamicDrawUsage); for (let i = 0; i < N; i++) { at[i * 4] = at[i * 4 + 2] = i / (N - 1); at[i * 4 + 3] = 1; }
      g.setAttribute('position', pos); g.setAttribute('aAt', new BufferAttribute(at, 2)); g.setIndex(idx);
      const u = { uAge: { value: 0 }, uSeed: { value: 0 }, uThrust: { value: 0 } }, m = new Mesh(g, new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: u, transparent: true, depthWrite: false, side: DoubleSide, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor }));
      m.frustumCulled = false; m.renderOrder = 49; m.visible = false; this.mesh.add(m); return { m, u, pos, t: DUR };
    });
  }
  // p: the wound. dir: the velocity of the blade there. from: { x, z }, who strikes. k: how large.
  // through: a thrust, whatever the edge was doing.
  add(p, dir, from, k = 1, through = false) {
    const c = this.list[this.next++ % POOL], P = c.pos.array, l = Math.hypot(dir.x, dir.y, dir.z) || 1, t = [dir.x / l, dir.y / l, dir.z / l]; let o = [p.x - from.x, p.y - 1.25, p.z - from.z]; const far = Math.hypot(...o) || 1, on = (o[0] * t[0] + o[1] * t[1] + o[2] * t[2]) / far, thrust = through || on > 0.78;
    let r = 0; if (!thrust) { o = o.map((v, i) => v - t[i] * on * far); r = Math.hypot(...o); if (r < 0.05) { o = [t[2], 0, -t[0]]; r = Math.hypot(...o) || 1; } o = o.map((v) => v / r); }
    const R = clamp(r + 0.4, LONG[0], LONG[1]) * k, C = thrust ? null : [p.x - o[0] * r, p.y - o[1] * r, p.z - o[2] * r]; let side = 0;
    for (let i = 0; i < N; i++) {
      const s = i / (N - 1); let x, y, z, a, b, e, w;
      if (thrust) { const q = -SPIKE[0] + (SPIKE[0] + SPIKE[1] * k) * s; x = p.x + t[0] * q; y = p.y + t[1] * q; z = p.z + t[2] * q; [a, b, e] = t; w = SPIKE[2] * k; }
      else { const q = FROM + (TO - FROM) * s, u = Math.cos(q), v = Math.sin(q); x = C[0] + (o[0] * u + t[0] * v) * R; y = C[1] + (o[1] * u + t[1] * v) * R; z = C[2] + (o[2] * u + t[2] * v) * R; a = t[0] * u - o[0] * v; b = t[1] * u - o[1] * v; e = t[2] * u - o[2] * v; w = WIDE * k; }
      // Across the stroke, flat to the eye: seen from its side, an arc would be nothing but a thread.
      let nx = b * COS - e * SIN, ny = -a * COS, nz = a * SIN; const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
      if (!side) { let q = 0; if (!thrust) { q = nx * (C[0] - x) + ny * (C[1] - y) + nz * (C[2] - z); } side = q < 0 ? -1 : 1; }
      const j = i * 6, h = thrust ? w / 2 : 0; w *= side;
      P[j] = x + nx * (w - h); P[j + 1] = y + ny * (w - h); P[j + 2] = z + nz * (w - h); P[j + 3] = x - nx * h; P[j + 4] = y - ny * h; P[j + 5] = z - nz * h;
    }
    c.pos.needsUpdate = true; c.t = 0; c.u.uAge.value = 0; c.u.uSeed.value = Math.random() * 40; c.u.uThrust.value = thrust ? 1 : 0; c.m.visible = true;
  }
  update(real) { for (const c of this.list) if (c.m.visible) { c.t += real; c.u.uAge.value = Math.min(1, c.t / DUR); if (c.t >= DUR) c.m.visible = false; } }
  clear() { for (const c of this.list) c.m.visible = false; }
}
