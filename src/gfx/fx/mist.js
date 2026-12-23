import { BufferGeometry, BufferAttribute, ShaderMaterial, CustomBlending, AddEquation, OneFactor, OneMinusSrcAlphaFactor, Mesh, Vector3, Vector4, DataTexture, RGBAFormat } from 'three';
import { noiseTexture } from './noise.js';
import { lightUniforms, LIGHT_GLSL } from './lighting.js';

// Ground mist: a few torn banks that crawl at shin height, most of the ground without any.
// Two sheets under 0.35 m made of cells; a cell without mist is thrown away by the vertex shader, so that only the banks are paid for.
const CELL = 1.6, NX = 10, NZ = 20;
const BANK = /* glsl */`
float bank(vec2 p) { p += vec2(uTime * .085, uTime * .024); return sin(p.x * .43 + sin(p.y * .31) * 1.4) * sin(p.y * .39 + 1.7 + sin(p.x * .23) * 1.2); }`;
const VERT = /* glsl */`
attribute vec3 aCell; uniform vec3 uCenter; uniform float uTime, uAmount; varying vec3 vP;
${BANK}
void main() {
  vec2 o = (floor(uCenter.xz / ${CELL.toFixed(1)}) + aCell.xy) * ${CELL.toFixed(1)}; float s = ${CELL.toFixed(1)};
  float m = max(max(bank(o), bank(o + vec2(s, 0.))), max(max(bank(o + vec2(0., s)), bank(o + s)), bank(o + s * .5)));
  vP = vec3(o.x + position.x * s, aCell.z, o.y + position.z * s);
  gl_Position = m < .24 || uAmount < .01 ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(vP, 1.);
}`;
const FRAG = /* glsl */`
#define LIT_PLAIN
${LIGHT_GLSL}
uniform sampler2D uNoise, uZone; uniform vec4 uZoneRect; uniform float uAmount;
varying vec3 vP;
${BANK}
void main() {
  float b = bank(vP.xz); if (b < .12) discard;
  vec2 q = vP.xz * vec2(.085, .21) + vec2(uTime * .011, -uTime * .003) + vP.y * .13;
  float a = texture2D(uNoise, q).r * .6 + texture2D(uNoise, q * vec2(2.3, 3.1) - uTime * .004).b * .4;
  float k = smoothstep(0., .55, b * .8 + (a - .5) * 1.5 - .42);
  vec4 z = texture2D(uZone, (vP.xz - uZoneRect.xy) * uZoneRect.zw);                          // none over the abyss, none against what stands: a sheet would be cut there
  k *= smoothstep(.50, .72, z.g) * smoothstep(.45, .95, min(z.r, z.b));
  for (int i = 0; i < 2; i++) if (uPit[i].z > 0.) k *= smoothstep(uPit[i].z * .95, uPit[i].z + .7, distance(vP.xz, uPit[i].xy));          // nor over a place that is not there any more
  if (k < .02) discard;
  k *= .11 * uAmount * (1. - uDark);
  gl_FragColor = vec4((toScreen(lightAt(vP) * .26 + uFog * .8) + (bayer8(gl_FragCoord.xy) - .5) * .035) * k, k);
}`;

export class Mist {
  constructor() {
    const pos = [], cell = [], idx = [];
    for (const h of [0.08, 0.3]) for (let j = -NZ / 2 - 1; j < NZ / 2 - 1; j++) for (let i = -NX / 2; i < NX / 2; i++) { const o = pos.length / 3; pos.push(0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1); for (let k = 0; k < 4; k++) cell.push(i, j, h); idx.push(o, o + 2, o + 1, o, o + 3, o + 2); }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('aCell', new BufferAttribute(new Float32Array(cell), 3)); g.setIndex(idx);
    const all = this.all = new DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1, RGBAFormat); all.needsUpdate = true;
    this.uniforms = { ...lightUniforms, uNoise: { value: noiseTexture() }, uCenter: { value: new Vector3() }, uAmount: { value: 1 }, uZone: { value: all }, uZoneRect: { value: new Vector4(0, 0, 1, 1) } };
    this.material = new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: this.uniforms, transparent: true, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor });
    this.mesh = new Mesh(g, this.material); this.mesh.frustumCulled = false; this.mesh.renderOrder = 40; this.mesh.name = 'mist';
  }
  // map: the zone map of the Stage {texture, rect}: R contact shadow, G distance to the edge of the floor, B gloom.
  build(zone, map) { const u = this.uniforms, on = !!map?.texture; u.uZone.value = on ? map.texture : this.all; if (on) u.uZoneRect.value.fromArray(map.rect); }
  update(dt, time, target) { if (target) this.uniforms.uCenter.value.set(target.x, 0, target.z); this.mesh.visible = this.uniforms.uAmount.value > 0.01 && this.uniforms.uDark.value < 0.98; }
}
