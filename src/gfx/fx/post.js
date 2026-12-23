import { Scene, OrthographicCamera, Mesh, PlaneGeometry, ShaderMaterial, NoBlending, Vector2, Vector3, Vector4 } from 'three';
import { clamp, damp } from '../../core/mathx.js';
import { noiseTexture } from './noise.js';

// The last pass: from the small painted picture to the screen. Everything the eye itself does lives here.
const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const FRAG = /* glsl */`
uniform sampler2D uSrc; uniform vec2 uSrcSize, uOutSize, uShift; uniform vec4 uGazeS;  // uv of the point the light looks at, radius (fraction of the height), aspect
uniform vec4 uPass; uniform vec3 uAir; uniform sampler2D uNoise;                                   // the air between two places: how much of it, which (0 leaves, 1 mist, 2 the dark), seconds, where in the noise
uniform vec4 uA, uB; uniform vec3 uHit; uniform float uSeed;                                      // eyelid, hurt, flash, desat | vignette, dying, grain, how much colour has gone
uniform vec3 uTide;                                                                             // how much of it, seconds, where in the noise
uniform vec4 uRip; uniform vec3 uTorn;                                                          // from, to (uv) | how far it opens (heights of the picture), how far it has run, where in the noise
varying vec2 vUv;
float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + uSeed) * 43758.5453); }
float h1(float n) { return fract(sin(n * 127.1 + 3.7) * 4375.85); }
vec3 pick(vec2 uv) {                                                           // sharp bilinear: painted pixels, clean edges
  vec2 t = uv * uSrcSize, s = max(uOutSize / uSrcSize, 1.), f = fract(t) - .5, e = .5 - .5 / s;
  f = (f - clamp(f, -e, e)) * s + .5;
  return texture2D(uSrc, (floor(t) + f) / uSrcSize).rgb;
}
// He walks out of one country and into the next. It comes from ahead, over him, and goes back ahead of him: always from the top of the picture.
vec3 through(vec3 c, float r) {
  vec2 p = vec2(vUv.x * uGazeS.w, vUv.y) + uPass.w; float k = uPass.x, up = 1. - vUv.y, side = abs(vUv.x - .5);
  if (uPass.y < .5) {                                                          // boughs between him and us: first their shade, then themselves
    vec4 a = texture2D(uNoise, p * .55 + vec2(uPass.z * .012, 0.)), b = texture2D(uNoise, p * 2.3 - vec2(uPass.z * .02, 0.));
    float m = up * .62 - side * .30 + (a.r - .5) * .85 + (b.g - .5) * .42 + (b.b - .4) * .22, w = k * 1.72 - .60 - m + 9. * step(.985, k);
    c *= 1. - .72 * smoothstep(-.42, .02, w);
    return mix(c, uAir * (.55 + .9 * step(.52, b.g) * step(.34, a.r)), smoothstep(0., .035, w));
  }
  vec4 a = texture2D(uNoise, p * vec2(.42, .75) + vec2(uPass.z * .020, uPass.z * .011)), b = texture2D(uNoise, p * vec2(1.1, 1.9) + vec2(uPass.z * .035, -uPass.z * .016));
  if (uPass.y < 1.5) {                                                         // a bank of mist
    float n = a.r * .68 + b.g * .32, w = k * 1.62 - .22 - up * .45 - (n - .5) * .75 + step(.985, k);
    return mix(c, uAir * (.62 + .76 * n), smoothstep(0., .62, w));
  }
  float e = mix(2.6, -.25, k) + (a.r - .5) * .5; return mix(c, uAir, smoothstep(e, e + .85, r * .8 + up * .3));     // the light goes out around him, last of all where he is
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
void main() {
  vec2 at = vUv; float sea = -1., torn = 1.;
  if (uTorn.x > 0.) torn = rip(at);
  if (uTide.x > 0.) { sea = tide(vec2(vUv.x * uGazeS.w, vUv.y)); float k = smoothstep(-.11, .01, sea); at += vec2((texture2D(uNoise, vUv * vec2(.9, 1.4) + uTide.y * .03).g - .5) * .05, .045) * k * k * uTide.x; }
  vec3 c = pick(at + uShift / uSrcSize);                                        // the camera moves by whole pixels, the rest is here
  c = torn < 0. ? vec3(.50, .47, .39) * (.42 + 1.7 * dot(c, vec3(.33))) : c * torn;
  vec2 d = (vUv - uGazeS.xy) * vec2(uGazeS.w, 1.);
  float r = length(d) / max(uGazeS.z, .02), l = dot(c, vec3(.30, .59, .11));
  vec2 q = vUv * 2. - 1.; float edge = dot(q * vec2(.9, .75), q * vec2(.9, .75));
  c *= 1. - uB.x * smoothstep(.35, 1.9, edge) * .62;                           // vignette
  c *= 1. - smoothstep(1.2, 3.2, r) * uB.x * .30;
  if (uB.w > 0.) c = mix(c, vec3(l) * vec3(.93, .98, 1.04), clamp(uB.w * (.30 + 1.1 * smoothstep(.0, .85, edge)), 0., 1.));      // the colours go first, from the edges in
  if (sea > -.12) c *= 1. - smoothstep(-.009, .004, sea) - .55 * smoothstep(-.12, -.009, sea) * (1. - smoothstep(-.009, .004, sea));
  float hu = uA.y * smoothstep(.02, .80, edge);
  c = mix(c, vec3(l), clamp(max(uA.w, hu * 1.3), 0., 1.)); c *= 1. - hu * .92;
  if (uB.y > 0.) { float k = mix(1.9, .02, sqrt(uB.y)); c = mix(c, vec3(l), uB.y * .7) * (1. - smoothstep(k, k + .30, r)); }
  // the lethal blow: around the wound only (uHit: uv, radius), first nothing is left but what shines, then everything at once; no colour
  if (uA.z > 0.) { float k = 1. - smoothstep(.45, 1., length((vUv - uHit.xy) * vec2(uGazeS.w, 1.)) / uHit.z); if (k > 0.) c = mix(c, uA.z > 1.5 ? vec3(smoothstep(.50, .58, l)) : vec3(.72, .74, .76) * smoothstep(.13, .30, l), .85 * k); }
  if (uPass.x > 0.) c = through(c, r);
  c += (h(floor(vUv * uSrcSize)) - .5) * uB.z * (.35 + l);
  if (uA.x > 0.) { float k = 1.1 - 1.16 * uA.x; c *= 1. - smoothstep(k - .08, k, abs(q.y - .1)); }   // the picture shuts. In the game this is hidden: a stone does it (src/ui/gate.js)
  gl_FragColor = vec4(c, 1.);
}`;

