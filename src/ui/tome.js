import { grid, image } from './press.js';

// The body of the grimoire (book.js): the open book with its thickness of old skin, and a page that bends while it turns.
//
//   const t = tomeOf(w, h)            where everything is in an open book of this size, in css px:   { w, h, k, x, y, W, H }    x, y, W, H: the page
//   await opened(ui, t)               a canvas: the open book, the page empty (tools/ui_tome.py)
//   quill(name, size)                 'shut' or 'back', drawn with a pen
//   const b = new Bend(ui)            what bends. b.takes(leaf, paper, t, at) makes a picture of the page as it is now; b.pose(k): 0 it lies there, 1 it has gone over to the left; b.lies() it is not there any more
//                                     b.on is false on a phone that cannot draw it: the pages change at once
const BOX = { w: 1100, h: 1886, x: 40, y: 47, right: 959, bottom: 1744, top: 230, low: 1470 };          // the picture: its size, the page in it, and between which lines it can get longer
export function tomeOf(w, h) { const k = w / BOX.w; return { w, h, k, x: BOX.x * k, y: BOX.y * k, W: (BOX.right - BOX.x) * k, H: h - (BOX.y + BOX.h - BOX.bottom) * k }; }
const make = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }, sharp = () => Math.min(2, grid.dpr);

export async function opened(ui, t) {
  const img = await image(`${ui.base}ui/book/open.webp`), q = sharp(), c = make(t.w * q, t.h * q), g = c.getContext('2d', { willReadFrequently: true }); if (!img) { g.fillStyle = '#8f8a7a'; g.fillRect(0, 0, c.width, c.height); return c; }
  const s = c.width / BOX.w, up = BOX.top * s, low = (BOX.h - BOX.low) * s; g.imageSmoothingQuality = 'high';
  g.drawImage(img, 0, BOX.top, BOX.w, BOX.low - BOX.top, 0, up, c.width, c.height - up - low); g.drawImage(img, 0, 0, BOX.w, BOX.top, 0, 0, c.width, up + 0.5); g.drawImage(img, 0, BOX.low, BOX.w, BOX.h - BOX.low, 0, c.height - low - 0.5, c.width, low + 0.5); return c;
}

// ---- what is drawn with a pen
const PEN = { shut: [[[6, 5], [13, 13], [20, 21]], [[20.5, 5.5], [13, 12.5], [5.5, 20.5]]], back: [[[22, 13], [13, 12.4], [4, 13]], [[10, 6.5], [6.5, 10.5], [3.6, 13], [6.8, 15.6], [10.4, 19.4]]] };
export function quill(name, size = 27) {
  const q = Math.max(2, sharp()), c = make(size * q, size * q), g = c.getContext('2d'), s = (size * q) / 26; c.style.cssText = `width:${size}px;height:${size}px;pointer-events:none`; c.setAttribute('aria-hidden', 'true'); g.fillStyle = '#15181a'; g.globalAlpha = 0.86;
  for (const [n, line] of PEN[name].entries()) for (let i = 0, last = line.length - 1; i < last; i++) for (let u = 0; u < 1; u += 0.012) {
    const p = (j) => line[Math.min(last, Math.max(0, j))], [a, b, d, e] = [p(i - 1), p(i), p(i + 1), p(i + 2)], at = (m) => 0.5 * (2 * b[m] + (d[m] - a[m]) * u + (2 * a[m] - 5 * b[m] + 4 * d[m] - e[m]) * u * u + (3 * b[m] - a[m] - 3 * d[m] + e[m]) * u ** 3), far = (i + u) / last;
    const w = 0.42 + 0.72 * Math.sin(Math.PI * Math.min(1, far * 1.15 + 0.12)) ** 0.7 + 0.13 * Math.sin(far * 31 + n * 2); g.beginPath(); g.ellipse(at(0) * s, at(1) * s, w * s, w * 0.72 * s, -0.7, 0, 7); g.fill();
  }
  return c;
}

