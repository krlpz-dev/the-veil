// What flies behind the scholar on the first screen (src/ui/moonlit.js): pages that come out from behind his cloak, on both sides, and turn over in the wind, and crows. Each page has its own way. Some are only pages. For the others, at the moment it is seen by its edge, a page opens as a bird made of paper, the ink of its words runs over it, and it flies off, black.
// It goes by eight pictures a second, place and shape together, like the sprites of an old game. The pictures: tools/ui_flight.py.
export const FLOCK = 92, RATE = 8;
const EDGE = [2, 1, 2, 2], WINGS = [0.62, 0.5, 0.7, 0.6];                     // which picture of each page has its edge to us; how flat each crow flies
const dice = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
const mod = (a, b) => ((a % b) + b) % b;

// t: seconds. broad: how far on both sides of him they go, 1 for a phone held upright. fly: x, y (heights of the painting, from the middle of its top), how large, which picture. way: how it leans (cos, sin), how black it has become, which side it looks at.
export function flight(t, broad = 1, fly = new Float32Array(FLOCK * 4), way = new Float32Array(FLOCK * 4)) {
  const now = Math.floor(t * RATE + 1e-6);
  for (let i = 0; i < FLOCK; i++) {
    const near = (i + 0.5) / FLOCK, size = 0.038 + 0.135 * near ** 2, haste = 0.7 + 0.7 * near;                                 // the far ones first: the others are drawn over them
    const stays = dice(i, 17) < 0.2, turnAt = Math.round((stays ? 15 : 2 + 3.5 * dice(i, 1)) * RATE), life = turnAt + (stays ? 0 : Math.round((8 / haste) * RATE)), n0 = now + Math.floor(dice(i, 2) * life) + i * 3, turn = Math.floor(n0 / life), n = mod(n0, life), k = i + turn * 61;      // every time it comes back, another way
    const x0 = (dice(k, 3) - 0.5) * 0.28, y0 = 0.40 + 0.28 * dice(k, 4), lift = (0.050 + 0.034 * dice(k, 5)) * (0.75 + 0.4 * near), wind = (0.004 + 0.008 * dice(k, 6) + x0 * 0.26) * broad, ph = dice(k, 7) * 6.28, left = dice(k, 8) < (x0 < 0 ? 0.55 : 0.08), kind = Math.floor(dice(k, 9) * 4);
    const T = Math.min(n, turnAt) / RATE, sway = 0.5 + 0.5 * dice(k, 10); let x = x0 + wind * T + Math.sin(T * 1.5 * sway + ph) * 0.016, y = y0 - lift * T + Math.sin(T * 2.3 * sway + ph) * 0.007;      // a page rises, slides to one side, falls back a little
    const o = i * 4;
    if (n < turnAt) {
      const a = (dice(k, 11) - 0.5) * 1.2; fly[o + 3] = 32 + kind * 8 + mod(EDGE[kind] - Math.floor((turnAt - 1 - n) / 2), 8); fly[o + 2] = size * 0.85; way[o] = Math.cos(a); way[o + 1] = Math.sin(a); way[o + 2] = 0; way[o + 3] = 1;
    } else {
      // three beats or so, then it lets the air carry it for a while
      const m = n - turnAt, beats = (2 + Math.floor(dice(k, 12) * 3)) * 8, rest = 5 + Math.floor(dice(k, 13) * 9), c = m % (beats + rest), F = m / RATE, go = left ? -1 : 1, flat = WINGS[kind] + 0.25 * dice(k, 14), speed = (0.045 + 0.055 * near) * (0.85 + 0.4 * dice(k, 15)), take = F - (1 - Math.exp(-F * 1.6)) / 1.6;      // it takes it a moment to find its speed
      const bend = (dice(k, 16) - 0.4) * 0.12, a = -(0.10 + 0.32 * (1 - flat)) * 0.9; x += (go * speed * flat * (0.5 + 0.5 * broad) + (left ? 0.006 : 0.010)) * take; y -= speed * (1.25 - flat) * take - bend * speed * take * take * 0.25 + lift * (1 - Math.exp(-F * 1.6)) / 1.6;
      fly[o + 3] = kind * 8 + (c < beats ? (c + 5) % 8 : 2); fly[o + 2] = size * 1.35; way[o] = Math.cos(a); way[o + 1] = Math.sin(a) * go; way[o + 2] = Math.min(1, Math.max(0, (m - 1) / 5)); way[o + 3] = go;
      if (c >= beats) y += 0.004 * Math.sin(((c - beats) / rest) * Math.PI) * near;
    }
    fly[o] = x; fly[o + 1] = y;
  }
  return { fly, way };
}
