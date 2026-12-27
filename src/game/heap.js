import { hash, makeRng } from '../core/rng.js';
import { yawOf } from '../core/mathx.js';
import { HEAP } from '../data/texts.js';
import { raises } from '../anim/raise.js';
import { thing } from './things.js';

// The arm over the heap (scene `bras`, src/world/scenes.ruines.js). They fought there, and nobody has come for them. In the middle they lie on top of one another, and one of them still holds his sword up.
// Whoever goes round them has nothing to fear. Whoever takes it has all of them on him: those of the heap first, then those of the field, one after the other and each time nearer to the way out. He keeps it if he gets out of there.
//   still   they lie there      up   it has been taken, or one of them has been struck      over   nobody gets up any more
// Several of them: whoever takes it takes it for all of them. The first of them who is there says who gets up, and when.
export const SWORD = 'levee';
const HIGH = 0.5, HANDS = 1.05;                                                    // metres: how high he lies on the others; where his fist is
const HUSH = 1.1, HEAPED = [0.15, 0.7], LAST = 2.6, FIELD = 2.6, NEXT = 1.25, NEAR = 2.4;      // seconds before the first one moves; from one of the heap to the next; until the one who held it; until those of the field, and from one of them to the next; metres: he is upon him, and does not wait for his turn
const MOST = 8, SLOW = 1.5;                                                        // how many are up at once before more of them come; seconds between two of those

export class Heap {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.clear(); }
  dispose() { this.clear(); }
  clear() { this.state = 'none'; this.at = this.holder = this.mark = null; this.all = []; this.more = []; this.t = 0; this.next = 0; this.his = false; }
  get leads() { const { net } = this.ctx; return !net?.busy || net.leads; }
  say(m, seat) { const { net } = this.ctx; if (net?.busy) net.say('heap', m, seat); }

  enter(build) {
    if (this.his && this.ctx.hero.alive) this.ctx.bus.emit('deed', { of: 'bras' });                                                    // he has got out of there with it
    this.clear(); const at = build.marks?.heap; if (!at) return; const { run } = this, { enemies, director } = this.ctx; this.at = at; this.state = 'still'; this.rng = makeRng(hash(build.seed ?? 1, 619));
    this.all = enemies.filter((e) => e.trigger === 'heap').sort((a, b) => a.nid - b.nid); this.holder = this.all.find((e) => e.spawn.holds) || null; this.more = [...(at.more || [])]; director.waits = this.more.length > 0;
    const h = this.holder; if (h) { raises(h.body.asset); h.sleep('raised'); h.lying = true; h.y = HIGH; h.place(); }
    this.mark = run.marks.add('heap', at.to); this.mark.uid = 'heap';
  }

  // ---- his hand on it ----------------------------------------------------------------------------------------------------
  *takes(m) {
    const { run, at } = this, { hero } = this.ctx; if (this.state !== 'still' || !run.marks.reaches('heap')) return; let got = false;
    run.hold(); hero.gaze = yawOf(at.x - hero.x, at.z - hero.z); run.look((at.x + hero.x) / 2, at.z - 0.5, 0.7, 1.2); yield 0.55;
    if (hero.alive && hero.phase === 'free' && this.state === 'still' && run.marks.has('heap')) yield* run.marks.offers([thing(SWORD)], { x: at.x, z: at.z + 0.2, high: HANDS }, { kept: () => { got = true; this.empty(); }, left: () => {} });
    hero.gaze = null; run.look(null); run.release(); m.away = false; m.asked = !got; if (!got) { run.marks.lets('heap'); return; } this.his = true; run.marks.empties('heap'); this.wakes();
  }
  empty() { const h = this.holder; if (!h?.weapon) return; h.weapon = null; h.body.equip(null); this.ctx.audio.stuff?.('iron', { dur: 0.3, gain: 0.3, rate: 0.8 }); }

  // ---- they get up -------------------------------------------------------------------------------------------------------
  // told: one of the others has said it. bare: the sword is gone.
  wakes(told = false) {
    if (this.state !== 'still') return; const { director, audio, stage } = this.ctx; this.state = 'up'; this.t = 0; this.next = SLOW; if (this.mark) this.mark.done = true; if (!told) this.say({ s: 'up', b: this.holder?.weapon ? 0 : 1 });
    director.cleared = false; audio.stuff?.('cloth', { dur: 1.1, gain: 0.5, rate: 0.55 }); stage.fx?.dust?.({ x: this.at.x, y: 0.4, z: this.at.z + 0.3 }, 0.9, 8);
    let i = 0, j = 0; const far = (e) => Math.hypot(e.x - this.at.x, e.z - this.at.z), l = this.all.filter((e) => e !== this.holder).sort((a, b) => far(a) - far(b)); for (const e of l) e.turns = e.group === 'heap' ? HUSH + i++ * this.rng.range(...HEAPED) : HUSH + FIELD + j++ * NEXT; if (this.holder) this.holder.turns = HUSH + LAST;
  }
  update(dt) {
    if (this.state === 'none' || !(dt > 0)) return; const { hero } = this.ctx; if (this.holder?.alive) this.sinks(dt); if (!hero.alive) this.his = false;
    if (this.state === 'still') { if (this.all.some((e) => !e.alive || e.aware || e.hp < e.maxHp)) this.wakes(); return; } if (this.state !== 'up') return; this.t += dt; if (!this.leads) return;
    for (const e of this.all) if (e.alive && e.asleep && (this.t > e.turns || (this.t > HUSH && Math.hypot(hero.x - e.x, hero.z - e.z) < NEAR && e !== this.holder))) e.getUp();
    this.others(dt);
  }
  // He slides down from the others while he gets up.
  sinks(dt) { const h = this.holder; if (h.asleep || h.y <= 0) return; h.y = Math.max(0, h.y - dt * 0.75); h.place(); }
  // There were more of them, further on, where he does not see them yet.
  others(dt) {
    const { director, bus, hero } = this.ctx, left = () => this.all.filter((e) => e.alive).length; if ((this.next -= dt) <= 0 && this.more.length && left() < MOST) {
      const away = (p) => Math.hypot(p.x - hero.x, p.z - hero.z), i = this.more.findIndex((p) => !director.visible(p, 0.6) && away(p) > 5); this.next = SLOW * 0.4;
      if (i >= 0) { const [p] = this.more.splice(i, 1), e = director.add({ ...p, trigger: 'heap', pose: 'lie', group: 'field' }); e.turns = this.t + 0.8; this.all.push(e); this.next = SLOW; } else if (this.t > 40) this.more.pop();
      if (!this.more.length) director.waits = false;
    }
    if (left() === 0 && !this.more.length) { this.state = 'over'; this.say({ s: 'over' }); bus.emit('deed', { of: 'bras_end' }); this.run.lines.say(HEAP.over, 3, 'low', 5); }
  }

  // ---- the others --------------------------------------------------------------------------------------------------------
  told({ s, b }) { if (this.state === 'none') return; if (b) this.empty(); if (s === 'up') this.wakes(true); else if (s === 'over' && this.state !== 'over') { this.state = 'over'; this.more = []; this.ctx.director.waits = false; this.ctx.bus.emit('deed', { of: 'bras_end' }); } }
  welcomes(seat) { if (this.state === 'up' || this.state === 'over') { this.say({ s: 'up', b: this.holder?.weapon ? 0 : 1 }, seat); if (this.state === 'over') this.say({ s: 'over' }, seat); } }
}
