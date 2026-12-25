import { Enemy } from '../actors/enemy.js';
import { clamp, wrapPi, yawOf } from '../core/mathx.js';
import { onFloor } from '../world/collide.js';

// Those who have followed him as far as a fire (hunt.js, 'outside'). They stand where its light ends, black from head to foot, and they look at him.
// They are only seen: they are not among the enemies, nothing of his can touch them, and they keep him from nothing. Whoever walks up to them finds nobody.
//   shows(pack, at, real)   every picture they are there. at: the way in, where they stand
//   clear()                 they are gone
const BLACK = 0.3, LINE = 0.75;                       // no light on them, and no hole in them yet (uVoid, gfx/materials.js); the line round them, or nobody would see them against the dark
const GONE = 1.9, HERE = 3.2, COMES = 0.9;            // metres: nobody is there any more, all of them are; seconds until they have come out of the dark
const APART = 0.8, TURNS = 1.2, PICTURE = 1 / 30;     // metres between two of them; radians a second; the longest step a body is given
const ROW = [0, -1, 1, -2, 2], BACK = [0.5, 1.3, -0.3, -1.1];

export class Outside {
  constructor(ctx) { this.ctx = ctx; this.list = []; this.of = ''; this.k = 0; }
  clear() { for (const e of this.list) e.dispose(); this.list.length = 0; this.of = ''; this.k = 0; }

  shows(pack, at, real) {
    const of = pack.map((s) => s.type).join(); if (of !== this.of) this.calls(pack, at, of);
    if (!this.list.length) return; const { hero, net, director, stage } = this.ctx, dt = Math.min(real, PICTURE); this.k = Math.min(1, this.k + real / COMES);
    for (const e of this.list) {
      const b = e.body, d = Math.min(...[hero, ...(net?.there || [])].map((p) => Math.hypot(p.x - e.x, p.z - e.z))), k = this.k * clamp((d - GONE) / (HERE - GONE));
      e.yaw += clamp(wrapPi(yawOf(hero.x - e.x, hero.z - e.z) - e.yaw), -TURNS * dt, TURNS * dt); e.place(); b.anim.loco(0, e.yaw); if (dt > 0) b.update(dt);
      if (k !== e.shown) { e.shown = k; b.fade?.(1 - k); }
      if (e.hasHead) {                                      // from behind there are no eyes to see
        director.sockets(e); stage?.fx?.eyes?.(e.key, director.pl, director.pr, k, clamp(Math.cos(e.yaw) * 0.5 + 0.65), b.hooded); }
    }
  }
  // Their bodies may still be on their way.
  calls(pack, at, of) {
    this.clear(); this.of = of; const w = this.ctx.kit.bodies?.(pack), make = () => { if (this.of === of) this.stand(pack, at); }; if (w?.then) w.then(make, () => {}); else make();
  }
  stand(pack, at) {
    const { ctx } = this, spots = BACK.flatMap((z) => ROW.map((x) => ({ x: at.x + x * 0.95 + (z > 0.5 ? 0.45 : 0), z: at.z + z }))).filter((p) => onFloor(p.x, p.z, ctx.world));
    pack.forEach((s, i) => {
      const p = spots.find((q) => this.list.every((e) => Math.hypot(e.x - q.x, e.z - q.z) >= APART)); if (!p) return;
      const e = new Enemy(s.type, { ...s, ...p, yaw: yawOf(ctx.hero.x - p.x, ctx.hero.z - p.z), nid: 950 + i }, ctx); e.shown = 0; e.body.fade?.(1); e.body.veil?.(BLACK); e.body.outline?.(LINE); this.list.push(e);
    });
  }
}
