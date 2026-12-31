import { InstancedBufferGeometry, InstancedBufferAttribute, BufferAttribute, ShaderMaterial, CustomBlending, AddEquation, OneFactor, OneMinusSrcAlphaFactor, Mesh, DynamicDrawUsage } from 'three';
import { noiseTexture, flicker } from './noise.js';
import { lightUniforms } from './lighting.js';

// Painted fire: a few flat steps of colour cut in a rising noise. One draw call for all the fires of a place.
const MAX = 128;
// w, h: metres. k: 0 a heap that burns, 1 one flame, 2 one wick.
export const FIRE = { camp: { w: 0.62, h: 0.86, k: 0 }, brazier: { w: 0.42, h: 0.72, k: 1 }, torch: { w: 0.20, h: 0.52, k: 1 }, candles: { w: 0.075, h: 0.17, k: 2 }, lantern: { w: 0.085, h: 0.19, k: 2 },
  black: { w: 0.62, h: 1.05, k: 3 }, blackedge: { w: 0.13, h: 0.40, k: 4 },                        // k 3, 4: a heap and one flame of a fire that gives no light
  first: { w: 0.16, h: 0.2, k: 5 } };                                                                  // k 5: the fire that was there before the others: white, and hardly any red
// Painted things that burn (env.json gives the place of their flames).
const BURNS = { campfire: 'camp', brazier: 'brazier', candles: 'candles', candle_stand: 'candles', lantern_post: 'lantern', lamp_iron: 'lantern', street_lamp: 'lantern', candelabra: 'candles', hearth_lit: 'brazier', sconce: 'torch' };
export const burns = (id) => BURNS[id] ?? BURNS[id.replace(/_\d+$/, '')] ?? 'torch';                      // candles_2 burns like candles

const VERT = /* glsl */`
attribute vec2 corner; attribute vec4 iA, iB;   // xyz + width | height, kind, seed, power
varying vec2 vP; varying vec4 vB; varying float vW;
void main() {
  vec4 v = viewMatrix * vec4(iA.xyz, 1.);
  vec2 e = vec2(iA.w * 1.5, iB.x * 1.55);
  v.xy += (corner * e + vec2(0., e.y * .46)) * sign(viewMatrix[1].y);         // seen in the water (gfx/mirror.js) it hangs head down
  v.z += iB.y > 4.5 ? .12 : iB.y > 3.5 ? -.03 : .55;                                             // out of the painted logs, which stand in the same plane; and behind the blade it is on
  vP = corner * e + vec2(0., e.y * .46); vB = iB; vW = iA.w;
  gl_Position = projectionMatrix * v;
}`;
const FRAG = /* glsl */`
uniform sampler2D uNoise; uniform float uTime, uDark;
varying vec2 vP; varying vec4 vB; varying float vW;
// Heat of a fire at p (metres above its bed): every column burns to its own height, licks climb and break off.
float heat(vec2 p, float W, float H, float t, float s) {
  float x = p.x / W, y = p.y / H - .13 * x * x;                              // a round bed
  x /= mix(.66, 1., smoothstep(-.10, .24, y));
  x += (texture2D(uNoise, vec2(s, y * .16 - t * .22)).r - .5) * 1.5 * y * y + (texture2D(uNoise, vec2(s + .4 + x * .04, y * .4 - t * .62)).g - .5) * .55 * y;
  float env = 1. - x * x; if (env <= 0. || y < -.12) return -1.;
  float h = pow(env, .75) * (.46 + .85 * texture2D(uNoise, vec2(x * .17 + s * 3.1, t * .16 + s)).r);
  float lick = texture2D(uNoise, vec2(x * .30 + s * 1.7, y * .24 - t * .80)).g - .5, fine = texture2D(uNoise, vec2(x * .62 + s, y * .34 - t * 1.25)).b - .35;
  float I = 1. - max(y, 0.) / max(h, .03);
  I += lick * (.25 + 1.15 * y) + fine * .30 * (.3 + y) - .25 * x * x;
  I -= 2. * smoothstep(1.02, 1.40, y);                                       // never up to the edge of its card
  return I * .90 * smoothstep(-.12, .12, y) - .34 * (1. - smoothstep(-.05, .13, y));
}
void main() {
  vec2 p = vP; float s = vB.z, t = uTime * (.9 + .2 * fract(s * 7.3)) + s * 13., H = vB.x * vB.w, q = -1., W = vW * .5, first = step(4.5, vB.y), black = step(2.5, vB.y) - first, kind = first > .5 ? 1. : vB.y - 3. * black;
  if (kind < .5) q = max(heat(p, W, H, t, s), max(heat(p - vec2(-W * .55, -.02), W * .5, H * .55, t * 1.17, s + .31), heat(p - vec2(W * .6, -.015), W * .45, H * .62, t * .93, s + .67)) - .04);
  else if (kind < 1.5) q = heat(p, W, H, t, s);
  else {                                                                   // one wick
    float y = p.y / H; p.x += (texture2D(uNoise, vec2(t * .21, s)).r - .5) * .05 * max(y, 0.);
    float d = (y < .25 ? sqrt(max(0., 1. - pow((.25 - y) / .3, 2.))) : pow(max(0., 1. - (y - .25) / .75), .8)) * vW * .42 - abs(p.x);
    q = d < 0. || y < -.05 ? -1. : .34 + d * 42. - y * .25;
  }
  if (first > .5) { float y = p.y / H, x = p.x / W; q -= .62 * smoothstep(.30, -.02, y + .34 * (texture2D(uNoise, vec2(x * .5 + s, t * .3)).g - .5)) + .18 * x * x * (1. - smoothstep(.1, .5, y)); }      // it has no bed: it comes out of the ground
  q += (fract(sin(dot(floor(gl_FragCoord.xy / uDot), vec2(12.9898, 78.233))) * 43758.5453) - .5) * .07;            // the edge of each tone is worn, not drawn
  if (q < .05) discard;
  vec3 c = q < .13 ? vec3(.30, .055, .02) : q < .25 ? vec3(.58, .15, .035) : q < .40 ? vec3(.86, .33, .07) : q < .57 ? vec3(.98, .55, .15) : q < .76 ? vec3(1., .77, .34) : vec3(1., .95, .74);
  float a = q < .13 ? .35 : q < .25 ? .62 : q < .40 ? .85 : 1., k = 1. - uDark;
  if (black > .5) { c = q < .15 && (kind < .5 || p.y > H * .34) ? vec3(.50, .47, .39) * (.55 + .7 * texture2D(uNoise, p * 6. + s).g) : vec3(0.); a = 1.; k = 1.; gl_FragColor = vec4(c, a); return; }      // it is the edge of what is missing that one sees
  if (first > .5) { c = q < .12 ? vec3(.20, .07, .04) : q < .21 ? vec3(.56, .21, .08) : q < .32 ? vec3(.93, .58, .25) : q < .54 ? vec3(1., .82, .50) : vec3(1., .96, .84); a = q < .12 ? .45 : q < .21 ? .75 : 1.; }
  gl_FragColor = vec4(c * a * k, a * .92 * k);
}`;

