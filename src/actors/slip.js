import { wrapPi, yawOf } from '../core/mathx.js';

// The quick step, thrown at somebody who is close, with a dagger in his hand: he does not go to him, he goes behind him.
// With a plain one he runs round him, low, and whatever does not let a man through stops him. With one that has been in the Void he is not anywhere in between.
//   near, far   metres from his skin, with a plain one and with the other     cone    how far off him the thumb may point, rad        gap, wider     metres left between them once he is there, for the one and the other: room for the blade
//   dur, safe   seconds it takes, and during which nothing touches him        sinks   the same, before he is gone, with the other one      clears  and until nothing black is left on him
//   price       times the breath of a quick step. He must have all of it, or it is only a quick step
//   most        of his breath that it can ask for, whatever he wears: with his lungs full he can always do it
//   holds       seconds before his breath comes back, from when he goes: a quick step has BREATH.wait
//   lost        seconds during which the other one still looks where he was, once he is there: plain, void, and what is left of it for the great ones
export const SLIP = { near: 2.7, far: 3.8, cone: 0.72, gap: 0.36, wider: 0.46, dur: 0.38, safe: 0.3, sinks: 0.08, clears: 0.3, price: 3.4, most: 0.92, holds: 1.2, lost: 0.32, longer: 0.6, great: 0.5 };
const BEHIND = 0.7, ASIDE = [0, 0.35, -0.35, 0.7, -0.7, 1, -1], PARTS = 12, SLIDES = 0.14;      // rad from the middle of his back: there already; where else, when there is no room; how the way is tried; metres one may be pushed off it

const swift = (t) => 1 - (1 - Math.min(1, t / SLIP.dur)) ** 1.5, ease = (v) => v * v * (3 - 2 * v);
// Where he is after a part u of the way round e: straight in first, then round.
export function round(s, u, out) {
  const { e } = s, k = ease(Math.min(1, u * 1.5)), a = s.a + s.turn * u ** 1.35, r = Math.max(s.r0 + (s.r1 - s.r0) * k, Math.min(s.r0, s.r1));
  out.x = e.x + Math.sin(a) * r; out.z = e.z + Math.cos(a) * r; return out;
}
export const along = (s, t, out) => round(s, swift(t), out);

export const lostTo = (shade) => (shade ? [SLIP.sinks, SLIP.longer] : [SLIP.dur, SLIP.lost]);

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
  if (!e) return null; const a = yawOf(h.x - e.x, h.z - e.z), r0 = Math.hypot(h.x - e.x, h.z - e.z), r1 = e.radius + h.radius + (shade ? SLIP.wider : SLIP.gap);
  for (const o of ASIDE) {
    const b = e.yaw + Math.PI + o; if (!room(h, e, e.x + Math.sin(b) * r1, e.z + Math.cos(b) * r1)) continue; const turn = wrapPi(b - a), s = { e, shade, a, r0, r1, turn }; if (shade) return s;
    for (const t of [turn, turn - Math.sign(turn || 1) * 2 * Math.PI]) { s.turn = t; if (passes(h, s)) return s; }
  }
  return null;
}
