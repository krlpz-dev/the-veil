import { Vector4 } from 'three';
import { clamp, damp, smooth } from '../../core/mathx.js';

// The only shape the void has, and it is the absence of one. Thin black lines on the earth, parallel. Then they part round a disc of nothing,
// and the earth, the grass, the dust and the light go round it with them. It paints nothing and it lights nothing: it takes the ground away.
// The lines are those of a stream round a stone: psi = y (1 - k / r²), one line wherever psi is a multiple of the pitch. The same mark as on the title:
// the hole is wider than the stream knows (FLOW), so what comes too near is not pushed aside, it is cut.
// Space of the hole: e = (xz - centre) / unit, taller than wide on the ground, so that seen from the camera it is a disc: it does not lie there, it faces us.
const TALL = 1.42, PITCH = 0.165, UNIT = 0.147, FLOW = 0.76;             // unit: in widths of what is asked. pitch: in units
export const EYE_SINK_GLSL = /* glsl */`
#ifndef EYE_SHAPE
#define EYE_SHAPE
uniform vec4 uEyeA, uEyeB, uEyeC;            // centre xz, unit in metres, radius of the hole in units | where the hole is, in units, how deep the furrows are, presence 0..1 | time, seed, lines drawn so far (units from the first), height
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
// The stream (x), and its gradient (yz): how tight the lines are, and which way they run.
vec3 eyeStream(vec2 e) {
  vec2 g = e - uEyeB.xy; float k = uEyeA.w * uEyeA.w * ${(FLOW * FLOW).toFixed(4)}, r2 = max(dot(g, g), k * .98 + 1e-4), q = k / r2;
  return vec3(g.y * (1. - q) + uEyeB.y, 2. * q * g.x * g.y / r2, 1. - q * (g.x * g.x - g.y * g.y) / r2);
}
// What is painted here comes from where it was before it was pushed aside.
vec2 eyeBend(vec2 xz) {
  if (uEyeB.w < .001) return xz;
  vec2 e = eyeSpace(xz); if (dot(e, e) > 64.) return xz;
  return uEyeA.xy + vec2(e.x, eyeStream(e).x) * uEyeA.z * vec2(1., uEyeC.w);
}
// The same for something painted on a flat card lying there: uv is its own coordinate at xz.
vec2 eyeBendUv(vec2 xz, vec2 uv) {
  mat2 M = mat2(dFdx(xz), dFdy(xz)), U = mat2(dFdx(uv), dFdy(uv));
  return uEyeB.w < .001 ? uv : uv + U * (inverse(M) * (eyeBend(xz) - xz));
}
void eyeOn(vec2 xz, inout vec3 albedo, inout vec3 n, inout float light) {
  float pw = uEyeB.w; if (pw < .001) return;
  vec2 e = eyeSpace(xz); float far = length(e); if (far > 5.2) return;
  vec2 g = e - uEyeB.xy; float r = length(g), rho = uEyeA.w, T = uEyeC.x, sd = uEyeC.y, in_ = rho > .005 ? 1. - smoothstep(rho - .012, rho + .004, r) : 0.;
#ifdef HAS_GBODY
  gBody = 1. - in_;                                                          // nobody has a shadow here
#endif
  if (in_ > .999) { albedo = vec3(0.); light = 0.; return; }
  vec3 s = eyeStream(e); float grad = max(length(s.yz), .16);
  // no two lines are straight, and they are never quite still
  float w = s.x + (eNoise(vec2(e.x * 1.5 + sd, s.x * 1.2)) - .5) * .075 + (eNoise(vec2(e.x * 7., s.x * 6. + sd)) - .5) * .014 + .010 * sin(e.x * 1.9 + s.x * 2.3 - T * .55);
  float id = floor(w / ${PITCH} + .5), f = w - id * ${PITCH}, d = abs(f) / grad, own = eHash(vec2(id, sd));
  // one after the other, from the middle, each from the other side
  float side = mod(id, 2.) < .5 ? 1. : -1., come = smoothstep(0., .5, uEyeC.z - abs(id) * ${PITCH} - (e.x * side + 4.2) * .11);
  float edge = 1. - smoothstep(2.3, 4.3, far + (eNoise(e * 1.7 + sd) - .5) * .9), near = rho > .005 ? exp(-(r - rho) * 2.6 / (rho + .25)) * smoothstep(0., .5, rho) : 0.;
  float dry = .55 + .9 * eNoise(vec2(e.x * 2.3 + own * 31., id * 1.7)), th = (.0105 + .010 * own) * dry * come * edge * (.35 + .65 * pw) + .062 * near * near * (.7 + .6 * eNoise(vec2(e.x * 5. + own * 9., id)));
  float px = max(fwidth(e.x), fwidth(e.y)) * .75, line = (1. - smoothstep(th - px, th + px, d)) * min(1., th / px * 1.2);
  // the earth between two lines is a furrow: it catches the light on one side
  float furrow = sin(w / ${PITCH} * 6.2832) * uEyeB.z * come * edge * pw; vec2 dir = s.yz / grad; n = normalize(n + vec3(dir.x, 0., dir.y) * furrow * .62);
  // and it goes down to the hole
  if (rho > .005) { n = normalize(n - vec3(g.x, 0., g.y) / max(r, .01) * near * .55); light *= mix(1., smoothstep(-.02, .42, r - rho), .55 * smoothstep(0., .4, rho)); }
  albedo *= 1. - line; light *= 1. - .9 * line;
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
