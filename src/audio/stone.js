// Stone on stone, made on the spot: the first thing one hears, before any sound has been fetched.
// A slab that drags does not slide: it catches and lets go, forty times a second and never evenly. Each time the whole block answers with its own few notes.

const MODES = [[58, 0.55, 0.05], [96, 0.6, 0.04], [171, 0.7, 0.024], [318, 0.8, 0.016], [590, 0.8, 0.010], [1130, 0.75, 0.006], [2350, 0.6, 0.003]]; // note, share, how long it rings (s)

function ring(x, sr, out, gain = 1) {
  for (const [f, a, len] of MODES) {
    const r = Math.exp(-1 / (len * sr)), w = (2 * Math.PI * f) / sr, b1 = 2 * r * Math.cos(w), b2 = -r * r, g = a * gain * Math.sin(w); let y1 = 0, y2 = 0;
    for (let i = 0; i < x.length; i++) { const y = x[i] + b1 * y1 + b2 * y2; y2 = y1; y1 = y; out[i] += y * g; }
  }
}

function level(d, peak) { let m = 1e-6; for (let i = 0; i < d.length; i++) m = Math.max(m, Math.abs(d[i])); for (let i = 0; i < d.length; i++) d[i] *= peak / m; return d; }

// grind: drags for `dur` seconds.  thud: comes to rest, once.  crumbs: small ones, falling.
export function stone(kind, dur, sr, rnd = Math.random) {
  const tail = kind === 'thud' ? 0.7 : 0.25, n = Math.round((dur + tail) * sr), x = new Float32Array(n), d = new Float32Array(n);
  if (kind === 'grind') {
    let t = 0, hold = 1; while (t < dur) {
      const k = t / dur, push = Math.sin(Math.min(1, k * 1.15 + 0.12) * Math.PI) ** 0.6; if (rnd() < 0.045) hold = 0.25 + rnd() * 1.5; // it catches
      const i = Math.round(t * sr), a = push * (0.35 + rnd() * 0.9) * Math.min(1.2, hold + 0.3), len = 18 + rnd() * 60; for (let j = 0; j < len && i + j < n; j++) x[i + j] += (rnd() * 2 - 1) * a * (1 - j / len) + (j < 2 ? a * 1.6 : 0);
      t += (0.006 + rnd() * rnd() * 0.05) * hold;
    }
  } else if (kind === 'thud') {
    for (let j = 0; j < sr * 0.02; j++) x[j] = (rnd() * 2 - 1) * (1 - j / (sr * 0.02)) * 1.4 + (j < 3 ? 6 : 0);
    for (let i = 0; i < n; i++) { const t = i / sr; d[i] += Math.sin(2 * Math.PI * (44 * t + 1.7 * (1 - Math.exp(-t * 16)))) * Math.exp(-t * 6.5) * 1.5; }
  } else for (let c = 0; c < 9 + dur * 16; c++) { const i = Math.round((rnd() ** 1.6) * dur * sr), a = 0.2 + rnd() ** 3; for (let j = 0; j < 14 && i + j < n; j++) x[i + j] += (rnd() * 2 - 1) * a * (1 - j / 14); }
  ring(x, sr, d, kind === 'crumbs' ? 0.7 : 1);
  if (kind === 'crumbs') { let p = 0; for (let i = 0; i < n; i++) { const v = d[i] + x[i] * 0.5; d[i] = v - p; p += (v - p) * 0.18; } } // only what is thin
  for (let i = 0, m = Math.round(sr * 0.02); i < m; i++) d[n - 1 - i] *= i / m;
  return level(d, kind === 'crumbs' ? 0.3 : 0.85);
}