const AIRS = ['leaves', 'mist', 'dark'], GAPE = 0.021;               // heights of the picture: half of what is missing where it is widest
export class Post {
  constructor(stage) {
    this.stage = stage; this.eyelid = 0; this.hurt = 0; this.desat = 0; this.vignette = 1; this.dying = 0; this.grain = 0.035; this.flashN = 0; this.quiet = 0; this.beat = 0; this.lidTo = null; this.wait = null; this.drain = 0; this.tide = 0; this.swell = 0; this.torn = null;      // torn: { x, y, z, ux, uz, len, open, run } of game/works.js
    this.uniforms = { uSrc: { value: null }, uSrcSize: { value: new Vector2(540, 1170) }, uOutSize: { value: new Vector2(1080, 2340) }, uShift: { value: new Vector2() }, uGazeS: { value: new Vector4(0.5, 0.5, 0.3, 0.46) }, uA: { value: new Vector4() }, uB: { value: new Vector4() }, uSeed: { value: 0 }, uPass: { value: new Vector4() }, uAir: { value: new Vector3() }, uNoise: { value: noiseTexture() }, uTide: { value: new Vector3() }, uRip: { value: new Vector4() }, uTorn: { value: new Vector3() }, uHit: { value: new Vector3(0.5, 0.5, 0.1) } };
    this.material = new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: this.uniforms, depthTest: false, depthWrite: false, blending: NoBlending });
    this.scene = new Scene(); this.cam = new OrthographicCamera(-1, 1, 1, -1, 0, 1); const m = new Mesh(new PlaneGeometry(2, 2), this.material); m.frustumCulled = false; this.scene.add(m);
    this.v = new Vector3(); this.size = new Vector2();
  }
  // Two pictures, a thumb's width, and then not again for seven seconds: a screen that flashes hurts some people, and what comes often is no longer an event.
  flash(frames = 2) { if (this.quiet > 0) return; this.quiet = 7; this.flashN = frames; }
  // Two beats of a heart that missed one.
  hit(amount = 0.5) { this.beat = 0.0001; this.beatK = clamp(0.45 + amount * 0.8); }
  // The air of a country (data/biomes.js), k of it. From one to another it changes while nothing else can be seen.
  air(a, k, turn = 0) { const U = this.uniforms, p = U.uPass.value; p.x = clamp(k); if (!a) return; p.y = AIRS.indexOf(a.kind); p.w = turn; U.uAir.value.fromArray(a.color); }
  // Moves the eyelid by itself: await post.lid(1, 0.3)
  lid(to, dur = 0.3) { return new Promise((ok) => { this.lidTo = { from: this.eyelid, to, dur: Math.max(0.01, dur), t: 0, ok }; }); }
  render(renderer, src, dt = 0.016, time = 0, real = Math.max(dt, 1 / 60)) {
    const U = this.uniforms, s = this.stage, w = s?.gaze;
    if (this.lidTo) { const L = this.lidTo; L.t += real; const k = clamp(L.t / L.dur); this.eyelid = L.from + (L.to - L.from) * (L.to > L.from ? k * k * (3 - 2 * k) : 1 - Math.pow(1 - k, 2.2)); if (k >= 1) { this.lidTo = null; L.ok(); } }
    let hurt = this.hurt; this.quiet -= real;
    if (this.beat > 0) { this.beat += real; const b = this.beat, k = Math.exp(-b * 7) + 0.75 * Math.exp(-Math.max(0, b - 0.32) * 6) * (b > 0.32 ? 1 : 0); hurt = Math.max(hurt, k * this.beatK); if (b > 1.4) this.beat = 0; }
    U.uSrc.value = src.isTexture ? src : src.texture; const img = U.uSrc.value.image; if (img?.width) U.uSrcSize.value.set(img.width, img.height);
    const sh = s?.cam?.shift; if (sh) U.uShift.value.set(sh[0], sh[1]);
    const t = renderer.getRenderTarget(); if (t) U.uOutSize.value.set(t.width, t.height); else renderer.getDrawingBufferSize(U.uOutSize.value);
    if (w && s.camera) { this.v.copy(w.pos).project(s.camera); const a = s.camera.aspect || 0.46, hgt = 2 * Math.tan((s.camera.fov * Math.PI) / 360) * s.camera.position.distanceTo(w.pos); U.uGazeS.value.set(this.v.x * 0.5 + 0.5, this.v.y * 0.5 + 0.5, Math.max(0.03, w.light.radius / hgt), a); }
    U.uA.value.set(clamp(this.eyelid), clamp(hurt), this.flashN > 0 ? this.flashN : 0, clamp(this.desat)); U.uB.value.set(this.vignette, clamp(this.dying), this.grain, clamp(this.drain)); U.uTide.value.set(clamp(this.tide), time, this.swell); U.uSeed.value = (Math.floor(time * 24) * 0.137) % 1; U.uPass.value.z = time;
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
