import { grid, image } from './press.js';

// Light, printed dot by dot. The rest of the interface is laid on paper once and stays there; this never stops moving, so the graphics card does it.
//   lady(s)   the Lady of the title. Her veils float, she gives off a little light, and she can go away in it until nothing is left but white.
//             A wood is round her, as far as that light goes: a great trunk beside her, others behind, and some leaves in front of her
// One canvas for the whole visit: the white she leaves goes out behind the first words (tale.js).
//   air.fit(vw, vh)  air.load(base)

const HEAD = /* glsl */`#version 300 es
precision highp float;
uniform vec2 uSize; uniform float uT; uniform sampler2D uFlow; out vec4 o;
const float SCREEN[16] = float[16](0., 8., 2., 10., 12., 4., 14., 6., 3., 11., 1., 9., 15., 7., 13., 5.);
const vec3 INK[6] = vec3[6](vec3(12., 12., 13.) / 255., vec3(28., 44., 46.) / 255., vec3(74., 100., 98.) / 255., vec3(140., 158., 148.) / 255., vec3(206., 206., 190.) / 255., vec3(246., 244., 232.) / 255.);
vec2 turn(vec2 p) { return texture(uFlow, p).rg * 2. - 1.; }                  // which way the air goes round
float mist(vec2 p) { return texture(uFlow, p).b; }
float dice(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void ink(vec2 p, float v) { float t = clamp(v, 0., 1.) * 5., f = floor(t); ivec2 c = ivec2(p) & 3; f += step((SCREEN[c.y * 4 + c.x] + .5) / 16., t - f); o = vec4(INK[int(min(f, 5.))], 1.); }
float curls(vec2 q) { vec2 a = q; for (int i = 0; i < 4; i++) a -= (turn(a * .9) + turn(a * 2.3 + .4) * .4) * .055; return mist(a * 1.4) * .72 + mist(a * 3.7 + .2) * .28; }
float smoke(vec2 q) { return smoothstep(.17, .56, mist(q * vec2(.8, 1.3) + vec2(uT * .007, uT * .012)) * mist(q * vec2(1.9, 2.7) + vec2(.4 - uT * .011, uT * .021))); }
`;

