import { Sheet, grid, image, noise, hash, level, COLD } from './press.js';
import { Word } from './word.js';
import { LAND } from '../data/land.js';

// What happened, told again at the beginning of every life. A village under the sky, what came over the sky, what went through the village, who was left in it.
// And from the first picture to the last, somebody in white on the road, whom none of it touches. One touch on the glass and it is over.

const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const along = (l, t) => { let i = 1; while (i < l.length - 1 && l[i][0] < t) i++; const [t0, a] = l[i - 1], [t1, b] = l[i]; return a + (b - a) * smooth(t0, t1, t); };

// ---- in seconds
const SAY = [[0.45, 'veil', 4.7], [6.9, 'left', 2.6], [10.3, 'light', 3]];                   // when, what, how long it stays
const GOES = 3.2, SWAP = [3, 3.8], END = 13.4;                                              // when it goes by; when the film gives way to what is left, from there; when the eyes shut
const VEIL = [[0.3, -0.2], [2.3, 0.36], [3.2, 0.44], [4.6, 0.63], [9.1, 0.69], [10.5, 1]];   // how much of the sky it has taken
const DUST = [[0.15, 0], [1.1, 0.3], [2.3, 0.44], [3.2, 0.78], [3.8, 0.76], [5, 0.3], [6.4, 0.12]];
const COMES = [[10.1, 0], [12.7, 1]], HAND = [12.3, 12.95];                                  // she comes; then there is only her hand
const LEAVE = 0.24;                                                                         // when the thumb has had enough

// ---- in metres, from where one looks
const EYES = 2, WIND = 52, LADY = { x: 1.02, z: 24, tall: 1.86 };
const BLACK = 0xff0d0c0c, WALK = [0, 0, 384, 700], PALM = [0, 700, 384, 480];

// A square of cloth, or of smoke, that can be laid next to itself without a seam, and the same seen from further and further.
// threads: how many of them across, along, and how much they count.
const N = 256;
function weave(threads, seed, fold = false) {
  const o = new Float32Array(N * N); let lo = 9, hi = -9;
  for (const [cx, cy, w] of threads) for (let y = 0, i = 0; y < N; y++) {
    const v = (y / N) * cy, y0 = Math.floor(v), fy = v - y0, sy = fy * fy * (3 - 2 * fy), y1 = (y0 + 1) % cy;
    for (let x = 0; x < N; x++, i++) {
      const u = (x / N) * cx, x0 = Math.floor(u), fx = u - x0, sx = fx * fx * (3 - 2 * fx), x1 = (x0 + 1) % cx, s = seed + cx;
      const a = hash(x0, y0, s), b = hash(x1, y0, s), c = hash(x0, y1, s), d = hash(x1, y1, s); o[i] += w * (a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy);
    }
  }
  for (const v of o) { if (v < lo) lo = v; if (v > hi) hi = v; } for (let i = 0; i < o.length; i++) { const v = (o[i] - lo) / (hi - lo); o[i] = fold ? (1 - Math.abs(v * 2 - 1)) ** 1.4 : v; }
  const all = [o]; for (let n = N >> 1; n >= 16; n >>= 1) { const p = all[all.length - 1], q = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * 4 * n + x * 2; q[y * n + x] = (p[i] + p[i + 1] + p[i + 2 * n] + p[i + 2 * n + 1]) / 4; } all.push(q); }
  return all;
}
let made = null; const stuffs = () => (made ||= { folds: weave([[3, 5, 0.6], [7, 12, 0.27], [17, 27, 0.13]], 31, true), smoke: weave([[3, 4, 0.5], [7, 9, 0.28], [16, 19, 0.15], [37, 41, 0.07]], 32), hem: weave([[4, 3, 0.5], [11, 5, 0.32], [29, 9, 0.18]], 33)[0], rags: weave([[31, 2, 0.6], [83, 3, 0.4]], 34)[0] });

export const pictures = (base) => Promise.all([image(`${base}ui/land.webp`), image(`${base}ui/lady.webp`)]);

