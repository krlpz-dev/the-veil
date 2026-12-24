import { BufferGeometry, BufferAttribute, ShaderMaterial, CustomBlending, AddEquation, OneFactor, Mesh } from 'three';
import { lightUniforms, LIGHT_GLSL } from './lighting.js';

// Where the clouds let the light through one also sees it fall, because the air is full of spray. The same beams as on the grass (shaft() of light.js), gathered along the look from the ground up to HIGH.
const HIGH = 9, STEPS = 4, SHOWS = 0.0095;                                     // metres; how many times one looks on the way; how much of it the air sends back
const VERT = /* glsl */`
varying vec3 vRay;                                                              // from the camera, through each corner of the picture
void main() { vec4 p = inverse(projectionMatrix * viewMatrix) * vec4(position.xy, 1., 1.); vRay = p.xyz / p.w - cameraPosition; gl_Position = vec4(position.xy, 0., 1.); }`;
const FRAG = /* glsl */`
#define LIT_PLAIN
${LIGHT_GLSL}
varying vec3 vRay;
void main() {
  vec3 d = vRay / vRay.y, p = cameraPosition - d * cameraPosition.y; float a = 0., j = bayer4(gl_FragCoord.xy);
  for (int i = 0; i < ${STEPS}; i++) { float k = (float(i) + j) / ${STEPS}.; float s = shaft(p + d * (k * ${HIGH}.)) * (1. - k * .7); a += uHole.z > 0. ? s * smoothstep(.8, .25, k) : s; }
  if (a <= 0.) discard;
  gl_FragColor = vec4(toScreen((uMoon + uWell * 2.2 + uSky * .4) * a * ${SHOWS} * (1. - uDark)), 0.);
}`;

export class Beams {
  constructor() {
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.material = new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...lightUniforms }, transparent: true, depthWrite: false, depthTest: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneFactor });
    this.mesh = new Mesh(g, this.material); this.mesh.frustumCulled = false; this.mesh.renderOrder = 43; this.mesh.name = 'beams'; this.mesh.visible = false;
  }
  update() { this.mesh.visible = lightUniforms.uShaft.value.w > 0.01 && lightUniforms.uDark.value < 0.98; }
}