// ---- a page as it is on the screen, made into one picture: what is painted on it, its lines, its words
const RING = /(rgba?\([^)]+\)) 0px 0px 0px ([\d.]+)px/g, seen = (c) => c && c !== 'transparent' && !/, 0\)$/.test(c);
function drawn(leaf, g, q, k) {
  const R = leaf.getBoundingClientRect(), rel = (r) => [(r.left - R.left) / k, (r.top - R.top) / k, r.width / k, r.height / k];
  const goes = (el, alpha) => {
    const s = getComputedStyle(el); if (s.visibility === 'hidden' || s.display === 'none') return; const a = alpha * s.opacity; if (a < 0.02) return; const [x, y, w, h] = rel(el.getBoundingClientRect()); g.globalAlpha = a;
    if (el !== leaf) {
      for (const [, colour, far] of [...s.boxShadow.matchAll(RING)].reverse()) { g.fillStyle = colour; g.fillRect(x - far, y - far, w + 2 * far, h + 2 * far); }
      if (seen(s.backgroundColor)) { g.fillStyle = s.backgroundColor; g.fillRect(x, y, w, h); }
      if (s.backgroundImage.startsWith('radial')) { const f = g.createRadialGradient(x + w / 2, y + h / 2, 0, x + w / 2, y + h / 2, Math.min(w, h) / 2); f.addColorStop(0, '#1c2826'); f.addColorStop(1, '#0b0e0e'); g.fillStyle = f; g.fillRect(x, y, w, h); } else if (s.backgroundImage.startsWith('repeating')) { g.fillStyle = '#4a4d44'; for (let i = 0; i < w - 1; i += 6) g.fillRect(x + i, y, 1.5, h); }
      if (parseFloat(s.borderBottomWidth) && seen(s.borderBottomColor)) { g.fillStyle = s.borderBottomColor; g.fillRect(x, y + h - 1, w, 1); }
    }
    if (el.tagName === 'CANVAS' || el.tagName === 'IMG') {
      const W = el.naturalWidth || el.width, H = el.naturalHeight || el.height; if (!W || !H || !w) return; g.imageSmoothingEnabled = !el.classList.contains('dots'); if (s.objectFit === 'cover') { const f = Math.max(w / W, h / H); g.drawImage(el, (W - w / f) / 2, (H - h / f) / 2, w / f, h / f, x, y, w, h); } else g.drawImage(el, x, y, w, h); return;
    }
    const clips = s.overflow === 'hidden' && el !== leaf; if (clips) { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); }
    for (const n of el.childNodes) {
      if (n.nodeType === 1) { goes(n, a); g.globalAlpha = a; continue; } if (n.nodeType !== 3 || !n.data.trim()) continue;
      // One line after the other: where the next one begins is where a word goes down.
      const r = document.createRange(), says = (from, to) => { r.setStart(n, from); r.setEnd(n, to); const [X, Y, , T] = rel(r.getBoundingClientRect()), text = n.data.slice(from, to).trimEnd(), m = g.measureText(text); g.fillText(text, X, Y + (T - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 + m.fontBoundingBoxAscent); };
      g.font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`; g.fillStyle = s.color; let from = 0, last = null; for (const w_ of n.data.matchAll(/[\u3000-\u30ff\u3400-\u9fff\uff00-\uffef]|[^\s\u3000-\u30ff\u3400-\u9fff\uff00-\uffef]+/g)) { r.setStart(n, w_.index); r.setEnd(n, w_.index + 1); const top = r.getBoundingClientRect().top; if (last !== null && top > last + 4) { says(from, w_.index); from = w_.index; } last = top; } says(from, n.data.length);
    }
    if (clips) g.restore();
  };
  g.setTransform(q, 0, 0, q, 0, 0); g.textBaseline = 'alphabetic'; goes(leaf, 1);
}

// ---- the page that bends. A sheet held along the fold lies on a cone; the cone gets narrow, turns round the fold, and opens again on the other side: its lower corner goes first, and the rest follows.
const VERT = `attribute vec2 p; uniform vec2 size, at, view; uniform float cone, apex, turn, far, flat_; varying vec2 uv; varying vec3 n; varying float high;
vec3 bend(vec2 q) { float y = q.y - apex, R = length(vec2(q.x, y)), s = sin(cone), r = R * s, b = asin(clamp(q.x / R, -1., 1.)) / s; vec3 v = vec3(r * sin(b), R + apex - r * (1. - cos(b)) * s, r * (1. - cos(b)) * cos(cone)); return vec3(v.x * cos(turn) - v.z * sin(turn), v.y, v.x * sin(turn) + v.z * cos(turn)); }
void main() { vec2 q = p * size; vec3 v = bend(q), a = bend(q + vec2(1., 0.)) - v, b = bend(q + vec2(0., 1.)) - v; n = normalize(cross(a, b)); uv = p; high = v.z / size.x;
  if (flat_ > 0.) v = vec3(v.x + v.z * flat_ * .55, v.y - v.z * flat_ * .22, 0.); float k = far / (far - v.z); vec2 c = vec2(size.x * .5, size.y * .5), s = at + vec2(c.x + (v.x - c.x) * k, size.y - c.y - (v.y - c.y) * k);
  gl_Position = vec4(s.x / view.x * 2. - 1., 1. - s.y / view.y * 2., flat_ > 0. ? .9 : -v.z / far * .5, 1.); }`;
const FRAG = `precision highp float; uniform sampler2D page, skin; uniform float flat_, dim; varying vec2 uv; varying vec3 n; varying float high;
void main() { vec4 s = texture2D(skin, uv); if (s.a < .5) discard; if (flat_ > 0.) { gl_FragColor = vec4(0., 0., 0., .105 * dim * (1. - .8 * clamp(high, 0., 1.))); return; }
  vec3 N = normalize(n), L = normalize(vec3(-.42, .34, .84)); bool front = gl_FrontFacing; float l = dot(front ? N : -N, L) / L.z; l = front ? l : .35 + .65 * l; vec3 c = front ? texture2D(page, uv).rgb : s.rgb * (.86 - .10 * texture2D(page, uv).r);
  gl_FragColor = vec4(c * clamp(.40 + .60 * l, .2, 1.12), 1.); }`;
const NX = 44, NY = 60, SHADES = [0.55, 0.8, 1.05, 1.3, 1.6];
export class Bend {
  constructor(ui) {
    this.ui = ui; const c = (this.canvas = make(1, 1)); c.className = 'bend5'; c.setAttribute('aria-hidden', 'true'); this.on = false; let g = null; try { g = c.getContext('webgl', { alpha: true, antialias: true, depth: true, premultipliedAlpha: true }); } catch { /* the pages change at once */ } if (!g) return; this.g = g;
    const prog = g.createProgram(); for (const [k, src] of [[g.VERTEX_SHADER, VERT], [g.FRAGMENT_SHADER, FRAG]]) { const s = g.createShader(k); g.shaderSource(s, src); g.compileShader(s); g.attachShader(prog, s); } g.linkProgram(prog); if (!g.getProgramParameter(prog, g.LINK_STATUS)) { console.warn('[tome]', g.getProgramInfoLog(prog)); return; } g.useProgram(prog);
    const p = new Float32Array((NX + 1) * (NY + 1) * 2), idx = new Uint16Array(NX * NY * 6); for (let y = 0, i = 0; y <= NY; y++) for (let x = 0; x <= NX; x++) { p[i++] = x / NX; p[i++] = y / NY; } for (let y = 0, i = 0; y < NY; y++) for (let x = 0; x < NX; x++) { const a = y * (NX + 1) + x, b = a + NX + 1; idx.set([a, a + 1, b, a + 1, b + 1, b], i); i += 6; }
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, p, g.STATIC_DRAW); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ELEMENT_ARRAY_BUFFER, idx, g.STATIC_DRAW); this.many = idx.length; const at = g.getAttribLocation(prog, 'p'); g.enableVertexAttribArray(at); g.vertexAttribPointer(at, 2, g.FLOAT, false, 0, 0);
    this.u = Object.fromEntries(['size', 'at', 'view', 'cone', 'apex', 'turn', 'far', 'flat_', 'dim', 'page', 'skin'].map((n) => [n, g.getUniformLocation(prog, n)])); g.uniform1i(this.u.page, 0); g.uniform1i(this.u.skin, 1); this.tex = [0, 1].map(() => g.createTexture()); g.enable(g.DEPTH_TEST); g.depthFunc(g.LESS); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); g.clearColor(0, 0, 0, 0); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, true); this.on = true;
    c.addEventListener('webglcontextlost', () => { this.on = false; });
  }
  tells(n, c) { const { g } = this; g.activeTexture(g.TEXTURE0 + n); g.bindTexture(g.TEXTURE_2D, this.tex[n]); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, c); for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v); }
  // open: the canvas of the whole book. at: where the book is on the screen.
  fits(open, t, at, vw, vh) {
    this.t = t; this.at = at; if (!this.on) return; const q = sharp(), { g, canvas: c } = this; c.width = Math.round(vw * q); c.height = Math.round(vh * q); c.style.width = `${vw}px`; c.style.height = `${vh}px`; this.vw = vw; this.vh = vh; g.viewport(0, 0, c.width, c.height);
    // the skin, with an edge that nobody has cut straight
    const s = (this.skin = make(t.W * q, t.H * q)), k = s.getContext('2d'), rough = (v) => 1.1 + 0.9 * Math.sin(v * 0.031) * Math.sin(v * 0.0173 + 2) + 0.5 * Math.sin(v * 0.21); k.beginPath(); k.moveTo(0, q); for (let x = 0; x < s.width; x += 3) k.lineTo(x, rough(x) * q * 0.5); for (let y = 0; y < s.height; y += 3) k.lineTo(s.width - rough(y + 400) * q, y); for (let x = s.width - 2; x > 0; x -= 3) k.lineTo(x, s.height - rough(x + 900) * q * 0.7); k.lineTo(0, s.height); k.clip(); k.drawImage(open, t.x * q, t.y * q, s.width, s.height, 0, 0, s.width, s.height); this.tells(1, s); this.page = make(s.width, s.height);
  }
  takes(leaf) { if (!this.on) return; const g = this.page.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.drawImage(this.skin, 0, 0); drawn(leaf, g, sharp(), leaf.getBoundingClientRect().width / leaf.offsetWidth || 1); this.tells(0, this.page); }
  pose(k) {
    if (!this.on) return; const { g, u, t, at } = this, s = Math.sin(Math.PI * Math.min(1, k * 1.04)) ** 0.62; this.canvas.style.visibility = 'visible'; g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT); if (k >= 1) return;
    g.uniform2f(u.size, t.W, t.H); g.uniform2f(u.at, at.x + t.x, at.y + t.y); g.uniform2f(u.view, this.vw, this.vh); g.uniform1f(u.far, t.W * 4.2); g.uniform1f(u.cone, ((90 - 71 * s) * Math.PI) / 180); g.uniform1f(u.apex, -t.H * (1.5 - 1.28 * s)); g.uniform1f(u.turn, Math.PI * k ** 1.75); g.uniform1f(u.dim, Math.max(0, 1 - k * 1.15));
    for (const f of SHADES) { g.uniform1f(u.flat_, f); g.drawElements(g.TRIANGLES, this.many, g.UNSIGNED_SHORT, 0); g.clear(g.DEPTH_BUFFER_BIT); } g.uniform1f(u.flat_, 0); g.drawElements(g.TRIANGLES, this.many, g.UNSIGNED_SHORT, 0);
  }
  lies() { this.canvas.style.visibility = 'hidden'; }
  ends() { this.on = false; this.g?.getExtension('WEBGL_lose_context')?.loseContext(); this.canvas.remove(); }
}
