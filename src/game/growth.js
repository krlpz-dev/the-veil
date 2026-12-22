import { PATHS, DEEDS, NOTCH, SCARS, EVERY, need } from '../data/scars.js';
import { WEAPONS, heft } from '../data/weapons.js';
import { inherit } from './keep.js';

// He becomes what he does. What he strikes with, how he gets away, the breath he spends: each deed goes a little way along one of three paths.
// At the end of it, a notch, felt at once. Every third notch a scar is owed to him, and he chooses which.
export class Growth {
  constructor(ctx) {
    this.ctx = ctx; const on = (n, f) => ctx.bus.on(n, f.bind(this));
    this.off = [on('hit', this.hit), on('kill', this.kill), on('sever', this.sever), on('hurt', this.hurt), on('parry', () => this.learn('dexterity', DEEDS.parry)), on('perfect', () => this.learn('dexterity', DEEDS.aside))];
    this.reset();
  }
  dispose() { for (const f of this.off) f(); }

  reset(from = inherit()) {
    this.n = { ...from.notches }; this.part = Object.fromEntries(PATHS.map((p) => [p, 0])); this.scars = new Set(from.scars); this.owed = 0; this.free = 0; this.low = false; this.choices = null;
    this.ctx.relics.apply();
  }
  has(id) { return this.scars.has(id); }
  get notches() { return PATHS.reduce((s, p) => s + this.n[p], 0); }

  // ---- what it changes ----------------------------------------------------------------------------------------------
  // The three numbers of the hero that the things he wears change as well: relics.js multiplies them.
  factor(path) {
    const n = this.n[path], haste = this.low ? SCARS.lid.haste : 1;
    return path === 'breath' ? 1 / (1 + NOTCH.lungs * n) : (1 + (path === 'strength' ? NOTCH.force : NOTCH.skill) * n) * haste;
  }
  // How hard this blow falls, on this one.
  dmg(target, act) {
    let k = 1 + NOTCH.dmg * this.n.strength;
    if (this.has('lip') && !act.heavy && target.alive && target.awake === false) k *= SCARS.lip.dmg;
    return k;
  }
  // The first blow since the weapon was last asleep.
  opens(act) { return !!act.first && this.has('hip'); }
  get window() { return (1 + NOTCH.window * this.n.dexterity) * (this.has('finger') ? SCARS.finger.window : 1); }     // how long the blade stays up
  get aside() { return (this.has('ankle') ? SCARS.ankle.aside : 1) / (1 + NOTCH.aside * this.n.dexterity); }           // what a step aside costs
  get back() { return (1 + NOTCH.back * this.n.breath) * (this.has('lung') ? SCARS.lung.back : 1); }                  // how fast his breath comes back
  get empty() { return this.has('lung') ? SCARS.lung.empty : 1; }                                                     // how long he stays without any
  get load() { return this.has('ribs') ? SCARS.ribs.load : 1; }                                                       // how long the weapon takes to go up

  // ---- deeds --------------------------------------------------------------------------------------------------------
  mine(who) { const h = this.ctx.hero; return who === h || who?.echoOf === h; }
  // An axe asks for strength, a dagger for the hand.
  arm(v) { const f = heft(WEAPONS[this.ctx.hero.weapon]); this.learn('strength', v * f); this.learn('dexterity', v * (1 - f)); }

  hit({ attacker, target, result: r }) {
    if (!this.mine(attacker) || target === this.ctx.hero || !r || r.corpse || r.kind === 'none' || r.kind === 'dodge') return;
    this.arm((DEEDS.blow * (this.ctx.hero.act.heavy ? 2 : 1) + (r.truth ? DEEDS.truth : 0)) * (attacker.echoOf ? 0.5 : 1));
  }
  kill({ attacker, target, result }) {
    if (!this.mine(attacker) && !result?.burn) return;
    const { hero, enemies } = this.ctx; this.arm(DEEDS.kill * Math.sqrt(target.def?.budget || 1));
    if (this.has('belly')) hero.inhale(1);
    if (this.has('knees')) { const { reach, stun } = SCARS.knees; for (const e of enemies) if (e !== target && e.alive && Math.hypot(e.x - target.x, e.z - target.z) < reach + e.radius) e.stun?.(stun, 'stagger'); }
  }
  sever({ target, result }) { if (this.has('palm') && !result?.corpse && target !== this.ctx.hero) this.ctx.hero.inhale(SCARS.palm.breath); }
  hurt({ hero, bite }) { if (hero !== this.ctx.hero || !(bite > 0) || !(hero.light > 0)) return; this.learn('breath', DEEDS.wound); if (this.has('heart')) this.free = SCARS.heart.free; }
  // The hero says so himself: v in parts of a full chest.
  spent(v) { this.learn('breath', DEEDS.spent * v); }
  emptied() { this.learn('breath', DEEDS.empty); }

  learn(path, v) {
    const { hero, relics, bus } = this.ctx; if (!(v > 0) || !hero.alive) return;
    this.part[path] += v;
    while (this.part[path] >= need(this.n[path])) {
      this.part[path] -= need(this.n[path]); this.n[path]++;
      const scar = this.notches % EVERY === 0 && this.scars.size + this.owed < Object.keys(SCARS).length; if (scar) this.owed++;
      relics.apply(); bus.emit('notch', { path, n: this.n[path], scar });
    }
  }
  // How far along the path he is, 0..1.
  along(path) { return this.part[path] / need(this.n[path]); }

  // ---- scars --------------------------------------------------------------------------------------------------------
  // The three that may open now: from the paths he has walked most, rarely all from the same one. They stay the same until he has chosen.
  offer(rng) {
    if (!this.owed) return []; if (this.choices) return this.choices;
    let pool = Object.keys(SCARS).filter((id) => !this.has(id)).map((id) => ({ id, w: 0.35 + this.n[SCARS[id].of] })); const out = [];
    while (out.length < 3 && pool.length) {
      let r = rng.next() * pool.reduce((s, p) => s + p.w, 0), i = 0; while (i < pool.length - 1 && (r -= pool[i].w) > 0) i++;
      const [{ id }] = pool.splice(i, 1), { of, by } = SCARS[id], apart = pool.filter((p) => SCARS[p.id].by !== by); out.push(id);
      if (apart.length >= 3 - out.length) pool = apart; for (const p of pool) if (SCARS[p.id].of === of) p.w *= 0.4;
    }
    return (this.choices = out);
  }
  open(id) {
    if (!this.owed || !SCARS[id] || this.has(id)) return false;
    this.scars.add(id); this.owed--; this.choices = null; this.ctx.relics.apply(); this.ctx.bus.emit('scar', { id }); return true;
  }

  // ---- every step ---------------------------------------------------------------------------------------------------
  step(dt) {
    if (this.free > 0) this.free -= dt;
    const low = this.has('lid') && this.ctx.hero.light < SCARS.lid.light; if (low !== this.low) { this.low = low; this.ctx.relics.apply(); }
  }
}
