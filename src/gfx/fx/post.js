import { Scene, OrthographicCamera, Mesh, PlaneGeometry, ShaderMaterial, NoBlending, Vector2, Vector3, Vector4 } from 'three';
import { clamp, damp } from '../../core/mathx.js';

// The last pass: from the small painted picture to the screen. Everything the eye itself does lives here.
const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const FRAG = /* glsl */`
uniform sampler2D uSrc; uniform vec2 uSrcSize, uOutSize, uShift; uniform vec4 uWispS;  // uv of the wisp, radius (fraction of the height), aspect
uniform vec4 uA, uB; uniform vec3 uHit; uniform float uSeed;                                      // eyelid, hurt, flash, desat | vignette, dying, grain, void
varying vec2 vUv;
float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + uSeed) * 43758.5453); }
vec3 pick(vec2 uv) {                                                           // sharp bilinear: painted pixels, clean edges
  vec2 t = uv * uSrcSize, s = max(uOutSize / uSrcSize, 1.), f = fract(t) - .5, e = .5 - .5 / s;
  f = (f - clamp(f, -e, e)) * s + .5;
  return texture2D(uSrc, (floor(t) + f) / uSrcSize).rgb;
}
void main() {
  vec3 c = pick(vUv + uShift / uSrcSize);                                       // the camera moves by whole pixels, the rest is here
  vec2 d = (vUv - uWispS.xy) * vec2(uWispS.w, 1.);
  float r = length(d) / max(uWispS.z, .02), l = dot(c, vec3(.30, .59, .11)), own = smoothstep(.010, .022, length(d));   // the wisp is the last thing that keeps a colour
  vec2 q = vUv * 2. - 1.; float edge = dot(q * vec2(.9, .75), q * vec2(.9, .75));
  c *= 1. - uB.x * smoothstep(.35, 1.9, edge) * .62;                           // vignette
  c *= 1. - smoothstep(1.2, 3.2, r) * uB.x * .30;
  float hu = uA.y * smoothstep(.02, .80, edge);
  c = mix(c, vec3(l), clamp(max(uA.w, hu * 1.3), 0., 1.) * own); c *= 1. - hu * .92;
  if (uB.y > 0.) { float k = mix(1.9, .02, sqrt(uB.y)); c = mix(c, vec3(l), uB.y * .7 * own) * (1. - smoothstep(k, k + .30, r)); }
  // the lethal blow: around the wound only (uHit: uv, radius), first nothing is left but what shines, then everything at once; no colour
  if (uA.z > 0.) { float k = 1. - smoothstep(.45, 1., length((vUv - uHit.xy) * vec2(uWispS.w, 1.)) / uHit.z); if (k > 0.) c = mix(c, uA.z > 1.5 ? vec3(smoothstep(.50, .58, l)) : vec3(.72, .74, .76) * smoothstep(.13, .30, l), .85 * k); }
  c += (h(floor(vUv * uSrcSize)) - .5) * uB.z * (.35 + l);
  if (uA.x > 0.) {                                                             // the veil closes: black threads, thicker and thicker from both ends of the picture towards one last line
    float n = 36. * uOutSize.y / uOutSize.x, y = vUv.y * n + .55 * sin(q.x * 2.3 + .8) + .22 * sin(q.x * 6.1 - .5), at = abs((floor(y) + .5) / n * 2. - .94);
    float k = 1.25 - 1.25 * clamp((1.6 * (1. - uA.x) - at) * 2., 0., 1.); c *= smoothstep(k - .25, k, abs(fract(y) - .5) * 2.);
  }
  gl_FragColor = vec4(c, 1.);
}`;

