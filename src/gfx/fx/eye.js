import { Vector4 } from 'three';
import { clamp, damp, smooth } from '../../core/mathx.js';

// What turns in the stone, on the earth. The ground goes round, slowly, and in the middle there is none. It paints nothing and it lights nothing:
// it takes the ground away, in arms that reach out, and the grass, the dust and the light go down with it.
// The same whirl as in the eye of the title: spirals of the same slope at every distance, that flow inwards and are never there.
// Space of the hole: e = (xz - centre) / unit, taller than wide on the ground, so that seen from the camera it is a disc: it does not lie there, it faces us.
const TALL = 1.42, UNIT = 0.147;                                         // unit: in widths of what is asked
export const EYE_SINK_GLSL = /* glsl */`
#ifndef EYE_SHAPE
#define EYE_SHAPE
uniform vec4 uEyeA, uEyeB, uEyeC;            // centre xz, unit in metres, radius of the hole in units | where the hole is, in units, how much the ground is caught in it, presence 0..1 | time, seed, how far its arms reach (units from the first), height
vec2 eyeSpace(vec2 xz) { return (xz - uEyeA.xy) / (uEyeA.z * vec2(1., uEyeC.w)); }
// How much of what stands there has lost its ground.
float eyeSink(vec2 xz) { return uEyeB.w < .001 || uEyeA.w < .01 ? 0. : 1. - smoothstep(uEyeA.w, uEyeA.w + .16, length(eyeSpace(xz) - uEyeB.xy)); }
#endif
`;
// For the ground: xz = eyeBend(xz) before reading the painting, eyeOn(xz, ...) after it.
export const EYE_GLSL = EYE_SINK_GLSL + /* glsl */`
#ifndef EYE_ON
#define EYE_ON
float eHash(vec2 p) { return fract(sin(dot(p, vec2(17.13, 141.7))) * 33758.5453); }
float eNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(eHash(i), eHash(i + vec2(1., 0.)), f.x), mix(eHash(i + vec2(0., 1.)), eHash(i + 1.), f.x), f.y); }
// How much of the ground is caught there: it has turned by that angle, and it was that much further out.
vec2 eyeCaught(float r) { return vec2(2.3, .55) * uEyeB.z * exp(-r * vec2(1.05, 1.5)); }
// What is painted here comes from where it was before it was drawn in.
vec2 eyeBend(vec2 xz) {
  if (uEyeB.w < .001) return xz;
  vec2 g = eyeSpace(xz) - uEyeB.xy; float r = length(g); if (r > 6.) return xz;
  vec2 k = eyeCaught(r); float c = cos(k.x), s = sin(k.x); g = mat2(c, s, -s, c) * g * (1. + k.y / max(r, .12));
  return uEyeA.xy + (g + uEyeB.xy) * uEyeA.z * vec2(1., uEyeC.w);
}
// The same for something painted on a flat card lying there: uv is its own coordinate at xz.
vec2 eyeBendUv(vec2 xz, vec2 uv) {
  mat2 M = mat2(dFdx(xz), dFdy(xz)), U = mat2(dFdx(uv), dFdy(uv));
  return uEyeB.w < .001 ? uv : uv + U * (inverse(M) * (eyeBend(xz) - xz));
}
void eyeOn(vec2 xz, inout vec3 albedo, inout vec3 n, inout float light) {
  float pw = uEyeB.w; if (pw < .001) return;
  vec2 g = eyeSpace(xz) - uEyeB.xy; float r = length(g); if (r > 5.) return;
  float rho = max(uEyeA.w, .02), T = uEyeC.x, sd = uEyeC.y, reach = uEyeC.z * .62, l = log(max(r, .01) + .12), a = atan(g.y, g.x) + l * 2.15 - T * .34;
  // Along an arm nothing changes; across it there is oil, then earth, then oil. Read on a circle: it closes on itself.
  vec2 q = vec2(cos(a), sin(a)); float arm = eNoise(q * 1.7 + sd + l * .5) * .62 + eNoise(q * 4.6 + sd * 3. + l * .9) * .28 + eNoise(q * 15. + sd * 7. + l * 2.2 + T * .06) * .13;
  float need = mix(.02, .41, smoothstep(rho * .85, rho * 1.12 + .05, r)) + .63 * smoothstep(rho, rho + reach * .84, r), oil = smoothstep(need - .035, need + .02, arm) * step(.001, uEyeA.w + uEyeB.z) * smoothstep(0., .25, pw);
  float in_ = uEyeA.w > .005 ? 1. - smoothstep(uEyeA.w - .03, uEyeA.w + .01, r) : 0.; oil = max(oil, in_);
#ifdef HAS_GBODY
  gBody = 1. - oil;                                                          // nobody has a shadow here
#endif
  if (oil > .999 && in_ > .999) { albedo = vec3(0.); light = 0.; return; }
  // threads of light in the oil, as thin as hairs; the edge of the earth is wet and goes down
  float hair = eNoise(q * 34. + l * 3.1 + sd) * eNoise(q * 11. + l * 1.7 + sd * 2.), lip = smoothstep(need - .16, need - .02, arm) * (1. - oil), out_ = max(r, .01), glint = smoothstep(.42, .62, hair) * smoothstep(uEyeA.w, uEyeA.w + .5, r);
  n = normalize(n - vec3(g.x, 0., g.y) / out_ * (.75 * lip + .35 * exp(-r * .8) * uEyeB.z));
  albedo = mix(albedo * (1. - .55 * lip), vec3(.10, .135, .125) * glint, oil); light *= mix(1. - .35 * lip, .75, oil);
  albedo *= 1. - in_; light *= 1. - in_;
}
#endif
`;

