import { InstancedBufferGeometry, InstancedBufferAttribute, BufferAttribute, ShaderMaterial, Mesh, Group, DoubleSide, CustomBlending, MaxEquation, OneFactor } from 'three';
import { Ropes, RINGS, SIDES } from '../ropes.js';
import { lightUniforms, LIGHT_GLSL } from './lighting.js';

// The ropes of the old bridge (scene `rubans`, src/world/scenes.ruines.js) and the ribbons people have tied to them. The wind comes from the left, over the gulf, and never quite stops.
//   zone.marks.ribbons  { ropes: [{ p: [[x, y, z], ...], sag }], tied: [{ x, y, z, free, long, wide, dye, worn, ink, at }] }
//   free: how far the rope gives there, 0 at a post; dye: which cloth; worn, ink: 0 to 1; at: where it is in its own movement
// Each of them has two ends, and a knot.
const LINKS = 12, MAX = 160;                                                        // pieces along a ribbon; ends drawn at the same time
const HEMP = [0.115, 0.088, 0.058];
const DYES = [[0.250, 0.052, 0.036], [0.255, 0.160, 0.055], [0.085, 0.115, 0.150], [0.110, 0.125, 0.058], [0.150, 0.088, 0.055], [0.052, 0.046, 0.048], [0.235, 0.200, 0.150], [0.640, 0.595, 0.500]];      // rust, ochre, slate, moss, bark, soot, wool; and linen

