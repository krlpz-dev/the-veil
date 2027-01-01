import { CASKED, JEWELS } from '../data/jewels.js';
import { yawOf } from '../core/mathx.js';
import { hash, makeRng } from '../core/rng.js';
import { standing } from '../gfx/small.js';
import { kneels, rises, shows } from './reach.js';
import { thing } from './things.js';

// A casket, and a corrupted jewel in it. It is there when the place has room for one (src/world/caches.js) and when a jewel that he has not got is already in his grimoire. One in a life at most, and first those he has never had.
// Each player of a shared game has his own book, so he has his own casket: the others do not see it.
const SEES = 5.5, WIDE = 2.6, HIGH = 0.045, GLINTS = [2.4, 4.2], OPENS = 0.7;                 // metres: from where one sees it shine; how much larger it is than it would be, or nobody would see it; seconds between two glints; how long the lid takes
export class Casket {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.sure = null; this.reset(); }             // sure: the one a tester wants to see (?casket=perles)
  reset() { this.clear(); this.found = false; }
  clear() { this.mesh?.removeFromParent(); this.mesh = this.mark = null; }

  // Which jewels can be in one: those that are in his grimoire.
  get known() { const { profile } = this.ctx; return profile ? CASKED.filter((id) => profile.opens(id)) : []; }
  // A tester sees one everywhere.
  wants(node) { return this.sure ? { ...node, casket: true } : node; }
  enter(build) {
    this.clear(); const at = build.marks?.casket, { things } = this.ctx; if (!at || (this.found && !this.sure)) return;
    const l = (this.sure && JEWELS[this.sure] ? [this.sure] : this.known).filter((id) => !things.has(id)); if (!l.length) return;
    const m = (this.mark = this.run.marks.add('casket', at)); const { profile } = this.ctx, fresh = l.filter((id) => !profile?.knows?.('jewels.' + id)); m.jewel = makeRng(hash(this.run.seed, build.seed ?? 1, 419)).pick(fresh.length ? fresh : l); m.far = SEES; m.shine = GLINTS[0]; this.stands('casket'); this.ctx.ui.brings?.(JEWELS[m.jewel].art);
  }
  stands(id) {
    const { stage, hero } = this.ctx, by = hero.body?.weapons?.small, m = this.mark; this.mesh?.removeFromParent(); this.mesh = null; if (!by?.shape || !stage.scene) return;
    this.mesh = standing(by, id, { x: m.x, y: 0, z: m.z, k: WIDE, foot: HIGH, yaw: m.flip ? 0.42 : -0.42 }); stage.scene.add(this.mesh);
  }
  update(dt) {
    const m = this.mark; if (!m || m.done || m.open) return; const { hero, stage } = this.ctx; if ((m.shine -= dt) > 0) return;
    m.shine = GLINTS[0] + Math.random() * (GLINTS[1] - GLINTS[0]); if (Math.hypot(hero.x - m.x, hero.z - m.z) < SEES * 1.6) stage.fx.glint({ x: m.x, y: 0.2, z: m.z + 0.1 }, 0.6, 'load');
  }

  // He goes down on a knee, the lid gives, and what is in it is all he sees. He takes it or he leaves it there, and that is all. Once he has left it, it is a thing like the others.
  *opens(m) {
    const { run } = this, { hero, audio, stage, ui, bus } = this.ctx, still = () => hero.alive && hero.phase === 'free', first = !m.open, t = thing(m.jewel); let s = 0, how = null;
    run.hold(); hero.gaze = yawOf(m.x - hero.x, m.z - hero.z); kneels(hero); run.look((m.x + hero.x) / 2, m.z - 0.8, 1, 1.45); yield (dt) => (s += dt) > OPENS || !still();
    if (still() && first) {
      m.open = true; this.found = true; this.stands('casket_open'); audio.stuff?.('lock', { dur: 0.3, gain: 0.4, rate: 1.1 }); audio.stuff?.('lid', { dur: 0.4, gain: 0.3, rate: 1.7 }); ui.buzz([8, 60, 16]); stage.fx.dust({ x: m.x, y: 0.2, z: m.z }, 0.18, 2); yield 0.45;
      if (still()) { bus.emit('jewel', { hero, id: m.jewel }); run.views.since = 0; how = yield* shows(run, 'unveils', { art: JEWELS[m.jewel].art, t }, still); }
    }
    if (still() && how !== 'leave') yield* run.marks[how ? 'grants' : 'offers'](how ? t : [t], { x: m.x, z: m.z, high: 0.3 }, { kept: () => { m.done = true; }, left: () => {} });
    rises(hero); hero.gaze = null; run.look(null); m.away = false; m.asked = true; yield 0.2; run.release();
  }
}
