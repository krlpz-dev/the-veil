import { Brain } from './brain.js';

// What keeps him who writes. She was asleep across the way, on her sword. She does not run after anybody: there is nowhere to go behind her, and nobody goes there.
// Mood 1: the sword, one blow at a time, and her hand for whoever comes close. 2: the sword comes back the other way, and she follows its point from far. 3: she stands up, and falls.
// She does not strike as it comes: she has a few phrases (SAYS), always the same ones, and each mood has its own. Whoever knows them knows what comes next.
// Steel meets one blow of a phrase, and the next one comes all the same. Met at the very last one, she is open, and for long. What comes from above cannot be met: one is not there any more.
// Her skin is as hard as the ground. Only when she leans on what she has just done, or when she has been opened, does a blade go in as it should.
// She stops for nothing. Whoever stays under her arm too long sees her leave in three strides, and then there is the whole length of the sword between them. What she does takes long, and what she leans on afterwards is within reach: her arm, her face.
const WAKES = 7.4, REST = [[0.45, 0.9], [0.2, 0.55], [0.08, 0.3]], TURNS = [0.66, 0.32, 0], NEAR = 2.5, LEAVES = 4.6;                           // metres; seconds between two blows; what is left of her when a mood ends; metres under which the sword is too long
const SAYS = [                                                                  // what comes one after the other, by mood: from the length of her sword, from far, under her arm
  { at: [['mow'], ['fell'], ['mow', 'back']], far: [], near: [['palm'], ['rake'], ['rake', 'palm']] },
  { at: [['mow', 'back', 'fell'], ['back', 'mow'], ['fell', 'back']], far: [['run', 'back']], near: [['palm', 'rake'], ['rake', 'palm', 'back']] },
  { at: [['mow', 'back', 'mow', 'fell'], ['back', 'fell', 'mow'], ['fell', 'mow', 'back'], ['mow', 'mow', 'back']], far: [['run', 'mow', 'fell'], ['run', 'back', 'mow']], near: [['rake', 'palm', 'rake'], ['palm', 'back', 'fell']] },
];
const KEEPS = 0.75, OPENS = 1.5, NEXT = [0.84, 0.76, 0.7], HOLDS = 0.3, REACH = 5.2;        // what her skin keeps of a blow; seconds she is open; how much sooner the next blow of a phrase comes; how often the last one waits a little; metres after which nobody is there any more to hear the end of it
const SIDE = 0.5, BITES = 0.6, STAR = [0, 0, 6, 8];                              // radians between two of the lines that open; how hard, of what the knight does; how many of them when her mood changes
export class Gardienne extends Brain {
  constructor(e) { super(e); this.home = 'stalk'; this.mood = 1; this.patience = 1; this.said = []; this.runs = 3; this.falls = 0; this.close = 0; this.last = ''; this.lies(1); }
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
    e.faceHero(off > 1.1 ? 1.35 : 1); if (h.phase === 'use' && e.d < 8.6) { this.patience = Math.min(this.patience, 0.05); this.runs = 0; }
    if (this.patience > 0 || !h.alive) return; this.ask -= dt; if (this.ask > 0) return; this.ask = 0.1; this.picks();
  }
  // By how far you are, and on which side of her.
  picks() {
    this.said = []; const e = this.e, r = this.rng, off = Math.abs(e.off), B = e.blows, m = this.mood;
    if (off > 1.25) { if (e.d < 4.2 && r.chance(0.5)) return this.blow(e.off > 0 ? 'back' : 'mow', { spin: 2.1, k: 1.05, lead: 0.3 }); return false; }
    if (m === 3 && this.falls <= 0 && e.d < B.crush.far && off < 0.6 && r.chance(0.5)) { this.falls = 7; return this.says(['crush', 'mow']); }
    if (e.d < NEAR && this.close >= (r.chance(0.55) ? 1 : 2)) { this.close = 0; this.go('leaves'); return true; }
    if (e.d < NEAR) return this.says(this.one('near'));
    if (e.d < B.mow.far) return off < 0.6 && this.says(this.one('at'));
    if (this.runs <= 0 && e.los && off < 0.35 && e.d > B.run.near && e.d < B.run.far && this.says(m > 1 ? this.one('far') : ['run'])) { this.runs = [99, 6, 3.5][m - 1]; return true; }
    return false;
  }
  // Another one than the last time, if she has another.
  one(where) { const l = SAYS[this.mood - 1][where], q = l.filter((p) => p !== this.told); return this.rng.pick(q.length ? q : l); }
  says(phrase) { const [name, ...said] = phrase; if (!this.blow(name, { hold: this.rng.chance(HOLDS) ? this.rng.range(0.12, 0.4) : 0, lead: name === 'run' ? 0.6 : name === 'fell' ? 0.55 : 0.4, end: said.length ? 0.55 : 1 })) return false; this.told = phrase; this.said = said; return true; }
  // The next one. Out of its reach, she goes after him with the point, or it is over.
  goesOn() {
    const e = this.e, { said, mood: m } = this; if (!said.length || this.wanted !== m || !this.ctx.hero.alive) return false; let name = said[0]; if (e.d > REACH) { if (e.d > e.blows.run.far || m < 2) return false; name = 'run'; }
    const last = said.length === 1; if (!this.blow(name, { k: NEXT[m - 1], lead: 0.5, spin: 1.5, hold: last && this.rng.chance(HOLDS) ? this.rng.range(0.1, 0.3) : 0, end: last ? 1 : 0.55 })) return false; said.shift(); return true;
  }
  // Steel has met this one. As long as there is something after it, that changes nothing.
  unbroken() { const e = this.e; if (this.said.length && e.blow) { e.shove(-e.dx, -e.dz, 1.2); return true; } return false; }
  get opens() { return OPENS; }
  shell() { const e = this.e; return e.opened > 0 || (e.blow?.stage === 'recover' && !this.said.length) ? 0 : KEEPS; }
  blow(name, o) { const ok = this.e.attack(name, o); if (ok) { this.last = name; this.close = name === 'palm' || name === 'rake' ? this.close + 1 : 0; } return ok; }
  // Away from him, but never into a corner: rather across the Eye, where there is room.
  on_leaves() { const { e } = this, m = this.ctx.build.marks?.medallion || e, x = e.x - e.dx / e.d * 3 + (m.x - e.x) * 0.7, z = e.z - e.dz / e.d * 3 + (m.z - e.z) * 0.7; this.to = { x, z }; }
  leaves(dt) {
    const { e } = this; e.watch(); e.faceHero(1.2); const d = this.goTo(this.to.x, this.to.z, LEAVES, dt); if (this.wanted !== this.mood) { this.go('change'); return; } if (this.t < 1 && d > 0.4 && e.d < 3.9) return;
    this.go('stalk'); if (e.d > 1.8 && Math.abs(e.off) < 0.9) this.blow(e.d > 3.4 && this.mood > 1 && e.d < e.blows.run.far && e.d > e.blows.run.near ? 'run' : this.rng.chance(0.5) ? 'mow' : 'fell', { lead: 0.5 });
  }
  // What she has struck does not stop where her sword does: the ground goes on (game/wrath.js).
  spent(b) {
    const e = this.e, { wrath } = this.ctx.run || {}, m = this.mood; if (!wrath || !e.alive) return;
    if (b.name === 'fell') for (const o of m > 2 ? [-SIDE, 0, SIDE] : [0]) wrath.rends(e, e.x, e.z, e.yaw + o, BITES); else if (b.name === 'crush') wrath.ring({ e, x: e.x + Math.sin(e.yaw) * 1.6, z: e.z + Math.cos(e.yaw) * 1.6, bite: BITES });
  }
  after() { if (this.goesOn()) return; this.said = []; this.go('stalk'); }
  hurt() { if (this.wanted !== this.mood) { this.e.wrest(); this.go('change'); } }
  shrugs() { return true; }
  resume() { if (this.state === 'change') return; this.go(this.e.aware ? 'stalk' : 'dormant'); }
  // She throws her head back and one hears her. Whoever stands near is thrown away, and until she has finished nothing opens.
  on_change() {
    const e = this.e; this.mood = this.wanted; this.said = []; e.poiseLeft = e.poise; e.steady = 2.4; e.taken.n = 0; e.ward = true; this.falls = 1; this.runs = 1.5;
    if (e.d < 4) e.repel(26 * (1.2 - e.d / 6)); this.ctx.bus.emit('mood', { who: e, mood: this.mood }); e.director.voice(e, 'attack'); e.gesture('roar', 1.9, { then: 'stalk', armour: true, at: 1.6, fn: () => { e.ward = false; } }); const { wrath } = this.ctx.run || {}; if (wrath) { wrath.opens(e); wrath.star(e, STAR[this.mood], BITES); }
  }
  change() { const e = this.e; e.stop(); if (this.t > 2.2) { e.ward = false; this.go('stalk'); } }
  // Nothing comes off her while she lives.
  holds() { return true; }
}