// Distances are in heights of the picture, from her heart. The wind comes from the left.
// The leaves are cut out of one sheet (tools/ui_wood.py): four cells, what they show above and their shapes under it, and her own shape on the right.
const LADY = /* glsl */`
uniform sampler2D uPic, uMap, uWood, uOver; uniform vec3 uFit, uTouch;       // where her heart is and how tall the picture is, in dots | a finger: where, how much
uniform float uDeep;                                                         // how much of the wood there is
uniform vec4 uHer; uniform float uWhite, uWide, uDim;          // how much of her is gone, what she gives off, how high the light has come on her, her breath | the white | width of the picture for a height of one | all of it, on its way out
const vec2 HEART = vec2(.475, .400), FACE = vec2(.468, .285), MOUTH = vec2(.4647, .3165), WIND = vec2(.80, -.42);
vec2 at(vec2 q) { return HEART + vec2(q.x / uWide, q.y); }
const vec2 SHEET = vec2(1213., 1200.), CELL = vec2(400., 300.);
// Something that grows between her and whoever looks at her. n: its cell. at: what holds it. by: by which point of its cell. wide: its cell. a: how it is turned. m: -1, the other way round. soft: how much the wind bends it
vec2 leaf(vec2 q, float n, vec2 at, vec2 by, float wide, float a, float m, float soft) {
  vec2 r = q - at; float far = length(r) / wide, blow = sin(uT * .71 + n * 2.1) * .6 + sin(uT * 1.27 + n * 4.3 + far * 2.5) * .4; a += soft * far * (blow + .5) * (1. + 2.6 * uHer.x);
  float c = cos(a), s = sin(a); r = vec2((c * r.x + s * r.y) * m, c * r.y - s * r.x) / wide + by * vec2(1., .75); r += vec2(sin(r.y * 31. + uT * 2.9 + n), sin(r.x * 27. - uT * 2.3)) * .0032 * far * soft * 20.;
  if (r.x < .004 || r.x > .996 || r.y < .004 || r.y > .746) return vec2(0.); vec2 w = (vec2(mod(n, 2.), floor(n / 2.)) * CELL + r * CELL.x) / SHEET; float l = max(0., log2(CELL.x / (wide * uFit.z)));
  return vec2(textureLod(uOver, w, l).r, textureLod(uOver, w + vec2(0., .5), l).r);
}
float threads(vec2 q) { q = vec2(dot(q, vec2(.885, -.465)), dot(q, vec2(.465, .885))) + turn(q * 1.3 + .2) * .05; return mist(q * vec2(.9, 3.6) + .1) * .62 + mist(q * vec2(2.3, 9.7) + .6) * .38; }   // drawn out along the wind
void main() {
  vec2 p = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y), q = (p - uFit.xy) / uFit.z, u = at(q); vec3 m = texture(uMap, u).rgb; float t = uT, gone = uHer.x, light = uHer.y, R = length(q) + 1e-4;
  // long waves run along the cloth, from her to its ends; small ones run faster on their back. It never blows twice the same
  float gust = .78 + .30 * sin(t * .37) * sin(t * .23 + 1.3) + .16 * sin(t * .83 + .6), run = m.b * 8.; vec2 k = q - uTouch.xy; float near = exp(-dot(k, k) * 70.) * uTouch.z;
  vec2 d = vec2(.0060 * cos(run - t * 1.55 + q.y * 5.), .0172 * sin(run - t * 1.55 + q.y * 6.)) + vec2(.10, 1.) * .0034 * sin(m.b * 21. - t * 3.1 - q.y * 11.) + turn(q * .9 + vec2(-.05, .02) * t) * .0062;
  vec2 s = q + d * m.r * gust * (1. + 1.2 * gone) - k * near * .26 * m.r;
  // she goes with the wind: the ends of the cloth first, her face and her heart last
  float face = length((u - FACE) * vec2(uWide, 1.)), o = clamp(m.b * .55 + length((u - (FACE + HEART) * .5) * vec2(uWide, 1.)) * 1.15, 0., 1.), g = clamp((gone * 1.72 - (1. - o) * .80 - threads(q) * .34) / .62, 0., 1.);
  float trail = 0.; if (g > 0.) { float a = g * g * .050; for (int i = 0; i < 8; i++) { s -= (turn(s * 1.15 + vec2(-t * .02, t * .015)) * .80 + turn(s * 3.1 + .4) * .30 + WIND * .8) * a; trail += textureLod(uPic, at(s), g * 1.4).r * .125; } }
  vec2 w = at(s); float v = mix(textureLod(uPic, w, g * 1.4).r, trail, smoothstep(0., .5, g) * .85), lit = smoothstep(-.10, .12, u.y - mix(1.08, -.14, uHer.z) + (mist(q * 1.3 + .6) - .5) * .18);
  k = (w - MOUTH) * vec2(uWide, 1.); v = max(0., v + exp(-dot(k * vec2(1., 1.5), k) * 4600.) * uHer.w * .085);                        // the cloth over her lips. Never under nothing: a power of less than nothing is not a number, and it made a black disc round her head each time she breathed out
  // what she gives off. Nothing of it stays round her head
  float close = exp(-R * 3.4), bloom = textureLod(uPic, at(q + d * m.r), 4.5).r * .45 + textureLod(uPic, u, 6.).r * .9; bloom *= mix(smoothstep(.10, .30, face), 1., m.g);
  v = pow(v, 1. + 1.1 * min(gone * 1.2, 1.) * smoothstep(.05, .17, face)) * (1. + light * .22 * close) + light * bloom * .24 * (1. - .75 * g) + near * .10; v *= mix(.09, 1., lit);
  if (g > 0.) v *= mix(1., smoothstep(g * 1.05 - .30, g * 1.05 + .12, threads(s)), smoothstep(.02, .30, g)) * (1. + .30 * g);
  // where the picture ends and the screen goes on, the cloth ends in the air
  v *= mix(1., smoothstep(.985, .74, u.x + mist(q * vec2(1.6, 2.4) + vec2(-t * .03, 0.)) * .16), smoothstep(.96, 1.04, at((uSize - uFit.xy) / uFit.z).x)) * step(0., u.x);
  float down = p.y / uSize.y, side = (uSize.x - uFit.x) / uFit.z, open = smoothstep(.09, .24, abs(q.x)), hush = 1. - .94 * smoothstep(.735, .885, down);      // the word at the bottom has the dark for itself
  if (uDeep > 0.) {
    // the wood. It has no other light than hers, and it is behind her: where she thins out, it comes back
    vec2 b = at(q * .965 + vec2(-.012, .012) + vec2(sin(t * .13), cos(t * .097)) * .0045); float lamp = exp(-max(0., length((q - vec2(0., .06)) * vec2(1., .6)) - .10) * 3.4), bark = textureLod(uWood, vec2(1. - abs(1. - abs(b.x)), b.y), max(0., log2(1440. / uFit.z))).r;
    float shape = w.x > 0. && w.x < 1. && w.y < 1. ? textureLod(uOver, (vec2(808., 0.) + w * vec2(405., 720.)) / SHEET, 0.).r * (1. - smoothstep(.05, .62, g)) : 0.;
    v = v * hush + bark * uDeep * (1. - .94 * smoothstep(-.03, .12, abs(b.x - .5) - .5)) * (.15 + (.23 + .72 * light) * lamp) * mix(.42, 1., smoothstep(.02, .22, down)) * mix(hush, 1., open * .42) * (1. - shape);
    // and the leaves in front of her: she is behind them, so they are nearly black
    float e = min(side, .33), dark = .16 + (.20 + .75 * light) * lamp; vec2 k0 = q + vec2(sin(t * .13), cos(t * .097)) * .006;
    vec2 l = leaf(k0, 1., vec2(e + .035, .295), vec2(1., .10), .33, -.03, 1., .050); v = mix(v, l.x * dark, l.y * uDeep);
    l = leaf(k0, 2., vec2(-e + .053, .52), vec2(.42, .98), .40, -.12, 1., .030); v = mix(v, l.x * dark, l.y * uDeep);
    l = leaf(k0, 0., vec2(e + .16, .355), vec2(.0, .06), .36, .04, -1., .045); v = mix(v, l.x * dark * .85, l.y * uDeep);
    l = leaf(k0, 3., vec2(e - .01, .60), vec2(.60, .98), .32, .06, 1., .022); v = mix(v, l.x * dark * .75, l.y * uDeep);
  } else v *= hush;
  v += smoke(q + vec2(-t * .010, 0.)) * .17 * smoothstep(.06, .50, q.y);
  for (int j = 0; j < 2; j++) {                                              // dust, in the light and in the wind
    float c = 52. + 18. * float(j), z = float(j) * 7.; vec2 b = p + vec2(sin(t * .22 + z) * 9. - t * (9. + 5. * float(j)), t * (3. + 2. * float(j))), id = floor(b / c), f = b - id * c - (vec2(dice(id + z), dice(id + z + 31.)) * .8 + .1) * c;
    if (max(abs(f.x), abs(f.y)) < .5) v += (.20 + .75 * close) * smoothstep(.1, .9, sin(t * (.4 + dice(id) * .5) + dice(id + 5.) * 40.));
  }
  if (uWhite > 0.) v = mix(v, 1.05, smoothstep(-.36, .18, uWhite * 2.3 - .60 - R * 1.1 - (curls(q * 1.25 + vec2(0., t * .05)) - .5) * .62));
  ink(p, v * uDim);
}`;

