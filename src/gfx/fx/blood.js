import { WebGLRenderTarget, RGBAFormat, UnsignedByteType, LinearFilter, ClampToEdgeWrapping, NoColorSpace, Scene, OrthographicCamera, Mesh, ShaderMaterial, InstancedBufferGeometry, InstancedBufferAttribute, BufferAttribute, PlaneGeometry, CustomBlending, MaxEquation, ReverseSubtractEquation, OneFactor, DynamicDrawUsage, Vector4, Vector2, Color } from 'three';

// The blood that stays: one texture laid over the whole place, seen from straight above.
// R red, G black, B void: a field whose 0.5 level is the edge of the stain, above it the thickness. A: how wet.
// Stamps are added with MAX, so pools grow and stains overlap without ever saturating.
export const KIND = { red: 0, black: 1, void: 2 };
export const kindOf = (k) => (typeof k === 'number' ? k : KIND[k] ?? 0);
export const SHAPE = { DROP: 0, SPLASH: 1, POOL: 2, STROKE: 3, FOOT: 4, CRACKS: 5, BURST: 6 };
const MAX_STAMPS = 384, LOG = 3000, STRIDE = 12, CELL_M = 0.25, DRY = 70;

const VERT = /* glsl */`
attribute vec2 corner; attribute vec4 sA, sB, sC;
uniform vec4 uRect; uniform float uTexel;
varying vec4 vS, vC; varying vec2 vE, vW, vG;
void main() {
  float id = sB.y; vec2 room = id < .5 ? vec2(1.1) : id < 1.5 ? vec2(2.5, 1.2) : id < 2.5 ? vec2(1.4) : id < 5.5 ? vec2(1.15) : vec2(1.5);
  vec2 l = corner * 2. * (sA.zw * room + uTexel * 2.);
  float s = sin(sB.x), c = cos(sB.x);
  vec2 w = sA.xy + vec2(c * l.x + s * l.y, -s * l.x + c * l.y);
  vS = sB; vC = sC; vE = sA.zw; vW = l; vG = w;
  gl_Position = vec4((w - uRect.xy) * uRect.zw * 2. - 1., 0., 1.);
}`;
const FRAG = /* glsl */`
uniform float uTexel;
varying vec4 vS, vC; varying vec2 vE, vW, vG;   // direction, shape, seed, strength | channel, wetness | half size, place in the stamp, place in the world (metres)
float h1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + 1.), f.x), f.y); }
float seg(vec2 p, vec2 a, vec2 b, float ra, float rb) { vec2 d = b - a; float t = clamp(dot(p - a, d) / max(dot(d, d), 1e-6), 0., 1.); return mix(ra, rb, t) - length(p - a - d * t); }
float join(float a, float b, float k) { float h = max(k - abs(a - b), 0.) / k; return max(a, b) + h * h * k * .25; }   // liquids meet with a round neck
// A tongue of blood: wavy, thinner and thinner, with the drop that made it at its end.
float finger(vec2 m, vec2 o, float a, float len, float w, float s) {
  vec2 u = vec2(sin(a), cos(a)), q = m - o; float t = dot(q, u) / len, x = dot(q, vec2(u.y, -u.x)) + (vn(vec2(t * 3.5 + s, s * 9.)) - .5) * w * 2.6 * t;
  float body = t < 0. || t > 1. ? -1. : w * mix(1., .14, pow(t, .6)) * (.6 + .8 * vn(vec2(t * 8., s * 5.))) - abs(x);
  return max(body, w * (.34 + .35 * h1(s + 4.)) - length(vec2(x, (t - 1.) * len) * vec2(1., .5)));
}
// A drop that came in at an angle: round behind, its tail in front.
float drop(vec2 m, vec2 c, vec2 u, float r, float len) { return seg(m, c, c + u * len, r, r * .18); }
void main() {
  float id = vS.y, sd = vS.z, st = vS.w, d = -1., thick = 1., soft = uTexel * 5.;
  vec2 m = vW;                            // metres from the centre of the stamp, y along its direction. d: signed distance (inside > 0)
  if (id < .5) {
    float w = vE.x, l = vE.y, k = clamp((l - w) / l, 0., 1.);
    d = seg(m, vec2(0., -l + w), vec2(0., l * (.05 + .55 * k)), w * .95, w * (.95 - .75 * k)) + (vn(m / w * 1.7 + sd * 9.) - .5) * w * .35;
    d = max(d, w * (.18 + .25 * h1(sd + 3.)) - length(m - vec2(w * .9 * (h1(sd) - .5), l * .95)));
    thick = .55;
  } else if (id < 1.5) {                  // a throw: a torn blot, a few tongues, then drops further and further apart
    float w = vE.x, l = vE.y; vec2 o = vec2(0., -l * .72);
    float wob = (vn(vG * 8. + sd) - .5) * w * .55 + (vn(vG * 25.) - .5) * w * .22;
    d = w * .44 - length((m - o) * vec2(1., .55)) + wob;
    for (int i = 0; i < 6; i++) {
      float f = float(i), a = ((f + h1(sd + f * 1.7)) / 6. - .5) * 1.7 * min(1., w / l * 1.6);
      d = join(d, finger(m, o + vec2((h1(sd + f * 9.1) - .5) * w * .35, 0.), a, l * (.35 + 1.05 * h1(sd + f * 3.1)), w * (.10 + .13 * h1(sd + f * 5.3)), sd + f * 1.31), w * .10);
    }
    for (int i = 0; i < 18; i++) {
      float f = float(i), t = pow(h1(sd + f * 2.13), .7), a = (h1(sd + f * 4.7) + h1(sd + f * 8.3) - 1.) * 1.6 * min(1., w / l * 1.6), r = w * mix(.21, .08, t) * (.45 + .85 * h1(sd + f * 6.9));
      vec2 u = vec2(sin(a), cos(a)); d = max(d, drop(m, o + u * l * (.30 + 1.45 * t), u, r, r * (1.2 + 5. * t * h1(sd + f * 3.7))));
    }
    thick = .8;
  } else if (id < 2.5) {                  // a pool: it fills the hollows of the ground, which do not move while it grows
    float R = vE.x, hollow = vn(vG * 2.3 + 5.) * .48 + vn(vG * 5.7 + 11.) * .32 + vn(vG * 13.) * .20; vec2 u = m / max(length(m), 1e-4);
    d = R * (.86 + .55 * (vn(u * 1.4 + sd) - .5)) - length(m * vec2(1., 1.15)) - (hollow - .5) * (.80 * R + .06);
    float away = length(m) / (R * 1.3), run = .024 * (1. - away * 1.1) - abs(vn(vG * 3.3 + 40.) - .5) * .30;       // and sends thin arms along them
    d = join(d, min(run, R * 1.3 - length(m)), .03);
    thick = smoothstep(0., .12, d); soft = max(soft, .15);
  } else if (id < 3.5) {                  // something was dragged: a dry brush, long hairs that stop and start again
    float u = m.x / vE.x, a = abs(u), s = sd + m.y;
    float hair = vn(vec2(u * 5. + 20., s * .5)) * .5 + vn(vec2(u * 14. + 50., s * .9 + 7.)) * .5, load = vn(vec2(s * 1.1, 3.)) * .5 + vn(vec2(s * 3.7 + u, 8.)) * .5;
    d = (hair - .47 + (load - .5) * .42 - .42 * a * a * a + (vn(vG * 17.) - .5) * .26 + (st - .75) * .5) * .16;
    d = min(min(d, (1. - a) * vE.x), vE.y - .012 - abs(m.y) + .02); thick = .10 + .5 * smoothstep(.55, .85, hair);
  } else if (id < 4.5) {                  // a sole and a heel
    float k = vE.y / .17; m /= k; vec2 q = m + (vec2(vn(m * 30. + sd), vn(m * 30. + sd + 9.)) - .5) * .020;           // drawn for a man, then made as large as whoever walks there
    d = seg(q, vec2(.004, -.005), vec2(-.006, .088), .040, .050);
    d = max(d, .042 - length((q - vec2(0., -.108)) * vec2(1., .85)));
    d += (vn(m * 38. + sd * 7.) - .5) * .050 * (1.5 - st) - (1. - st) * .020; d *= k;
    thick = .25;
  } else if (id < 5.5) {                  // the ground cracks: a crushed heart, broken rays that fork, a piece of a ring
    float R = vE.x, far = length(m), an0 = atan(m.y, m.x);
    d = min(.09 * R - far + (vn(m * 9. + sd) - .5) * R * .34, (vn(m * 21. + sd) - .42) * .12);
    for (int i = 0; i < 9; i++) {
      float f = float(i), an = f * .698 + h1(sd + f) * .5, len = R * (.45 + .55 * h1(sd + f * 2.3)), side = h1(sd + f * 4.1) > .5 ? 1. : -1.;
      vec2 u = vec2(cos(an), sin(an)); float t = dot(m, u), o = dot(m, vec2(-u.y, u.x));
      o += (vn(vec2(t * 4.5, f * 9. + sd)) - .5) * .26 * smoothstep(0., .5, t) + (vn(vec2(t * 17., f + sd)) - .5) * .06;
      if (t > R * .05 * h1(f + sd) && t < len) d = max(d, (.030 * (1. - t / len) + .009) - abs(o));
      float t2 = t - len * .45; if (t2 > 0. && t2 < len * .4) d = max(d, .016 * (1. - t2 / (len * .4)) + .008 - abs(o - side * t2 * .62));
    }
    d = max(d, .013 - abs(far - R * (.40 + .22 * vn(vec2(an0 * 1.9 + 9., sd)))) - step(.52, vn(vec2(an0 * 2.6 + 30., sd + 4.))));
    thick = .3;
  } else {                                // it burst here: a torn heart, a few tongues, drops all round
    float R = vE.x; d = R * .42 - length(m) + (vn(vG * 8. + sd) - .5) * R * .50 + (vn(vG * 25.) - .5) * R * .20;
    for (int i = 0; i < 5; i++) { float f = float(i); d = join(d, finger(m, vec2(0.), f * 1.2566 + (h1(sd + f * 1.7) - .5) * 1.1, R * (.45 + .60 * h1(sd + f * 3.1)), R * (.05 + .07 * h1(sd + f * 5.3)), sd + f * 1.31), R * .07); }
    for (int i = 0; i < 12; i++) { float f = float(i), a = h1(sd + f * 7.7) * 6.2832, t = h1(sd + f * 2.9), r = R * mix(.14, .06, t) * (.5 + .8 * h1(sd + f * 6.1)); vec2 u = vec2(sin(a), cos(a)); d = max(d, drop(m, u * R * (.45 + .95 * t), u, r, r * (.5 + 2.5 * t))); }
    thick = .9;
  }
  float v = clamp(.5 + d / soft, 0., .7) + step(uTexel, d) * .3 * clamp(d / .10, 0., 1.) * thick;
  gl_FragColor = vec4(vC.rgb * v, v > .42 ? vC.a : 0.);
}`;

