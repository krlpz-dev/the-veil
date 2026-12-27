import { clamp, lerp, smooth, yawOf } from '../core/mathx.js';
import { QUEST } from '../data/texts.js';
import { Errand } from './errand.js';
import { leans, rises } from './reach.js';

// The houses of the town that one goes through (src/world/ville.js: through). Beside each of the two doorways, inside, somebody has left what they shut it with. He pushes it across, and whoever is outside stays there.
// It holds as long as nobody leans on it. A few of them get through it after a while, and it cannot be put back. With both of them across he has the house for himself: he gets his breath again, and some of his light.
//   doors[i].state   'open'      'shut'      'broken'
// The house takes the whole width of the way: whoever is held at one end of it cannot come round to the other.
const TAKES = 0.42, SLIDES = 0.35, BESIDE = 2.05, STANDS = 0.85;                  // seconds: his hands on it, until it is across; metres: from the middle of the doorway to where it waits, and to where he stands for it
const HOLDS = 13, MOST = 2, LEANS = 1.5, THUDS = [0.5, 1.1];                     // seconds one of them needs to get through, how many of them count, from how near; seconds between two blows
const RESTS = 0.022, ENOUGH = 0.34, SOFT = 1.2;                                  // of his light, each second, and in one house; seconds of quiet before it begins
const SHOVES = 5.5;                                                            // m/s: whoever was in the doorway

export class Doors extends Errand {
  constructor(quests) { super(quests, 'doors'); this.leaves(); }
  leaves() { for (const o of this.doors || []) o.wood?.remove?.(); this.doors = []; this.at = null; this.given = 0; this.calm = 0; this.said = false; }
  reset() { this.leaves(); }
  dispose() { this.leaves(); }

  enter({ marks = {} }) {
    this.leaves(); const at = marks.house; if (!at?.doors) return; this.at = at; const { stage } = this.ctx;
    this.doors = at.doors.map((p, i) => {
      const z = p.z - p.side * 0.32, k = p.x > at.x ? -1 : 1, x = clamp(p.x + k * BESIDE, at.x - at.w + 1.1, at.x + at.w - 1.1), o = { ...p, i, state: 'open', left: HOLDS, t: 9, thud: 0, from: { x, z: z - p.side * 0.1 }, to: { x: p.x, z } };
      o.wood = stage.sprite?.('barricade', o.from.x, o.from.z, { s: 0.92, flip: k < 0 }) || null; o.mark = this.put(`door ${i}`, { x: p.x, z: p.z - p.side * STANDS }, { high: 0.8, reach: 0.95 }); o.mark.hot = true; o.mark.i = i; return o;
    });
  }
  within(p, m = 0) { const { at } = this; return !!at && Math.abs(p.x - at.x) < at.w + m && Math.abs(p.z - at.z) < at.h + m; }
  get shut() { return this.doors.length > 0 && this.doors.every((o) => o.state === 'shut'); }