const N = 256;
// Air that turns on itself and never piles up (red, green), and mist (blue). It can be laid next to itself without a seam.
function flow() {
  const cloud = (octaves, seed) => {
    const o = new Float32Array(N * N), dice = (x, y, n) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed + n, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
    for (const [n, k] of octaves) {
      const t = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) t[y * n + x] = dice(x, y, n); const s = (f) => f * f * f * (f * (f * 6 - 15) + 10);
      for (let y = 0, i = 0; y < N; y++) { const v = (y / N) * n, y0 = Math.floor(v), sy = s(v - y0), a = y0 * n, b = ((y0 + 1) % n) * n; for (let x = 0; x < N; x++, i++) { const h = (x / N) * n, x0 = Math.floor(h), x1 = (x0 + 1) % n, sx = s(h - x0), p = t[a + x0] + (t[a + x1] - t[a + x0]) * sx, q = t[b + x0] + (t[b + x1] - t[b + x0]) * sx; o[i] += k * (p + (q - p) * sy); } }
    }
    return o;
  };
  const a = cloud([[2, 0.5], [4, 0.24], [8, 0.10], [16, 0.03]], 51), b = cloud([[4, 0.5], [9, 0.28], [19, 0.15], [41, 0.07]], 52), px = new Uint8Array(N * N * 4), X = new Float32Array(N * N), Y = new Float32Array(N * N); let sum = 0, lo = 9, hi = -9;
  for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) { X[i] = a[((y + 1) % N) * N + x] - a[((y + N - 1) % N) * N + x]; Y[i] = a[y * N + ((x + N - 1) % N)] - a[y * N + ((x + 1) % N)]; sum += X[i] ** 2 + Y[i] ** 2; if (b[i] < lo) lo = b[i]; if (b[i] > hi) hi = b[i]; }
  const k = 0.55 / Math.sqrt(sum / (N * N)); for (let i = 0; i < N * N; i++) { px[i * 4] = 127.5 + 127.5 * Math.max(-1, Math.min(1, X[i] * k)); px[i * 4 + 1] = 127.5 + 127.5 * Math.max(-1, Math.min(1, Y[i] * k)); px[i * 4 + 2] = ((b[i] - lo) / (hi - lo)) * 255; px[i * 4 + 3] = 255; }
  return px;
}

