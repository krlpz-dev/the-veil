// The first thing anybody sees: nothing at all, then a stone broken in two with an eye in it, while the game comes. Both halves are there; the left one goes into the dark, then the right one, the left one comes back, then the right one, and so on as long as something is on its way: whoever looks at it knows that it goes on. When all of it is here the stone is whole again, goes back to the dark, and the title may begin.
// It waits for nothing: the build puts these lines and the picture inside index.html (vite.config.js). The picture is made by tools/ui_icons.py: the left half, then the right one, a dot for a pixel.
//   EYE.done()       everything is here: it may go
//   EYE.gone         a promise: only the last of it is still on the screen
//   EYE.off()        at once
// Not there with ?still.
// While the game is being made the page itself is often stuck for half a second. So each half is painted beforehand, from nothing to all of it, in a strip of FRAMES pictures, and the browser slides the strips by itself: nothing that happens in the page can stop them. Only the end is drawn as it goes.
// An installed game is opened by the phone itself, on a picture of its own: that one is black too (icons/night.png, tools/ui_icons.py).
window.EYE = ((src) => {
  if (/[?&]still(?!=0)/.test(location.search)) return null;
  const N = 166, M = 34, S = N + 2 * M, FRAMES = 20, NIGHT = 0.45, COMES = 0.8, STAYS = 0.35, EMPTY = 0.1, GOES = 1.6, ROUND = 4 * COMES + STAYS + EMPTY;       // dots of the stone, of the air round it, of both | pictures of a half that comes | seconds: nothing yet, one half, both of them, none of them, the end of it, once round
  const dpr = Math.min(4, window.devicePixelRatio || 1), calm = matchMedia('(prefers-reduced-motion: reduce)').matches; let k = Math.max(1, Math.round(1.33 * dpr)); if ((N * k) / dpr < 0.272 * Math.min(innerWidth, innerHeight, screen.width, screen.height)) k *= 2;
  const canvas = document.createElement('canvas'), g = canvas.getContext('2d'), img = g.createImageData(S, S), px = new Uint32Array(img.data.buffer), size = (S * k) / dpr;
  const night = document.createElement('div');
  const INK = [0, 0xff32321f, 0xff6c765c, 0xffb0c8ce, 0xffe8f4f6], SCREEN = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);       // those of the Lady (ui/vapour.js)
  // a smooth cloud, n lumps wide
  const cloud = (n, seed) => {
    const o = new Float32Array(S * S), t = new Float32Array((n + 2) * (n + 2)); let r = seed; for (let i = 0; i < t.length; i++) { r = (Math.imul(r, 1103515245) + 12345) >>> 0; t[i] = ((r >>> 8) & 65535) / 65535; }
    for (let y = 0, i = 0; y < S; y++) { const v = (y / S) * n, b = v | 0, f = v - b, p = f * f * (3 - 2 * f); for (let x = 0; x < S; x++, i++) { const u = (x / S) * n, a = u | 0, e = u - a, q = e * e * (3 - 2 * e), c = b * (n + 2) + a; o[i] = (t[c] * (1 - q) + t[c + 1] * q) * (1 - p) + (t[c + n + 2] * (1 - q) + t[c + n + 3] * q) * p; } }
    return o;
  };
  const big = cloud(5, 7), small = cloud(17, 11), air = cloud(6, 23), left = new Float32Array(S * S), right = new Float32Array(S * S), last = new Float32Array(S * S);
  for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i++) last[i] = Math.min(1, Math.hypot(x - S / 2 + 4, (y - S / 2 + 6) * 1.25) / (N * 0.52)) * 0.62 + (big[i] * 0.6 + small[i] * 0.4) * 0.38;      // what looks at us is the last of it to go
  const has = [0, 0], slides = []; let turns = null, whole = false, ends = false, stays = 0, out = 0, then = 0, fast = 1, over = false, told; const gone = new Promise((ok) => { told = ok; });
  const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  const part = (l, n, a) => l * smooth(n, n + 0.65, a), ink = (v, x, y) => { const t = (v > 1 ? 1 : v) * 4, f = t > 3 ? 3 : t | 0; return INK[f + (t - f > SCREEN[(y & 3) * 4 + (x & 3)] ? 1 : 0)]; };
  const draw = () => {
    const [a, b] = has, wide = 3.5 * smooth(0, 0.7, out);
    for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i++) {
      let v = 0;
      if (out === 0) { const l = left[i], r = right[i], n = small[i] * 0.35; if (l > 0) v = part(l, n, a); if (r > 0) v += part(r, n, b); }
      else {
        const go = Math.min(1, Math.max(0, (out * 1.5 - (1 - last[i]) * 0.95) / 0.55)); if (go >= 1) { px[i] = 0; continue; }
        const e = calm ? 0 : go * (0.35 + 0.65 * go) * 40, j = i + 1 < S * S ? i + 1 : i, d = i + S < S * S ? i + S : i, sx = x - (air[d] - air[i]) * S * 0.16 * e - e * 0.30, sy = y + (air[j] - air[i]) * S * 0.16 * e + e * 0.42, row = (sy | 0) * S;      // it goes the way her veils go
        if (sy < 0 || sy >= S) { px[i] = 0; continue; } const xl = (sx + wide) | 0, xr = (sx - wide) | 0; v = ((xl >= 0 && xl < S ? left[row + xl] : 0) + (xr >= 0 && xr < S ? right[row + xr] : 0)) * (1 - go) ** 1.15 * (1 - 0.7 * go * small[i]);
      }
      px[i] = ink(v, x, y);
    }
    g.putImageData(img, 0, 0);
  };
  // One half, from nothing to all of it, one picture under the other; and what the browser does with it.
  const strip = (half, n) => {
    const box = document.createElement('div'), c = document.createElement('canvas'), q = c.getContext('2d'), d = q.createImageData(N, N * FRAMES), p = new Uint32Array(d.data.buffer), dot = k / dpr, tall = N * dot;
    for (let f = 1, o = N * N; f < FRAMES; f++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++, o++) { const i = (y + M) * S + x + M; if (half[i] > 0) p[o] = ink(part(half[i], small[i] * 0.35, f / (FRAMES - 1)), x + M, y + M); }
    c.width = N; c.height = N * FRAMES; q.putImageData(d, 0, 0); box.style.cssText = `position:absolute;left:${M * dot}px;top:${M * dot}px;width:${tall}px;height:${tall}px;overflow:hidden`; c.style.cssText = `display:block;width:${tall}px;height:${tall * FRAMES}px;image-rendering:pixelated;will-change:transform`; box.append(c); stone.append(box); slides.push(box);
    const none = 'translate3d(0,0,0)', all = `translate3d(0,${-tall * (FRAMES - 1)}px,0)`, easing = `steps(${FRAMES - 1})`, at = (s) => (s + n * COMES) / ROUND, ms = 1000, back = STAYS + 2 * COMES + EMPTY;
    c.animate([{ transform: none, easing }, { transform: all }], { delay: NIGHT * ms, duration: COMES * ms, fill: 'both' });
    return c.animate([{ transform: all, offset: 0 }, { transform: all, offset: at(STAYS), easing }, { transform: none, offset: at(STAYS + COMES) }, { transform: none, offset: at(back), easing }, { transform: all, offset: Math.min(1, at(back + COMES)) }, ...(n ? [] : [{ transform: all, offset: 1 }])], { delay: (NIGHT + COMES) * ms, duration: ROUND * ms, iterations: Infinity });
  };
  // How much of each half is there, t seconds after the first picture.
  const seen = (t) => {
    const u = t - NIGHT - COMES; if (u < 0) return [0, 0].fill(Math.max(0, 1 + u / COMES)); const v = u % ROUND, to = (x) => Math.min(1, Math.max(0, x / COMES));
    return [0, 1].map((n) => 1 - to(v - STAYS - n * COMES) + to(v - STAYS - EMPTY - (2 + n) * COMES));
  };
  const end = () => { over = true; night.remove(); removeEventListener('pointerdown', hurry); told(); }, hurry = () => { fast = 2.5; };
  // Everything is here: what is missing of the stone comes back, and then it goes.
  const leaves = () => { if (over || ends || !whole || !turns) return; ends = true; [has[0], has[1]] = seen((turns.currentTime || 0) / 1000); draw(); for (const b of slides) b.remove(); then = performance.now(); requestAnimationFrame(tick); };
  const tick = (now) => {
    if (over) return; requestAnimationFrame(tick); if (now - then < 24) return; const dt = Math.min(0.05, (now - then) / 1000) * fast; then = now;
    for (const n of [0, 1]) has[n] = Math.min(1, has[n] + dt / COMES);
    if (has[0] >= 1 && has[1] >= 1 && (stays += dt) > STAYS) out = Math.min(1, out + dt / GOES);
    draw(); if (out > 0.55) { told(); night.style.backgroundColor = `rgba(0,0,0,${1 - smooth(0.6, 1, out)})`; } if (out >= 1) end();
  };
  const pic = new Image(); pic.onload = () => {
    const c = document.createElement('canvas'), q = c.getContext('2d', { willReadFrequently: true }); c.width = 2 * N; c.height = N; q.drawImage(pic, 0, 0); const d = q.getImageData(0, 0, 2 * N, N).data;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const o = (y + M) * S + x + M, i = (y * 2 * N + x) * 4; left[o] = d[i] / 255; right[o] = d[i + N * 4] / 255; } if (over) return; strip(left, 0); turns = strip(right, 1); leaves();
  };
  const stone = document.createElement('div'); pic.src = src; canvas.width = canvas.height = S; night.setAttribute('aria-hidden', 'true'); night.style.cssText = 'position:fixed;inset:0;z-index:15;background:#000;pointer-events:none'; stone.style.cssText = `position:absolute;inset:0;margin:auto;width:${size}px;height:${size}px`; canvas.style.cssText = 'display:block;width:100%;height:100%;image-rendering:pixelated'; stone.append(canvas); night.append(stone); document.body.append(night); addEventListener('pointerdown', hurry);
  g.putImageData(img, 0, 0);          // drawn on, and empty: the browser shows a page as soon as there is something on it, and until then it leaves the last one where it was
  // Only a phone opens it on that picture. Elsewhere the same place in the list would be the icon itself.
  if (!/Android/.test(navigator.userAgent)) { const l = document.querySelector('link[rel=manifest]'); if (l) l.href = l.href.replace('manifest.', 'manifest.desk.'); }
  return { done: () => { whole = true; leaves(); }, gone, off: end };
})(__EYE__);
