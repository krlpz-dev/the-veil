import { Scene, OrthographicCamera, Mesh, PlaneGeometry, ShaderMaterial, NoBlending, Vector2, Vector3, Vector4 } from 'three';
import { clamp, damp } from '../../core/mathx.js';
import { noiseTexture } from './noise.js';

// The last pass: from the small painted picture to the screen. Everything the eye itself does lives here.
const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const FRAG = /* glsl */`
uniform sampler2D uSrc; uniform vec2 uSrcSize, uOutSize, uShift; uniform vec4 uGazeS;  // uv of the point the light looks at, radius (fraction of the height), aspect
uniform vec4 uPass; uniform vec3 uAir; uniform sampler2D uNoise, uVeil; uniform float uWind, uSway;      // the way between two places: how far through it (0 to 2), nothing, seconds, which one of all of them | its light, its picture, which side is which, how far what stands there gives way to the wind
uniform vec4 uA, uB; uniform vec3 uHit; uniform float uSeed;                                      // night, hurt, flash, desat | vignette, dying, grain, how much colour has gone
uniform vec3 uTide;                                                                             // how much of it, seconds, where in the noise
uniform vec4 uHush;                                                                             // where it was said (uv), how far it has gone (heights of the picture), how much of it
uniform vec4 uHeave;                                                                           // the ground has given way: where (uv), how far it is felt already (heights of the picture), how much it moves things
uniform float uRoom;                                                                            // inside a house: how dark it is towards the edges
uniform vec2 uEnd;                                                                              // he is dead: how much of the colours has gone, how much of the picture is under the ink
uniform float uLost;                                                                            // how much of his mind is gone
uniform vec4 uRip; uniform vec3 uTorn;                                                          // from, to (uv) | how far it opens (heights of the picture), how far it has run, where in the noise
varying vec2 vUv;
float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + uSeed) * 43758.5453); }
float h1(float n) { return fract(sin(n * 127.1 + 3.7) * 4375.85); }
vec4 pick(vec2 uv) {                                                           // sharp bilinear: painted pixels, clean edges
  vec2 t = uv * uSrcSize, s = max(uOutSize / uSrcSize, 1.), f = fract(t) - .5, e = .5 - .5 / s;
  f = (f - clamp(f, -e, e)) * s + .5;
  return texture2D(uSrc, (floor(t) + f) / uSrcSize);
}
// The light goes out around him, last of all where he is, and comes back there first. k: how much of it has gone.
float dark(float k, float r) {
  float e = mix(2.6, -.25, k) + (texture2D(uNoise, (vec2(vUv.x * uGazeS.w, vUv.y) + uPass.w) * vec2(.42, .75) + uPass.z * vec2(.020, .011)).r - .5) * .5;
  return max(smoothstep(e, e + .85, r * .8 + (1. - vUv.y) * .3), smoothstep(.74, 1., k));
}
// On the painted pixels, dot by dot: a screen of sixteen tones.
float dots(vec2 a) { a = floor(a); vec2 b = floor(a * .5); return fract(b.x * .5 + b.y * b.y * .75) * .25 + fract(a.x * .5 + a.y * a.y * .75); }
// He goes from one place to the next. What frames the way comes in from both sides (tools/veils.py: cut out of the paintings of the game), first some of it far off, then the same much nearer; heavy clouds close between them, from below and from above; and always, before anything has closed, the dark.
// Nothing shines in it and nothing is small. It never stops, but it is slow: in the dark the next country has taken the place of the one before, and he passes between what stands there. uPass.x: 0 to 1 on the way in, 1 to 2 on the way out. Lengths are heights of the picture.
// It is laid from the front to the back: nothing is read that something else hides.
vec2 wing(vec2 p, float side, float tall, float in_, float low) {                 // one side: how it is painted, how much of it there is. in_: how far it has come in, low: where its foot is
  vec2 q = vec2(((side < 0. ? p.x : uGazeS.w - p.x) - in_) * 2., p.y - low) / tall; if (q.x > .995) return vec2(0.);
  return textureLod(uVeil, vec2(clamp(q.x, .004, .992) * .5 + (side * uWind < 0. ? 0. : .5), clamp(q.y, .004, .996)), 0.).rg;
}
float cloud(vec2 p, float s, vec2 at) { return textureLod(uVeil, p * s + at, 0.).b; }
void lay(inout vec3 s, inout float left, float v, float a) { s += uAir * (v * a * left); left *= 1. - a; }
vec3 through(vec3 c) {
  float go = uPass.x, k = 1. - abs(go - 1.), on = go - 1., wide = uGazeS.w, o = uPass.w * 7., z = uPass.z; vec2 g = floor(vUv * uSrcSize), p = (g + .5) / uSrcSize * vec2(wide, 1.), mid = vec2(wide, 1.) * .5;
  float x = abs(p.x / wide - .5) * 2., y = abs(p.y - .5) * 2., r2 = x * x + y * y, dark = smoothstep(.62, 1., k + .06 * (r2 - .5) * smoothstep(.3, .8, k)); if (dark >= .995) return vec3(0.);      // the dark, always
  float tall = max(1.12, wide * .92), near = smoothstep(.06, .90, k), far = smoothstep(-.12, .66, k), left = 1., a, edge, lies; vec3 s = vec3(0.);
  // what lies lowest goes over their feet
  edge = p.y * 1.15 - .275; lies = near - .26; if (lies > edge) { edge += cloud(p, .41, vec2(o * .71 - z * .012, o * .53)) * .55; a = smoothstep(0., .09, lies - edge); if (a > 0.) lay(s, left, .05 + .48 * cloud(p, .6, vec2(o * .13 + z * .009, o * .37 - on * .06)), a); }
  // near, and nearly black
  if (left > .01) {
    vec2 q = (p - mid) / (1. + .22 * on) + mid, w; float lean = uSway * sin(z * .55 + o) * p.y * p.y, in_ = -tall * .62 * (1. - near) + .03, there = smoothstep(0., .12, k);
    w = wing(q + vec2(lean, 0.), -1., tall * 1.22, in_, -.08); lay(s, left, .05 + 1.35 * w.x, w.y * there); w = wing(q + vec2(lean * .7, 0.), 1., tall * 1.22, in_, -.08); lay(s, left, .05 + 1.10 * w.x, w.y * there);
  }
  // the clouds between: great masses with an edge, one behind the other
  if (left > .01) {
    edge = 1. - y - .375; lies = 1.42 * smoothstep(.12, .95, k) - .32; if (lies > edge) { edge += cloud(p, .33, vec2(o * .31 + z * .006, o * .17)) * .75; a = smoothstep(0., .07, lies - edge); if (a > 0.) { float t = cloud(p, .52, vec2(o * .47 - z * .010, o * .23 + on * .05)); lay(s, left, (.16 + .74 * t * t) * (.60 + .40 * smoothstep(0., .5, lies - edge)), a); } }
  }
  // far off, and pale: the air stands before it
  if (left > .01) {
    vec2 q = (p - mid) / (1. + .07 * on) + mid, w; float in_ = -tall * .42 * (1. - far) - .02, there = smoothstep(0., .16, k) * .96;
    w = wing(q, 1., tall * .80, in_, -.02); lay(s, left, .36 + .72 * w.x, w.y * there); w = wing(q, -1., tall * .80, in_, -.02); lay(s, left, .36 + .72 * w.x, w.y * there);
  }
  c *= 1. - .86 * smoothstep(0., 1., k * 1.9 - .50 + .45 * (r2 - .6) * smoothstep(0., .3, k));                       // and the light of the place goes first of all, from the edges in
  return max(floor((s + c * left) * (1. - dark) * 160. + dots(g)) / 160., 0.);
}
// What comes from behind him lights nothing and has no edge: it moves what it has not reached yet. p: heights of the picture, from the bottom left. More than 0: inside.
float tide(vec2 p) {
  vec4 a = texture2D(uNoise, vec2(p.x * .50 + uTide.z, p.y * .34 - uTide.y * .021)), b = texture2D(uNoise, vec2(p.x * 1.55 - uTide.z, p.y * .80 - uTide.y * .058));
  return uTide.x * (.015 + .16 * a.r + .115 * a.b * b.r + .045 * b.b) - p.y;
}
// The picture itself is torn, along a line, as one tears paper: both sides go away from each other with everything that is painted on them, and there is nothing behind.
// How much of the colour is left here; under zero, the bare fibre of what was torn.
float zig(float x) { float i = floor(x); return mix(h1(i), h1(i + 1.), fract(x)) - .5; }      // broken lines: paper does not tear in curves
float rip(inout vec2 at) {
  vec2 s = vec2(uGazeS.w, 1.), p = (floor(vUv * uSrcSize) + .5) / uSrcSize * s, a = uRip.xy * s, d = uRip.zw * s - a; float L = max(length(d), .001); vec2 u = d / L, n = vec2(-u.y, u.x);
  p -= a; float f = dot(p, u), g = f / (L * max(uTorn.y, .01)); if (g < 0. || g > 1.) return 1.;
  float w = uTorn.x * pow(g, .45) * pow(1. - g, .7) * 1.75, k = uTorn.z * 91., ends = smoothstep(0., .10, g);                   // widest a little before the middle, a point at both ends
  float e = dot(p, n) + (zig(f * 9. + k) * .022 + zig(f * 26. + k * 2.) * .019) * ends + zig(f * 74. + k * 3.) * .0105 + zig(f * 210. + k * 7.) * .0045, side = e > 0. ? 1. : -1., m = w * (1. + .5 * side * zig(f * 9. + k * 5.)), x = abs(e) - m;      // both sides are the same line: they would still fit together
  if (x < 0.) return 0.;
  at -= n / s * side * m * exp(-x / (m * 2.6 + .003));                          // what was here has gone aside, less and less
  float bare = (side > 0. ? .0012 + .0080 * max(zig(f * 88. + k) + zig(f * 260. + k) * .6 + .12, 0.) : .0045 * max(zig(f * 120. + k) - .12, 0.)) * smoothstep(0., .5, w / .014);
  return x < bare ? -1. : mix(.30, 1., smoothstep(0., .014, x));
}
// A silence: the place stops, and it is only a print of itself. Whoever is still alive in it has kept his colours (uApart of materials.js: what he is painted with has left no alpha).
float b2(vec2 a) { a = floor(a); return fract(a.x * .5 + a.y * a.y * .75); }
vec3 print_(vec3 c) {
  vec2 g = floor(vUv * uSrcSize); float l = dot(c, vec3(.30, .59, .11)), t = floor(clamp(sqrt(l) * 1.3 - .13, 0., 1.) * 3. + b2(g * .5) * .25 + b2(g));      // the four tones of the interface (ui/press.js)
  return t < .5 ? vec3(.047, .047, .051) : t < 1.5 ? vec3(.122, .204, .200) : t < 2.5 ? vec3(.380, .486, .443) : vec3(.812, .776, .682);
}
// The end of a life. An engraver goes over the picture until nothing of it is left: strokes one way, then across them, then all of it is black. He begins at the edges, and he comes to the dead man last.
float stroke(vec2 g, float turn) { return abs(fract((g.x * turn + g.y * .62 + 3. * texture2D(uNoise, g * .0021).r) / 9.) - .5) * 2.; }
vec3 inks(vec3 c, float k) {
  vec2 g = floor(vUv * uSrcSize), f = (g + .5) / uSrcSize, p = (f - uGazeS.xy) * vec2(uGazeS.w * 1.5, 1.); float n = (texture2D(uNoise, f * vec2(uGazeS.w, 1.) * .9 + .37).r - .5) * .55 + (texture2D(uNoise, f * vec2(uGazeS.w, 1.) * 4.1).g - .5) * .16, a = (length(p) + n - mix(1.15, -.78, k)) / .72;
  if (a <= 0.) return c; float grain = (h1(g.x * .37 + g.y * 57.3) - .5) * .16;
  return stroke(g, 1.) < a * 1.9 + grain || stroke(g, -1.) < a * 1.9 - .55 + grain ? vec3(12., 12., 13.) / 255. : c * (1. - .5 * min(a, 1.));
}
void main() {
  vec2 at = vUv; float sea = -1., torn = 1., still = 0.;
  if (uHush.w > 0.) { vec2 p = (vUv - uHush.xy) * vec2(uGazeS.w, 1.5); float d = length(p), a = d - uHush.z; still = uHush.w * step(a + (texture2D(uNoise, p * 3.).r - .5) * .03, 0.); at -= p / max(d, .001) / vec2(uGazeS.w, 1.5) * .011 * exp(-a * a * 1200.) * smoothstep(.06, .18, uHush.z); }
  if (uHeave.w > 0.) { vec2 p = (vUv - uHeave.xy) * vec2(uGazeS.w, 1.5); float d = length(p), a = d - uHeave.z; at -= p / max(d, .001) / vec2(uGazeS.w, 1.5) * uHeave.w * smoothstep(0.02, 0.16, d) * exp(-a * a * 420.); }
  if (uTorn.x > 0.) torn = rip(at);
  if (uTide.x > 0.) { sea = tide(vec2(vUv.x * uGazeS.w, vUv.y)); float k = smoothstep(-.11, .01, sea); at += vec2((texture2D(uNoise, vUv * vec2(.9, 1.4) + uTide.y * .03).g - .5) * .05, .045) * k * k * uTide.x; }
  vec4 src = pick(at + uShift / uSrcSize); vec3 c = src.rgb; still *= src.a;       // the camera moves by whole pixels, the rest is here
  c = torn < 0. ? vec3(.50, .47, .39) * (.42 + 1.7 * dot(c, vec3(.33))) : c * torn;
  vec2 d = (vUv - uGazeS.xy) * vec2(uGazeS.w, 1.);
  float r = length(d) / max(uGazeS.z, .02), l = dot(c, vec3(.30, .59, .11));
  vec2 q = vUv * 2. - 1.; float edge = dot(q * vec2(.9, .75), q * vec2(.9, .75));
  c *= 1. - uB.x * smoothstep(.35, 1.9, edge) * .62;                           // vignette
  c *= 1. - smoothstep(1.2, 3.2, r) * uB.x * .30;
  if (uB.w > 0.) c = mix(c, vec3(l) * vec3(.93, .98, 1.04), clamp(uB.w * (.30 + 1.1 * smoothstep(.0, .85, edge)), 0., 1.));      // the colours go first, from the edges in
  if (still > 0.) c = mix(c, print_(c), still);
  if (uLost > 0.) {                                                            // it comes in from the edges, dot by dot: there the picture is only a print of itself, and he is the last to be one
    vec2 g = floor(vUv * uSrcSize), p = (vUv - uGazeS.xy) * vec2(1.8, 1.25); float w = dot(p, p) + (texture2D(uNoise, vec2(vUv.x * uGazeS.w, vUv.y) * vec2(1.7, 1.5)).r - .5) * .5 - mix(1.12, .02, uLost);
    if (w > 0. && w / .30 > b2(g * .5) * .25 + b2(g)) c = print_(c);
  }
  if (uRoom > 0.) {                                                            // dot by dot, in the four tones of the engravings, down to black
    vec2 g = floor(vUv * uSrcSize), f = (g + .5) / uSrcSize * 2. - 1.; float w = uRoom * smoothstep(.22, 1.12, dot(f * vec2(.86, .92), f * vec2(.86, .92)) + (texture2D(uNoise, f * vec2(.42, .80) + .37).r - .5) * .42), t = floor(w * 3. + b2(g * .5) * .25 + b2(g));
    c *= t < .5 ? 1. : t < 1.5 ? .52 : t < 2.5 ? .20 : .03;
  }
  if (sea > -.12) c *= 1. - smoothstep(-.009, .004, sea) - .55 * smoothstep(-.12, -.009, sea) * (1. - smoothstep(-.009, .004, sea));
  float hu = uA.y * smoothstep(.02, .80, edge);
  c = mix(c, vec3(l), clamp(max(uA.w, hu * 1.3), 0., 1.)); c *= 1. - hu * .92;
  if (uB.y > 0.) { float k = mix(1.9, .02, sqrt(uB.y)); c = mix(c, vec3(l), uB.y * .7) * (1. - smoothstep(k, k + .30, r)); }
  if (uEnd.x > 0.) { float k = smoothstep(0., .5, uEnd.x * 2.6 - length((vUv - uGazeS.xy) * vec2(uGazeS.w, 1.)) * 1.6), v = dot(c, vec3(.30, .59, .11)); c = mix(c, (pow(v, .92) * 1.18 + .024) * vec3(.98, 1., 1.02), k); }      // it goes from him outwards, and leaves the grey of ashes
  // the lethal blow: around the wound only (uHit: uv, radius), first nothing is left but what shines, then everything at once; no colour
  if (uA.z > 0.) { float k = 1. - smoothstep(.45, 1., length((vUv - uHit.xy) * vec2(uGazeS.w, 1.)) / uHit.z); if (k > 0.) c = mix(c, uA.z > 1.5 ? vec3(smoothstep(.50, .58, l)) : vec3(.72, .74, .76) * smoothstep(.13, .30, l), .85 * k); }
  if (uPass.x > 0.) c = through(c);
  c += (h(floor(vUv * uSrcSize)) - .5) * uB.z * (.35 + l);
  if (uEnd.y > 0.) c = inks(c, uEnd.y);
  if (uA.x > 0.) c = mix(c, vec3(12., 12., 13.) / 255., dark(uA.x, r));                              // the night between two lives, as black as the paper of the interface
  gl_FragColor = vec4(c, 1.);
}`;

