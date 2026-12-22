import { FIRST } from '../data/texts.fr.js';

// The Eye. Once in a run at most, never explained: every light goes out except yours, the dead stop and look down,
// and the ground opens an eyelid under everybody. Do not move.
const OPEN = 4.6, GRACE = 0.85, MOVE = 0.8, PRICE = 0.3;

export function mayOpen(run) {
  const { build, director, hero } = run.ctx;
  if (run.eyeDone || !hero.alive || run.step < 4 || build.kind === 'boss' || build.kind === 'feu') return false;
  return build.kind === 'silence' || director.engaged > 0;
}

export function* openEye(run) {
  const { ctx } = run, { hero, stage, audio, director, bus, relics } = ctx;
  run.eyeDone = true; run.eyeOpen = true;
  let t = 0, seen = false, x0 = 0, z0 = 0, held = false;
  bus.emit('eye', { state: 'open' });
  audio.eye ? audio.eye(1.2) : (audio.play('eye_open'), audio.music(null, { fade: 0.3 }));
  director.eye(true);
  stage.eye.open(hero.x, hero.z, 9);
  yield (dt) => {
    t += dt;
    stage.lights.dark = Math.min(1, t / 0.7);
    stage.eye.look(hero.x, hero.z);
    if (!hero.alive) return true;
    // The first instants are for the thumb to understand. Then it looks: at who walks, and at who begins a gesture.
    if (t < GRACE) return false;
    if (!held) { held = true; x0 = hero.x; z0 = hero.z; }
    const begun = hero.act.t < t - GRACE;
    if (!seen && (Math.hypot(hero.x - x0, hero.z - z0) > MOVE || (begun && (hero.phase === 'wind' || hero.phase === 'hit')) || (hero.phase === 'dodge' && hero.dodgeT < t - GRACE))) {
      seen = true;
      run.lines.say(FIRST, 2.6, 'low', 9);
      hero.light = Math.max(Math.min(hero.light, 0.06), hero.light - PRICE);
      stage.wisp.wound?.(PRICE, { x: 0, y: 1, z: 0 }); stage.post.hit?.(0.8); run.g.juice.buzz(60);
      stage.cam.shake(0.08, 0.5);
      bus.emit('eye', { state: 'seen' });
    }
    return t >= OPEN;
  };
  stage.eye.close(); director.eye(false); run.eyeOpen = false;
  if (!seen && hero.alive) relics.grace = Math.max(relics.grace, 1);          // it did not see you: something is owed
  bus.emit('eye', { state: seen ? 'saw' : 'closed' });
  t = 0;
  yield (dt) => { t += dt; stage.lights.dark = Math.max(0, 1 - t / 1.4); return t >= 1.4; };
}
