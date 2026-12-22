import { InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, BufferAttribute, DynamicDrawUsage, ShaderMaterial, CustomBlending, AddEquation, OneFactor, OneMinusSrcAlphaFactor, Mesh, Vector2 } from 'three';
import { atlasTexture } from './atlas.js';
import { lightUniforms, LIGHT_GLSL } from './lighting.js';

// One instanced quad for every small thing of the effects: one draw call, premultiplied alpha,
// so that matter (lit, opaque) and light (additive) live in the same batch.
// Instance = head xyz + width | tail xyz (or height, rotation) + mode | colour rgba | cell, lit, add, cut (below zero: a soft edge)
export const MODE = { SPRITE: 0, STREAK: 1, PIXEL: 2, FLAT: 3 };
const STRIDE = 16;

const VERT = /* glsl */`
attribute vec2 corner; attribute vec4 iA, iB, iC, iD;
uniform vec2 uRes;
varying vec2 vUv; varying vec4 vCol; varying vec3 vPos; varying vec4 vMix; varying vec4 vRot;
void main() {
  vec4 v = viewMatrix * vec4(iA.xyz, 1.);
  float px = 2. * -v.z / (projectionMatrix[1][1] * uRes.y); // metres covered by one internal pixel at this depth
  vec2 q = corner; vec3 w = iA.xyz;
  vec2 ux = vec2(1., 0.);
  if (iB.w < .5) {
    float c = cos(iB.y), s = sin(iB.y);
    ux = vec2(c, s);
    vec2 e = vec2(max(iA.w, px), max(iB.x, px)) * q;
    v.xy += vec2(c * e.x - s * e.y, s * e.x + c * e.y);
    v.z += iB.z;
  } else if (iB.w < 1.5) {
    vec4 t = viewMatrix * vec4(iB.xyz, 1.);
    vec2 d = t.xy - v.xy; float L = length(d);
    vec2 u = L > 1e-4 ? d / L : vec2(0., 1.);
    ux = vec2(u.y, -u.x);
    float W = max(iA.w, px);
    vec3 m = mix(v.xyz, t.xyz, q.y + .5);
    m.xy += u * q.y * W + ux * q.x * W;
    v.xyz = m; v.z += iD.y > 2.5 ? .28 : 0.;                // blood is thrown on every side: some of it in front of the body
  } else if (iB.w < 2.5) {
    vec4 c0 = projectionMatrix * v;
    vec2 s0 = (c0.xy / c0.w * .5 + .5) * uRes;
    s0 = floor(s0 - iA.w * .5 + .5) + iA.w * .5;           // whole pixels: a point of light never shimmers
    v.xy += ((s0 / uRes * 2. - 1.) * c0.w - c0.xy) / vec2(projectionMatrix[0][0], projectionMatrix[1][1]) + q * iA.w * px;
    v.z += iB.z;
  } else {
    float c = cos(iB.y), s = sin(iB.y);
    vec2 e = vec2(iA.w, iB.x) * q;
    w.xz += vec2(c * e.x + s * e.y, -s * e.x + c * e.y);
    v = viewMatrix * vec4(w, 1.);
  }
  vPos = iA.xyz; vCol = iC; vMix = iD; vRot = vec4(ux, -ux.y, ux.x);
  vec2 cell = vec2(mod(iD.x, 8.), floor(iD.x / 8.));
  vUv = (cell + q + .5) / 8.;
  gl_Position = projectionMatrix * v;
}`;
const FRAG = /* glsl */`
#define LIT_PLAIN
${LIGHT_GLSL}
uniform sampler2D uAtlas;
varying vec2 vUv; varying vec4 vCol; varying vec3 vPos; varying vec4 vMix; varying vec4 vRot;
void main() {
  vec4 t = texture2D(uAtlas, vUv);
  float cut = vMix.w, a = vCol.a;
  if (cut < 0.) { cut = -cut; a *= smoothstep(cut, cut + .36, t.a + (bayer8(gl_FragCoord.xy) - .5) * .14); }     // dust: the only edge that dissolves, in grains
  if (t.a < cut || a < .01) discard;
  vec3 c;
  if (vMix.y > .5) {
    vec2 n2 = t.rg * 2. - 1.;
    vec2 n = vRot.xy * n2.x + vRot.zw * n2.y;
    float nz = sqrt(max(.05, 1. - dot(n, n)));
    vec3 N = normalize(n.x * vec3(1., 0., 0.) + n.y * vec3(0., .743, -.669) + nz * vec3(0., .669, .743));
    vec3 alb = vCol.rgb * (t.b * 2.);
    if (vMix.y > 2.5) {                                        // blood: two flat tones and a hard glint, its own colour whatever the light (a cold glint on the black one)
      vec3 l = lightAt(vPos), to = normalize(uGazePos - vPos); float e = dot(l, vec3(.30, .55, .15));
      c = alb * e * (dot(N, to) > .12 ? 1.25 : .60) + min(e, 1.) * (vCol.r > vCol.g * 3. ? vec3(1., .80, .74) : vec3(.66, .84, .76)) * smoothstep(.950, .965, dot(N, normalize(to + uView))) * (vMix.y - 3.);
      c = finish(c, vPos, gl_FragCoord.xy);
    } else c = finish(shade(alb, N, vPos, vMix.y - 1., 0., 1., .35), vPos, gl_FragCoord.xy);
  } else {
    c = vCol.rgb * (.35 + t.b * 1.3);
  }
  gl_FragColor = vec4(c * a, a * (1. - vMix.z));
}`;

