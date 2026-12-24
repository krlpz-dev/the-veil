import { InstancedBufferGeometry, InstancedBufferAttribute, BufferAttribute, ShaderMaterial, Mesh, Group, DynamicDrawUsage, CustomBlending, AddEquation, OneFactor, OneMinusSrcAlphaFactor } from 'three';
import { lightUniforms, LIGHT_GLSL } from './lighting.js';
import { noiseTexture } from './noise.js';
import { HIDE_GLSL } from '../sprites.js';
import { SIN, COS } from '../camera.js';
import { FLOCK } from '../../data/flock.js';

// The birds of the cliffs: black shapes cut out of the air (tools/birds.py), and some of their feathers. They have stopped in the middle of what they were doing, at every height,
// and nothing moves them any more, not even the wind: it is he who goes by. world/falaises.js says where each of them is.
// Behind every one of them hangs a little of the spray, so that black shows on black. It is drawn first, for all of them: none veils another.
const MAX = 96, AIR = 0.7, PALE = 0.3;                                       // how many; metres of air round a bird; how much of it there is
const VERT = /* glsl */`
attribute vec4 iPos, iBox, iRect; attribute vec2 iMore;                          // x, y, z, scale (negative: the other way round) | metres in the plane of the picture: left, right, up, down | where it is in the sheet | how far down over the water, how much it blurs
varying vec2 vUv, vMore, vOff; varying vec3 vPos;
void main() {
  vec2 e = mix(vec2(-iBox.x, -iBox.w), iBox.yz, position.xy); vUv = vec2(mix(iRect.x, iRect.z, position.x), mix(iRect.w, iRect.y, position.y)); vMore = iMore;
#ifdef AIRS
  e += (position.xy * 2. - 1.) * ${AIR.toFixed(2)}; vOff = e / (vec2(max(iBox.x, iBox.y), max(iBox.z, iBox.w)) + ${AIR.toFixed(2)});
#endif
  vec2 d = vec2(e.x * iPos.w, e.y * abs(iPos.w)); vPos = iPos.xyz + vec3(d.x, d.y * ${COS.toFixed(5)}, -d.y * ${SIN.toFixed(5)});
  gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.); gl_Position.z = max(gl_Position.z, -.998 * gl_Position.w);            // some are nearer to us than anything the picture was made for
}`;
const frag = () => /* glsl */`
#define LIT_PLAIN
${LIGHT_GLSL}
${HIDE_GLSL}
uniform sampler2D uFlock, uNoise; varying vec2 vUv, vMore, vOff; varying vec3 vPos;
void main() {
#ifdef AIRS
  float a = smoothstep(1., 0., length(vOff)); a *= a * smoothstep(.25, .75, texture2D(uNoise, vPos.xy * vec2(.13, .19) + vPos.z * .11).r) * ${PALE.toFixed(2)};
  vec4 c = vec4(toScreen(uFog + uMoon * .3), .5) * a;
#else
  float a = smoothstep(.10, .62, sqrt(texture2D(uFlock, vUv, vMore.y).r)); vec4 c = vec4(toScreen(uFog * .02 * vMore.x), 1.) * a;
#endif
  if (a < .01) discard;
  hideHero(999., 2.);                                                            // never between him and us
  gl_FragColor = c * (1. - uDark);
}`;

export class Flock {
  constructor(stage) {
    const g = this.g = new InstancedBufferGeometry(), at = (n, k) => { const a = new InstancedBufferAttribute(new Float32Array(MAX * k), k).setUsage(DynamicDrawUsage); g.setAttribute(n, a); return a; };
    g.setAttribute('position', new BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = 0;
    this.a = { pos: at('iPos', 4), box: at('iBox', 4), rect: at('iRect', 4), more: at('iMore', 2) }; this.uniforms = { ...lightUniforms, ...(stage?.hideUniforms || {}), uFlock: { value: null }, uNoise: { value: noiseTexture() } };
    this.mesh = new Group(); this.mesh.name = 'flock'; this.mesh.visible = false;
    for (const [i, defines] of [{ AIRS: '' }, {}].entries()) {
      const m = new Mesh(g, new ShaderMaterial({ defines, vertexShader: VERT, fragmentShader: frag(), uniforms: this.uniforms, transparent: true, depthWrite: false, side: 2, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor }));
      m.frustumCulled = false; m.renderOrder = 52 + i; this.mesh.add(m);
    }
  }
  // list: { x, y, z, s, bird | plume: which one, flip, soft }. sheet: their picture, once it is here.
  settle(list, sheet) {
    const { pos, box, rect, more } = this.a, { ppm, w, h } = FLOCK, n = sheet && list ? Math.min(MAX, list.length) : 0; this.uniforms.uFlock.value = sheet || null; this.mesh.visible = n > 0; this.g.instanceCount = n;
    for (let i = 0; i < n; i++) {
      const b = list[i], [x, y, a, c, ax, ay] = b.plume !== undefined ? FLOCK.plumes[b.plume] : FLOCK.birds[b.bird];
      pos.setXYZW(i, b.x, b.y, b.z, b.flip ? -b.s : b.s); box.setXYZW(i, ax / ppm, (a - ax) / ppm, ay / ppm, (c - ay) / ppm); rect.setXYZW(i, x / w, y / h, (x + a) / w, (y + c) / h); more.setXY(i, Math.min(1, Math.max(0, -b.y / 6)), b.soft || 0);
    }
    if (n) for (const k in this.a) this.a[k].needsUpdate = true;
  }
  dispose() { this.g.dispose(); for (const m of this.mesh.children) m.material.dispose(); }
}
