import { yawOf } from '../core/mathx.js';
import { hash, makeRng } from '../core/rng.js';
import { soldier, villager } from '../data/wear.js';
import { monk } from '../world/folk.later.js';

// Those who are called by a noise (a door that is forced, a great forge that is lit again), and who come in by the ways of the place, one after the other, from where he does not look.
//   calls(list, o)   list: what each of them is, a type or { type, weapon, look... }        o.gap: seconds from one to the next        o.up: how many at once        o.from: where they come from, when it is not the ways of the place
//   done             true once all of those who were called are dead
// Several players: the first of them brings them in, the others see them come (net).
const FAR = 5.5, GAP = [0.7, 1.7], UP = 4, TOOLS = ['gourdin', 'fourche', 'troncon', 'serpe'];                                                                   // metres from him, at least
export class Crowd {
  constructor(run, group) { this.run = run; this.ctx = run.ctx; this.group = group; this.clear(); }
  clear() { this.queue = []; this.crew = []; this.called = false; this.up = UP; this.from = null; }
  get left() { return this.queue.length + this.crew.filter((e) => e.alive && !e.gone).length; }
  get done() { return this.called && !this.left; }
  calls(list, { gap = GAP, up = UP, from = null, wait = 0.4 } = {}) {
    const { build, director } = this.ctx; this.rng ||= makeRng(hash(build.seed ?? 1, 1901)); this.called = true; this.up = up; this.from = from; let at = wait; for (const q of list) { this.queue.push({ at, ...(typeof q === 'string' ? { type: q } : q) }); at += this.rng.range(...gap); } if (list.length) director.waits = true;
  }
  // What he has on and what he holds, for whoever has nothing of his own.
  dressed({ type, weapon, look }) {
    const { rng } = this, land = this.ctx.build.biome; if (type === 'veilleur') { weapon ??= 'hallebarde'; look ??= soldier(rng, true); } else if (type === 'erudit') look ??= monk(rng, true); else if (type === 'gueux') { weapon ??= rng.pick(TOOLS); look ??= land === 'abbaye' ? monk(rng) : villager(rng); } else if (/^(fondeur|geant|apprenti|bouclier|moignon)$/.test(type)) look ??= villager(rng, 'worker');
    if (type === 'garde' || type === 'ancien') weapon ??= 'epee_rouillee'; if (type === 'moignon') weapon ??= 'troncon'; return { type, weapon: weapon ?? null, look: look ?? null };
  }
  update(dt) {
    if (!this.called) return; const { director, hero, build } = this.ctx; this.crew = this.crew.filter((e) => e.alive && !e.gone);
    for (let k = 0; k < this.queue.length; k++) if ((this.queue[k].at -= dt) <= 0 && this.crew.length < this.up) {
      const { at, x, z, weak, ...q } = this.queue.splice(k--, 1)[0]; void at; const l = (this.from || [build.entry, ...build.exits]).filter((p) => Math.hypot(p.x - hero.x, p.z - hero.z) > FAR), free = l.filter((p) => !director.visible(p, 0.3)), p = x !== undefined ? { x, z } : this.rng.pick(free.length ? free : l.length ? l : [build.entry]);
      const e = director.add({ ...q, ...this.dressed(q), x: p.x + this.rng.range(-0.4, 0.4), z: p.z, yaw: yawOf(hero.x - p.x, hero.z - p.z), trigger: 'hunt', group: this.group, weak: weak ?? (/^frais/.test(q.type) && this.rng.next() > 0.3) }); e.emerge?.(); director.cleared = false; this.crew.push(e);
    }
    director.waits = this.queue.length > 0; if (this.done) this.called = false;
  }
}