const WIND = /* glsl */`
uniform float uBlow; uniform vec4 uWho;
// How hard it blows here: one breath after the other goes over the bridge.
float blows(vec3 p) { return uBlow * (.74 + .19 * sin(uTime * 1.7 - p.x * .9 + p.z * .35) + .15 * sin(uTime * 3.1 - p.x * 1.6 - p.z * .8)); }
vec3 gives(vec3 p, float free) { return p + free * vec3(.035 * blows(p) + .008 * sin(uTime * 5.3 + p.z * 2.1), .006 * sin(uTime * 4.1 + p.z * 1.3), 0.); }`;
// position: how far along it, which edge, and 1 for the knot. iPos: where it is tied, metres long | iHow: its own time, metres wide, what its rope gives, how worn it is
const CLOTH = /* glsl */`${WIND}
attribute vec4 iPos, iHow; varying vec3 vNor;
vec3 cloth() {
  vec3 p = gives(iPos.xyz, iHow.z); if (position.z > .5) { vNor = vec3(position.x, .6, position.y); return p + vec3(position.x, position.z - 1., position.y) * .024 + vec3(.012, 0., 0.); }
  float own = iHow.x, t = uTime * 8.6 + own * 5., b = blows(p), lies = mix(1.32, .20, smoothstep(.12, 1., b)) + .16 * sin(own * 3.), link = iPos.w / ${LINKS}.; vec3 d = vec3(1., 0., 0.), w = vec3(0., 0., 1.);
  for (int i = 0; i < ${LINKS}; i++) {
    float s = (float(i) + .5) / ${LINKS}., k = .22 + .78 * s, down = lies * (1. - .3 * s) + k * .58 * sin(5.4 * s - t + own) + .24 * s * sin(9.5 * s - t * 1.63 + own * 2.1), turn = .2 * sin(t * .21 + own) + s * .5 * sin(4.2 * s - t * .74 + own * 1.7), roll = .4 * sin(own * 2.3) + s * 1.05 * sin(3.6 * s - t * .52 + own * .7);
    d = vec3(cos(down) * cos(turn), -sin(down), cos(down) * sin(turn)); vec3 a = vec3(-sin(turn), 0., cos(turn)); w = a * cos(roll) + cross(a, d) * sin(roll);
    if (float(i) + .5 > position.x * ${LINKS}.) break; p += d * link;
  }
  vNor = cross(w, d); p += w * position.y * iHow.y * .5 * mix(.35, 1., smoothstep(0., .16, position.x)); p.y = max(p.y, iPos.y > .3 ? .02 : -9.);
  vec2 o = p.xz - uWho.xy; float m = length(o); if (m < uWho.z && p.y < uWho.w) p.xz += o / max(m, .001) * (uWho.z - m);                                  // it goes round whoever stands there
  return p;
}`;
const VERT = /* glsl */`
uniform float uTime; attribute vec4 iDye; varying vec3 vPos, vAt, vDye; varying float vInk, vWorn;
${CLOTH}
void main() { vPos = cloth(); vAt = vec3(position.xy, position.z > .5 ? 1. : 0.); vDye = iDye.rgb; vInk = iDye.w; vWorn = iHow.w + floor(iHow.x * 7.); gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.); }`;
const FRAG = /* glsl */`
#define LIT_PLAIN
${LIGHT_GLSL}
varying vec3 vPos, vNor, vAt, vDye; varying float vInk, vWorn;
float rnd(float k) { return fract(sin(k * 12.9898) * 43758.5453); }
void main() {
  float s = vAt.x, e = vAt.y, own = floor(vWorn), worn = fract(vWorn); vec3 n = normalize(vNor), dye = vDye;
  if (vAt.z < .5) {
    if (s > 1. - .11 * (1. - abs(e)) || s > 1. - .34 * worn * rnd(floor(e * 3.) + own)) discard;               // cut like the tail of a swallow, then the wind has had its share
    dye *= (1. - .32 * smoothstep(.62, 1., abs(e))) * (.86 + .28 * rnd(floor(s * 9.) + own * 3.)); dye = mix(dye, vec3(dot(dye, vec3(.3, .55, .15))) * vec3(1.02, 1., .94), worn * .45);
    if (vInk > 0.) {                                                          // a line of writing: words, each of them a few strokes that lean on one another
      float w = (s - .14) * 6.4, o = floor(w), q = s * 34. + e * .75, k = floor(q), up = rnd(k * 1.3 + o), high = up > .72 ? .78 : .30, low = up < .16 ? .72 : .22, c = abs(fract(q) - .5);
      float on = step(0., w) * step(s, .88) * step(fract(w), .58 + .3 * rnd(o + 3.)), line = smoothstep(.40, .22, c) * smoothstep(-low - .08, -low + .06, e) * smoothstep(high + .08, high - .06, e), tie = smoothstep(.17, .07, abs(e + .16 - .10 * cos(q * 6.2832)));
      dye = mix(dye, vec3(.022, .018, .016), vInk * on * max(line, tie));
    }
  } else dye *= .7;
  float moon = abs(dot(n, uMoonDir));                                          // it is so thin that the light comes through it
  gl_FragColor = vec4(finish(dye * lightAt(vPos) * (.55 + .75 * moon), vec3(vPos.x, max(vPos.y, 0.), vPos.z), gl_FragCoord.xy), 1.);
}`;
const HEMP_VERT = /* glsl */`
uniform float uTime; attribute float free; varying vec3 vPos, vNor, vTint; varying vec2 vUv;
${WIND}
void main() { vPos = gives(position, free); vNor = normal; vTint = color; vUv = uv; gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.); }`;
const HEMP_FRAG = /* glsl */`
#define LIT_PLAIN
${LIGHT_GLSL}
varying vec3 vPos, vNor, vTint; varying vec2 vUv;
void main() {
  float up = dot(normalize(vNor), uMoonDir), q = abs(fract(vUv.x * 15. + vUv.y * 2.) - .5) * 2.;                                                    // three strands, one round the other
  gl_FragColor = vec4(finish(vTint * lightAt(vPos) * (.62 + .62 * up) * mix(1.25, .38, smoothstep(.55, .95, q)), vPos, gl_FragCoord.xy), 1.);
}`;
// What they throw on the paving, in the map of what moves (uMap: where it lies), as the crows do.
const FLAT = /* glsl */`
void lands(vec3 p) { p -= uMoonDir * (p.y / max(uMoonDir.y, .3)); gl_Position = vec4((p.xz - uMap.xy) * uMap.z * 2., 0., 1.); }`, DARK = { fragmentShader: 'void main() { gl_FragColor = vec4(.5, 0., 0., 0.); }', side: DoubleSide, depthTest: false, depthWrite: false, transparent: true, blending: CustomBlending, blendEquation: MaxEquation, blendSrc: OneFactor, blendDst: OneFactor };