export class Eye {
  constructor(stage) {
    this.stage = stage;
    this.uniforms = { uEyeA: { value: new Vector4(0, 0, 1.3, 0) }, uEyeB: { value: new Vector4(0, 0, 0, 0) }, uEyeC: { value: new Vector4(0, 0, 0, TALL) } };
    this.state = 'closed'; this.t = 0; this.x = this.z = 0; this.lx = this.lz = 0;      // lx, lz: whom it has noticed
    this.rho = this.vr = 0; this.gx = this.gy = this.tx = this.ty = 0; this.found = false; this.moved = 0; this.sx = this.sz = 0;
  }
  // size: width in metres of the ground it disturbs.
  open(x, z, size = 9) {
    this.x = x; this.z = z; this.lx = x; this.lz = z; this.state = 'open'; this.t = 0; this.found = false; this.moved = 0; this.rho = this.vr = 0;
    this.gx = this.tx = -0.10; this.gy = this.ty = 0.07;                       // never quite under him
    this.uniforms.uEyeA.value.set(x, z, size * UNIT, 0); this.uniforms.uEyeB.value.set(this.gx, this.gy, 0, 0); this.uniforms.uEyeC.value.set(0, Math.random() * 20, 0, TALL);
  }
  look(x, z) { this.lx = x; this.lz = z; }
  close() { if (this.state === 'open') { this.state = 'closing'; this.t = 0; } }
  build() { this.state = 'closed'; this.uniforms.uEyeB.value.w = 0; this.uniforms.uEyeA.value.w = 0; }
  get visible() { return this.state !== 'closed'; }
  update(dt, time) {
    const A = this.uniforms.uEyeA.value, B = this.uniforms.uEyeB.value, C = this.uniforms.uEyeC.value;
    if (this.state === 'closed' || dt <= 0) return;
    const t = (this.t += dt); let want, stiff;
    if (this.state === 'open') {
      B.w = Math.min(1, t / 0.25); C.z = 0.1 + 5.2 * smooth(t / 1.5) ** 1.25; B.z = smooth((t - 0.15) / 1.1);
      // Lines, and nothing else. Then a point, that hesitates. Then it opens, without haste and without a sound.
      want = t < 0.85 ? 0 : t < 1.15 ? 0.1 * smooth((t - 0.85) / 0.2) : 1 + 0.35 * this.moved + 0.022 * Math.sin(t * 1.5); stiff = t < 1.15 ? 60 : this.moved ? 26 : 9;
      if (t > 1.2) {
        if (!this.found) { this.found = true; this.sx = this.lx; this.sz = this.lz; }
        // It does not watch who moves: it is already under him.
        const wx = (this.lx - this.x) / A.z, wy = (this.lz - this.z) / (A.z * C.w); if (Math.hypot(this.lx - this.sx, this.lz - this.sz) > 0.8) this.moved = 1;
        this.tx = clamp(wx, -1.5, 1.5) - 0.10; this.ty = clamp(wy, -1.3, 1.3) + 0.07;
      }
    } else { want = 0; stiff = 46; const u = smooth((t - 0.28) / 0.75); C.z = 5.3 * (1 - u) ** 1.4; B.z = 1 - u; if (t > 1.05) { B.w -= dt * 4; if (B.w <= 0) { B.w = 0; A.w = 0; this.rho = 0; this.state = 'closed'; return; } } }
    this.vr += ((want - this.rho) * stiff - this.vr * 2 * Math.sqrt(stiff) * 0.92) * dt; this.rho = Math.max(0, this.rho + this.vr * dt); if (this.state === 'closing' && this.rho < 0.03) this.rho = this.vr = 0; A.w = this.rho;
    const k = this.moved ? 5 : 1.6; this.gx = damp(this.gx, this.tx, k, dt); this.gy = damp(this.gy, this.ty, k, dt); B.x = this.gx; B.y = this.gy; C.x = time;
  }
}
