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

export class Multiple extends Several {
  constructor(e) { super(e); this.heavy = 'abattent'; e.body.anim.style(e.hasR || e.hasL ? { idle: 'idle_x', walk: 'walk_x', run: 'walk_x' } : BARE); }
  hunt(dt) {
    const e = this.e; e.watch(); if (!e.hasR && !e.hasL) { this.goes(dt, 1.2, 0.2); return; }
    if (!this.strikes(dt, e.hasR && e.hasL ? 'enlace' : 'abattent', 'abattent', 1.75, 2)) this.goes(dt, 1.4, 0.2);
  }
  spent(b) { const e = this.e; if (b.name === 'enlace' && b.landed) e.director.snare(e, 1.5, true); }
  holds(r) { const e = this.e; return r.sever >= 3 && r.sever <= 6 && e.hp > e.maxHp * 0.5; }
  maimed() { const e = this.e, was = e.poise; super.maimed(); if (e.hasR || e.hasL) { e.poise = was; e.body.anim.style({ idle: 'idle_x', walk: 'walk_x', run: 'walk_x' }); } }
}
