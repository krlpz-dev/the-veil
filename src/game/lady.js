import { clamp, smooth } from '../core/mathx.js';
import { air, floorAt } from '../world/collide.js';

// She is white in a night where nothing else is, she stays a few seconds, and she never says why.
// Nothing carries her light: one sees what it falls on, never where it comes from.

// She bends over whoever is asleep. When he moves there is nobody any more; what she gave off goes ahead of him, as far as the way out, and waits there.
//   beside: where she stands, from him, in metres; flip: her hand is on the other side
const STAYS = 3.2, GOES = 0.7, PACE = 3.4, NEAR = 5, OVER = 0.02, GIVES = 1.5;     // seconds, seconds, metres a second, metres; how much light; her dress lies over the ground that is painted with a cave
// Whoever has read what Malthaus saw of her (src/data/leaves.js) sees more of it: he was not the only one. Others lie along the way, she goes from him to them and bends over each, and they do not get up.
const ALONG = [3.6, 6.6], ASIDE = [1.15, 1.5, 0.9], COMES = 0.45, BENDS = 1.5, SHY = 2.1;       // metres along the way, and off it; seconds; metres: closer than that she does not wait for him
function others({ ctx: { hero, build, world, stage } }) {
  const l = build.lanes?.[0] || [], out = []; let far = 0, k = 0, side = 1; const free = (x, z) => floorAt(x, z, world) === 0 && air(x, z, x, z, world, 0) > 0.42 && (build.props || []).every((p) => Math.hypot(p.x - x, p.z - z) > 0.8);
  for (let i = 1; i < l.length && k < ALONG.length; i++) {
    const [a, b] = l[i - 1], [c, d] = l[i], n = Math.hypot(c - a, d - b) || 1; far += n; if (Math.hypot(c - hero.x, d - hero.z) < ALONG[k] - 0.6 || far < ALONG[k]) continue; const tx = (c - a) / n, tz = (d - b) / n;
    for (const off of ASIDE) { const s = [side, -side].find((q) => free(c - tz * off * q, d + tx * off * q)); if (s) { const x = c - tz * off * s, z = d + tx * off * s; out.push({ x, z, flip: k > 0, lies: stage.sprite?.(k ? 'corpse_lying_2' : 'corpse_lying', x, z, { flip: k > 0 }) }); side = -s; break; } } k++;
  }
  return out;
}
function* bends(run, light, list, here) {
  const { hero, stage } = run.ctx;
  for (const { x, z, flip } of list) {
    const her = stage.sprite?.('lady_wake', x + (flip ? 0.55 : -0.55), z - 0.12, { own: 0.9, flip, y: OVER }), from = { x: light.pos.x, z: light.pos.z }, away = () => Math.hypot(hero.x - x, hero.z - z) > SHY; if (!her) return; her.alpha = 0; let t = 0;
    yield (dt) => { t += dt; const k = smooth(clamp(t / COMES)); her.alpha = k; light.pos.set(from.x + (x - from.x) * k, 1.2, from.z + (z + 0.3 - from.z) * k); return k >= 1 || !here(); }; t = 0;
    yield (dt) => (t += dt) > BENDS || !away() || !here(); t = 0;
    yield (dt) => { t += dt; const k = clamp(t / COMES); her.alpha = 1 - k; her.y = OVER + 0.12 * k * k; return k >= 1; }; her.remove(); if (!here()) return;
  }
}

export function* wakes(run, { x, z, flip = false }) {
  const { hero, stage, audio, build } = run.ctx, her = stage.sprite?.('lady_wake', hero.x + x, hero.z + z, { own: 0.9, flip, y: OVER }), light = stage.pale?.(hero.x + x * 0.7, 1.25, hero.z + z * 0.7 + 0.35, { radius: 4.6, intensity: GIVES }), out = build.exits?.[0];
  if (!her || !light) return; const more = run.leaves?.has('voile') ? others(run) : []; run.ctx.bus.emit('deed', { of: 'wakes' });
  const here = () => run.ctx.build === build && hero.alive; let t = 0;
  yield (dt) => { t += dt; light.lit = smooth(clamp(t / 0.5)); return t > STAYS || (t > 0.4 && (run.hurry || !run.asleep)) || !here(); };
  audio.play('light_out', { gain: 0.2, rate: 1.4 }); t = 0;
  yield (dt) => { t += dt; const k = clamp(t / GOES); her.alpha = 1 - k; her.y = OVER + 0.16 * k * k; return k >= 1; };
  her.remove(); if (more.length && here()) yield* bends(run, light, more, here); if (!out || !here()) { light.remove(); return; }
  const from = { x: light.pos.x, z: light.pos.z }, far = Math.hypot(out.x - from.x, out.z + 0.9 - from.z); let u = 0, v = 0, left = 1;
  yield (dt) => {
    v = Math.min(PACE, v + dt * 2.2); u = Math.min(1, u + (v * dt) / Math.max(1, far)); t += dt; const k = smooth(u);
    light.pos.set(from.x + (out.x - from.x) * k, 1.25 - 0.35 * k, from.z + (out.z + 0.9 - from.z) * k); light.radius = 4.6 - 1.3 * k;
    if (Math.hypot(hero.x - light.pos.x, hero.z - light.pos.z) < NEAR && u > 0.4) left = Math.max(0, left - dt / 1.6); light.intensity = GIVES * left * (0.72 + 0.28 * (1 - k) + 0.07 * Math.sin(t * 1.3)); return left <= 0 || !here();
  };
  light.remove();
}
