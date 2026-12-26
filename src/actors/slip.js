import { lerp, wrapPi, yawOf } from '../core/mathx.js';
import { lasting, sped, turned } from '../anim/pass.js';

// The quick step, thrown at somebody who is close, with a dagger in his hand: he does not go to him, he goes behind him.
// With a plain one he throws himself straight ahead, ducks past his side and gets up in his back while he turns round. Whatever does not let a man through stops him, and any blow that goes through where he is finds him.
// With one that has been in the Void he is not anywhere in between, and nothing touches him.
//   near, far   metres from his skin, with a plain one and with the other     cone    how far off him the thumb may point, rad        gap, wider     metres left between them once he is there, for the one and the other: room for the blade
//   off         rad from the middle of his back where he stops, on the side by which he came: his way stays almost straight
//   skin        metres between the two of them while he passes               safe    seconds during which nothing touches him, with the one of the Void only
//   sinks       seconds before he is gone, with that one                     clears  and until nothing black is left on him
//   price       times the breath of a quick step. He must have all of it, or it is only a quick step
//   most        of his breath that it can ask for, whatever he wears: with his lungs full he can always do it
//   holds       seconds before his breath comes back, from when he goes: a quick step has BREATH.wait
//   way, lost   seconds during which the other one still looks where he was: while he is on his way with a plain one, and then once he is there: plain, void, and what is left of it for the great ones
export const SLIP = { near: 2.7, far: 3.8, cone: 0.72, gap: 0.36, wider: 0.46, off: 0.55, skin: 0.03, safe: 0.3, sinks: 0.08, clears: 0.3, price: 3.4, most: 0.92, holds: 1.2, way: 0.54, lost: 0.32, longer: 0.6, great: 0.5 };
const BEHIND = 0.7, ASIDE = [0, 0.35, -0.35, 0.7, -0.7, 1, -1], PAST = [SLIP.off, 0.85, 0.2, 1.1], PARTS = 24, SLIDES = 0.14;      // rad from the middle of his back: there already; where else, when there is no room, with the Void and without; how the way is cut; metres one may be pushed off it

// The way, seen from e: straight to his flank, along it, and as straight as his back lets him to where he stops. s.way: [x, z, metres so far] for each part of it.
function lays(s, from, to, clear) {
  const { side } = s, d = Math.hypot(from.x, from.z), fx = -from.x / d, fz = -from.z / d, nx = -side * fz, nz = side * fx, F = { x: nx * clear, z: nz * clear }, front = from.x * to.x + from.z * to.z < 0, way = [], bend = (a, b, u, v, x) => { const y = x * x, z = y * x; return (2 * z - 3 * y + 1) * a + (z - 2 * y + x) * u + (3 * y - 2 * z) * b + (z - y) * v; };
  const l0 = Math.hypot(F.x - from.x, F.z - from.z), l1 = Math.hypot(to.x - F.x, to.z - F.z); let long = 0, px = from.x, pz = from.z;
  for (let i = 0; i <= PARTS; i++) {
    const u = i / PARTS; let x, z; if (!front) { x = lerp(from.x, to.x, u); z = lerp(from.z, to.z, u); } else { const cut = l0 / (l0 + l1); if (u < cut) { const v = u / cut; x = bend(from.x, F.x, F.x - from.x, fx * l0, v); z = bend(from.z, F.z, F.z - from.z, fz * l0, v); } else { const v = (u - cut) / (1 - cut); x = bend(F.x, to.x, fx * l1, to.x - F.x, v); z = bend(F.z, to.z, fz * l1, to.z - F.z, v); } }
    const r = Math.hypot(x, z) || 1, near = Math.min(clear, lerp(d, 9, u * 4)); if (r < near) { x *= near / r; z *= near / r; } long += Math.hypot(x - px, z - pz); way.push([x, z, long]); px = x; pz = z;
  }
  s.way = way; s.long = long; s.dur = lasting(long); return s;
}
// Where he is after a part k of its length.
export function round(s, k, out) {
  const { e, way, long } = s, m = Math.min(1, Math.max(0, k)) * long; let i = 1; while (i < way.length - 1 && way[i][2] < m) i++; const a = way[i - 1], b = way[i], v = b[2] > a[2] ? Math.min(1, (m - a[2]) / (b[2] - a[2])) : 1;
  out.x = e.x + a[0] + (b[0] - a[0]) * v; out.z = e.z + a[1] + (b[1] - a[1]) * v; return out;
}
export const along = (s, t, out) => round(s, sped(t / s.dur), out);
// Which way he looks: where he goes, then round by the side they are on, until he has them in front of him.
const A = { x: 0, z: 0 }, B = { x: 0, z: 0 };
export function looks(s, t) {
  const u = t / s.dur, k = sped(Math.min(u, 0.5)); round(s, k - 0.06, A); round(s, k + 0.06, B); const to = yawOf(B.x - A.x, B.z - A.z), v = turned(u); if (!(v > 0)) return to; round(s, 1, A); let turn = wrapPi(yawOf(s.e.x - A.x, s.e.z - A.z) - to); if (turn * s.side < 0) turn += s.side * 2 * Math.PI; return wrapPi(to + turn * v);
}

