import { InstancedBufferGeometry, InstancedBufferAttribute, BufferAttribute, ShaderMaterial, CustomBlending, AddEquation, OneFactor, OneMinusSrcAlphaFactor, Mesh } from 'three';
import { noiseTexture } from './noise.js';
import { lightUniforms, LIGHT_GLSL } from './lighting.js';

// What still rises from a house, from a hearth, from ashes nobody has looked after: a few flat greys cut in a slow noise, as the fire is.
// One draw call for all the smokes of a place. A smoke is { x, z, y, w, h, k, hot }: metres wide at its foot, metres high, how thick (0..1), how red its foot still is.
const MAX = 24;
const VERT = /* glsl */`
attribute vec2 corner; attribute vec4 iA, iB;   // xyz + width | height, seed, thickness, heat
varying vec2 vP; varying vec4 vB; varying float vW; varying vec3 vPos;
void main() {
  vec4 v = viewMatrix * vec4(iA.xyz, 1.);
  vec2 e = vec2(iA.w + iB.x * 1.1, iB.x);                 // it opens as it rises, and leans
  vP = vec2(corner.x * e.x, (corner.y + .5) * e.y); vB = iB; vW = iA.w; vPos = iA.xyz;
  v.xy += vP; v.z += .3;
  gl_Position = projectionMatrix * v;
}`;
const FRAG = /* glsl */`
#define LIT_PLAIN
${LIGHT_GLSL}
uniform sampler2D uNoise; uniform float uLean;                                  // how much the wind lays it down
varying vec2 vP; varying vec4 vB; varying float vW; varying vec3 vPos;
void main() {
  float s = vB.y, t = uTime + s * 57., H = vB.x, up = vP.y, y = up / H;
  float bend = up * uLean + (texture2D(uNoise, vec2(s * 3.7, up * .05 - t * .018)).r - .5) * min(up, 4.) * .8;                        // the air pushes it, and changes its mind
  float r = vW * .5 + up * .15, x = (vP.x - bend) / r; if (abs(x) > 1.35) discard;
  vec2 q = vec2(vP.x - bend * .6, up - t * .5);                                                                                  // lumps climb with it
  float w = texture2D(uNoise, q * vec2(.13, .09) + s).r - .5, a = texture2D(uNoise, q * vec2(.21, .15) + w * .22 + s).r, b = texture2D(uNoise, q * vec2(.55, .4) + w * .4).g;
  float d = .72 - x * x * .8 + (a - .5) * mix(.7, 1.9, smoothstep(.2, 2.6, up)) + (b - .5) * .85 - y * y * 1.0 - .7 * (1. - smoothstep(0., .09, y));
  d += (bayer8(gl_FragCoord.xy) - .5) * .1;                                                                                       // each tone dissolves in grains
  float k = d < .12 ? 0. : d < .42 ? .3 : d < .8 ? .55 : .8; if (k <= 0.) discard;
  k *= vB.z * (1. - uDark) * (1. - y * y);
  float lit = .62 + .5 * smoothstep(.35, -.75, x + (b - .5) * 1.2);                                                                // the moon is on its left
  vec3 c = (uMoon * 1.05 + uFog * 1.7 + lightAt(vec3(vPos.x, .5, vPos.z + .4)) * .14 * exp(-up * .35)) * lit + vec3(.8, .2, .04) * vB.w * exp(-up * 2.6);
  gl_FragColor = vec4(toScreen(c) * k, k);
}`;

export class Smoke {
  constructor() {
    this.A = new Float32Array(MAX * 4); this.B = new Float32Array(MAX * 4); this.list = [];
    const g = new InstancedBufferGeometry();
    g.setAttribute('corner', new BufferAttribute(new Float32Array([-0.5, -0.5, 0.5, -0.5, 0.5, 0.5, -0.5, 0.5]), 2)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.a = new InstancedBufferAttribute(this.A, 4); this.b = new InstancedBufferAttribute(this.B, 4); g.setAttribute('iA', this.a); g.setAttribute('iB', this.b); g.instanceCount = 0;
    this.material = new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...lightUniforms, uNoise: { value: noiseTexture() }, uLean: { value: 0.13 } }, transparent: true, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor });
    this.mesh = new Mesh(g, this.material); this.mesh.frustumCulled = false; this.mesh.renderOrder = 44; this.mesh.name = 'smoke'; this.mesh.visible = false;
  }
  build(list) {
    this.list = [...list].sort((a, b) => a.z - b.z).slice(0, MAX);              // the farthest first
    this.blown = this.list.some((s) => s.blown); this.list.forEach((s, i) => { this.A.set([s.x, s.y ?? 0.1, s.z, s.w ?? 0.6], i * 4); this.B.set([s.h ?? 4, Math.abs(s.x * 7.31 + s.z * 3.17) % 1, s.k ?? 0.5, s.hot ?? 0], i * 4); s.spark = Math.random() * 3; });
    this.mesh.geometry.instanceCount = this.list.length; this.mesh.visible = this.list.length > 0; this.a.needsUpdate = this.b.needsUpdate = true;
  }
  // Now and then something that was still alive under the ashes goes up with it.
  update(dt, fx) { this.material.uniforms.uLean.value = 0.13 + (fx.land.smoke || this.blown ? 0.5 * Math.min(fx.wind, 1.1) : 0); for (const s of this.list) if (s.hot > 0 && (s.spark -= dt) < 0) { s.spark = (0.6 + Math.random() * 3.4 / s.hot) / (s.often || 1); fx.embers(s, 1); } }
}