const GAPE = 0.021, HEAVE = 0.85;               // heights of the picture: half of what is missing where it is widest; seconds a push from below takes to leave the picture
export class Post {
  constructor(stage) {
    this.stage = stage; this.went = 0; this.night = 0; this.hurt = 0; this.desat = 0; this.vignette = 1; this.dying = 0; this.grain = 0.035; this.flashN = 0; this.quiet = 0; this.beat = 0; this.wait = null; this.drain = 0; this.lost = 0; this.tide = 0; this.swell = 0; this.torn = null; this.room = 0; this.grey = 0; this.ink = 0;      // torn: { x, y, z, ux, uz, len, open, run } of game/works.js
    this.uniforms = { uSrc: { value: null }, uSrcSize: { value: new Vector2(540, 1170) }, uOutSize: { value: new Vector2(1080, 2340) }, uShift: { value: new Vector2() }, uGazeS: { value: new Vector4(0.5, 0.5, 0.3, 0.46) }, uA: { value: new Vector4() }, uB: { value: new Vector4() }, uSeed: { value: 0 }, uRoom: { value: 0 }, uEnd: { value: new Vector2() }, uPass: { value: new Vector4() }, uAir: { value: new Vector3() }, uNoise: { value: noiseTexture() }, uVeil: { value: noiseTexture() }, uWind: { value: 1 }, uSway: { value: 0 }, uTide: { value: new Vector3() }, uHush: { value: new Vector4() }, uHeave: { value: new Vector4() }, uLost: { value: 0 }, uRip: { value: new Vector4() }, uTorn: { value: new Vector3() }, uHit: { value: new Vector3(0.5, 0.5, 0.1) } };
    this.material = new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: this.uniforms, depthTest: false, depthWrite: false, blending: NoBlending });
    this.scene = new Scene(); this.cam = new OrthographicCamera(-1, 1, 1, -1, 0, 1); const m = new Mesh(new PlaneGeometry(2, 2), this.material); m.frustumCulled = false; this.scene.add(m);
    this.v = new Vector3(); this.size = new Vector2();
  }
  // Two pictures, a thumb's width, and then not again for seven seconds: a screen that flashes hurts some people, and what comes often is no longer an event.
  flash(frames = 2) { if (this.quiet > 0) return; this.quiet = 7; this.flashN = frames; }
  // It has no light and no colour: it moves what is there, once, from that point outwards.
  heaves(x, z) { this.heave = { x, z, t: 0 }; }
  // Two beats of a heart that missed one.
  hit(amount = 0.5) { this.beat = 0.0001; this.beatK = clamp(0.45 + amount * 0.8); }
  // The way out of a country (data/biomes.js), k of it. turn: which one of all of them, wind: from which side.
  air(a, k, turn = 0, wind = 1) { const U = this.uniforms, p = U.uPass.value, out = k < this.went; this.went = k; p.x = clamp(k); if (out && p.x > 0) p.x = 2 - p.x; if (!a) return; p.w = turn; U.uWind.value = wind; U.uSway.value = a.sway || 0; U.uAir.value.fromArray(a.color); }
  // The picture of what stands there.
  dress(veil) { if (veil) this.uniforms.uVeil.value = veil; }
  render(renderer, src, dt = 0.016, time = 0, real = Math.max(dt, 1 / 60)) {
    const U = this.uniforms, s = this.stage, w = s?.gaze;
    let hurt = this.hurt; this.quiet -= real;
    if (this.beat > 0) { this.beat += real; const b = this.beat, k = Math.exp(-b * 7) + 0.75 * Math.exp(-Math.max(0, b - 0.32) * 6) * (b > 0.32 ? 1 : 0); hurt = Math.max(hurt, k * this.beatK); if (b > 1.4) this.beat = 0; }
    U.uSrc.value = src.isTexture ? src : src.texture; const img = U.uSrc.value.image; if (img?.width) U.uSrcSize.value.set(img.width, img.height);
    const sh = s?.cam?.shift; if (sh) U.uShift.value.set(sh[0], sh[1]);
    const t = renderer.getRenderTarget(); if (t) U.uOutSize.value.set(t.width, t.height); else renderer.getDrawingBufferSize(U.uOutSize.value);
    if (w && s.camera) { this.v.copy(w.pos).project(s.camera); const a = s.camera.aspect || 0.46, hgt = 2 * Math.tan((s.camera.fov * Math.PI) / 360) * s.camera.position.distanceTo(w.pos); U.uGazeS.value.set(this.v.x * 0.5 + 0.5, this.v.y * 0.5 + 0.5, Math.max(0.03, w.light.radius / hgt), a); }
    U.uA.value.set(clamp(this.night), clamp(hurt), this.flashN > 0 ? this.flashN : 0, clamp(this.desat)); U.uB.value.set(this.vignette, clamp(this.dying), this.grain, clamp(this.drain)); U.uTide.value.set(clamp(this.tide), time, this.swell); U.uLost.value = clamp(this.lost); U.uRoom.value = this.room; U.uEnd.value.set(clamp(this.grey), clamp(this.ink)); U.uSeed.value = (Math.floor(time * 24) * 0.137) % 1; U.uPass.value.z = time;
    const S = s?.still, H = U.uHush.value; H.w = 0;
    if (S && S.k > 0 && s.camera) { this.v.set(S.x, 0.9, S.z); const tall = 2 * Math.tan((s.camera.fov * Math.PI) / 360) * s.camera.position.distanceTo(this.v); this.v.project(s.camera); H.set(this.v.x * 0.5 + 0.5, this.v.y * 0.5 + 0.5, S.r / tall, clamp(S.k)); }
    const E = this.heave, W = U.uHeave.value; W.w = 0; if (E && s?.camera) { E.t += dt; if (E.t > HEAVE) this.heave = null; else { this.v.set(E.x, 0, E.z).project(s.camera); W.set(this.v.x * 0.5 + 0.5, this.v.y * 0.5 + 0.5, E.t * 1.15, 0.017 * (1 - E.t / HEAVE)); } }
    const T = this.torn, O = U.uTorn.value; O.x = 0;
    if (T && T.open > 0 && s?.camera) {
      const v = this.v, R = U.uRip.value; v.set(T.x, T.y, T.z).project(s.camera); R.x = v.x * 0.5 + 0.5; R.y = v.y * 0.5 + 0.5; v.set(T.x + T.ux * T.len, T.y, T.z + T.uz * T.len).project(s.camera); R.z = v.x * 0.5 + 0.5; R.w = v.y * 0.5 + 0.5;
      O.set(T.open * GAPE, clamp(T.run), T.seed ??= Math.random());
    }
    if (this.flashN > 0) {
      const at = s?.fx?.struck, p = at && at.t < 0.4 ? at : s?.hero || s?.cam?.target;
      if (p && s.camera) { this.v.set(p.x, at === p ? p.y : (p.y || 0) + 1, p.z).project(s.camera); U.uHit.value.set(this.v.x * 0.5 + 0.5, this.v.y * 0.5 + 0.5, 0.095); }
      this.flashN--;
    }
    const auto = renderer.autoClear; renderer.autoClear = false; renderer.render(this.scene, this.cam); renderer.autoClear = auto;
  }
}