function strip() {
  const pos = [], idx = []; for (let i = 0; i <= LINKS; i++) { pos.push(i / LINKS, -1, 0, i / LINKS, 1, 0); if (i) { const o = i * 2; idx.push(o - 2, o - 1, o, o, o - 1, o + 1); } }
  const o = pos.length / 3; for (const [x, z, y] of [[1, 0, 1], [0, 1, 1], [-1, 0, 1], [0, -1, 1], [0, 0, 2]]) pos.push(x, z, y); idx.push(o, o + 1, o + 4, o + 1, o + 2, o + 4, o + 2, o + 3, o + 4, o + 3, o, o + 4); return { pos: new Float32Array(pos), idx };
}
export class Ribbons {
  constructor() {
    const m = strip(), g = this.g = new InstancedBufferGeometry(); g.setAttribute('position', new BufferAttribute(m.pos, 3)); g.setIndex(m.idx); for (const n of ['iPos', 'iHow', 'iDye']) g.setAttribute(n, new InstancedBufferAttribute(new Float32Array(MAX * 4), 4)); g.instanceCount = 0;
    this.own = { uBlow: { value: 0.8 }, uWho: { value: null } }; this.own.uWho.value = { x: 0, y: 0, z: 0, w: 0 };
    const uniforms = (this.uniforms = { ...lightUniforms, ...this.own }); this.hemp = new ShaderMaterial({ vertexShader: HEMP_VERT, fragmentShader: HEMP_FRAG, uniforms, vertexColors: true });
    this.mesh = new Group(); this.mesh.name = 'ribbons'; const q = new Mesh(g, new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms, side: DoubleSide })); q.frustumCulled = false; this.mesh.add(q); this.mesh.visible = false; this.flat = null; this.ropes = null;
  }
  shade(uMap) {
    const uniforms = { ...this.own, uMap, uMoonDir: lightUniforms.uMoonDir, uTime: lightUniforms.uTime }, head = 'uniform float uTime; uniform vec3 uMoonDir, uMap;', make = (body, main) => new ShaderMaterial({ ...DARK, uniforms, vertexShader: `${head}${body}${FLAT}\nvoid main() { ${main} }` });
    this.thrown = [make(CLOTH, 'lands(cloth());'), make(`attribute float free;${WIND}`, 'lands(gives(position, free));')]; this.flat = new Group(); const q = new Mesh(this.g, this.thrown[0]); q.frustumCulled = false; this.flat.add(q); this.flat.visible = false; return this.flat;
  }
  clear() { this.g.instanceCount = 0; this.mesh.visible = false; if (this.flat) this.flat.visible = false; if (!this.ropes) return; if (this.under) this.flat.remove(this.under); this.ropes.remove(); this.ropes = this.under = null; }
  settle(zone) {
    this.clear(); const M = zone?.marks?.ribbons; if (!M) return; const A = this.g.attributes; let n = 0;
    for (const t of M.tied) for (const [k, own] of [[1, 0], [0.5 + 0.3 * ((t.at * 1.7) % 1), 2.1]]) {
      if (n >= MAX) break; A.iPos.setXYZW(n, t.x, t.y, t.z, t.long * k); A.iHow.setXYZW(n, t.at + own, t.wide, t.free, Math.min(t.worn, 0.99)); A.iDye.setXYZW(n, ...DYES[t.dye], k === 1 ? t.ink : 0); n++;
    }
    for (const a of [A.iPos, A.iHow, A.iDye]) a.needsUpdate = true; this.g.instanceCount = n; this.mesh.visible = true;
    const R = (this.ropes = new Ropes(this.mesh, this.hemp, M.ropes.length, -99, HEMP)), { uv } = R.g.attributes, free = new Float32Array(uv.count);
    M.ropes.forEach((o, r) => {
      R.lay(r, o.p, o.sag); const long = o.p.slice(1).reduce((s, q, i) => s + Math.hypot(...q.map((v, j) => v - o.p[i][j])), 0);
      for (let i = 0, v = r * RINGS * (SIDES + 1); i < RINGS; i++) for (let k = 0; k <= SIDES; k++, v++) { const u = i / (RINGS - 1); free[v] = o.p.length > 2 ? 2 * u * u : 4 * u * (1 - u); uv.setXY(v, u * long, k / SIDES); }
    }); R.g.setAttribute('free', new BufferAttribute(free, 1)); R.sent();
    if (this.flat) { this.under = new Mesh(R.g, this.thrown[1]); this.under.frustumCulled = false; this.flat.add(this.under); this.flat.visible = true; }
  }
  // wind: how hard it blows on the land, about 0 to 1. who: whoever walks there, the ribbons go round him.
  step(wind, who) { if (!this.mesh.visible) return; this.own.uBlow.value = 0.62 + 0.62 * Math.max(0, wind); Object.assign(this.own.uWho.value, who ? { x: who.x, y: who.z, z: 0.27, w: 1.75 } : { z: 0 }); }
}