export class Batch {
  constructor(max) {
    this.max = max; this.n = 0;
    this.data = new Float32Array(max * STRIDE);
    this.buffer = new InstancedInterleavedBuffer(this.data, STRIDE, 1); this.buffer.setUsage(DynamicDrawUsage);
    this.range = { start: 0, count: 0 };
    const g = new InstancedBufferGeometry();
    g.setAttribute('corner', new BufferAttribute(new Float32Array([-0.5, -0.5, 0.5, -0.5, 0.5, 0.5, -0.5, 0.5]), 2));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    ['iA', 'iB', 'iC', 'iD'].forEach((k, i) => g.setAttribute(k, new InterleavedBufferAttribute(this.buffer, 4, i * 4)));
    g.instanceCount = 0;
    this.uniforms = { ...lightUniforms, uAtlas: { value: atlasTexture() }, uRes: { value: new Vector2(540, 1170) } };
    this.material = new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: this.uniforms, transparent: true, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor });
    this.mesh = new Mesh(g, this.material); this.mesh.frustumCulled = false; this.mesh.renderOrder = 50; this.mesh.name = 'fx';
  }
  begin() { this.n = 0; }
  // The hot path writes straight into the array: 16 numbers per instance.
  put(x, y, z, w, bx, by, bz, mode, r, g, b, a, cell, lit, add, cut) {
    if (this.n >= this.max) return;
    const d = this.data; let i = this.n++ * STRIDE;
    d[i++] = x; d[i++] = y; d[i++] = z; d[i++] = w; d[i++] = bx; d[i++] = by; d[i++] = bz; d[i++] = mode;
    d[i++] = r; d[i++] = g; d[i++] = b; d[i++] = a; d[i++] = cell; d[i++] = lit; d[i++] = add; d[i] = cut;
  }
  end() {
    const b = this.buffer; this.mesh.geometry.instanceCount = this.n; this.mesh.visible = this.n > 0;
    this.range.count = this.n * STRIDE; if (!b.updateRanges.length) b.updateRanges.push(this.range); // same object every frame
    b.needsUpdate = true;
  }
  dispose() { this.mesh.geometry.dispose(); this.material.dispose(); }
}
