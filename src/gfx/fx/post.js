import { Scene, OrthographicCamera, Mesh, PlaneGeometry, ShaderMaterial, NoBlending, Vector2, Vector3, Vector4 } from 'three';
import { clamp, damp } from '../../core/mathx.js';

// The last pass: from the small painted picture to the screen. Everything the eye itself does lives here.
const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const FRAG = /* glsl */`
uniform sampler2D uSrc; uniform vec2 uSrcSize, uOutSize, uShift; uniform vec4 uWispS;  // uv of the wisp, radius (fraction of the height), aspect
uniform vec4 uA, uB; uniform float uSeed;                                      // eyelid, hurt, flash, desat | vignette, dying, grain, void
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
  // the lethal blow: first nothing is left but what shines, then everything at once; no colour, and never a white screen in the dark
  if (uA.z > 0.) c = mix(c, uA.z > 1.5 ? vec3(smoothstep(.50, .58, l)) : vec3(.86, .88, .90) * smoothstep(.13, .30, l), .95);
  c += (h(floor(vUv * uSrcSize)) - .5) * uB.z * (.35 + l);
  if (uA.x > 0.) {
    float x = q.x, m = 1.16 * (1. - uA.x), y = q.y + .06;
    float up = m * (1. - .24 * x * x) - .02, lo = -m * (1. - .16 * x * x) - .02 * uA.x;
    float s = min(up - y, y - lo);
    c *= smoothstep(-.004, .02, s) * mix(1., smoothstep(0., .5, s), .8 * min(1., uA.x * 2.));
    c += vec3(.05, .055, .06) * (1. - smoothstep(.0, .012, abs(s - .006))) * step(0., s) * (1. - smoothstep(.4, 1., uA.x)) * (.5 + .5 * h(vec2(floor(x * 90.), 1.)));
  }
  gl_FragColor = vec4(c, 1.);
}`;

export class Post {
  constructor(stage) {
    this.stage = stage; this.eyelid = 0; this.hurt = 0; this.desat = 0; this.vignette = 1; this.dying = 0; this.grain = 0.035; this.flashN = 0; this.beat = 0; this.lidTo = null; this.wait = null;
    this.uniforms = { uSrc: { value: null }, uSrcSize: { value: new Vector2(540, 1170) }, uOutSize: { value: new Vector2(1080, 2340) }, uShift: { value: new Vector2() }, uWispS: { value: new Vector4(0.5, 0.5, 0.3, 0.46) }, uA: { value: new Vector4() }, uB: { value: new Vector4() }, uSeed: { value: 0 } };
    this.material = new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: this.uniforms, depthTest: false, depthWrite: false, blending: NoBlending });
    this.scene = new Scene(); this.cam = new OrthographicCamera(-1, 1, 1, -1, 0, 1); const m = new Mesh(new PlaneGeometry(2, 2), this.material); m.frustumCulled = false; this.scene.add(m);
    this.v = new Vector3(); this.size = new Vector2();
  }
  flash(frames = 2) { this.flashN = frames; }
  // Two beats of a heart that missed one.
  hit(amount = 0.5) { this.beat = 0.0001; this.beatK = clamp(0.45 + amount * 0.8); }
  // Moves the eyelid by itself: await post.lid(1, 0.3)
  lid(to, dur = 0.3) { return new Promise((ok) => { this.lidTo = { from: this.eyelid, to, dur: Math.max(0.01, dur), t: 0, ok }; }); }
  render(renderer, src, dt = 0.016, time = 0, real = Math.max(dt, 1 / 60)) {
    const U = this.uniforms, s = this.stage, w = s?.wisp;
    if (this.lidTo) { const L = this.lidTo; L.t += real; const k = clamp(L.t / L.dur); this.eyelid = L.from + (L.to - L.from) * (L.to > L.from ? k * k * (3 - 2 * k) : 1 - Math.pow(1 - k, 2.2)); if (k >= 1) { this.lidTo = null; L.ok(); } }
    let hurt = this.hurt;
    if (this.beat > 0) { this.beat += real; const b = this.beat, k = Math.exp(-b * 7) + 0.75 * Math.exp(-Math.max(0, b - 0.32) * 6) * (b > 0.32 ? 1 : 0); hurt = Math.max(hurt, k * this.beatK); if (b > 1.4) this.beat = 0; }
    U.uSrc.value = src.isTexture ? src : src.texture; const img = U.uSrc.value.image; if (img?.width) U.uSrcSize.value.set(img.width, img.height);
    const sh = s?.cam?.shift; if (sh) U.uShift.value.set(sh[0], sh[1]);
    const t = renderer.getRenderTarget(); if (t) U.uOutSize.value.set(t.width, t.height); else renderer.getDrawingBufferSize(U.uOutSize.value);
    if (w && s.camera) { this.v.copy(w.pos).project(s.camera); const a = s.camera.aspect || 0.46, hgt = 2 * Math.tan((s.camera.fov * Math.PI) / 360) * s.camera.position.distanceTo(w.pos); U.uWispS.value.set(this.v.x * 0.5 + 0.5, this.v.y * 0.5 + 0.5, Math.max(0.03, w.light.radius / hgt), a); }
    U.uA.value.set(clamp(this.eyelid), clamp(hurt), this.flashN > 0 ? this.flashN : 0, clamp(this.desat)); U.uB.value.set(this.vignette, clamp(this.dying), this.grain, 0); U.uSeed.value = (Math.floor(time * 24) * 0.137) % 1;
    if (this.flashN > 0) this.flashN--;
    const auto = renderer.autoClear; renderer.autoClear = false; renderer.render(this.scene, this.cam); renderer.autoClear = auto;
  }
}
