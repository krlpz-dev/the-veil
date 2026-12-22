import { Vector4 } from 'three';
import { clamp, damp, smooth } from '../../core/mathx.js';

// The only shape the void has. It paints nothing: it pulls the ground open like skin, stretches what was painted there into an iris,
// polishes, darkens, and leaves a hole where the light ends. The same eye as the one engraved on the title: inner corner on the left.
// Space of the eye: e = (xz - centre) / radius of the iris, a little taller than wide on the ground so that it looks at us, not at the sky.
const HALF = 1.8;                            // half width of the opening, in radii of the iris
// Shape of the opening. Alone, for vertex shaders: eyeSink(xz) says how much whatever stands there has lost its ground.
export const EYE_SINK_GLSL = /* glsl */`
#ifndef EYE_SHAPE
#define EYE_SHAPE
uniform vec4 uEyeA, uEyeB, uEyeC;            // centre xz, radius of the iris, opening | gaze in radii, pupil 0..1, presence 0..1 | time, seed, seam 0..1, height
#define EYE_W ${HALF.toFixed(2)}
float eHash(vec2 p) { return fract(sin(dot(p, vec2(17.13, 141.7))) * 33758.5453); }
float eNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(eHash(i), eHash(i + vec2(1., 0.)), f.x), mix(eHash(i + vec2(0., 1.)), eHash(i + 1.), f.x), f.y); }
float eyeSeam(float x) { float t = x / EYE_W; return .30 * max(1. - t * t, 0.) + .040 * sin(x * 2.3 + uEyeC.y) + .025 * sin(x * 5.1 + uEyeC.y * 1.7); }
// Edge of the far lid and of the near one at x. They follow the gaze, as ours do.
vec2 eyeLids(float x) {
  float t = clamp(x / EYE_W, -1., 1.), k = 1. - t * t, o = uEyeA.w, m = eyeSeam(x);
  o = max(o < 1. ? o * (1. + 1.2 * (1. - o)) - t * t * (1. - o) * .55 : o, 0.);        // it opens from the middle
  float up = (1.10 - uEyeB.y * .22) * pow(k, .62 - .12 * t), lo = (.98 + uEyeB.y * .16) * pow(k, .92 + .14 * t);
  float c = (x + EYE_W - .03) / .24, duct = .075 * sqrt(max(1. - c * c, 0.)) * min(o * 2., 1.);
  float torn = (eNoise(vec2(x * 2.6, uEyeC.y + 5.)) - .5) * .10 * max(1. - o, 0.) + (eNoise(vec2(x * 8., uEyeC.y)) - .5) * .034 + (eNoise(vec2(x * 23., uEyeC.y)) - .5) * .016;
  return vec2(min(mix(m, -up, o), m - duct), max(mix(m, lo, o), m + duct * .8)) + torn * min(o * 6., 1.) * vec2(1., -.7);
}
vec2 eyeSpace(vec2 xz) { return (xz - uEyeA.xy) / (uEyeA.z * vec2(1., uEyeC.w)); }
vec2 eyeIris(vec2 e) {                                                        // turned away, a disc narrows
  vec2 g = e - uEyeB.xy; float m = dot(uEyeB.xy, uEyeB.xy);
  return m > 1e-5 ? g + uEyeB.xy * (dot(g, uEyeB.xy) * .34) : g;
}
float eyeSink(vec2 xz) {
  if (uEyeB.w < .001) return 0.;
  vec2 e = eyeSpace(xz), L = eyeLids(e.x);
  return abs(e.x) > EYE_W ? 0. : smoothstep(-.02, .10, min(e.y - L.x, L.y - e.y));
}
#endif
`;
// For the ground: xz = eyeBend(xz) before reading the painting, eyeOn(xz, ...) after it.
export const EYE_GLSL = EYE_SINK_GLSL + /* glsl */`
#ifndef EYE_ON
#define EYE_ON
// Where to read the painting. Outside, the skin has slid away from the closed line; inside the iris it is drawn out towards the hole.
vec2 eyeBend(vec2 xz) {
  if (uEyeB.w < .001) return xz;
  vec2 e = eyeSpace(xz);
  if (abs(e.x) > 3.4 || abs(e.y) > 3.6) return xz;
  vec2 L = eyeLids(e.x), k = uEyeA.z * vec2(1., uEyeC.w); float m = eyeSeam(e.x);
  if (e.y < L.x) { e.y += (m - L.x) * exp((e.y - L.x) * 1.15); return uEyeA.xy + e * k; }
  if (e.y > L.y) { e.y -= (L.y - m) * exp((L.y - e.y) * 1.35); return uEyeA.xy + e * k; }
  vec2 g = eyeIris(e); float r = length(g), p = uEyeB.z;
  if (r < 1. && r > 1e-3) return uEyeA.xy + g / r * uEyeA.z * (.86 + .16 * (r - p) / (1. - p));
  return uEyeA.xy + (e - uEyeB.xy) * k * .42;                                 // the ball: a small piece of ground, seen from too close
}
// The same for something painted on a flat card lying there: uv is its own coordinate at xz.
vec2 eyeBendUv(vec2 xz, vec2 uv) {
  mat2 M = mat2(dFdx(xz), dFdy(xz)), U = mat2(dFdx(uv), dFdy(uv));
  return uEyeB.w < .001 ? uv : uv + U * (inverse(M) * (eyeBend(xz) - xz));
}
void eyeOn(vec2 xz, inout vec3 albedo, inout vec3 n, inout float light) {
  float pw = uEyeB.w;
  if (pw < .001) return;
  vec2 e = eyeSpace(xz);
  if (abs(e.x) > 2.9 || abs(e.y) > 3.2) return;
  vec2 L = eyeLids(e.x), S = (eyeLids(e.x + .02) - L) / .02;                  // edges and their slopes
  float up = (e.y - L.x) * inversesqrt(1. + S.x * S.x), lo = (L.y - e.y) * inversesqrt(1. + S.y * S.y), in_ = min(up, lo), o = uEyeA.w;
  float lum = dot(albedo, vec3(.3, .55, .15)), T = uEyeC.x, sd = uEyeC.y;
  if (in_ < 0. || abs(e.x) > EYE_W + .22) {                                   // ---- the lids: skin, folded
    float s = -in_, near = step(lo, up), x = e.x, live = pw * (1. - smoothstep(.9, 1.55, abs(x) / EYE_W));
    vec2 d = near > .5 ? vec2(-S.y, 1.) : vec2(S.x, -1.); d *= inversesqrt(dot(d, d));
    vec3 c = near > .5 ? vec3(.14, .40, .78) : vec3(.26, .56, .94), w = near > .5 ? vec3(.034, .060, .10) : vec3(.050, .070, .11), a = near > .5 ? vec3(.55, .62, .30) : vec3(1., .5, .32);
    vec3 q = (s - c * mix(.55, 1., o) - (vec3(eNoise(vec2(x * 1.7, sd)), eNoise(vec2(x * 2.3, sd + 4.)), eNoise(vec2(x * 2.9, sd + 8.))) - .5) * vec3(.05, .13, .22)) / w;
    vec3 f = exp(-q * q) * a * mix(.45, 1., o) * live;
    light *= (1. - .92 * f.x) * (1. - .72 * f.y) * (1. - .6 * f.z) * (1. + .55 * live * o * (1. - smoothstep(c.x * .55, c.x, s)) * smoothstep(0., c.x * .4, s));
    float H = dot(2. * q * f, vec3(1.)) * .55 - (1. - smoothstep(0., .09, s)) * .9 * o * live;      // grooves, and the edge that turns towards the ball
    n = normalize(n - vec3(d.x, 0., d.y) * H);
    light *= 1. - (1. - smoothstep(.004, .022, s)) * live * smoothstep(0., .12, uEyeC.z * EYE_W - abs(x)) * mix(.92, .5, o);
    for (int i = 0; i < 2; i++) {                                              // lashes: bent hairs, in tufts, never two alike
      float fi = float(i), fan = s * ((x + .18) * (.34 + .5 * s) * (near > .5 ? 1.7 : 1.) + (eNoise(vec2(x * 2.7, sd + fi * 5.)) - .5) * (.5 + 2.6 * s)), hx = (x - fan) * (9. + 5.5 * fi) + sd + fi * 3.3, id = floor(hx), h1 = eHash(vec2(id, 3. + fi)), h2 = eHash(vec2(id, 9. + fi));
      float len = (.09 + .30 * h1 * h1) * (near > .5 ? .5 : 1.) * min(o * 1.6, 1.) * (1. - smoothstep(.6, 1.02, abs(x) / EYE_W)), z = s / max(len, .01);
      if (z < 1.) albedo *= 1. - .93 * pw * (1. - smoothstep(.0, .045, abs(fract(hx) - .5 - (h2 - .5) * (.5 + .4 * z)) - .085 * (1. - z)));
    }
    return;
  }
  // ---- the ball
#ifdef HAS_GBODY
  gBody = 1. - pw * smoothstep(0., .10, in_);                                 // nobody has a shadow here
#endif
  light *= mix(1., mix(.10, 1., smoothstep(0., .46, up)) * mix(.30, 1., smoothstep(0., .17, lo)), pw);
  vec2 g = eyeIris(e); float r = length(g), a = atan(g.y, g.x), p = uEyeB.z * (1. + .05 * (eNoise(vec2(a * 2.6 + sd, T * .5)) - .5));
  vec3 ball = normalize(vec3(e.x * .42, 1., e.y * .42));
  if (r > 1.) {
    float wob = eNoise(vec2(a * 3., r * 5.)) * 1.3, v1 = abs(eNoise(vec2(a * 6. + wob, r * .9 + sd)) - .5), v2 = abs(eNoise(vec2(a * 15. + wob * 2.2, r * 1.7)) - .5);
    float vein = max((1. - smoothstep(.0, .040, v1)), .7 * (1. - smoothstep(.0, .055, v2))) * smoothstep(1.02, 1.5, r + .25 * wob);
    albedo = mix(vec3(lum), albedo, .30) * (.62 - .50 * vein) * mix(.12, 1., smoothstep(.995, 1.13, r)) + .010 * (1. - vein) * smoothstep(1., 1.2, r);
    n = normalize(mix(n, ball, .82));
  } else {
    float u = (r - p) / (1. - p), fine = smoothstep(.30, .75, r);
    if (u <= 0.) { albedo = vec3(0.); light = 0.; return; }                   // the hole takes even the reflections
    float f1 = eNoise(vec2(a * 13. + sd, u * 1.5)), f2 = eNoise(vec2(a * 31., u * 2.6 + 7.)), f3 = eNoise(vec2(a * 66., u * 3.4 + 3.));
    float fib = f1 * .46 + f2 * mix(.42, .32, fine) + f3 * mix(.12, .22, fine);
    float ring = .30 + .24 * (eNoise(vec2(a * 4.3, sd)) - .5) + .10 * (f1 - .5), inner = (1. - smoothstep(ring - .025, ring + .025, u));    // collarette
    float pit = smoothstep(.66, .74, eNoise(vec2(a * 4.6 + sd, u * 2.4 + 1.))) * smoothstep(ring + .02, ring + .12, u) * (1. - smoothstep(.66, .84, u));
    float tone = mix(smoothstep(.30, .68, fib), .16 + .3 * f2, inner) * (1. - .8 * pit);
    // the engraver's lines: twice as many when there is room, thicker where it is dark
    float lines = mix(abs(fract(a * 9.55 + f1 * .5 + sd) - .5), abs(fract(a * 19.1 + f1 + sd) - .5), step(.52, r)) * 2.;
    float cut = smoothstep(.0, .22, lines - (1. - tone) * .62);
    float v = (tone * 1.7 + .08) * mix(.22, 1.12, cut) + 1.5 * (1. - smoothstep(.0, .026, abs(u - ring))) * smoothstep(.25, .55, f1 * .6 + f2 * .4);
    v *= (1. - smoothstep(.84, 1., r)) * smoothstep(-.02, .11, u);
    albedo = mix(vec3(lum), albedo, .55) * v;
    float wave = sin((u + .04 * (f1 - .5)) * 34. + f1 * 2.) * smoothstep(.45, .7, u) * (1. - smoothstep(.88, 1., u));
    n = normalize(mix(n, ball, .55) + vec3(g.x, 0., g.y) / r * wave * .32 + vec3(-g.y, 0., g.x) / r * (f2 - .5) * .7);
  }
  float rim = (1. - smoothstep(.044, .052, lo)) * step(lo, up);                       // the edge of the near lid is a wet step
  albedo = mix(albedo, vec3(lum) * .55 + .16 * smoothstep(.040, .046, lo) * smoothstep(.42, .60, eNoise(vec2(e.x * 6., sd))), rim * pw); n = normalize(mix(n, vec3(0., 1., -1.), rim * .6));
  // Wet: the wisp mirrored on it, a hard crescent that slides when it moves, and its ghost on the other side. Never in the hole.
  vec3 h = normalize(normalize(uWispPos - vec3(xz.x, 0., xz.y)) + uView); vec2 c0 = h.xz / h.y * 3.1; float m = max(length(c0), .02); vec2 er = c0 / m;
  vec2 q = vec2(dot(g - c0, er), dot(g - c0, vec2(-er.y, er.x))), z = vec2(dot(g + c0 * .9, er), dot(g + c0 * .9, vec2(-er.y, er.x)));
  float bend = q.x + q.y * q.y / (m * 1.7), arc = q.y / .27, wet = max(.036 * (1. - arc * arc) - abs(bend), .021 - length(vec2(bend, q.y - .345)));
  albedo += (vec3(3.) * smoothstep(.0, .007, wet) + vec3(.13) * (1. - smoothstep(.0, .01, length(z * vec2(1., .45)) - .026))) * pw;
}
#endif
`;

