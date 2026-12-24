import { clamp, smooth } from '../core/mathx.js';

// She is white in a night where nothing else is, she stays a few seconds, and she never says why.
// Nothing carries her light: one sees what it falls on, never where it comes from.

// She bends over whoever is asleep. When he moves there is nobody any more; what she gave off goes ahead of him, as far as the way out, and waits there.
//   beside: where she stands, from him, in metres; flip: her hand is on the other side
const STAYS = 3.2, GOES = 0.7, PACE = 3.4, NEAR = 5, OVER = 0.02, GIVES = 1.5;     // seconds, seconds, metres a second, metres; how much light; her dress lies over the ground that is painted with a cave
export function* wakes(run, { x, z, flip = false }) {
  const { hero, stage, audio, build } = run.ctx, her = stage.sprite?.('lady_wake', hero.x + x, hero.z + z, { own: 0.9, flip, y: OVER }), light = stage.pale?.(hero.x + x * 0.7, 1.25, hero.z + z * 0.7 + 0.35, { radius: 4.6, intensity: GIVES }), out = build.exits?.[0];
  if (!her || !light) return; run.ctx.bus.emit('deed', { of: 'wakes' });
  const here = () => run.ctx.build === build && hero.alive; let t = 0;
  yield (dt) => { t += dt; light.lit = smooth(clamp(t / 0.5)); return t > STAYS || (t > 0.4 && (run.hurry || !run.asleep)) || !here(); };
  audio.play('light_out', { gain: 0.2, rate: 1.4 }); t = 0;
  yield (dt) => { t += dt; const k = clamp(t / GOES); her.alpha = 1 - k; her.y = OVER + 0.16 * k * k; return k >= 1; };
  her.remove(); if (!out || !here()) { light.remove(); return; }
  const from = { x: light.pos.x, z: light.pos.z }, far = Math.hypot(out.x - from.x, out.z + 0.9 - from.z); let u = 0, v = 0, left = 1;
  yield (dt) => {
    v = Math.min(PACE, v + dt * 2.2); u = Math.min(1, u + (v * dt) / Math.max(1, far)); t += dt; const k = smooth(u);
    light.pos.set(from.x + (out.x - from.x) * k, 1.25 - 0.35 * k, from.z + (out.z + 0.9 - from.z) * k); light.radius = 4.6 - 1.3 * k;
    if (Math.hypot(hero.x - light.pos.x, hero.z - light.pos.z) < NEAR && u > 0.4) left = Math.max(0, left - dt / 1.6); light.intensity = GIVES * left * (0.72 + 0.28 * (1 - k) + 0.07 * Math.sin(t * 1.3)); return left <= 0 || !here();
  };
  light.remove();
}
