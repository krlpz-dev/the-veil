import { BufferGeometry, BufferAttribute, ShaderMaterial, CustomBlending, AddEquation, OneFactor, Points } from 'three';
import { lightUniforms } from './lighting.js';
import { makeRng } from '../../core/rng.js';

// A little dust round the one thing that is still lit (left() of light.js). A few points, and nothing at all when there is no such light: they say that the air does not move, they do not draw a beam.
const HIGH = 1.9, MOTES = 20, GRAIN = 0.42;                                       // metres; how many; how white a grain is
const GLUE = { transparent: true, depthWrite: false, depthTest: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneFactor };
// position: where round it, -1 to 1 twice and 0 to 1 upwards; each has its own way of going round.
const MOTE = /* glsl */`
uniform vec4 uLeft; uniform float uTime;
attribute vec2 own; varying float vK;
void main() {
  float t = uTime, z = own.x * 6.2832, up = fract(position.z - t * (.006 + .010 * own.y));
  vec2 q = position.xy * .8 + vec2(sin(t * (.21 + .2 * own.y) + z), cos(t * (.17 + .2 * own.x) + z * 1.7)) * .17;
  vec3 p = vec3(uLeft.x + q.x * uLeft.z, .05 + up * ${HIGH.toFixed(2)}, uLeft.y + q.y * uLeft.z);
  vK = (1. - smoothstep(.5, 1., length(q))) * smoothstep(0., .1, up) * (1. - smoothstep(.55, 1., up)) * (.25 + .75 * smoothstep(-.3, .9, sin(t * (.5 + own.y) + z * 3.))) * uLeft.w;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); gl_PointSize = own.y > .72 ? 3. : 2.;
}`;

export class Specks {
  constructor() {
    const d = new BufferGeometry(), r = makeRng(5), at = new Float32Array(MOTES * 3), own = new Float32Array(MOTES * 2);
    for (let i = 0; i < MOTES; i++) { const a = r.next() * Math.PI * 2, l = Math.sqrt(r.next()); at.set([Math.cos(a) * l, Math.sin(a) * l, r.next()], i * 3); own.set([r.next(), r.next()], i * 2); }
    d.setAttribute('position', new BufferAttribute(at, 3)); d.setAttribute('own', new BufferAttribute(own, 2));
    this.mesh = new Points(d, new ShaderMaterial({ vertexShader: MOTE, fragmentShader: /* glsl */`varying float vK; void main() { gl_FragColor = vec4(vec3(1., .98, .9) * vK * ${GRAIN.toFixed(2)}, 0.); }`, uniforms: { uLeft: lightUniforms.uLeft, uTime: lightUniforms.uTime }, ...GLUE }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 44; this.mesh.visible = false; this.mesh.name = 'motes round one light';
  }
  update() { this.mesh.visible = lightUniforms.uLeft.value.w > 0.002; }
}
