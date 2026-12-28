import { yawOf } from '../core/mathx.js';
import { again, keepsake } from './things.js';
import { looks } from '../gfx/small.js';

// Somebody one has been, before anything has happened (src/game/ai/precedent.js is how he fights). He sits there and does not move at all, except his eyes, which do not leave whoever comes. He has one thing left of all he had, and there is light on it.
// One can go round him, stand before him, look at it and leave it: he lets one pass. Whoever takes it has him to fight, without it. Whoever strikes him has him to fight as well, and it falls with him.
//   sits    he waits      up   it has been taken, or he has been struck
// Several of them: it is the same thing on every phone, and it is there once (marks.js).
const HUSH = 0.6, LATE = 1.6;                                                      // seconds before he moves, once his hands are empty; the same, when it is another phone that should have said it
const GLOW = { radius: 2.7, intensity: 1.15 }, HEARS = 6.5;                       // the light on it; metres from where it can be heard
const V = { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } };

export class Former {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.clear(); }
  dispose() { this.clear(); }
  clear() { this.light?.remove(); this.state = 'none'; this.him = this.thing = this.mark = this.light = this.back = null; this.taken = this.heard = false; this.wait = 0; }
  say(m, seat) { const { net } = this.ctx; if (net?.busy) net.say('former', m, seat); }

  enter() { this.clear(); this.meets(); }
  // There can be too many of them for him to be there already (director.js, later).
  meets() {
    const { run, ctx } = this, e = ctx.enemies.find((q) => q.alive && q.baits), p = run.node?.precedent; if (!e) return; this.him = e; this.state = 'sits'; this.hp = e.hp;
    const one = p && keepsake(p, run.shared ? null : (id) => ctx.things.has(id)), id = one && (one.on[0] || one.bag[0]); this.thing = (id && again(id, p)) || null; if (!this.thing) return;
    this.shows(); this.mark = run.marks.add('former', e); this.mark.uid = 'former'; this.light = ctx.stage.pale?.(e.x, 1, e.z, GLOW) || null; this.follows();
  }
  // A weapon lies across his knees, and the one he used is on his back. What can be worn is on him. The rest is in his open hand.
  shows() {
    const { him: e, thing: t } = this; if (t.kind === 'weapon') { this.back = e.weapon === t.id ? e.body.second : e.weapon; if (e.weapon !== t.id) this.arms(t.id, this.back); }
    else if (t.kind !== 'wear' || !this.run.marks.dons(e, t)) { e.gift = true; const id = looks(t); e.body.bring?.(id === 'pouch' && t.kind === 'relic' ? 'jewel' : id); }
  }
  arms(id, back = null) { const e = this.him; if (e.blow || e.act) e.cancel(); e.weapon = id || null; e.body.equip(e.weapon); e.body.bear?.(back); e.rearms(); }
  // Where it is on him.
  at() {
    const { him: { body: b, x, z }, thing: t } = this; if (t.kind === 'weapon' && b.blade?.on) return V.set((b.blade.ax + b.blade.bx) / 2, (b.blade.ay + b.blade.by) / 2, (b.blade.az + b.blade.bz) / 2);
    if (this.him.gift && b.hand) return b.hand(V, 'L'); if (b.head) { b.head(V); V.y -= 0.35; return V; } return V.set(x, 0.9, z);
  }
  follows() { const p = this.at(), m = this.mark; if (m) m.y = p.y; this.light?.pos?.set(p.x, p.y + 0.25, p.z + 0.2); }

  // ---- his hand on it ----------------------------------------------------------------------------------------------------
  *takes(m) {
    const { run, him: e } = this, { hero } = this.ctx, free = () => this.state === 'sits' && !this.taken && e.alive && !e.aware; if (!free() || !run.marks.reaches(m.uid)) return; let got = false;
    run.hold(); hero.gaze = yawOf(e.x - hero.x, e.z - hero.z); run.look((e.x + hero.x) / 2, Math.min(e.z, hero.z) - 0.6, 0.7, 1.3); yield 0.5;
    if (hero.alive && hero.phase === 'free' && free() && run.marks.has(m.uid)) yield* run.marks.offers([this.thing], { x: e.x, z: e.z, high: m.y || 0.8 }, { kept: () => { got = true; this.gives(); }, left: () => {} });
    hero.gaze = null; run.look(null); run.release(); m.away = false; m.asked = !got; if (got) run.marks.empties(m.uid); else run.marks.lets(m.uid);
  }
  // It is not his any more, and nobody will meet him again: one life gives back what another one had, once.
  gives(told = false) {
    if (this.taken || !this.him) return; const { run, him: e, thing: t, ctx } = this, p = run.node.precedent; this.taken = true; if (this.mark) this.mark.done = true; this.light?.remove(); this.light = null; this.wait = told ? LATE : HUSH; if (!told) this.say({ s: 'took' });
    if (e.alive && t) { if (e.gift) { e.gift = false; e.body.bring?.(null); } else if (t.kind === 'weapon') this.arms(this.back); else run.marks.bares(e, t); }
    run.forgets(p); if (p) ctx.bus.emit('deed', { of: 'heir', id: p.t }); ctx.audio.stuff?.('cloth', { dur: 0.6, gain: 0.3, rate: 0.7 });
  }

  update(dt) {
    const { him: e, ctx } = this; if (!(dt > 0)) return; if (this.state === 'none') { if (this.run.node?.precedent) this.meets(); return; } if (!e.alive) { this.over(); return; } if (this.state === 'up') return;
    if (e.aware) { this.over(); return; } if (this.light) this.follows();
    if (e.hp < this.hp - 1e-3 && e.lastBy?.team !== 'dead') { e.notice(); return; } this.hp = e.hp;                    // it was not steel, but it was him all the same
    if (this.taken && (this.wait -= dt) <= 0) { this.wait = 1.2; e.notice(); return; }
    if (this.thing && !this.heard && e.d < HEARS && this.run.playing && e.director.visible(e, 0.12)) { this.heard = true; ctx.audio.stuff?.('halo', { dur: 3.2, gain: 0.13, rate: 0.6, x: e.x, z: e.z }); }
  }
  // He is on his feet, or he will never be. What he held in his hand is in his fist now.
  over() { const e = this.him; this.state = 'up'; e.stirs(); this.light?.remove(); this.light = null; if (this.mark) this.mark.done = true; if (e.gift) { e.gift = false; e.body.bring?.(null); } }
  // What is on him when he is down: nothing if it has been taken, null if nobody knows (run.js).
  left(e) { return e !== this.him ? null : this.taken ? [] : this.thing ? [this.thing.id] : null; }

  // ---- the others --------------------------------------------------------------------------------------------------------
  told({ s }) { if (s === 'took') this.gives(true); }
  welcomes(seat) { if (this.taken) this.say({ s: 'took' }, seat); }
}