  *touched(m) {
    const o = this.doors[m.i], { run } = this, { hero, audio } = this.ctx; if (!o || o.state === 'broken') { m.done = true; return; } const was = o.state, still = () => hero.alive && hero.phase === 'free' && o.state === was; if (!still()) return;
    run.hold(); hero.gaze = yawOf(o.x - hero.x, o.z - hero.z); leans(hero, { id: 'barrel' }); audio.stuff?.('hinge', { dur: 0.4, gain: 0.35, rate: 0.8 }); let t = 0; yield (dt) => (t += dt) > TAKES || !still(); const ok = still(); rises(hero); hero.gaze = null; run.release(); m.away = false; m.asked = false; m.near = 0; run.marks.lets(m.uid);
    if (ok) this.turns(o, was === 'open' ? 'shut' : 'open');
  }
  turns(o, state, told = false) {
    if (o.state === state || o.state === 'broken') return; const { audio, stage, hero, enemies, world } = this.ctx, k = { x: o.x - hero.x, z: o.z - hero.z }; o.state = state; o.t = 0; if (!told) this.say({ s: state, i: o.i }); const s = world?.solids[o.solid]; if (s) s.off = state !== 'shut';
    if (state === 'broken') { o.mark.done = true; stage.fx?.chips?.({ x: o.x, y: 0.7, z: o.z }, { x: 0, y: 1, z: -o.side * 1.6 }, 14, 'wood'); stage.fx?.dust?.({ x: o.x, y: 0.1, z: o.z }, 1, 9); stage.cam?.shake?.(0.08, 0.3); audio.stuff?.('burst', { dur: 0.5, gain: 0.95, rate: 0.7, ...k }); this.run.lines.say(QUEST.door.breaks, 2.2, 'low', 4); }
    else { audio.stuff?.('hinge', { dur: 0.4, gain: 0.55, rate: 0.75, ...k }); if (state === 'shut') audio.stuff?.('knock', { dur: 0.22, gain: 0.8, rate: 0.6, delay: 0.24, ...k }); }
    if (state === 'shut') { for (const e of enemies) if (e.alive && !e.strings && Math.abs(e.x - o.x) < 1.5 && Math.abs(e.z - o.z) < 0.7) e.kz += o.side * SHOVES; if (!told) this.ctx.bus.emit('deed', { of: 'ville_door' }); }
    this.ctx.director.opened = 0.05;                                                       // everybody looks for another way
  }

  update(dt) {
    if (!this.at || !(dt > 0)) return; const { hero, enemies, audio, stage, growth } = this.ctx;
    for (const o of this.doors) {
      const { wood: w } = o; o.t += dt; if (o.state !== 'broken') o.mark.z = o.z - o.side * STANDS * (o.state === 'shut' && (hero.z - o.z) * o.side > 0 ? -1 : 1);          // whoever is on the wrong side of it when it shuts can push it back from there
      if (w && o.state !== 'broken') { const k = smooth(clamp(o.t / SLIDES)), u = o.state === 'shut' ? k : 1 - k; if (o.t < SLIDES + 0.2) { w.x = lerp(o.from.x, o.to.x, u); w.z = lerp(o.from.z, o.to.z, u); } w.turn = o.shakes > 0 ? Math.sin(o.shakes * 60) * 0.035 : 0; if (o.shakes > 0) o.shakes -= dt; } else if (w) { w.alpha = Math.max(0, 1 - o.t * 3); w.turn += dt * 2; }
      if (o.state !== 'shut') continue; let n = 0; for (const e of enemies) if (e.alive && e.aware && !e.asleep && (e.z - o.z) * o.side > -0.2 && Math.hypot(e.x - o.x, e.z - o.z) < LEANS + e.radius) n += e.def.big ? 2 : 1; if (!n) { o.thud = 0.3; continue; }
      if ((o.thud -= dt) <= 0) { o.thud = lerp(THUDS[1], THUDS[0], clamp((n - 1) / 3)); o.shakes = 0.2; const far = { x: o.x - hero.x, z: o.z - hero.z }; audio.stuff?.('knock', { dur: 0.2, gain: 0.8, rate: 0.5, ...far }); if (o.left < HOLDS / 2) audio.stuff?.('snap', { dur: 0.15, gain: 0.35, rate: 0.7, ...far }); stage.fx?.dust?.({ x: o.x, y: 0.5, z: o.z }, 0.4, 3); }
      if ((o.left -= dt * Math.min(MOST, n)) <= 0 && this.leads) this.turns(o, 'broken');
    }
    // He has the house for himself.
    if (this.shut && this.within(hero) && hero.alive && !enemies.some((e) => e.alive && !e.still && this.within(e))) { this.calm += dt; if (!this.said) { this.said = true; this.run.lines.say(QUEST.door.shut, 2.6, 'low', 3); } if (this.calm > SOFT && this.given < ENOUGH) { const k = Math.min(RESTS * dt, ENOUGH - this.given); this.given += k; growth.give(k); } hero.inhale?.(0.25 * dt); } else this.calm = 0;
  }
  told({ s, i }) { const o = this.doors[i]; if (o) this.turns(o, s, true); }
  welcomes(seat) { for (const o of this.doors) if (o.state !== 'open') this.say({ s: o.state, i: o.i }, seat); }
}
