// The first thing anybody sees: nothing at all, then a stone broken in two with an eye in it, while the game comes. Its left half comes out of the dark, then the right one; when both are there, the stone goes back to the dark and the title may begin.
// It waits for nothing: the build puts these lines and the picture inside index.html (vite.config.js). The picture is made by tools/ui_icons.py: the left half, then the right one, a dot for a pixel.
//   EYE.half(n, v)   how much of the left half (0) or of the right one (1) has a reason to be seen, 0..1
//   EYE.gone         a promise: only the last of it is still on the screen
//   EYE.off()        at once
// Not there with ?still.
// An installed game is opened by the phone itself, on a picture of its own: that one is black too (icons/night.png, tools/ui_icons.py).
window.EYE = ((src) => {
  if (/[?&]still(?!=0)/.test(location.search)) return null;
  const N = 166, M = 34, S = N + 2 * M, NIGHT = 0.45, COMES = 0.8, STAYS = 0.35, GOES = 1.6;       // dots of the stone, of the air round it, of both | seconds: nothing yet, one half, both of them, the end of it
  const dpr = Math.min(4, window.devicePixelRatio || 1), calm = matchMedia('(prefers-reduced-motion: reduce)').matches; let k = Math.max(1, Math.round(1.33 * dpr)); if ((N * k) / dpr < 0.272 * Math.min(innerWidth, innerHeight)) k *= 2;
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
  const may = [0.3, 0], has = [0, 0]; let here = false, dark = 0, stays = 0, out = 0, then = 0, fast = 1, over = false, told; const gone = new Promise((ok) => { told = ok; });
  const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  const draw = () => {
    const [a, b] = has, wide = 3.5 * smooth(0, 0.7, out);
    for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i++) {
      let v = 0;
      if (out === 0) { const l = left[i], r = right[i], n = small[i] * 0.35; if (l > 0) v = l * smooth(n, n + 0.65, a); if (r > 0) v += r * smooth(n, n + 0.65, b); }
      else {
        const go = Math.min(1, Math.max(0, (out * 1.5 - (1 - last[i]) * 0.95) / 0.55)); if (go >= 1) { px[i] = 0; continue; }
        const e = calm ? 0 : go * (0.35 + 0.65 * go) * 40, j = i + 1 < S * S ? i + 1 : i, d = i + S < S * S ? i + S : i, sx = x - (air[d] - air[i]) * S * 0.16 * e - e * 0.30, sy = y + (air[j] - air[i]) * S * 0.16 * e + e * 0.42, row = (sy | 0) * S;      // it goes the way her veils go
        if (sy < 0 || sy >= S) { px[i] = 0; continue; } const xl = (sx + wide) | 0, xr = (sx - wide) | 0; v = ((xl >= 0 && xl < S ? left[row + xl] : 0) + (xr >= 0 && xr < S ? right[row + xr] : 0)) * (1 - go) ** 1.15 * (1 - 0.7 * go * small[i]);
      }
      const t = (v > 1 ? 1 : v) * 4, f = t > 3 ? 3 : t | 0; px[i] = INK[f + (t - f > SCREEN[(y & 3) * 4 + (x & 3)] ? 1 : 0)];
    }
    g.putImageData(img, 0, 0);
  };
  const end = () => { over = true; night.remove(); removeEventListener('pointerdown', hurry); told(); }, hurry = () => { fast = 2.5; };
  const tick = (now) => {
    if (over) return; requestAnimationFrame(tick); if (now - then < 24) return; const dt = Math.min(0.05, (now - then) / 1000) * fast; then = now; if ((dark += dt) < NIGHT || !here) return;
    // the page is on its way: even when nobody says anything, a little more of it comes
    for (const n of [0, 1]) { if (n === 0 || has[0] >= 1) { may[n] = Math.max(may[n], Math.min(0.9, may[n] + dt * (0.9 - may[n]) * 0.22)); has[n] = Math.min(may[n], has[n] + dt / COMES); } }
    if (has[1] >= 1 && (stays += dt) > STAYS) out = Math.min(1, out + dt / GOES);
    draw(); if (out > 0.55) { told(); night.style.backgroundColor = `rgba(0,0,0,${1 - smooth(0.6, 1, out)})`; } if (out >= 1) end();
  };
  const pic = new Image(); pic.onload = () => {
    const c = document.createElement('canvas'), q = c.getContext('2d', { willReadFrequently: true }); c.width = 2 * N; c.height = N; q.drawImage(pic, 0, 0); const d = q.getImageData(0, 0, 2 * N, N).data;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const o = (y + M) * S + x + M, i = (y * 2 * N + x) * 4; left[o] = d[i] / 255; right[o] = d[i + N * 4] / 255; } here = true;
  };
  pic.src = src; canvas.width = canvas.height = S; night.setAttribute('aria-hidden', 'true'); night.style.cssText = 'position:fixed;inset:0;z-index:15;background:#000;pointer-events:none'; canvas.style.cssText = `position:absolute;inset:0;margin:auto;width:${size}px;height:${size}px;image-rendering:pixelated`; night.append(canvas); document.body.append(night); addEventListener('pointerdown', hurry); requestAnimationFrame(tick);
  g.putImageData(img, 0, 0);          // drawn on, and empty: the browser shows a page as soon as there is something on it, and until then it leaves the last one where it was
  // Only a phone opens it on that picture. Elsewhere the same place in the list would be the icon itself.
  if (!/Android/.test(navigator.userAgent)) { const l = document.querySelector('link[rel=manifest]'); if (l) l.href = l.href.replace('manifest.', 'manifest.desk.'); }
  return { half: (n, v) => { may[n] = Math.max(may[n], Math.min(1, v)); }, gone, off: end };
})(__EYE__);