export const BLOOD_GLSL = /* glsl */`
#ifndef BLOOD_ON
#define BLOOD_ON
uniform sampler2D uBloodTex; uniform vec4 uBloodRect; uniform vec2 uBloodPx;
float bHash(vec2 p) { return fract(sin(dot(p, vec2(41.7, 289.3))) * 9758.545); }
vec3 bNoise(vec2 p) {                                                                 // value and slope
  vec2 i = floor(p), f = fract(p), u = f * f * (3. - 2. * f), du = 6. * f * (1. - f);
  float a = bHash(i), b = bHash(i + vec2(1., 0.)), c = bHash(i + vec2(0., 1.)), d = bHash(i + 1.);
  return vec3(a + (b - a) * u.x + (c - a) * u.y + (a - b - c + d) * u.x * u.y, du * (vec2(b - a, c - a) + (a - b - c + d) * u.yx));
}
float bField(vec2 uv) { vec4 b = textureLod(uBloodTex, uv, 0.); return max(b.r, max(b.g, b.b)); }
// xz: metres. Changes the surface where blood lies: colour, relief, roughness; spec = how wet it is.
// Call it after the ground has its colour: blood runs in what is painted dark (joints, gaps between blades of grass).
void bloodOn(vec2 xz, inout vec3 albedo, inout vec3 n, inout float rough, inout float spec) {
  vec2 uv = (xz - uBloodRect.xy) * uBloodRect.zw;
  vec4 b = textureLod(uBloodTex, uv, 0.);
  float m = max(b.r, max(b.g, b.b));
  if (m < .30) return;
  vec3 n1 = bNoise(xz * 31.), n2 = bNoise(xz * 12.);
  float lum = dot(albedo, vec3(.35, .5, .15));
  float f = m + (n1.x - .5) * .15 + (n2.x - .5) * .12 + clamp((.08 - lum) * 1.6, -.07, .08), cover = smoothstep(.485, .525, f);
  if (cover < .01) return;
  vec2 fall = m - vec2(bField(uv + vec2(uBloodPx.x * 1.5, 0.)), bField(uv + vec2(0., uBloodPx.y * 1.5)));   // towards the outside of the stain
  float thick = clamp((f - .58) / .36, 0., 1.), wet = clamp(b.a * 1.4 - .4 * (1. - thick), 0., 1.);
  float kb = step(b.r, b.g) * step(b.b, b.g), kv = smoothstep(.49, .51, b.b + f - m), two = smoothstep(.40, .47, thick + (n2.x - .5) * .30);
  // two flat tones, hardly any green in them: under this gaze anything else turns to rust. Dry, they go brown, then black.
  vec3 red = mix(mix(vec3(.060, .0060, .0035), vec3(.028, .0035, .0025), two), mix(vec3(.150, .0010, .0014), vec3(.044, .0004, .0007), two), wet);
  red *= mix(clamp(.45 + lum * 7., .4, 1.3), 1., clamp(.25 + thick * 2., 0., 1.));           // a thin film lets the painting through
  red *= .55 + .45 * smoothstep(.525, .565, f);                                              // it dries from the edge
  albedo = mix(albedo, mix(red, vec3(.0085, .0080, .0095), kb), cover);
#ifdef LIT_GROUND
  gOwn = max(gOwn, cover * .75);
#endif
  n = normalize(mix(n, vec3(-n2.y * .10, 1., -n2.z * .10), cover * clamp(.35 + thick, 0., .95)));
  // Wet: the gaze itself is seen in it, broken by the skin of the liquid, and the edge that faces it keeps a thread of light.
  vec2 e = xz - uGazePos.xz - uView.xz * (uGazePos.y / uView.y) + n1.yz * .022 + n2.yz * .075;
  float seen = (1. - smoothstep(.040, .052, length(e * vec2(1., .55)))) * smoothstep(.10, .30, thick), g = length(fall);
  vec2 az = normalize(normalize(uGazePos - vec3(xz.x, 0., xz.y)).xz + uView.xz);
  float edge = smoothstep(.72, .86, dot(fall, az) / (g + 1e-4)) * smoothstep(.535, .55, f) * (1. - smoothstep(.58, .62, f)) * step(.30, n1.x) * step(.010, g);
  float lump = step(.62, dot(n2.yz, az) * (.6 + .5 * n1.x)) * kb * thick;                    // tar is never flat
  albedo += (vec3(.34, .60, .38) * seen + vec3(.24, .21, .20) * edge + vec3(.030, .030, .034) * lump) * wet * cover * (1. - kv);
  rough = mix(rough, .92, cover); spec *= 1. - cover;
  albedo *= 1. - kv; rough = mix(rough, 1., kv); n = normalize(mix(n, vec3(0., 1., 0.), kv));
}
#endif
`;

