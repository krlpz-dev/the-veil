import { BufferGeometry, BufferAttribute, ShaderMaterial, CustomBlending, AddEquation, OneFactor, Mesh, Points } from 'three';
import { lightUniforms, LIGHT_GLSL } from './lighting.js';
import { makeRng } from '../../core/rng.js';

// The one ray (ray() of light.js says what it lights): what one sees of it in the air, and the dust that goes round in it. One strip and a few points, and nothing at all when there is no ray.
const HIGH = 7.5, MOTES = 46, SHOWS = 0.145, GRAIN = 0.62;                        // metres; how many; how much of it the air sends back; how white a grain is
const GLUE = { transparent: true, depthWrite: false, depthTest: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneFactor };
const FALLS = `#define LIT_PLAIN\n${LIGHT_GLSL}`, AXIS = /* glsl */`const vec3 BEAM = vec3(-0.50, 0.84, -0.20); uniform vec4 uRay; uniform vec3 uView; uniform float uTime;`;
const VERT = /* glsl */`
${AXIS}
varying vec2 vAt;
void main() {
  vAt = position.xy; vec3 a = normalize(BEAM), s = normalize(cross(a, uView)); float up = position.y * ${HIGH.toFixed(1)};
  gl_Position = projectionMatrix * viewMatrix * vec4(vec3(uRay.x, 0., uRay.y) + a * (up - .25) + s * position.x * uRay.z * (.94 + .12 * position.y), 1.);
}`;
const FRAG = /* glsl */`
${FALLS}
varying vec2 vAt;
void main() {
  float x = vAt.x, y = vAt.y, k = 1. - x * x; k *= k; k *= .80 + .12 * sin(x * 7. + uTime * .23) + .08 * sin(x * 17. - uTime * .31);          // it is not the same all across, and that moves a little
  k *= smoothstep(0., .10 + .05 * k, y) * (1. - smoothstep(.45, 1., y)) * (.72 + .28 * smoothstep(.0, .5, y));
  gl_FragColor = vec4(max(toScreen(RAY * k * uRay.w * ${SHOWS.toFixed(3)}) + (bayer8(gl_FragCoord.xy) - .5) * (1.6 / 255.) * step(.002, k), 0.), 0.);
}`;
// position: where in the ray, -1 to 1 twice and 0 to 1 upwards; each has its own way of going round.
const MOTE = /* glsl */`
${AXIS}
attribute vec2 own; varying float vK;
void main() {
  float t = uTime, z = own.x * 6.2832; vec3 a = normalize(BEAM), p; float up = fract(position.z - t * (.006 + .010 * own.y));
  vec2 q = position.xy * .8 + vec2(sin(t * (.21 + .2 * own.y) + z), cos(t * (.17 + .2 * own.x) + z * 1.7)) * .17; float in_ = 1. - smoothstep(.55, 1., length(q));
  p = vec3(uRay.x + q.x * uRay.z, .05, uRay.y + q.y * uRay.z) + a * up * ${(HIGH * 0.62).toFixed(2)};
  vK = in_ * smoothstep(0., .08, up) * (1. - smoothstep(.7, 1., up)) * (.30 + .70 * smoothstep(-.3, .9, sin(t * (.5 + own.y) + z * 3.))) * uRay.w;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); gl_PointSize = own.y > .72 ? 3. : 2.;
}`;

export class Ray {
  constructor() {
    const g = new BufferGeometry(), d = new BufferGeometry(), r = makeRng(5), at = new Float32Array(MOTES * 3), own = new Float32Array(MOTES * 2);
    g.setAttribute('position', new BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    for (let i = 0; i < MOTES; i++) { const a = r.next() * Math.PI * 2, l = Math.sqrt(r.next()); at.set([Math.cos(a) * l, Math.sin(a) * l, r.next()], i * 3); own.set([r.next(), r.next()], i * 2); }
    d.setAttribute('position', new BufferAttribute(at, 3)); d.setAttribute('own', new BufferAttribute(own, 2));
    this.mesh = new Mesh(g, new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...lightUniforms }, side: 2, ...GLUE }));
    this.dust = new Points(d, new ShaderMaterial({ vertexShader: MOTE, fragmentShader: /* glsl */`varying float vK; void main() { gl_FragColor = vec4(vec3(1., .98, .9) * vK * ${GRAIN.toFixed(2)}, 0.); }`, uniforms: { uRay: lightUniforms.uRay, uView: lightUniforms.uView, uTime: lightUniforms.uTime }, ...GLUE }));
    for (const m of [this.mesh, this.dust]) { m.frustumCulled = false; m.renderOrder = 44; m.visible = false; } this.mesh.name = 'beams of one ray'; this.dust.name = 'drift of one ray';
  }
  update() { this.mesh.visible = this.dust.visible = lightUniforms.uRay.value.w > 0.002; }
}
