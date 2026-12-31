import { AddEquation, BufferAttribute, BufferGeometry, CustomBlending, DoubleSide, Group, Mesh, OneMinusSrcAlphaFactor, ShaderMaterial, ZeroFactor } from 'three';

// What is above the ground and not on it yet: the shadow of a volley (game/volley.js). It is made of many thin ones, that come together as they come down. It only takes light away.
//   x, z, r    where, how large       k   how dark, 0 to 1       near   0 high in the sky, each of them apart, 1 on the ground
//   sign       nothing comes down there, somebody has only said that it does: a line around it, worn by the grass
const VERT = 'varying vec2 vAt; uniform vec4 uAt; void main() { vAt = position.xy; gl_Position = projectionMatrix * viewMatrix * vec4(uAt.x + position.x * uAt.z, 0.016, uAt.y + position.y * uAt.z * 0.94, 1.0); }';
const FRAG = /* glsl */`
varying vec2 vAt; uniform vec4 uAt; uniform vec3 uHow;
float h(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
void main() {
  vec2 p = vAt * uAt.z; float d = length(vAt) + (n(p * 1.7 + uAt.xy) - 0.5) * 0.22, a;
  if (uHow.z > 0.5) a = smoothstep(0.80, 0.90, d) * smoothstep(1.0, 0.92, d) * smoothstep(0.25, 0.6, n(p * 3.1)) * 0.75 + smoothstep(1.0, 0.2, d) * 0.12;
  else { float slits = smoothstep(0.50, 0.62, n(vec2(p.x * 2.6 + p.y * 7.0, p.y * 5.2 - p.x * 2.0) + uAt.xy)); a = smoothstep(1.0, 0.72, d) * mix(slits, 0.55 + 0.45 * slits, uHow.y * uHow.y); }
  gl_FragColor = vec4(0.0, 0.0, 0.0, clamp(a * uHow.x, 0.0, 0.92));
}`;

export class Shades {
  constructor() { this.g = new BufferGeometry(); this.g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); this.g.setIndex([0, 1, 2, 0, 2, 3]); this.mesh = new Group(); this.mesh.name = 'shades'; this.free = []; this.all = []; }
  one() {
    const m = new Mesh(this.g, new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { uAt: { value: [0, 0, 1, 0] }, uHow: { value: [0, 0, 0] } }, transparent: true, depthWrite: false, side: DoubleSide, blending: CustomBlending, blendEquation: AddEquation, blendSrc: ZeroFactor, blendDst: OneMinusSrcAlphaFactor }));
    m.frustumCulled = false; m.renderOrder = 3; this.mesh.add(m); return m;
  }
  cast(x, z, r, { sign = false, k = 0 } = {}) {
    const m = this.free.pop() || this.one(), { uAt, uHow } = m.material.uniforms, o = { set: (dark, near = 0) => { uHow.value[0] = dark; uHow.value[1] = near; }, move: (x, z) => { uAt.value[0] = x; uAt.value[1] = z; }, remove: () => { const i = this.all.indexOf(o); if (i < 0) return; this.all.splice(i, 1); m.visible = false; this.free.push(m); } };
    uAt.value.splice(0, 3, x, z, r); uHow.value[2] = sign ? 1 : 0; o.set(k); m.visible = true; this.all.push(o); return o;
  }
  clear() { for (const o of [...this.all]) o.remove(); }
}