export async function tale(ui) {
  const { clock, texts, audio } = ui, T = texts.PROLOGUE, el = ui.open('tale', 'black'), calm = ui.still;
  let over = null, age = 0; const done = new Promise((ok) => { over = ok; }); el.onclose = () => over();
  const hit = document.createElement('button'); hit.type = 'button'; hit.setAttribute('aria-label', texts.UI.skip); hit.style.cssText = 'position:absolute;inset:0'; el.append(hit);
  const word = new Word(texts.UI.skip, { face: 'small', size: 25, seed: 6, worn: 0.35, tone: 176 }); word.el.style.cssText = 'position:absolute;right:calc(24px + var(--r));bottom:calc(20px + var(--b));pointer-events:none'; el.append(word.el);
  const heard = []; let left = 0; const leave = () => { if (left) return; left = 1e-6; ui.whisper(null); for (const s of heard) s?.stop?.(0.25); };
  ui.tap(hit, leave, { fast: true, after: 0.35, sound: 'ui_tick' }); el.keys = { ok: leave, no: leave };

  // The pictures are asked for long before. If they are still on their way, the words go on without them.
  let land = null, white = null; const wait = pictures(ui.base).then(([a, b]) => { land = a; white = b; }).catch(() => {}); await Promise.race([Promise.all([wait, ui.letters]), clock.wait(1.6)]); if (ui.screen !== el) return;

  const flip = Math.random() < 0.5, { folds, smoke, hem, rags } = stuffs(), sheet = new Sheet(8, 8), pad = document.createElement('canvas'), pen = pad.getContext('2d', { willReadFrequently: true }), bit = document.createElement('canvas'), ink = bit.getContext('2d', { willReadFrequently: true });
  el.prepend(sheet.canvas); sheet.canvas.style.position = 'absolute'; sheet.canvas.style.left = '50%'; sheet.canvas.style.transform = 'translateX(-50%)'; sheet.canvas.style.top = 0;
  let W, H, side, yh, s, lh, top, film, rest, base, tone, xc, lamps, birds, shown = -1, moment = -1; const F = () => LAND.focal * s;
  const lay = () => {
    W = Math.ceil(Math.min(ui.vw, ui.vh * 0.76) / grid.dot); side = W * grid.dot < ui.vw - 1 ? 30 : 0; H = Math.ceil(ui.vh / grid.dot); sheet.resize(W, H); yh = Math.round(H * (H / W > 1.4 ? 0.575 : 0.62)); xc = W / 2; s = W / LAND.w;                   // a wide window shows a tall picture, in the dark
    lh = Math.round(LAND.h * s); top = Math.round(yh - LAND.horizon * s); film = [new Uint8Array(W * lh), new Uint8Array(W * lh)]; rest = [new Uint8Array(W * lh), new Uint8Array(W * lh)]; tone = new Float32Array(W * H); base = new Float32Array((W + 64) * yh); shown = moment = -1; pad.width = W; pad.height = lh;
    // the evening, before anything came: paler and paler towards the north, clouds that are smaller there
    for (let y = 0, i = 0; y < yh; y++) { const d = Math.max(0.012, (yh - y) / yh), D = 1 / d, far = Math.exp(-(D - 1) / 8), l = 62 + 172 * Math.exp(-((d / 0.4) ** 2)); for (let x = 0; x < W + 64; x++, i++) { const X = ((x - 32 - xc) / W) * D, c = noise(X * 2.1 + 40, D * 1.5, 5) * 0.62 + noise(X * 6 + 9, D * 3.7, 9) * 0.38; base[i] = l * (1 + (c - 0.5) * 1.15 * far); } }
    const R = (k, a, b, q) => a + (b - a) * hash(k, q, 71), at = (x) => xc + (flip ? -1 : 1) * (x - LAND.w / 2) * s;
    lamps = LAND.lamps.map(([x, y, z], k) => ({ x: Math.round(at(x)), y: Math.round(top + y * s), out: 1.1 + 1.7 * (1 - (z - 37) / 34) * R(k, 0.6, 1, 1) + R(k, 0, 0.4, 2), big: z < 47 })).filter((l) => l.x > 1 && l.x < W - 2);
    birds = Array.from({ length: 19 }, (_, k) => { const tree = k % 3 === 0; return { t: R(k, 2.05, 2.75, 3), x: at(tree ? R(k, 262, 312, 4) : R(k, 92, 112, 4)), y: top + (tree ? R(k, 60, 130, 5) : R(k, 90, 140, 5)) * s, vx: R(k, -34, 34, 6) + (tree ? 14 : -12), vy: R(k, 24, 62, 7), f: R(k, 6, 9, 8), p: R(k, 0, 6, 9) }; });
  };
  lay(); el.refit = lay;

  // One picture of the film, or the place when it has gone, in dots: its tones, and how much of the sky it hides.
  const cell = (i, out) => {
    const { w, h, cols } = LAND, sx = (i % cols) * w, sy = Math.floor(i / cols) * h; pen.imageSmoothingEnabled = Math.abs(s - 1) > 0.002; pen.imageSmoothingQuality = 'medium';
    pen.clearRect(0, 0, W, lh); pen.save(); if (flip) { pen.translate(W, 0); pen.scale(-1, 1); } pen.drawImage(land, sx, sy, w, h, 0, 0, W, lh); if (i === LAND.still) who(s); pen.restore();
    const d = pen.getImageData(0, 0, W, lh).data, [a, b] = out; for (let k = 0, q = 0; k < a.length; k++, q += 4) { a[k] = (d[q + 1] * d[q + 3]) / 255; b[k] = d[q + 3]; }
  };
  const who = (k) => { for (const [x, y, w, h, y0, per] of LAND.who) pen.clearRect(x * k, y * k, w * k, h * k), pen.drawImage(land, (moment % per) * w, y0 + Math.floor(moment / per) * h, w, h, x * k, y * k, w * k, h * k); };

  // Her, h dots tall; or her hand.
  const figure = ([sx, sy, sw, sh], h) => { const w = Math.max(2, Math.round((sw / sh) * h)); h = Math.max(2, Math.round(h)); if (bit.width < w || bit.height < h) { bit.width = w; bit.height = h; } ink.clearRect(0, 0, w, h); ink.imageSmoothingQuality = 'high'; ink.drawImage(white, sx, sy, sw, sh, 0, 0, w, h); return { d: ink.getImageData(0, 0, w, h).data, w, h }; };

  // ---- what is heard
  const stuff = (kind, o) => heard.push(audio?.stuff?.(kind, o)), cue = [
    [0, () => { audio?.loop?.('amb_ruins', { gain: 0.55, fade: 1.6 }); }],
    [2.1, () => { stuff('caw', { dur: 0.6, gain: 0.3, x: flip ? 3 : -3, z: 9 }); stuff('wings', { dur: 1.1, gain: 0.3, z: 8 }); }], [2.55, () => { stuff('caw', { dur: 0.4, gain: 0.26, x: 2, z: 10 }); stuff('wings', { dur: 1.3, gain: 0.3, x: -2, z: 7 }); }],
    [GOES - 0.55, () => stuff('gale', { dur: 5, gain: 1 })], [GOES, () => { ui.buzz([30, 30, 70, 40, 40]); audio?.stone?.('thud', { dur: 0.08, gain: 1 }); stuff('snap', { dur: 0.3, gain: 0.5, x: -2, z: 4 }); }],
    [GOES + 0.35, () => stuff('crack', { dur: 0.5, gain: 0.5, x: 3, z: 6 })], [GOES + 0.75, () => stuff('snap', { dur: 0.4, gain: 0.55, x: 3, z: 7 })], [GOES + 1.05, () => { stuff('earth', { dur: 1.2, gain: 0.6, x: -3, z: 9 }); ui.buzz(26); }],
    [GOES + 1.5, () => stuff('bell', { dur: 4, gain: 0.62, x: -1.5, z: 9 })], [GOES + 1.7, () => { stuff('earth', { dur: 1.6, gain: 0.7, z: 10 }); audio?.stone?.('grind', { dur: 1.2, gain: 0.35, rate: 0.6 }); }], [GOES + 2.5, () => { audio?.stone?.('crumbs', { dur: 1.2, gain: 0.5 }); ui.buzz([20, 50, 14]); }],
    [9.6, () => audio?.loop?.('amb_ruins', { gain: 0.05, fade: 1.2 })], [10.2, () => heard.push(audio?.play?.('light_in', { gain: 0.42, rate: 0.8 }))], [11.4, () => stuff('cloth', { dur: 0.8, gain: 0.14 })], [12.3, () => stuff('cloth', { dur: 0.6, gain: 0.24 })],
  ];

  // ---- one picture
  const shift = new Int16Array(4096), paint = (t) => {
    const f = along(VEIL, t), go = t - GOES, fall = 1 - smooth(9.4, 10.7, t), amb = 232 * (1 - clamp(f)) ** 0.24, px = sheet.px, near = along(COMES, t), leaves = left ? 1 - clamp(left / LEAVE) : 1, come = smooth(0, 0.7, t) * 1.45;
    const gain = Math.min(leaves, 1 - smooth(END - 0.34, END, t));
    // which picture of the film
    let mix = 0; if (land) {
      let i = 0; while (i < LAND.n - 1 && LAND.times[i + 1] <= go) i++;
      mix = smooth(SWAP[0], SWAP[1], go); if (mix < 1 && i !== shown) { shown = i; cell(i, film); }
      if (mix > 0) { const m = clamp(Math.floor((go - SWAP[0]) * LAND.rate), 0, LAND.moments - 1); if (m !== moment) { moment = m; cell(LAND.still, rest); } }
    }
    // ---- the sky and the country under it
    const front = 1 - f, slide = Math.min(63, t * 1.7), wide = N * 1.15, soft = 0.03 + 0.1 * front, flow = t * 0.42 + 0.9 * smooth(3, 4.6, t), Df = 1 / Math.max(0.02, front), beat = N * (Math.floor(t * 9) & 255), slow = N * (Math.floor(t * 5 + 90) & 255), wave = go < -0.1 ? 1e9 : yh + (EYES * F()) / (6 + (go + 0.1) * WIND);
    for (let y = 0; y < H; y++) {
      let i = y * W; const ly = y - top, inside = ly >= 0 && ly < lh; if (y >= yh && !inside) { tone.fill(0, i, i + W); continue; }
      if (y < yh) {
        const d = Math.max(0.012, (yh - y) / yh), D = 1 / d, m = Math.min(4, Math.max(0, Math.floor(Math.log2(D * 0.8)))), n = N >> m, mask = n - 1, P = folds[m], v = Math.floor(((D - flow) * 74) / (1 << m)) + 65536, row = (v & mask) * n, next = ((v + 1) & mask) * n, b0 = y * (W + 64) + Math.round(slide), light = ((0.12 + 0.88 * Math.exp(-Math.max(0, d - front) * 2.6)) * smooth(0, 0.22, front)) / (1 + (D / 7) ** 2), k = (D * wide) / W / (1 << m), k1 = (Df * 150) / W, k2 = (Math.sqrt(Df) * 210) / W, lowest = front * 0.44 - 0.004;
        for (let x = 0; x < W; x++, i++) {
          let q = base[b0 + x];
          if (d > lowest) { // under the cloth. Its hem is torn, and thin enough there to let the evening through
            const X = x - xc, e = hem[slow + ((X * k1 + 65536) & 255)], r = rags[beat + ((X * k2 + 65600) & 255)], edge = front * (0.78 + 0.5 * e - 0.62 * Math.max(0, r - 0.52)), a = (d - edge) / soft;
            if (a > 0) { const c = (X * k + 65536) & mask, p = P[row + c], sheen = P[next + c] - p, tr = Math.exp(-a * (0.5 + 1.9 * p + a * 0.35)); q = q * tr + Math.max(0, sheen) * 1500 * light * (1 - tr); }
          }
          tone[i] = q;
        }
      } else tone.fill(amb, i, i + W);
      if (inside && land) { i = y * W; let j = ly * W; const m = 1 - mix; const low = 1 - smooth(lh - 26 * s, lh - 2, ly); for (let x = 0; x < W; x++, i++, j++) { const g = film[0][j] * m + rest[0][j] * mix, a = film[1][j] * m + rest[1][j] * mix; tone[i] = ((g * amb + tone[i] * (255 - a)) / 255) * low; } }
      else if (y >= yh) tone.fill(0, y * W, y * W + W);
    }
    // what it raises
    const cover = go > 0.1 ? along(DUST, go) : 0; if (cover > 0.01 && land) {
      const S = smoke[0], up = 26 + 92 * smooth(0.6, 4, go), y0 = Math.max(0, Math.round(yh - up * 1.9 * s)), y1 = Math.min(H, top + lh), pale = amb * 0.74, thin = 1 - 0.45 * smooth(4, 6.5, go);
      for (let y = y0; y < y1; y++) {
        const g = y < yh ? Math.exp(-(((yh - y) / (up * s)) ** 2)) : Math.exp(-(((y - yh) / (54 * s)) ** 2)), pass = y > yh && go < 1.6 ? smooth(-2, 9, y - wave) : 1, a0 = cover * g * pass; if (a0 < 0.03) continue;
        const r1 = ((Math.floor(y * 1.5 + go * 17) & 255) << 8), r2 = ((Math.floor(y * 3.1 + go * 31) & 255) << 8), o1 = Math.floor(go * 9), o2 = Math.floor(-go * 14) + 5000; let i = y * W;
        for (let x = 0; x < W; x++, i++) { const v = S[r1 + ((x + o1) & 255)] * 0.66 + S[r2 + (((x * 2.2) | 0) + o2 & 255)] * 0.34, a = clamp((v + a0 * 1.2 - 0.86) * 2.6) * thin * (0.3 + 0.7 * g); if (a > 0) tone[i] += (pale * (0.66 + 0.5 * v) - tone[i]) * a; }
      }
    }
    // the windows, one after the other
    if (go < 0) for (const l of lamps) if (t < l.out && hash((t * 11) | 0, l.x, 3) > 0.07) { const i = l.y * W + l.x, a = t > l.out - 0.12 ? 0.5 : 1; tone[i] = 255 * a; if (l.big) { tone[i + 1] = 235 * a; tone[i - W] = 200 * a; } }
    // those who know before the others
    for (const b of birds) { const u = t - b.t; if (u < 0 || u > 3.4) continue; const x = Math.round(b.x + b.vx * u + 3 * Math.sin(u * 3 + b.p)), y = Math.round(b.y - b.vy * u + 7 * u * u), w = Math.sin(u * b.f * 6.28 + b.p); if (x < 3 || y < 3 || x > W - 4 || y > H - 4) continue; const i = y * W + x, r = u > 0.9 ? 2 : 1, dy = w > 0.3 ? -1 : w < -0.4 ? 1 : 0; tone[i] = 0; tone[i - 1] *= 0.2; for (let k = 1; k <= r; k++) { const o = (dy * (k > 1 ? 2 : 1)) * W; tone[i + k + 1 + o] = 0; tone[i - k - 1 + o] = 0; tone[i + k + o] *= 0.15; } }
    // ---- what goes through all this moves it, and nothing else shows where it is
    let jx = 0, jy = 0; shift.fill(0, 0, H); if (!calm && go > -0.1 && go < 3.6) {
      const hard = 6.5 * Math.exp(-Math.max(0, go + 0.1) * 3.6) + 1.1 * smooth(1.2, 1.7, go) * (1 - smooth(2.6, 3.5, go)), n = (t * 31) | 0; jx = Math.round((hash(n, 1, 5) - 0.5) * 2 * hard); jy = Math.round((hash(n, 2, 5) - 0.5) * 1.5 * hard);
      if (go < 2.4) { const dist = 6 + (go + 0.1) * WIND, high = yh - (15 * F()) / dist, w = 2.5 + 0.13 * (wave - yh), push = 1.6 + 0.2 * (wave - yh); for (let y = Math.max(0, Math.floor(high)); y < Math.min(H, wave + w * 3); y++) { const q = (y - wave) / w, a = q > -1 ? Math.exp(-q * q) : 0.5 * smooth(0, 0.35, (y - high) / (wave - high)); shift[y] = Math.round(a * push * (0.62 * Math.sin(y * 0.15 - t * 41) + 0.5 * Math.sin(y * 0.067 + t * 23 + 1) + 0.24 * Math.sin(y * 0.41 + t * 57))); } }
    }
    // ---- her. She was there before, she is there after
    let fig = null, fx = 0, fy = 0, hx = 0, hy = 0, hr = 1, hk = 0, palm = null, pk = 0, py = 0; if (white) {
      const far = (LADY.tall * F()) / LADY.z, big = H * 0.86, h = far * (big / far) ** (near ** 1.35), p = clamp((h - far) / (big - far)), sway = near > 0 ? Math.sin(t * 5.2) * h * 0.008 : 0, foot = yh + (EYES * F()) / LADY.z, x = xc + (flip ? -1 : 1) * ((LADY.x * F()) / LADY.z) * (1 - p) + sway;
      fig = figure(WALK, h); fx = Math.round(x - fig.w / 2); fy = Math.round(foot + (H * 0.99 - foot) * p - fig.h + Math.abs(Math.sin(t * 2.6)) * h * 0.006 * near); hx = x; hy = fy + fig.h * 0.42; hr = 14 + h * 0.62; hk = 0.34 + 0.66 * smooth(9.2, 10.8, t); pk = smooth(HAND[0], HAND[1], t);
      if (pk > 0) { palm = figure(PALM, Math.min(H * 0.72, W * 1.2)); py = Math.round(-palm.h * 0.3 * (1 - smooth(HAND[0], END, t)) + H * 0.02); }
    }
    const dim = 1 - 0.93 * smooth(HAND[0] - 0.25, HAND[0] + 0.3, t), S = smoke[0], px0 = palm ? Math.round((W - palm.w) / 2) : 0, wind = t * 2.1;
    for (let y = 0; y < H; y++) {
      const sy = clamp(y + jy, 0, H - 1), o = sy * W, dx = shift[y] + jx, g = y - fy, inside = fig && g >= 0 && g < fig.h, sag = inside ? Math.round(Math.sin(g / (fig.h * 0.09 + 4) - wind) * fig.h * 0.012 * (g / fig.h) ** 2) : 0, vy = (y - hy) / hr, lit = hk > 0 && vy * vy < 5, ly = y - top, ground = land && ly >= 0 && ly < lh, foot_ = 1 - 0.94 * smooth(H * 0.7, H * 0.8, y) * smooth(10.6, 11.4, t), q = y - py, over_ = palm && q >= 0 && q < palm.h; let i = y * W;
      for (let x = 0; x < W; x++, i++) {
        let v = tone[o + clamp(x + dx, 0, W - 1)];
        if (come < 1.45) v *= clamp((come - S[((y & 255) << 8) + (x & 255)]) / 0.42);
        if (lit) { const vx = (x - hx) / hr, r = vx * vx + vy * vy; if (r < 5) { const a = Math.exp(-r * 1.9) * hk; v += a * (30 + (ground ? (rest[0][ly * W + x] || film[0][ly * W + x]) * 0.85 * fall + 34 * (1 - fall) : 12)); } }
        if (inside) { const u = x - fx + sag; if (u >= 0 && u < fig.w) { const c = fig.d[(g * fig.w + u) * 4] * 1.12; if (c > v) v = c; } }
        if (dim < 1) v *= dim; v *= foot_;
        if (palm) { const keep = 1 - clamp((pk * 1.4 - S[((y & 255) << 8) + (x & 255)] * 0.9) * 2.5); if (over_) { const u = x - px0; if (u >= 0 && u < palm.w) { const c = palm.d[(q * palm.w + u) * 4] * 1.12 * (1 - keep); if (c > v) v = c; } } }
        if (side) { const e = Math.min(x, W - 1 - x); if (e < side) v *= smooth(0, side, e); }
        v *= gain; px[i] = COLD[level(x, y, v > 255 ? 255 : v < 0 ? 0 : v | 0)] || BLACK;
      }
    }
    sheet.put();
  };

  let acc = 1, i = 0, said = 0;
  clock.add((dt) => {
    if (ui.screen !== el) return false; age += dt; if (left) left += dt;
    if (!left) { while (i < cue.length && cue[i][0] <= age) { try { cue[i][1](); } catch (e) { console.warn(e); } i++; } while (said < SAY.length && SAY[said][0] <= age) { const [, key, dur] = SAY[said++]; if (T?.[key]) ui.whisper(T[key], { dur }); } }
    word.set(clamp((age - 1) / 0.6) * (left ? 1 - clamp(left / LEAVE) : 1 - clamp((age - HAND[0]) / 0.5)));
    if ((acc += dt) >= 1 / 31) { acc = 0; paint(age); }
    if (age >= END || left > LEAVE) { over(); return false; }
  });
  await done; if (ui.screen !== el) return;
  if (ui.gate) ui.gate.gain = 0;                                                          // from this black the lids come
  audio?.stop?.('amb_ruins', { fade: 1.4 }); el.onclose = null; ui.close(el);
}