const COL = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];

export class Blood {
  constructor(stage) {
    this.stage = stage; this.time = 0; this.n = 0; this.logN = 0; this.logI = 0; this.replay = false; this.dryAcc = 0; this.band = 0; this.lastWet = 1e9;
    this.rect = new Vector4(-9, -30, 1 / 18, 1 / 46); this.texel = 0.023;
    this.uniforms = { uBloodTex: { value: null }, uBloodRect: { value: this.rect }, uBloodPx: { value: new Vector2(1 / 800, 1 / 2000) } };
    this.data = [new Float32Array(MAX_STAMPS * 4), new Float32Array(MAX_STAMPS * 4), new Float32Array(MAX_STAMPS * 4)];
    this.log = new Float32Array(LOG * STRIDE);
    const g = this.geometry = new InstancedBufferGeometry();
    g.setAttribute('corner', new BufferAttribute(new Float32Array([-0.5, -0.5, 0.5, -0.5, 0.5, 0.5, -0.5, 0.5]), 2)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.attrs = ['sA', 'sB', 'sC'].map((k, i) => { const a = new InstancedBufferAttribute(this.data[i], 4); a.setUsage(DynamicDrawUsage); g.setAttribute(k, a); return a; });
    this.material = new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { uRect: { value: this.rect }, uTexel: { value: this.texel } }, depthTest: false, depthWrite: false, transparent: true, blending: CustomBlending, blendEquation: MaxEquation, blendSrc: OneFactor, blendDst: OneFactor });
    this.scene = new Scene(); this.cam = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.stamps = new Mesh(g, this.material); this.stamps.frustumCulled = false; this.scene.add(this.stamps);
    this.dryScene = new Scene();
    const dry = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({ vertexShader: 'void main() { gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'void main() { gl_FragColor = vec4(0., 0., 0., 1.01 / 255.); }', depthTest: false, depthWrite: false, transparent: true, blending: CustomBlending, blendEquation: ReverseSubtractEquation, blendSrc: OneFactor, blendDst: OneFactor }));
    dry.frustumCulled = false; this.dryScene.add(dry);
    this.pools = Array.from({ length: 28 }, () => ({ on: false, x: 0, z: 0, r: 0, dur: 1, t: 0, kind: 0, seed: 0, done: 0 }));
    this.tracks = Array.from({ length: 10 }, () => ({ x: 1e9, z: 1e9, s: 0, t: -1 }));
    this._size(18, 46);
  }
  get texture() { return this.target.texture; }
  _size(w, h) {
    const t = Math.max(0.0225, w / 2048, h / 2048, Math.sqrt((w * h) / 1.75e6)), W = Math.ceil(w / t), H = Math.ceil(h / t);
    if (!this.target || this.target.width !== W || this.target.height !== H) {
      this.target?.dispose();
      this.target = new WebGLRenderTarget(W, H, { format: RGBAFormat, type: UnsignedByteType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false, stencilBuffer: false, generateMipmaps: false, colorSpace: NoColorSpace });
      this.target.texture.wrapS = this.target.texture.wrapT = ClampToEdgeWrapping;
    }
    this.texel = t; this.material.uniforms.uTexel.value = t; this.uniforms.uBloodTex.value = this.target.texture; this.uniforms.uBloodPx.value.set(1 / W, 1 / H);
    this.gw = Math.ceil(w / CELL_M) + 1; this.gh = Math.ceil(h / CELL_M) + 1;
    this.grid = new Float32Array(this.gw * this.gh); this.gridT = new Float32Array(this.gw * this.gh); this.gridK = new Uint8Array(this.gw * this.gh);
  }
  build(zone) {
    const b = zone?.bounds ?? { minX: -9, maxX: 9, minZ: -30, maxZ: 16 }, w = b.maxX - b.minX, h = b.maxZ - b.minZ;
    this._size(w, h); this.rect.set(b.minX, b.minZ, 1 / w, 1 / h); this.w = w; this.h = h; this.clear();
    // what bled here before he came, no longer quite wet
    for (const q of zone?.blood || []) if (q.r) { this.stamp(q.x, q.z, q.r, q.r * 0.85, 0, SHAPE.POOL, q.x * 7.3 + q.z, 1, KIND.red, 0.8); this._wet(q.x, q.z, q.r * 0.6, 0.7, KIND.red); } else this.drag(q.x, q.z, q.x1, q.z1, q.w);
  }
  // The picture was lost (WebGL context): everything is painted again from the list of stamps.
  restore() { this.replay = true; }
  clear() { this.n = 0; this.logN = this.logI = 0; this.replay = true; this.lastWet = 1e9; this.grid?.fill(0); for (const p of this.pools) p.on = false; }

  // Raw stamp: centre, half width, half length, direction (0 = +Z), shape, seed, strength, kind, wetness.
  stamp(x, z, hw, hl, angle, shape, seed, strength, kind, wet = 1, keep = true) {
    const L = this.log;
    if (keep) { const k = this.logI * STRIDE; L[k] = x; L[k + 1] = z; L[k + 2] = hw; L[k + 3] = hl; L[k + 4] = angle; L[k + 5] = shape; L[k + 6] = seed; L[k + 7] = strength; L[k + 8] = kind; L[k + 9] = wet; this.logI = (this.logI + 1) % LOG; this.logN = Math.min(LOG, this.logN + 1); }
    if (this.n >= MAX_STAMPS) { this.replay = true; return; }
    this._put(x, z, hw, hl, angle, shape, seed, strength, kind, wet);
  }
  _put(x, z, hw, hl, angle, shape, seed, strength, kind, wet) {
    const i = this.n++ * 4, [A, B, C] = this.data, c = COL[kind];
    A[i] = x; A[i + 1] = z; A[i + 2] = Math.max(hw, this.texel * 0.9); A[i + 3] = Math.max(hl, this.texel * 0.9);
    B[i] = angle; B[i + 1] = shape; B[i + 2] = seed; B[i + 3] = strength; C[i] = c[0]; C[i + 1] = c[1]; C[i + 2] = c[2]; C[i + 3] = wet;
    if (wet > 0.1) this.lastWet = this.time;
  }
  _wet(x, z, r, amount, kind) {
    const gx0 = Math.max(0, Math.floor((x - r - this.rect.x) / CELL_M)), gx1 = Math.min(this.gw - 1, Math.floor((x + r - this.rect.x) / CELL_M));
    const gz0 = Math.max(0, Math.floor((z - r - this.rect.y) / CELL_M)), gz1 = Math.min(this.gh - 1, Math.floor((z + r - this.rect.y) / CELL_M));
    for (let gz = gz0; gz <= gz1; gz++) for (let gx = gx0; gx <= gx1; gx++) { const i = gz * this.gw + gx, old = this.grid[i] * Math.max(0, 1 - (this.time - this.gridT[i]) / DRY); this.grid[i] = Math.min(1, old + amount); this.gridT[i] = this.time; this.gridK[i] = kind; }
  }

  // size: metres across. stretch: 1 round .. 6 a long throw in the direction of `angle` (yaw: 0 = +Z). kind: 'red' | 'black' | 'void'.
  splat(x, z, size = 0.3, angle = 0, stretch = 1, kind = 'red', wet = 1) {
    const k = kindOf(kind), s = Math.random() * 100, h = size * 0.5;
    if (size < 0.2) this.stamp(x, z, h, h * Math.max(1, stretch), angle, SHAPE.DROP, s, 1, k, wet);
    else if (stretch > 1.3) this.stamp(x + Math.sin(angle) * h * (stretch - 1) * 0.8, z + Math.cos(angle) * h * (stretch - 1) * 0.8, h, h * stretch, angle, SHAPE.SPLASH, s, 1, k, wet);
    else this.stamp(x, z, h, h, angle, SHAPE.BURST, s, 1, k, wet);
    this._wet(x, z, h * 0.7, Math.min(0.9, size * 0.8), k);
  }
  pool(x, z, r = 0.6, dur = 6, kind = 'red') {
    let p = this.pools.find((q) => !q.on); if (!p) { p = this.pools[0]; for (const q of this.pools) if (q.t / q.dur > p.t / p.dur) p = q; this._endPool(p); }
    p.on = true; p.x = x; p.z = z; p.r = r; p.dur = Math.max(0.1, dur); p.t = 0; p.kind = kindOf(kind); p.seed = Math.random() * 100; p.done = 0; return p;
  }
  _endPool(p) { if (p.done > 0) this.stamp(p.x, p.z, p.done, p.done, 0, SHAPE.POOL, p.seed, 1, p.kind, 1); p.on = false; }
  drag(x0, z0, x1, z1, w = 0.3, kind = 'red') {
    const dx = x1 - x0, dz = z1 - z0, l = Math.sqrt(dx * dx + dz * dz); if (l < 0.01) return;
    this.stamp((x0 + x1) / 2, (z0 + z1) / 2, w * 0.5, l * 0.5 + 0.03, Math.atan2(dx, dz), SHAPE.STROKE, this._along(x0, z0, x1, z1, l) + l * 0.5, 0.75, kindOf(kind), 0.9); this._wet((x0 + x1) / 2, (z0 + z1) / 2, w * 0.4, 0.4, kindOf(kind));
  }
  // Metres already dragged by what is here: the hairs of the stroke go on from one stamp to the next.
  _along(x0, z0, x1, z1, l) {
    let t = null, old = this.tracks[0]; for (const q of this.tracks) { if (Math.abs(q.x - x0) + Math.abs(q.z - z0) < 0.04) { t = q; break; } if (q.t < old.t) old = q; }
    if (!t) { t = old; t.s = Math.random() * 40; } const s = t.s; t.s += l; t.x = x1; t.z = z1; t.t = this.time; return s;
  }
  foot(x, z, yaw, amount = 1, kind = this.footKind ?? 0) { if (amount > 0.05) this.stamp(x, z, 0.075, 0.17, yaw, SHAPE.FOOT, Math.random() * 100, Math.min(1, 0.25 + amount * 0.75), kindOf(kind), 0.7 * amount); }
  cracks(x, z, r = 1.2) { this.stamp(x, z, r, r, 0, SHAPE.CRACKS, Math.random() * 100, 0.8, KIND.black, 0); }
  wet(x, z) {
    const gx = Math.floor((x - this.rect.x) / CELL_M), gz = Math.floor((z - this.rect.y) / CELL_M); if (gx < 0 || gz < 0 || gx >= this.gw || gz >= this.gh) return 0;
    const i = gz * this.gw + gx, v = this.grid[i]; if (v <= 0) return 0; this.footKind = this.gridK[i]; return v * Math.max(0, 1 - (this.time - this.gridT[i]) / DRY);
  }
  // Everything a walker needs, called at each footfall: picks blood up, leaves prints that fade in a few steps.
  walk(who, x, z, yaw) { const w = this.wet(x, z); if (w > 0.15 && w > (who.bloodFeet || 0)) { who.bloodFeet = Math.min(1, w * 1.2); who.bloodFeetKind = this.footKind; return; } const a = who.bloodFeet || 0; if (a > 0.08) { this.foot(x, z, yaw, a, who.bloodFeetKind); who.bloodFeet = a * 0.72; } }

  render(dt = 0) {
    const r = this.stage?.renderer; if (!r) return;
    this.time += dt;
    for (const p of this.pools) if (p.on) {
      p.t += dt; const k = Math.min(1, p.t / p.dur), R = p.r * (1 - Math.pow(1 - k, 2.4));
      if (R - p.done > this.texel * 0.6 || k >= 1) { p.done = R; this._put(p.x, p.z, R, R, 0, SHAPE.POOL, p.seed, 1, p.kind, 1); this._wet(p.x, p.z, R * 0.6, 0.1, p.kind); if (k >= 1) this._endPool(p); if (this.n > MAX_STAMPS - 8) break; }
    }
    const drying = this.time - this.lastWet < DRY + 4; this.dryAcc += dt;
    const dry = drying && this.dryAcc > DRY / 255 / 8;
    if (!this.n && !dry && !this.replay) return;
    const old = r.getRenderTarget(), auto = r.autoClear, t = this.target; r.autoClear = false;
    if (this.replay) {
      this.replay = false; t.scissorTest = false; r.setRenderTarget(t); r.getClearColor(_c); const ca = r.getClearAlpha(); r.setClearColor(0, 0); r.clear(true, false, false); r.setClearColor(_c, ca);
      const start = (this.logI - this.logN + LOG) % LOG; this.n = 0;
      for (let j = 0; j < this.logN; j++) { const q = ((start + j) % LOG) * STRIDE, L = this.log; if (this.n >= MAX_STAMPS) this._flush(r, t); this._put(L[q], L[q + 1], L[q + 2], L[q + 3], L[q + 4], L[q + 5], L[q + 6], L[q + 7], L[q + 8], L[q + 9]); }
      for (const p of this.pools) if (p.on && p.done > 0) this._put(p.x, p.z, p.done, p.done, 0, SHAPE.POOL, p.seed, 1, p.kind, 1);
    }
    if (dry) { this.dryAcc -= DRY / 255 / 8; if (this.dryAcc > 1) this.dryAcc = 0; const h = Math.ceil(t.height / 8); t.scissorTest = true; t.scissor.set(0, this.band * h, t.width, h); r.setRenderTarget(t); r.render(this.dryScene, this.cam); t.scissorTest = false; t.scissor.set(0, 0, t.width, t.height); this.band = (this.band + 1) % 8; }
    if (this.n) this._flush(r, t);
    r.setRenderTarget(old); r.autoClear = auto;
  }
  _flush(r, t) { this.geometry.instanceCount = this.n; for (const a of this.attrs) a.needsUpdate = true; r.setRenderTarget(t); r.render(this.scene, this.cam); this.n = 0; }
  dispose() { this.target.dispose(); this.geometry.dispose(); this.material.dispose(); }
}
const _c = new Color();
