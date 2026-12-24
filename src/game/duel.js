import { Mesh } from 'three';
import { yawOf } from '../core/mathx.js';
import { DUEL } from '../data/texts.js';
import { price } from '../data/prices.js';
import { kneels, reads, rises } from './reach.js';

// The second sword (scene `epee`, src/world/scenes.falaises.js). A noblewoman on her knees, both hands on hers, and another one like it standing in the ground before her. Whoever takes it fights her with it, and with nothing else: no spell, no flask, not what he came with.
// Nothing forces him to: she does not raise her head, and he can walk past.
//   still   she kneels there      on   one of them has taken it: seat      won   she is dead      lost   she has let him live, and she goes away
// What he had is put aside while it lasts (kept). When he wins he finds it again, and her sword is on her. When she wins she takes the best of it and leaves him this much light.
// Several of them: it is between the two of them. The blades of the others meet hers, and hers does not touch them. Her body is moved by the phone of whoever has taken the sword.
export const LENT = 'serment', LIFE = 0.12;
const DEEP = 0.86, TURNED = 0.35, BACK = 1.1, KNEES = 2.4;                                         // metres from the ground to its grip; which way its flat looks; seconds until he has his own weapon in his hands again; seconds he stays down after he has lost
const best = (l) => l.reduce((a, b) => (price(b) > price(a) ? b : a));