export const lostTo = (shade) => (shade ? [SLIP.sinks, SLIP.longer] : [SLIP.way, SLIP.lost]);

const P = { x: 0, z: 0 };
// Is there room for him?
function room(h, e, x, z) {
  const { kit, world, enemies } = h.ctx; if (kit.floorAt(x, z, world) < -0.5 || kit.lineOfSight(e.x, e.z, x, z, world) === false) return false;
  const m = kit.moveCircle(x, z, h.radius, 0, 0, world); if (Math.hypot(m.x - x, m.z - z) > SLIDES) return false;
  return !enemies.some((o) => o !== e && o.alive && !o.hidden && Math.hypot(o.x - x, o.z - z) < o.radius + h.radius);
}
function passes(h, s) {
  const { kit, world } = h.ctx; let { x, z } = h; for (let i = 1; i <= PARTS; i++) { round(s, i / PARTS, P); const m = kit.moveCircle(x, z, h.radius, P.x - x, P.z - z, world); x = m.x; z = m.z; } return Math.hypot(P.x - x, P.z - z) < SLIDES;
}

// x, z: where the thumb was thrown. Whom he goes round, and how; null when it is only a quick step.
export function slipOf(h, x, z) {
  const w = h.weaponDef; if (w?.class !== 'dagger' || h.ctx.director?.grip?.e.iron) return null; const shade = !!w.void, reach = shade ? SLIP.far : SLIP.near, to = yawOf(x, z); let e = null, best = 1e9;
  for (const o of h.foes) {
    if (!o.alive || o.awake === false || o.hidden || o.low) continue; const dx = o.x - h.x, dz = o.z - h.z, d = Math.hypot(dx, dz) - o.radius, off = Math.abs(wrapPi(yawOf(dx, dz) - to));
    if (d > reach || off > SLIP.cone || Math.abs(wrapPi(yawOf(-dx, -dz) - o.yaw - Math.PI)) < BEHIND) continue; const v = off * 1.4 + d * 0.4 - (o === h.foe ? 0.5 : 0); if (v < best) { best = v; e = o; }
  }
  if (!e) return null; const back = e.yaw + Math.PI, r = e.radius + h.radius, stop = (o, m) => ({ x: Math.sin(back + o) * m, z: Math.cos(back + o) * m }), free = (q) => room(h, e, e.x + q.x, e.z + q.z);
  if (shade) { for (const o of ASIDE) { const to = stop(o, r + SLIP.wider); if (free(to)) return { e, shade, to }; } return null; }
  const from = { x: h.x - e.x, z: h.z - e.z }, turn = wrapPi(back - yawOf(from.x, from.z)), first = turn > 0 ? 1 : -1;                // round him by the shorter way, or else by the other one
  for (const way of [first, -first]) for (const o of PAST) { const to = stop(-way * o, r + SLIP.gap); if (!free(to)) continue; const s = lays({ e, shade, side: way }, from, to, r + SLIP.skin); if (passes(h, s)) return s; }
  return null;
}
