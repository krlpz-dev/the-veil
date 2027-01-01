import { clamp, smooth } from '../core/mathx.js';
import { air, floorAt } from '../world/collide.js';

// She has been here. One has seen her come (src/ui/dawn.js); in the place itself there is nobody, only what she has left: the thing he hides in is still lit, and there is hardly anything else in the whole night.
// He comes out while it goes out, and the world is there again. A finger on the glass, and both are quicker.
const HOLDS = 2.1, GOES = 5.8, FAST = 2.8, WIDE = 1.5, GIVES = 3.1, LOW = 0.6, BACK = 0.4;              // seconds: it stays as it is, then it goes out; how much quicker; metres; how much light, and how much of it in a hole in the ground, which faces it; metres: the thing is behind him
const DARK = 0.97, SHUT = 0.93;                                                   // how much of the night, and of what he sees by, is gone at first
// Whoever has read what Malthaus saw of her (src/data/leaves.js) sees more of it: he was not the only one. Others lie along the way, a light goes from him to them and stays over each, and they do not get up.
const ALONG = [3.6, 6.6], ASIDE = [1.15, 1.5, 0.9], COMES = 0.7, STAYS = 1.5, SHY = 2.1, OVER = 1.5;       // metres along the way, and off it; seconds; metres: closer than that it does not wait for him; how much light
function others({ ctx: { hero, build, world, stage } }) {
  const l = build.lanes?.[0] || [], out = []; let far = 0, k = 0, side = 1; const free = (x, z) => floorAt(x, z, world) === 0 && air(x, z, x, z, world, 0) > 0.42 && (build.props || []).every((p) => Math.hypot(p.x - x, p.z - z) > 0.8);
  for (let i = 1; i < l.length && k < ALONG.length; i++) {
    const [a, b] = l[i - 1], [c, d] = l[i], n = Math.hypot(c - a, d - b) || 1; far += n; if (Math.hypot(c - hero.x, d - hero.z) < ALONG[k] - 0.6 || far < ALONG[k]) continue; const tx = (c - a) / n, tz = (d - b) / n;
    for (const off of ASIDE) { const s = [side, -side].find((q) => free(c - tz * off * q, d + tx * off * q)); if (s) { const x = c - tz * off * s, z = d + tx * off * s; out.push({ x, z, lies: stage.sprite?.(k ? 'corpse_lying_2' : 'corpse_lying', x, z, { flip: k > 0 }) }); side = -s; break; } } k++;
  }
  return out;
}
function* visits(run, list, here, { x, z }) {
  const { hero, stage, audio } = run.ctx, light = stage.pale?.(x, 1.2, z + 0.3, { radius: 4.6, intensity: OVER }); if (!light) return; let t = 0; light.lit = 0;
  for (const o of list) {
    const from = { x: light.pos.x, z: light.pos.z }, away = () => Math.hypot(hero.x - o.x, hero.z - o.z) > SHY; t = 0;
    yield (dt) => { t += dt; const k = smooth(clamp(t / COMES)); light.lit = Math.max(light.lit, k); light.pos.set(from.x + (o.x - from.x) * k, 1.2, from.z + (o.z + 0.3 - from.z) * k); return k >= 1 || !here(); }; t = 0;
    yield (dt) => (t += dt) > STAYS || !away() || !here(); if (!here()) break;
  }
  if (here()) audio.play('light_out', { gain: 0.2, rate: 1.4 }); t = 0; yield (dt) => { t += dt; light.lit = 1 - clamp(t / 1.2); return t >= 1.2 || !here(); }; light.remove();
}

// What is still lit: on him, or on the thing when it is bigger than he is, and he is still in it. [x, z, how wide, how much of it]
const BIG = { hull: [0.6, 2.2], hearse: [0.7, 2.4], wardrobe: [0.6, 1.7] };        // how far from him to the middle of it, how wide
function falls(marks, hero) {
  if (marks.grave) return [marks.grave.x, marks.grave.z, WIDE, LOW]; for (const [k, [u, wide]] of Object.entries(BIG)) { const m = marks[k]; if (m) return [hero.x + (m.x - hero.x) * u, hero.z + (m.z - hero.z) * u, wide]; } return [hero.x, hero.z - BACK, WIDE];
}
// says: what is written then, once enough of it is gone.
const SAYS = 0.55;
export function* wakes(run, says) {
  const { hero, stage, build, bus } = run.ctx, { lights } = stage, [x, z, radius, much = 1] = falls(build.marks || {}, hero), left = stage.left?.(x, z, { radius }); bus.emit('deed', { of: 'wakes' }); if (!left) { says?.(); return; }
  const more = run.leaves?.has('voile') ? others(run) : [], here = () => run.ctx.build === build && hero.alive, sets = (k) => { left.lit = GIVES * much * k; lights.dark = DARK * k; lights.shut = SHUT * k; }; let t = 0;
  yield (dt) => { t += run.hurry ? dt * FAST : dt; const k = clamp((t - HOLDS) / GOES); sets(1 - smooth(k)); if (k > SAYS && says && here()) { says(); says = null; } return k >= 1 || !here(); };
  if (run.ctx.build === build) { sets(0); left.remove(); } if (more.length && here()) yield* visits(run, more, here, { x, z });
}