export class Flames {
  constructor() {
    this.A = new Float32Array(MAX * 4); this.B = new Float32Array(MAX * 4); this.list = [];
    const g = new InstancedBufferGeometry();
    g.setAttribute('corner', new BufferAttribute(new Float32Array([-0.5, -0.5, 0.5, -0.5, 0.5, 0.5, -0.5, 0.5]), 2)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.a = new InstancedBufferAttribute(this.A, 4); this.b = new InstancedBufferAttribute(this.B, 4); this.a.setUsage(DynamicDrawUsage); this.b.setUsage(DynamicDrawUsage);
    g.setAttribute('iA', this.a); g.setAttribute('iB', this.b); g.instanceCount = 0;
    this.material = new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { uTime: lightUniforms.uTime, uDot: lightUniforms.uDot, uDark: lightUniforms.uDark, uNoise: { value: noiseTexture() } }, transparent: true, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor });
    this.mesh = new Mesh(g, this.material); this.mesh.frustumCulled = false; this.mesh.renderOrder = 45; this.mesh.name = 'flames';
  }
  add(x, y, z, size = 1, kind = 'camp', index = this.list.length) {
    const f = { x, y, z, size, kind, index, power: 1, target: 1, spark: Math.random(), flicker: 1, remove: () => { const i = this.list.indexOf(f); if (i >= 0) this.list.splice(i, 1); } };
    if (this.list.length < MAX) this.list.push(f); return f;
  }
  clear() { this.list.length = 0; }
  update(dt, time, fx) {
    const n = this.list.length;
    for (let i = 0; i < n; i++) {
      const f = this.list[i], d = FIRE[f.kind] || FIRE.camp, o = i * 4; f.power += (f.target - f.power) * Math.min(1, dt * 3); f.flicker = flicker(f.index, time) * f.power;
      this.A[o] = f.x; this.A[o + 1] = f.y; this.A[o + 2] = f.z; this.A[o + 3] = d.w * f.size; this.B[o] = d.h * f.size; this.B[o + 1] = d.k; this.B[o + 2] = (f.index * 0.317) % 1; this.B[o + 3] = 0.62 + 0.42 * f.flicker;
      if ((d.k < 2 || d.k > 4) && f.power > 0.3 && (f.spark -= dt) < 0) { f.spark = 0.25 + Math.random() * (d.k > 4 ? 0.5 : d.k ? 1.6 : 0.8); fx.embers(f, 1 + (Math.random() * 2 | 0)); }
    }
    this.mesh.geometry.instanceCount = n; this.mesh.visible = n > 0; if (n) { this.a.needsUpdate = true; this.b.needsUpdate = true; }
  }
}