export class Eye {
  constructor(stage) {
    this.stage = stage;
    this.uniforms = { uEyeA: { value: new Vector4(0, 0, 2.5, 0) }, uEyeB: { value: new Vector4(0, 0, 0.3, 0) }, uEyeC: { value: new Vector4(0, 0, 0, 1.3) } };
    this.state = 'closed'; this.t = 0; this.x = this.z = 0; this.lx = this.lz = 0;      // lx, lz: what it looks at
    this.gx = this.gy = 0; this.tx = this.ty = 0; this.mx = this.my = 0; this.micro = 0; this.lid = 0; this.vl = 0; this.pupil = 0.4; this.vp = 0; this.found = false; this.blinkAt = 0; this.sx = this.sz = 0; this.wide = 0;
  }
  // size: width of the whole eye in metres.
  open(x, z, size = 9) {
    this.x = x; this.z = z; this.lx = x; this.lz = z; this.state = 'open'; this.t = 0; this.found = false; this.wide = 0; this.lid = this.vl = 0; this.pupil = 0.46; this.vp = 0;
    this.gx = this.tx = -0.42; this.gy = this.ty = -0.20; this.blinkAt = 2.75 + Math.random() * 0.35; this.micro = 0.5;
    this.uniforms.uEyeA.value.set(x, z, size / 2 / HALF, 0); this.uniforms.uEyeC.value.y = Math.random() * 20;
  }
  look(x, z) { this.lx = x; this.lz = z; }
  close() { if (this.state === 'open') { this.state = 'closing'; this.t = 0; } }
  build() { this.state = 'closed'; this.uniforms.uEyeB.value.w = 0; }
  get visible() { return this.state !== 'closed'; }
  update(dt, time) {
    const A = this.uniforms.uEyeA.value, B = this.uniforms.uEyeB.value, C = this.uniforms.uEyeC.value;
    if (this.state === 'closed' || dt <= 0) return;
    const t = (this.t += dt), R = A.z; let want, stiff = 90;
    if (this.state === 'open') {
      B.w = Math.min(1, t / 0.3); C.z = 1.25 * smooth(t / 0.32);
      // A crack that hesitates, then the lid goes up. It looks for somebody. It finds him.
      want = t < 0.3 ? 0 : t < 0.62 ? 0.022 + 0.012 * Math.sin(t * 43) : t < 1.55 ? 0.83 * smooth((t - 0.62) / 0.6) + 0.025 : 0.96 + 0.05 * this.wide + 0.012 * Math.sin(t * 1.7);
      if (t > 1.5) stiff = 400;
      if (t > 1.02 && t < 1.55) { this.tx = 0.34; this.ty = -0.06; }
      if (t >= 1.55) {
        if (!this.found) { this.found = true; this.sx = this.lx; this.sz = this.lz; this.vp = -5; }
        const wx = clamp((this.lx - this.x) / R, -0.9, 0.9), wy = clamp((this.lz - this.z) / (R * C.w), -0.42, 0.5), gap = Math.hypot(wx - this.tx, wy - this.ty);
        if (gap > 0.09) { this.tx = wx; this.ty = wy; }                       // it does not follow: it jumps
        if (Math.hypot(this.lx - this.sx, this.lz - this.sz) > 0.8) this.wide = 1;
        if ((this.micro -= dt) < 0) { this.micro = 0.25 + Math.random() * 0.7; this.mx = (Math.random() - 0.5) * 0.045; this.my = (Math.random() - 0.5) * 0.03; }
      }
      const b = t - this.blinkAt;                                              // once, and never again
      if (b > 0 && b < 0.34) { this.lid = b < 0.09 ? 0.96 * (1 - b / 0.09) : b < 0.14 ? 0 : 0.96 * Math.sqrt((b - 0.14) / 0.2); this.vl = 0; want = this.lid; }
    } else {
      want = 0; stiff = 700; if (this.lid < 0.01 && t > 0.2) { this.lid = 0; B.w -= dt * 2.2; if (B.w <= 0) { B.w = 0; A.w = 0; this.state = 'closed'; return; } }
    }
    this.vl += ((want - this.lid) * stiff - this.vl * 2 * Math.sqrt(stiff) * 0.82) * dt; this.lid = clamp(this.lid + this.vl * dt, 0, 1.12); A.w = this.lid;
    this.gx = damp(this.gx, this.tx + this.mx, 42, dt); this.gy = damp(this.gy, this.ty + this.my, 42, dt);
    // The wisp falls into it: the pupil closes at once, trembles, then opens a little more than before. More still if you move.
    const p = !this.found ? 0.50 : this.wide ? 0.44 : t < this.blinkAt ? 0.24 : 0.31, k = this.found && t < 2.4 ? 130 : 26;
    this.vp += ((p - this.pupil) * k - this.vp * 2 * Math.sqrt(k) * 0.45) * dt; this.pupil = clamp(this.pupil + this.vp * dt, 0.12, 0.62);
    B.x = this.gx; B.y = this.gy; B.z = this.pupil * (1 + 0.012 * Math.sin(time * 5.1)); C.x = time;
  }
}