export class Duel {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.at = null; this.state = 'none'; this.seat = null; this.kept = null; this.off = this.ctx.bus.on('kill', (e) => { if (e.target === this.her && this.her) this.falls(e.target); }); }
  dispose() { this.off?.(); this.leaves(); }
  leaves() { this.gives(); this.sword?.remove(); this.sword = null; this.at = null; this.her = null; this.state = 'none'; this.seat = null; }
  enter(build) {
    this.leaves(); const at = build.marks?.duel; if (!at) return; this.at = at; this.state = 'still'; this.back = 0; this.her = this.ctx.enemies.find((e) => e.type === 'dueliste') || null;
    this.mark = this.run.marks.add('duel', at.to); this.plants(); this.ctx.ui.brings?.('genou');
  }
  // Point down in the grass, the way hers is.
  plants() {
    const { hero, stage } = this.ctx, arms = hero.body?.weapons, mesh = arms?.meshes?.[LENT]; if (!mesh || !stage.scene) return; const { material: mat } = arms;
    const o = new Mesh(mesh, typeof mat === 'function' ? mat(LENT) : mat), { x, z } = this.at, c = Math.cos(TURNED), v = Math.sin(TURNED); o.matrixAutoUpdate = false; o.name = 'small';
    o.matrix.set(c, 0, -v, x, 0, -1, 0, DEEP, -v, 0, -c, z, 0, 0, 0, 1); o.matrixWorld.copy(o.matrix); stage.scene.add(o); this.sword = { remove: () => o.removeFromParent() };
  }
  get me() { return this.ctx.net?.busy ? this.ctx.net.seat : 0; }
  get on() { return this.state === 'on'; }
  // Is he the one who fights her?
  get mine() { return this.on && this.seat === this.me; }
  say(m, seat) { this.ctx.net?.say?.('duel', m, seat); }

  // ---- he stands before it -----------------------------------------------------------------------------------------------
  *deals(m) {
    const { run, at } = this, { hero, ui } = this.ctx; if (this.state !== 'still' || !this.her?.alive) return; const still = () => hero.alive && hero.phase === 'free' && (this.state === 'still' || this.mine);
    run.hold(); hero.gaze = yawOf(at.x - hero.x, at.z - hero.z); run.look((at.x + hero.x) / 2, at.z - 1, 0.8, 1.12); yield 0.6;
    const how = still() ? yield* reads(run, ui.meet({ art: 'genou', line: DUEL.line, ways: ['yes', 'no'].map((w) => ({ how: w, text: DUEL[w] })), ends: { yes: DUEL.taken, no: DUEL.left }, chosen: (w) => { if (w === 'yes' && this.state === 'still') this.begins(this.me); return w; } }), still) : null;
    if (how === 'yes' && this.mine) { kneels(hero); yield 0.45; this.sword?.remove(); this.sword = null; this.lends(); rises(hero); this.rouses(); yield 0.7; }
    hero.gaze = null; run.look(null); yield 0.2; run.release(); m.away = false; m.asked = how === 'no';
  }
  begins(seat, told = false) {
    if (this.state !== 'still') return; const { her } = this; this.state = 'on'; this.seat = seat; this.mark.done = true;
    if (!her) return; if (this.mine) her.claim(); her.sworn = seat; if (!told) this.say({ s: 'on', w: seat }); else { this.sword?.remove(); this.sword = null; }
  }
  rouses() { const { her } = this; if (!her?.alive) return; her.stirs(); her.notice(); }
  lends() {
    const { things, hero } = this.ctx, { at } = things; this.kept = { held: at.held, rest: at.rest }; at.held = { kind: 'weapon', id: LENT }; at.rest = null; hero.sworn = true; things.act();
  }
  // What was his comes back to him.
  gives() { const { things, hero } = this.ctx, k = this.kept; if (!k) return; this.kept = null; things.at.held = k.held; things.at.rest = k.rest; hero.sworn = false; things.act(); }

  // ---- how it ends ---------------------------------------------------------------------------------------------------------
  falls(e) { if (this.state === 'none' || this.state === 'won') return; const mine = this.mine; this.state = 'won'; this.run.marks.spoils(e, { on: [LENT] }); if (mine) this.back = BACK; this.run.lines.say(DUEL.won, 3, 'low', 5); }
  // He has no light left. She was not there to kill him. True: he does not die of it.
  yields() {
    if (!this.mine) return false; const { hero } = this.ctx; hero.light = LIFE; this.ctx.director.eye(true); this.ends(); this.say({ s: 'lost' }); this.run.script(this.kneels()); return true;
  }
  // Over the edge there is nobody to let him live, but what he had is still his.
  drops() { if (!this.mine) return; this.gives(); this.ends(); this.say({ s: 'lost' }); }
  ends() {
    const { her } = this; this.state = 'lost'; if (!her?.alive) return; if (!her.strings && (her.blow || her.act)) her.cancel(); her.spawn.goes = this.at.road; her.aware = false; her.eyesTo = 0; her.ward = true; if (!her.strings) { her.hold = her.fright = 0; her.setPhase('free'); her.brain.go('dormant'); }
  }
  *kneels() {
    const { hero, director, stage } = this.ctx, { run } = this; run.hold(); hero.cancel?.(); hero.body.anim.pose('kneel', { blend: 0.3 }); if (this.her) hero.gaze = yawOf(this.her.x - hero.x, this.her.z - hero.z); run.look(hero.x, hero.z - 0.8, 0.8, 1.2); stage.lights.dark = 0.45; yield 0.9;
    const own = [this.kept?.held, this.kept?.rest].filter(Boolean), t = own.length ? best(own) : null; if (t) { if (t === this.kept.held) this.kept.held = this.kept.rest; this.kept.rest = null; } this.gives(); if (t) this.ctx.bus.emit('things', { thing: t, place: null });
    director.eye(false); run.lines.say(t ? DUEL.lost : DUEL.spared, 3.6, 'low', 5); yield KNEES; stage.lights.dark = 0; hero.gaze = null; hero.body.anim.pose(null, { blend: 0.35 }); run.look(null); yield 0.4; run.release();
  }

  update(dt) {
    if (!this.at || !(dt > 0)) return; if (this.back > 0 && (this.back -= dt) <= 0) this.gives();
    const { net } = this.ctx, { her } = this; if (this.on && net?.busy && net.leads && !this.mine && (!net.ally(this.seat) || net.ally(this.seat).away)) { this.ends(); this.say({ s: 'lost' }); }                 // whoever had taken the sword is not there any more
    if (this.state === 'lost' && her?.alive && !her.strings) her.ward = true;
  }

  // ---- the others ----------------------------------------------------------------------------------------------------------
  told({ s, w }) { if (!this.at) return; if (s === 'on') this.begins(w, true); else if (s === 'lost' && this.on) this.ends(); }
  welcomes(seat) { if (this.state !== 'none' && this.state !== 'still') { this.say({ s: 'on', w: this.seat }, seat); if (this.state === 'lost') this.say({ s: 'lost' }, seat); } }
}