export class Post {
  constructor(stage) {
    this.stage = stage; this.eyelid = 0; this.hurt = 0; this.desat = 0; this.vignette = 1; this.dying = 0; this.grain = 0.035; this.flashN = 0; this.quiet = 0; this.beat = 0; this.lidTo = null; this.wait = null;
    this.uniforms = { uSrc: { value: null }, uSrcSize: { value: new Vector2(540, 1170) }, uOutSize: { value: new Vector2(1080, 2340) }, uShift: { value: new Vector2() }, uWispS: { value: new Vector4(0.5, 0.5, 0.3, 0.46) }, uA: { value: new Vector4() }, uB: { value: new Vector4() }, uSeed: { value: 0 }, uHit: { value: new Vector3(0.5, 0.5, 0.1) } };
    this.material = new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: this.uniforms, depthTest: false, depthWrite: false, blending: NoBlending });
    this.scene = new Scene(); this.cam = new OrthographicCamera(-1, 1, 1, -1, 0, 1); const m = new Mesh(new PlaneGeometry(2, 2), this.material); m.frustumCulled = false; this.scene.add(m);
    this.v = new Vector3(); this.size = new Vector2();
  }
  // Two pictures, a thumb's width, and then not again for seven seconds: a screen that flashes hurts some people, and what comes often is no longer an event.
  flash(frames = 2) { if (this.quiet > 0) return; this.quiet = 7; this.flashN = frames; }
  // Two beats of a heart that missed one.
  hit(amount = 0.5) { this.beat = 0.0001; this.beatK = clamp(0.45 + amount * 0.8); }
  // Moves the eyelid by itself: await post.lid(1, 0.3)
  lid(to, dur = 0.3) { return new Promise((ok) => { this.lidTo = { from: this.eyelid, to, dur: Math.max(0.01, dur), t: 0, ok }; }); }
  render(renderer, src, dt = 0.016, time = 0, real = Math.max(dt, 1 / 60)) {
    const U = this.uniforms, s = this.stage, w = s?.wisp;
    if (this.lidTo) { const L = this.lidTo; L.t += real; const k = clamp(L.t / L.dur); this.eyelid = L.from + (L.to - L.from) * (L.to > L.from ? k * k * (3 - 2 * k) : 1 - Math.pow(1 - k, 2.2)); if (k >= 1) { this.lidTo = null; L.ok(); } }
    let hurt = this.hurt; this.quiet -= real;
    if (this.beat > 0) { this.beat += real; const b = this.beat, k = Math.exp(-b * 7) + 0.75 * Math.exp(-Math.max(0, b - 0.32) * 6) * (b > 0.32 ? 1 : 0); hurt = Math.max(hurt, k * this.beatK); if (b > 1.4) this.beat = 0; }
    U.uSrc.value = src.isTexture ? src : src.texture; const img = U.uSrc.value.image; if (img?.width) U.uSrcSize.value.set(img.width, img.height);
    const sh = s?.cam?.shift; if (sh) U.uShift.value.set(sh[0], sh[1]);
    const t = renderer.getRenderTarget(); if (t) U.uOutSize.value.set(t.width, t.height); else renderer.getDrawingBufferSize(U.uOutSize.value);
    if (w && s.camera) { this.v.copy(w.pos).project(s.camera); const a = s.camera.aspect || 0.46, hgt = 2 * Math.tan((s.camera.fov * Math.PI) / 360) * s.camera.position.distanceTo(w.pos); U.uWispS.value.set(this.v.x * 0.5 + 0.5, this.v.y * 0.5 + 0.5, Math.max(0.03, w.light.radius / hgt), a); }
    U.uA.value.set(clamp(this.eyelid), clamp(hurt), this.flashN > 0 ? this.flashN : 0, clamp(this.desat)); U.uB.value.set(this.vignette, clamp(this.dying), this.grain, 0); U.uSeed.value = (Math.floor(time * 24) * 0.137) % 1;
    if (this.flashN > 0) {
      const at = s?.fx?.struck, p = at && at.t < 0.4 ? at : s?.hero || s?.cam?.target;
      if (p && s.camera) { this.v.set(p.x, at === p ? p.y : (p.y || 0) + 1, p.z).project(s.camera); U.uHit.value.set(this.v.x * 0.5 + 0.5, this.v.y * 0.5 + 0.5, 0.095); }
      this.flashN--;
    }
    const auto = renderer.autoClear; renderer.autoClear = false; renderer.render(this.scene, this.cam); renderer.autoClear = auto;
  }
}
