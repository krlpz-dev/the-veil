import { Masse } from './masse.js';

// What the Void has left of several people (anim/graft.js). They are slow, they hit as hard as a beam that comes down, and there is always something in them that does not want to.
//   Jumeaux   one strikes, the other asks for help. He pulls back after every blow, and that is when one goes in. Cut him off, and the one who is left does not know what to do any more.
//   Multiple  he goes on three, bent over one long arm. He stands up, throws himself straight in front of him and strikes with whatever comes first: one has to get out of his line. Then he has nothing left, and he breathes.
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

// Once he has thrown himself he strikes at what is in front of him, and between two blows he comes round a little: whoever keeps stepping aside ends up behind him. It is there that the last one falls, and he falls with it. He does not stop before he has nothing left. Then he lies there and can do nothing but breathe: that is when he dies. After that he gets away from what is too close, and it begins again.
const BLOWS = [3, 5], SPENT = [3.4, 4.2], ROUND = [0.9, 1.5], FROM = 4.6, RUNS = 2.1;                   // how many between the first one and the last; seconds he has no strength left; seconds he takes to get his room back; metres from which he throws himself; how much faster he goes then
const THREE = { idle: 'idle_x', walk: 'walk_x', run: 'walk_x' }, WILDLY = { lead: 0, spin: 0.6, free: true }, BEHIND = 0.9;          // BEHIND: radians from what he faces; further round than that, he lets himself fall backwards
const LAST = { croule: 1, renverse: 1 };
export class Multiple extends Several {
  constructor(e) { super(e); this.heavy = 'croule'; this.left = 0; this.worn = 0; this.turnIn = 1; e.body.anim.style(e.hasR ? THREE : BARE); }
  get load() { return this.left > 0 ? RUNS : 1; }
  step(dt) { const e = this.e; super.step(dt); if (this.state !== 'spentout' && !(e.hold > 0)) e.opened = 0; }
  hunt(dt) {
    const e = this.e; e.watch(); if (!e.hasR) { this.goes(dt, 1.2, 0.2); return; }
    if (e.los && this.next <= 0 && e.d < FROM && Math.abs(e.off) < 0.35 && this.may('elan', dt, { lead: 0.2, spin: 0.6 })) { this.left = Math.round(this.rng.range(...BLOWS)) + 1; this.last = 'pleut_d'; return; }
    this.goes(dt, 1.6, 0.2);
  }
  // Anything but the same one again.
  reaches() { const l = (this.e.hasL ? ['pleut_d', 'pleut_g', 'rafle'] : ['pleut_d', 'croule']).filter((n) => n !== this.last); return this.rng.pick(l); }
  after(name) {
    const e = this.e; if (LAST[name] || this.left <= 0 || e.blocked > 0.25 || !e.director.visible(e, 0.05)) { this.tires(name); return; }
    this.left--; const next = this.left > 0 ? this.reaches() : e.hasR && Math.abs(e.off) > BEHIND ? 'renverse' : 'croule'; this.last = next;
    if (!e.attack(next, { ...WILDLY, creep: 9, spin: next === 'renverse' ? 1 : WILDLY.spin, k: LAST[next] ? 1 : this.rng.range(0.85, 1.35) })) this.tires();
  }
  tires(name) { this.left = 0; this.back = name === 'renverse'; this.worn = this.e.now + this.rng.range(...SPENT); this.go('spentout'); this.e.opened = 0.1; this.e.director?.voice?.(this.e, 'idle'); }
  spentout() { const e = this.e; e.stop(); if (this.back) e.rest(); e.pose(this.back ? 'vide_r' : 'vide_x'); e.opened = 0.1; if (e.now >= this.worn) this.leaves(); }
  get reels() { return this.back ? 'mal_r' : null; }
  // On his back: he has to get over his arm first.
  rises() { const e = this.e; e.stop(); e.rest(); e.pose('leve_r'); if (this.t > 1.3) this.leaves(); }
  leaves() { if (this.back) { this.back = false; this.worn = this.e.opened = 0; this.go('rises'); return; } this.worn = this.e.opened = 0; this.way = this.rng.chance(0.5) ? 1 : -1; this.go('moves', this.rng.range(...ROUND) * this.haste); }
  // Out of reach, and round him.
  moves(dt) { const e = this.e; e.watch(); this.circle(3.4, e.fast, this.way, dt); if (this.t > this.until) { this.next = 0; this.go('hunt'); } }
  // Whoever stops him in the middle of it has stopped him. The blows he takes when he is spent do not give him back his strength.
  resume() { if (this.left > 0) this.tires(); else if (this.worn > this.e.now) this.go('spentout'); else if (this.worn) this.leaves(); else super.resume(); }
  holds(r) { const e = this.e; return r.sever > 4 || (r.sever > 2 && e.hp > e.maxHp * 0.45); }                 // what he stands on does not come off
  maimed() { const e = this.e, was = e.poise; super.maimed(); if (e.hasR) { e.poise = was; e.body.anim.style(THREE); } }
}
