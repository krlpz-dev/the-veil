import { Masse } from './masse.js';

// What the Void has left of several people (anim/graft.js). They are slow, they hit as hard as a beam that comes down, and there is always something in them that does not want to.
//   Jumeaux   one strikes, the other asks for help. He pulls back after every blow, and that is when one goes in. Cut him off, and the one who is left does not know what to do any more.
//   Multiple  he opens all his arms, and closes them on whoever has stayed there: one has to throw oneself out of them. When nobody was there, it is himself they hold, and they do not let go at once.
const BARE = { idle: 'idle', walk: 'walk', run: 'walk' };

class Several extends Masse {
  get claw() { return this.e.hasR ? this.heavy : 'claw2'; }
  // one: close, two: the other one, further out or from the side
  strikes(dt, one, two, near, far) {
    const e = this.e, off = Math.abs(e.off); if (!e.los || this.next > 0) return false;
    if (e.d < far && off < 0.6) { const name = e.d > near || (this.last === one && this.rng.chance(0.65)) ? two : one; if (this.may(name, dt, { lead: 0.3, spin: 0.8 })) this.last = name; }
    return !!e.blow;
  }
  goes(dt, room, often) {
    const e = this.e; if (e.los && e.d < room) { e.stop(); e.faceHero(); return; }
    this.stumble(dt, 0.7, 1.7, [1, 1, 0.85, 0.2], often); this.chase(e.fast * Math.max(0.25, Math.min(1, this.pace)), this.drift, dt);
  }
}

export class Jumeaux extends Several {
  constructor(e) { super(e); this.heavy = 'abat'; e.body.anim.style(e.hasL ? { idle: 'idle_j', walk: 'walk_j', run: 'walk_j' } : BARE); }
  hunt(dt) {
    const e = this.e; e.watch(); if (!e.hasR) { this.goes(dt, 1.2, 0.2); return; }
    if (!this.strikes(dt, 'abat', 'fauche', 1.6, 1.95)) this.goes(dt, 1.5, 0.3);
  }
  // Wherever the other one is struck, it is at the waist that he comes off.
  holds(r) { const e = this.e; if (r.sever === 4) r.sever = 3; return r.sever === 3 ? e.hp > e.maxHp * 0.7 : super.holds(r); }
  maimed() { const e = this.e, alone = !e.hasL && !this.alone; super.maimed(); if (!e.hasL) e.body.anim.style(BARE); if (alone) { this.alone = true; e.poise = 0; if (e.legs > 1) e.stun(2.6, 'knees'); e.director?.scream?.(e, 0); } }
}

// He strikes with one arm, then with another, and he does not stop before he has nothing left. Then all of them hang, and he can do nothing but breathe: that is when he dies. After that he goes round, and it begins again.
const BLOWS = [3, 5], SPENT = [2.7, 3.4], ROUND = [1.5, 2.4], LATE = 1.3;                   // how many before the last one, from above, with all of them; seconds he has no strength left; seconds he takes to come back; how long an arm waits in the air
export class Multiple extends Several {
  constructor(e) { super(e); this.heavy = 'croule'; this.left = 0; this.worn = 0; this.turnIn = 1; e.body.anim.style(e.hasR || e.hasL ? { idle: 'idle_x', walk: 'walk_x', run: 'walk_x' } : BARE); }
  step(dt) { const e = this.e; super.step(dt); if (this.state !== 'spentout' && !(e.hold > 0)) e.opened = 0; }
  hunt(dt) {
    const e = this.e; e.watch(); if (!e.hasR && !e.hasL) { this.goes(dt, 1.2, 0.2); return; }
    if (e.los && this.next <= 0 && e.d < 1.95 && Math.abs(e.off) < 0.6) { const n = Math.round(this.rng.range(...BLOWS)), one = this.reaches(); if (this.may(one, dt, { lead: 0.3, spin: 0.8, k: 1.55 })) { this.left = n; this.last = one; } if (e.blow) return; }
    this.goes(dt, 1.4, 0.2);
  }
  // One arm, then the other, as long as he has both.
  reaches() { const e = this.e; return !e.hasL ? 'pleut_d' : !e.hasR ? 'pleut_g' : this.last === 'pleut_d' ? 'pleut_g' : 'pleut_d'; }
  after(name) {
    const e = this.e; if (name === 'croule' || this.left <= 0) { this.tires(); return; }
    this.left--; this.go('again'); this.again();
  }
  // Whoever has just been hit is given the time to get up (director.js): the next arm is already in the air, and it waits for him.
  again() {
    const e = this.e, next = this.left > 0 ? this.reaches() : 'croule'; e.stop(); e.faceHero(0.7);
    if (e.attack(next, { lead: 0.3, spin: 0.7, creep: e.d > 1.5 ? 0.9 : 0 })) this.last = next; else if (this.t > LATE) this.tires();
  }
  tires() { this.left = 0; this.worn = this.e.now + this.rng.range(...SPENT); this.go('spentout'); this.e.opened = 0.1; this.e.director?.voice?.(this.e, 'idle'); }
  spentout() { const e = this.e; e.stop(); e.pose('vide_x'); e.opened = 0.1; if (e.now >= this.worn) this.leaves(); }
  leaves() { this.worn = this.e.opened = 0; this.way = this.rng.chance(0.5) ? 1 : -1; this.go('moves', this.rng.range(...ROUND) * this.haste); }
  // Out of reach, and round him.
  moves(dt) { const e = this.e; e.watch(); this.circle(3, e.fast, this.way, dt); if (this.t > this.until) { this.next = 0; this.go('hunt'); } }
  // Whoever stops him in the middle of it has stopped him. The blows he takes when he is spent do not give him back his strength.
  resume() { if (this.left > 0 || this.state === 'again') this.tires(); else if (this.worn > this.e.now) this.go('spentout'); else if (this.worn) this.leaves(); else super.resume(); }
  holds(r) { const e = this.e; return r.sever >= 3 && r.sever <= 6 && (e.hp > e.maxHp * 0.5 || !e.hasL || !e.hasR); }                 // he always keeps one of them
  maimed() { const e = this.e, was = e.poise; super.maimed(); if (e.hasR || e.hasL) { e.poise = was; e.body.anim.style({ idle: 'idle_x', walk: 'walk_x', run: 'walk_x' }); } }
}
