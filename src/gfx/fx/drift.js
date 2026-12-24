import { BufferGeometry, BufferAttribute, ShaderMaterial, CustomBlending, AddEquation, OneFactor, OneMinusSrcAlphaFactor, Mesh, Vector3 } from 'three';
import { noiseTexture } from './noise.js';
import { lightUniforms, LIGHT_GLSL } from './lighting.js';

// The smoke of everything that has burnt, low and heavy, which the wind drives across the roads: long banks, one after the other, with holes between them.
// One sheet over the whole picture, above all that stands, so that no roof cuts it. It opens round him: nobody can be hidden at arm's length.
// at() and veils() are the same banks, for those who look for him: what he sees pass between them and him does hide him.
const HIGH = 1.5;                                                              // metres: how high the sheet lies
const A = [0.031, 0.074], B = [0.12, 0.24], LEAN = 0.21, FROM = 0.49, TO = 0.76;     // size of the banks and of their lumps, how much they slant, from which cloud to which they thicken
const f = (v) => v.toFixed(4);
const VERT = /* glsl */`
varying vec3 vRay;                                                              // from the camera, through each corner of the picture
void main() { vec4 p = inverse(projectionMatrix * viewMatrix) * vec4(position.xy, 1., 1.); vRay = p.xyz / p.w - cameraPosition; gl_Position = vec4(position.xy, 0., 1.); }`;
const FRAG = /* glsl */`
#define LIT_PLAIN
${LIGHT_GLSL}
uniform sampler2D uNoise; uniform vec3 uHim, uDrift;                             // his chest; how far the wind has blown (metres), how fast it turns over on itself, how thick it is
varying vec3 vRay;
float cloud(vec2 p) {
  p.x += p.y * ${f(LEAN)} - uDrift.x; float w = texture2D(uNoise, p * vec2(.017, .03) + uDrift.y * .6).r - .5;
  return texture2D(uNoise, vec2(p.x * ${f(A[0])}, p.y * ${f(A[1])} + w * .16)).r * .7 + texture2D(uNoise, vec2(p.x * ${f(B[0])} - uDrift.y, p.y * ${f(B[1])} + w * .3)).g * .3;
}
void main() {
  vec3 vP = cameraPosition + vRay * ((${f(HIGH)} - cameraPosition.y) / vRay.y), l = vP - uHim; float r = length(vec2(l.x, l.y * uView.z - l.z * uView.y)); if (r < 1.9) discard;             // seen from where we are, all round his chest
  float c = cloud(vP.xz), open = smoothstep(1.9, 4.7, r + (c - .5) * 2.2), d = (c - ${f(FROM)}) / ${f(TO - FROM)} + uDrift.z - 1. - (1. - open) * 1.3;
  d += (bayer8(gl_FragCoord.xy) - .5) * .13;                                     // each tone dissolves in grains, as in the smoke that rises from the houses
  float k = d < .08 ? 0. : d < .3 ? .22 : d < .55 ? .46 : d < .85 ? .68 : .82; if (k <= 0.) discard;
  float up = c - cloud(vP.xz + vec2(-.45, -1.)), lit = .4 + 3. * clamp(up + .07, 0., .3);                                   // its back takes what light the night has, its belly is dark
  vec3 sum = (uMoon * .52 + uFog * 1.05) * lit;
  for (int i = 0; i < FIRES; i++) { vec3 q = uFirePos[i].xyz - vP; q.z += 1.; if (uFirePos[i].w > 0.) sum += uFireCol[i] * vec3(1., .72, .5) * fireFall(dot(q, q), uFirePos[i].w) * .085 * (.7 + 1.5 * clamp(up + .1, 0., .4)); }      // and the fires under it
  k *= 1. - uDark; gl_FragColor = vec4(toScreen(sum) * k, k);
}`;

export class Drift {
  constructor() {
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.gone = 0; this.turn = 0; this.thick = 0; this.k = 0;
    this.uniforms = { ...lightUniforms, uNoise: { value: noiseTexture() }, uHim: { value: new Vector3(0, 1.2, 0) }, uDrift: { value: new Vector3() } };
    this.material = new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: this.uniforms, transparent: true, depthWrite: false, depthTest: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor });
    this.mesh = new Mesh(g, this.material); this.mesh.frustumCulled = false; this.mesh.renderOrder = 46; this.mesh.name = 'drift'; this.mesh.visible = false;
  }
  // thick: how much of it this country has (data/biomes.js), 0 for none. Never twice the same banks.
  build(thick = 0) { this.thick = thick; this.gone = Math.random() * 400; this.turn = Math.random(); this.mesh.visible = thick > 0; this.k = thick; }
  update(dt, wind, time, him) {
    if (!this.thick) return;
    this.gone += dt * (1 + 3.4 * wind); this.turn = (this.turn + dt * 0.006) % 1; this.k = this.thick * (0.82 + 0.16 * Math.sin(time * 0.173) + 0.1 * Math.sin(time * 0.41 + 1.3));      // it comes in gusts
    if (him) this.uniforms.uHim.value.set(him.x, 1.2, him.z); this.uniforms.uDrift.value.set(this.gone, this.turn, this.k); this.mesh.visible = this.uniforms.uDark.value < 0.98;
  }
  // How thick it is over that point: 0 one sees through, 1 nothing.
  at(x, z) {
    if (!this.thick) return 0;
    const p = x + z * LEAN - this.gone, w = read(p * 0.017 + this.turn * 0.6, z * 0.03 + this.turn * 0.6, 0) - 0.5, c = read(p * A[0], z * A[1] + w * 0.16, 0) * 0.7 + read(p * B[0] - this.turn, z * B[1] + w * 0.3, 1) * 0.3;
    return Math.max(0, Math.min(1, (c - FROM) / (TO - FROM) + this.k - 1));
  }
  // What is left of a look from there to here.
  veils(ax, az, bx, bz) { if (!this.thick) return 1; let m = 0; for (const k of [0.15, 0.4, 0.65, 0.9]) m += this.at(ax + (bx - ax) * k, az + (bz - az) * k); return 1 - 0.55 * Math.min(1, m * 0.5); }
}
function read(u, v, c) {
  const { data, width: n } = noiseTexture().image, x = (u - Math.floor(u)) * n - 0.5, y = (v - Math.floor(v)) * n - 0.5, x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, at = (i, j) => data[(((y0 + j + n) % n) * n + ((x0 + i + n) % n)) * 4 + c] / 255;
  return (at(0, 0) * (1 - fx) + at(1, 0) * fx) * (1 - fy) + (at(0, 1) * (1 - fx) + at(1, 1) * fx) * fy;
}
