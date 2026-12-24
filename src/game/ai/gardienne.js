import { Brain } from './brain.js';

// What keeps him who writes. She was asleep across the way, on her sword. She does not run after anybody: there is nowhere to go behind her, and nobody goes there.
// Mood 1: the sword, one blow at a time, and her hand for whoever comes close. 2: the sword comes back the other way, and she follows its point from far. 3: she stands up, and falls.
// She stops for nothing. Whoever stays under her arm too long sees her leave in three strides, and then there is the whole length of the sword between them. What she does takes long, and what she leans on afterwards is within reach: her arm, her face.
const WAKES = 7.4, REST = [[0.5, 1], [0.25, 0.65], [0.1, 0.35]], TURNS = [0.66, 0.32, 0], NEAR = 2.5, LEAVES = 4.6;                           // metres; seconds between two blows; what is left of her when a mood ends; metres under which the sword is too long
export class Gardienne extends Brain {
  constructor(e) { super(e); this.home = 'stalk'; this.mood = 1; this.patience = 1; this.left = 0; this.runs = 3; this.falls = 0; this.close = 0; this.last = ''; this.lies(1); }
  lies(k) { const c = this.e.body.crawl; if (c) c.rest = k; }
  dormant() { const e = this.e; e.stop(); e.rest(); e.ward = false; if (e.d < WAKES && this.ctx.hero.alive) e.notice(); }
  noticed() { const e = this.e; this.lies(0); e.gesture('roar', 2.6, { then: 'stalk', armour: true, face: 0.4 }); }

  get wanted() { const k = this.e.hp / this.e.maxHp - 1e-4; return k > TURNS[0] ? 1 : k > TURNS[1] ? 2 : 3; }
  get least() { return this.e.maxHp * TURNS[this.mood - 1]; }
  on_stalk() { const p = REST[this.mood - 1]; this.patience = this.rng.range(p[0], p[1]) * this.haste; if (this.rng.chance(0.4)) this.side = -this.side; }
  stalk(dt) {
    const e = this.e, h = this.ctx.hero, off = Math.abs(e.off); this.lies(0); if (this.wanted !== this.mood) { this.go('change'); return; }
    e.watch(); this.runs -= dt; this.falls -= dt; this.patience -= dt; const far = e.d - 3.6;
    if (far > 0.5 || !e.los) this.chase(e.d > 6.5 ? e.def.run : e.def.walk * (this.mood > 1 ? 1.25 : 1), 0, dt); else if (this.patience > 0.25) this.circle(3.4, e.def.walk * 0.55, this.side, dt); else e.stop();
    e.faceHero(off > 1.1 ? 1.35 : 1); if (h.phase === 'use' && e.d < 7) this.patience = Math.min(this.patience, 0.1);
    if (this.patience > 0 || !h.alive) return; this.ask -= dt; if (this.ask > 0) return; this.ask = 0.1; this.picks();
  }
  // By how far you are, and on which side of her.
  picks() {
    const e = this.e, r = this.rng, off = Math.abs(e.off), B = e.blows, m = this.mood;
    if (off > 1.25) { if (e.d < 4.2 && r.chance(0.5)) return this.blow(e.off > 0 ? 'back' : 'mow', { spin: 2.1, k: 1.05, lead: 0.3 }); return false; }
    if (m === 3 && this.falls <= 0 && e.d < B.crush.far && off < 0.6 && r.chance(0.5)) { this.falls = 7; return this.blow('crush', { lead: 0.4 }); }
    if (e.d < NEAR && this.close >= (this.rng.chance(0.55) ? 1 : 2)) { this.close = 0; this.go('leaves'); return true; }
    if (e.d < NEAR) return e.off > 0.35 ? this.blow('rake', { lead: 0.4 }) : this.blow(r.chance(0.7) ? 'palm' : 'rake', { hold: r.chance(0.3) ? r.range(0.1, 0.35) : 0, lead: 0.45 });
    if (e.d < B.mow.far) { if (off > 0.6) return false; const it = this.last === 'fell' ? 'mow' : r.chance(0.42) ? 'fell' : 'mow'; this.left = it === 'mow' && m > 1 ? (r.chance(0.7) ? 1 : 0) + (m > 2 && r.chance(0.45) ? 1 : 0) : 0; return this.blow(it, { hold: r.chance(0.35) ? r.range(0.12, 0.4) : 0, lead: it === 'fell' ? 0.55 : 0.4, end: this.left ? 0.55 : 1 }); }
    if (m > 1 && this.runs <= 0 && e.los && off < 0.35 && e.d > B.run.near && e.d < B.run.far && this.blow('run', { lead: 0.6 })) { this.runs = m === 3 ? 4 : 6.5; return true; }
    return false;
  }
  blow(name, o) { const ok = this.e.attack(name, o); if (ok) { this.last = name; this.close = name === 'palm' || name === 'rake' ? this.close + 1 : 0; } return ok; }
  // Away from him, but never into a corner: rather across the Eye, where there is room.
  on_leaves() { const { e } = this, m = this.ctx.build.marks?.medallion || e, x = e.x - e.dx / e.d * 3 + (m.x - e.x) * 0.7, z = e.z - e.dz / e.d * 3 + (m.z - e.z) * 0.7; this.to = { x, z }; }
  leaves(dt) {
    const { e } = this; e.watch(); e.faceHero(1.2); const d = this.goTo(this.to.x, this.to.z, LEAVES, dt); if (this.wanted !== this.mood) { this.go('change'); return; } if (this.t < 1 && d > 0.4 && e.d < 3.9) return;
    this.go('stalk'); if (e.d > 1.8 && Math.abs(e.off) < 0.9) this.blow(e.d > 3.4 && this.mood > 1 && e.d < e.blows.run.far && e.d > e.blows.run.near ? 'run' : this.rng.chance(0.5) ? 'mow' : 'fell', { lead: 0.5 });
  }
  after(name) {
    const e = this.e; if (this.left > 0 && (name === 'mow' || name === 'back') && e.d < 4.9 && this.wanted === this.mood) { this.left--; if (this.blow(name === 'mow' ? 'back' : 'mow', { k: 0.72, lead: 0.45, spin: 1.3, end: this.left ? 0.55 : 1 })) return; if (this.blow('fell', { k: 0.85, lead: 0.5 })) return; }
    this.left = 0; this.go('stalk');
  }
  hurt() { if (this.wanted !== this.mood) { this.e.wrest(); this.go('change'); } }
  shrugs() { return true; }
  resume() { if (this.state === 'change') return; this.go(this.e.aware ? 'stalk' : 'dormant'); }
  // She throws her head back and one hears her. Whoever stands near is thrown away, and until she has finished nothing opens.
  on_change() {
    const e = this.e; this.mood = this.wanted; this.left = 0; e.poiseLeft = e.poise; e.steady = 2.4; e.taken.n = 0; e.ward = true; this.falls = 1; this.runs = 1.5;
    if (e.d < 4) e.repel(26 * (1.2 - e.d / 6)); this.ctx.bus.emit('mood', { who: e, mood: this.mood }); e.director.voice(e, 'attack'); e.gesture('roar', 1.9, { then: 'stalk', armour: true, at: 1.6, fn: () => { e.ward = false; } });
  }
  change() { const e = this.e; e.stop(); if (this.t > 2.2) { e.ward = false; this.go('stalk'); } }
  // Nothing comes off her while she lives.
  holds() { return true; }
}
