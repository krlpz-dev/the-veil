import { clamp, lerp, smooth, wrapPi, yawOf } from '../core/mathx.js';
import { air } from '../world/collide.js';
import { FROM } from '../anim/opens.js';
import { BEHIND, RISES } from '../anim/seat.js';

// What he does with his hands when there is nobody to fight: he goes in front of something, kneels, opens it, looks for what is in it, gets up. The gestures are in src/anim/opens.js; here is where he stands for them, and when.
const kind = (h) => (h.ready ? h.kit : h.kit === 'spear' ? 'easy' : 'free');       // as in casts.js: what is in his hands
const play = (h, what, o) => { const { anim } = h.body, name = `${what}_${kind(h)}`; if (!anim.clips.has?.(name)) return null; anim.pose(name, { from: 0, loop: false, blend: 0.14, ...o, ...(o?.next && { next: `${o.next}_${kind(h)}` }) }); return anim.clips.get(name).def.marks; };

// One knee on the ground, and his left hand looks for it. He stays there until he gets up.
export const kneels = (h) => { if (!play(h, 'down', { next: 'seek' })) h.body.anim.pose('kneel'); };
export const rises = (h) => { const s = h.body.anim.still; if (!s) return; if (/^(seek|over_chest|over_bag|down|open_chest|open_bag)_/.test(s.name)) play(h, 'up', { ends: true, blend: 0.18 }); else h.body.anim.pose(null, { blend: 0.35 }); };

// He sits on a low stool, turned towards somebody. It was decided behind a page: one finds him there, and sees him get up.
const seated = (h) => (h.ready ? h.kit : h.kit === 'spear' ? 'spear' : 'hand'), ROUSED = 0.3;                                                                   // seconds of his getting up that nobody needs to see
export function sits(h, at, to) { const yaw = yawOf(to.x - at.x, to.z - at.z), name = `seat_${seated(h)}`, { anim } = h.body; h.place(at.x + Math.sin(yaw) * BEHIND, at.z + Math.cos(yaw) * BEHIND, yaw); h.gaze = yaw; if (anim.clips.has?.(name)) anim.pose(name, { loop: true, blend: 0 }); }
export function* getsUp(h) { const { anim } = h.body, s = anim.still; if (!s?.name.startsWith('seat_')) return; anim.pose('un' + s.name, { from: ROUSED, loop: false, blend: 0.16, ends: true }); yield RISES - ROUSED; }

// A page in front of him while he is on his knees. Alone, nothing moves until he closes it. When there are several of them the world goes on, and whoever is struck is out of it at once. Gives back what the page answers.
//   still()   whether he is still there to look at it
export function* reads(run, page, still) {
  const { ui, net } = run.ctx, waits = !net?.busy; let got = null, over = false; const ends = (v) => { got = v ?? null; over = true; }; if (waits) run.pause(); page.then(ends, () => ends(null)); yield () => { if (!over && !still()) ui.close?.(); return over; }; if (waits) run.resume(); return got;
}

// A painting, or somebody who speaks (what: a page of the interface). When there are several of them they all see it, and the night stops for all of them until it is over (src/net/show.js). tag: what the others will not have to see again by themselves.
export function* shows(run, what, page, still, tag) {
  const { ui, net } = run.ctx, all = net?.busy && net.scene; if (!all) return yield* reads(run, ui[what](page), still); if (all.knows(tag)) return null; const mine = all.opens(what, page, tag); if (!mine) return null;
  const { n } = all, got = yield* reads(run, ui[what](mine), still); yield* all.closes(n, what === 'vision' ? got !== true : what === 'unveils' || got === null); return got;
}