export class Vapour {
  constructor() {
    const c = (this.canvas = document.createElement('canvas')); c.className = 'dots'; c.setAttribute('aria-hidden', 'true'); c.style.cssText = 'position:absolute;left:0;top:0'; this.w = this.h = 1; this.kept = new Map();
    this.gl = c.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false });                     // without it there is no night either: the words alone will do
    c.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.on = false; }); c.addEventListener('webglcontextrestored', () => this.make()); this.make();
  }
  // Everything the card has to be told, again if it forgot.
  make() {
    const { gl } = this; this.on = false; if (!gl || gl.isContextLost()) return;
    const part = (kind, text) => { const s = gl.createShader(kind); gl.shaderSource(s, text); gl.compileShader(s); return s; }, face = '#version 300 es\nin vec2 a; void main() { gl_Position = vec4(a, 0., 1.); }';
    const p = gl.createProgram(); gl.attachShader(p, part(gl.VERTEX_SHADER, face)); gl.attachShader(p, part(gl.FRAGMENT_SHADER, HEAD + LADY)); gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { for (const s of gl.getAttachedShaders(p)) console.warn('[vapour]', gl.getShaderInfoLog(s)); return; }
    const at = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) { const { name } = gl.getActiveUniform(p, i); at[name] = gl.getUniformLocation(p, name); } this.herself = { p, at };
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, Float32Array.of(-1, -1, 3, -1, -1, 3), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); this.maps = {}; this.on = true;
    this.keep('uFlow', (this.air ||= flow()), { w: N, h: N, as: gl.RGBA8, of: gl.RGBA, wrap: true }); for (const [name, a] of this.kept) if (name !== 'uFlow') this.keep(name, ...a);
  }
  keep(name, what, o = {}) {
    this.kept.set(name, [what, o]); const { gl } = this; if (!this.on) return; const { w, h, as = gl.R8, of = gl.RED, wrap = false } = o, T = gl.TEXTURE_2D; gl.bindTexture(T, (this.maps[name] ||= gl.createTexture()));
    if (w) gl.texImage2D(T, 0, as, w, h, 0, of, gl.UNSIGNED_BYTE, what); else gl.texImage2D(T, 0, as, of, gl.UNSIGNED_BYTE, what);
    gl.generateMipmap(T); gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(T, gl.TEXTURE_MAG_FILTER, gl.LINEAR); for (const s of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(T, s, wrap ? gl.REPEAT : gl.CLAMP_TO_EDGE);
  }
  forget(...names) { for (const n of names) { this.kept.delete(n); if (this.on && this.maps[n]) { this.gl.deleteTexture(this.maps[n]); delete this.maps[n]; } } }

  // Finer than the rest of the interface: about one dot for one css px, always a whole number of pixels of the screen.
  fit(vw, vh) {
    const k = Math.max(1, Math.round(grid.dpr)); this.dot = k / grid.dpr; this.w = Math.ceil(vw / this.dot); this.h = Math.ceil(vh / this.dot);
    const { canvas: c, w, h } = this; if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } c.style.width = w * this.dot + 'px'; c.style.height = h * this.dot + 'px'; return this;
  }
  // She comes as soon as she is there. The wood follows: `deep` says so.
  async load(base) {
    const get = (...l) => Promise.all(l.map((n) => image(`${base}ui/${n}.webp`))), [a, b] = await get('title', 'title_map'); if (!a || !b) return false; this.wide = a.width / a.height; const { gl } = this; if (!gl) return false; this.keep('uPic', a); this.keep('uMap', b, { as: gl.RGB8, of: gl.RGB });
    get('title_wood', 'title_over').then(([c, d]) => { if (!c || !d || !this.kept.has('uPic')) return; this.keep('uWood', c); this.keep('uOver', d); this.deep = true; }); return this.on;
  }
  leave() { this.deep = false; this.forget('uPic', 'uMap', 'uWood', 'uOver'); }

  draw(which, set) {
    const { gl } = this; if (!this.on || gl.isContextLost()) return; gl.viewport(0, 0, this.w, this.h); gl.useProgram(which.p); let n = 0;
    for (const [name, at] of Object.entries(which.at)) { const map = this.maps[name], v = set[name]; if (map) { gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, map); gl.uniform1i(at, n++); } else if (typeof v === 'number') gl.uniform1f(at, v); else if (v) gl[`uniform${v.length}f`](at, ...v); }
    gl.activeTexture(gl.TEXTURE0); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  // tall: heights of the screen.  y: where her heart is on it.  touch: [x, y, k], in css px.
  // deep: how far into the wood one sees.
  lady({ t, gone = 0, light = 0.3, rise = 1, breath = 0, white = 0, dim = 1, tall = 1, y = 0.4, touch = null, deep = 0 }) {
    const H = this.h * tall, x0 = this.w / 2, y0 = this.h * y; this.draw(this.herself, { uSize: [this.w, this.h], uT: t, uFit: [x0, y0, H], uTouch: touch ? [(touch[0] / this.dot - x0) / H, (touch[1] / this.dot - y0) / H, touch[2]] : [0, 0, 0], uHer: [gone, light, rise, breath], uWhite: white, uDim: dim, uDeep: this.deep ? deep : 0, uWide: this.wide || 0.5625 });
  }
}
