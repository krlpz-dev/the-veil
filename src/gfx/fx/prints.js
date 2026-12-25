import { InstancedBufferGeometry, InstancedBufferAttribute, BufferAttribute, Mesh, ShaderMaterial, CustomBlending, DstColorFactor, SrcColorFactor, ZeroFactor, OneFactor, DynamicDrawUsage } from 'three';
import { lightUniforms } from '../light.js';

// Steps, in ground that keeps them (data/biomes.js, prints). Each one is a hollow with a lip: dark where it is dry, one side lit; where the sand is full of water it slowly fills, and shines.
// They darken or lighten what is under them and know nothing of its colour: 0.5 changes nothing, 1 doubles it. They stay as long as one stays; past ROOM the oldest go.
//   stage.prints.add(x, z, yaw, { w, l, deep, soak, paw, born })      w, l: half of its width, half of its length, in metres. soak: 0..1, how much water comes into it. born: seconds ago
const ROOM = 720;

const VERT = /* glsl */`
attribute vec4 iAt;       // x, z, which way it goes, when
attribute vec4 iHow;      // half width, half length (negative: a paw), how deep, how much water
uniform float uNow; varying vec2 vP; varying vec4 vHow; varying vec3 vFar; varying vec2 vSun;
uniform vec3 uFocus, uMoonDir;
void main() {
  vec2 half1 = abs(iHow.xy), p = position.xy * 1.5; float c = cos(iAt.z), s = sin(iAt.z); vec2 o = p * half1, w = vec2(o.x * c + o.y * s, -o.x * s + o.y * c);
  vec2 l = normalize(uMoonDir.xz); vSun = vec2(l.x * c - l.y * s, l.x * s + l.y * c);      // where the light comes from, seen from inside the print
  vP = p; vHow = vec4(half1.x / half1.y, iHow.y < 0.0 ? 1.0 : 0.0, iHow.z, iHow.w * smoothstep(0.6, 5.0, uNow - iAt.w)); vec3 at = vec3(iAt.x + w.x, 0.006, iAt.y + w.y);
  vFar = vec3(smoothstep(4.0, 15.0, distance(at.xz, uFocus.xz)), 0.0, 0.0); gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
}`;
const FRAG = /* glsl */`
varying vec2 vP; varying vec4 vHow; varying vec3 vFar; varying vec2 vSun;
// Less than 1 inside. A sole and a heel that hold together, or what an animal leaves.
float sole(vec2 p) {
  if (vHow.y > 0.5) return min(length((p - vec2(0.0, -0.35)) / vec2(0.75, 0.55)), min(length((vec2(abs(p.x) - 0.34, p.y - 0.45)) / vec2(0.32, 0.42)), 9.0));
  float a = length((p - vec2(0.05, 0.36)) / vec2(0.90, 0.64)), b = length((p - vec2(0.0, -0.60)) / vec2(0.70, 0.40)), h = clamp(0.5 + (b - a) / 0.9, 0.0, 1.0); return mix(b, a, h) - 0.22 * h * (1.0 - h);
}
float height(vec2 p) { float d = sole(p); return -smoothstep(1.10, 0.66, d) + 0.55 * smoothstep(0.98, 1.16, d) * smoothstep(1.62, 1.20, d); }
void main() {
  vec2 e = vSun * vec2(0.20, 0.20 * vHow.x); float h = height(vP), lit = height(vP - e) - height(vP + e), in1 = clamp(-h, 0.0, 1.0), full = vHow.w * smoothstep(0.30, 0.62, in1);
  float m = 0.5 * (1.0 - 0.52 * in1) + 0.24 * lit; m = mix(m, 0.90, full); m = mix(0.5, m, vHow.z * (1.0 - 0.72 * vFar.x)); if (abs(m - 0.5) < 0.004) discard;
  gl_FragColor = vec4(vec3(m), 1.0);
}`;

export class Prints {
  constructor() {
    const g = this.geometry = new InstancedBufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), 3)); g.setIndex([0, 2, 1, 1, 2, 3]);
    for (const n of ['iAt', 'iHow']) { const a = (this[n] = new InstancedBufferAttribute(new Float32Array(ROOM * 4), 4)); a.setUsage(DynamicDrawUsage); g.setAttribute(n, a); }
    this.uniforms = { uNow: { value: 0 }, uFocus: lightUniforms.uFocus, uMoonDir: lightUniforms.uMoonDir };
    this.mesh = new Mesh(g, new ShaderMaterial({ uniforms: this.uniforms, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: DstColorFactor, blendDst: SrcColorFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 1; this.mesh.name = 'decals of steps'; this.clear();
  }
  clear() { this.next = this.n = 0; this.geometry.instanceCount = 0; this.mesh.visible = false; }
  add(x, z, yaw, { w = 0.062, l = 0.158, deep = 1, soak = 0, paw = false, born = 0 } = {}) {
    const i = this.next; this.next = (i + 1) % ROOM; this.n = Math.min(ROOM, this.n + 1); this.iAt.setXYZW(i, x, z, yaw, this.uniforms.uNow.value - born); this.iHow.setXYZW(i, w, paw ? -l : l, deep, soak);
    for (const a of [this.iAt, this.iHow]) { a.addUpdateRange?.(i * 4, 4); a.needsUpdate = true; } this.geometry.instanceCount = this.n; this.mesh.visible = true;
  }
  update(dt) { this.uniforms.uNow.value += dt; }
}