// From which side he opens it, best first: degrees, from the side one sees towards the side its front looks at. One has to see his hands: he is never quite in the way.
const SIDES = { chest: [48, 60, 36, 72, 24, 88, 8], bag: [70, 56, 84, 40, 100, 20], barrel: [-76, -62, -90, -48, -104, 60, 90] }, SOLID = { chest: 0.42, bag: 0.12, barrel: 0.34 }, BODY = 0.24, WIDE = 0.6;     // metres
const far = (m) => FROM[m.id] + 0.3 * ((m.s || 1) - 1);                              // a larger one keeps him a little further from its middle
export const front = (m, w) => {
  const f = m.flip ? -1 : 1, R = far(m); for (const d of SIDES[m.id]) { const a = (d * f * Math.PI) / 180, x = m.x + Math.sin(a) * R, z = m.z + Math.cos(a) * R; if (!w || air(x, z, x, z, w, 0) > BODY) return { x, z, a }; }
  const a = (SIDES[m.id][0] * f * Math.PI) / 180; return { x: m.x + Math.sin(a) * R, z: m.z + Math.cos(a) * R, a, shut: true };
};
// Which way round, when it is between him and the place: the shorter one where nothing stands. The angle he still has to go.
const round = (h, m, p, w, R) => { const d = wrapPi(p.a - yawOf(h.x - m.x, h.z - m.z)), free = (all) => { for (let k = 0.3; k < 0.95; k += 0.2) { const a = p.a - all * (1 - k), x = m.x + Math.sin(a) * R, z = m.z + Math.cos(a) * R; if (air(x, z, x, z, w, 0) < BODY * 0.8) return false; } return true; }; return Math.abs(d) < WIDE || !w || free(d) || !free(d - Math.sign(d) * Math.PI * 2) ? Math.sign(d) : -Math.sign(d); };
// How far he has to go: a chest turns its front to where he comes from.
export const walk = (h, m, w) => { const p = front(m, w), d = Math.abs(wrapPi(p.a - yawOf(h.x - m.x, h.z - m.z))); return d * 1.1 + (p.shut ? 3 : 0); };

// In front of it, his hands free, and looking at it. p: { x, z, a } where he stands for that, away: how far it is from the middle of it.
export function* comes(ctx, m, p = front(m, ctx.world), away = far(m)) {
  const { hero, world } = ctx, R = away + 0.12, way = round(hero, m, p, world, R), on = { x: p.x, z: p.z, speed: hero.pace }; let t = 0; hero.frees(); hero.auto = on;
  yield (dt) => {
    if ((t += dt) > 4 || hero.auto !== on) return true; const a = yawOf(hero.x - m.x, hero.z - m.z), d = wrapPi(p.a - a), left = Math.sign(d) === way ? Math.abs(d) : Math.PI * 2 - Math.abs(d), by = left > WIDE && left < Math.PI * 2 - 0.4, q = a + way * 0.55;
    const x = by ? m.x + Math.sin(q) * R : p.x, z = by ? m.z + Math.cos(q) * R : p.z; if (x !== on.x || z !== on.z) { on.x = x; on.z = z; on.near = 1e9; } return false;
  };
  hero.auto = null; if (Math.hypot(hero.x - p.x, hero.z - p.z) > 0.45) { p.x = hero.x; p.z = hero.z; }            // something was in the way: from where he stands, then
  const yaw = yawOf(m.x - p.x, m.z - p.z), s = hero.body.sheath, x0 = hero.x, z0 = hero.z; hero.gaze = yaw; t = 0; yield (dt) => { t += dt; const k = smooth(clamp(t / 0.2)); hero.x = lerp(x0, p.x, k); hero.z = lerp(z0, p.z, k); return t > 1.1 || (k >= 1 && Math.abs(wrapPi(hero.yaw - yaw)) < 0.3 && s?.state !== 'in' && !(s?.at && s.state === 'hand')); };
}
// He opens it. on(what): 'grips', his hands are on it; 'gives', it gives way; 'open'.
export function* opens(ctx, m, on) {
  const { hero } = ctx, k = play(hero, `open_${m.id}`, { next: `over_${m.id}` }) || { grips: 0.4, gives: 0.55, open: 0.7, end: 0.9 }; if (!hero.body.anim.still?.name.startsWith('open')) kneels(hero);
  let t = 0; for (const what of ['grips', 'gives', 'open']) { yield k[what] - t; t = k[what]; on(what); } yield k.end - t;
}
// It has been open for a long time: he bends over it again.
export const leans = (hero, m) => { if (m.id === 'barrel' ? !play(hero, 'over_barrel', { loop: true, blend: 0.4 }) : !play(hero, 'down', { next: `over_${m.id}` })) kneels(hero); };
