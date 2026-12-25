import { Order } from './order.js';
import { Aide } from './surgeon.js';
import { Company } from './company.js';
import { Siege } from './siege.js';
import { Park } from './park.js';
import { Ring } from './ring.js';
import { Oldest } from './oldest.js';
import { Chase } from './chase.js';
import { Maze } from './maze.js';
import { Doors } from './doors.js';
import { Watch } from './watch.js';
import { Rooms } from './lodger.js';
import { Aldermen } from './aldermen.js';
import { Daughter } from './daughter.js';
import { Roofs } from './roofs.js';
import { Scaffold } from './scaffold.js';
import { Hearths } from './hearths.js';
import { Basin } from './basin.js';
import { Hammer } from './hammer.js';
import { Embers } from './coaler.js';
import { Giant } from './giant.js';
import { Casting } from './casting.js';
import { Welded } from './welded.js';
import { Panes } from './panes.js';
import { Windows } from './windows.js';
import { Cell } from './cell.js';
import { Office } from './office.js';
import { Belfry } from './belfry.js';

// What lasts longer than one place (src/data/quests.js). facts: what they have done of it, the same for all of them who play together, written down with the life (kept.js). What is carried is an ordinary thing in somebody's bag.
export class Quests {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.facts = new Map(); this.parts = [new Order(this), new Aide(this), new Company(this), new Siege(this), new Park(this), new Ring(this), new Oldest(this), new Chase(this), new Maze(this), new Doors(this), new Watch(this), new Rooms(this), new Aldermen(this), new Daughter(this), new Roofs(this), new Scaffold(this), new Hearths(this), new Basin(this), new Hammer(this), new Embers(this), new Giant(this), new Casting(this), new Welded(this), new Panes(this), new Windows(this), new Cell(this), new Office(this), new Belfry(this)]; this.by = Object.fromEntries(this.parts.map((p) => [p.name, p])); }
  dispose() { for (const p of this.parts) p.dispose(); }
  reset() { this.facts.clear(); for (const p of this.parts) p.reset(); }
  enter(build) { for (const p of this.parts) p.enter(build); }
  update(dt) { for (const p of this.parts) p.update(dt); }
  step(dt) { for (const p of this.parts) p.step(dt); }
  // It has begun: it will be long before another life has it (src/data/seldom.js).
  begins(id) { if (this.facts.get('begun ' + id)) return; this.facts.set('begun ' + id, true); this.run.keeps('quest.' + id); }
  sets(key, value) { this.facts.set(key, value); const { net } = this.ctx; if (net?.busy) net.say('quest', { f: key, v: value }); }
  // What the next place has to know before it is made. What the machine has let through is still in the camp (siege.js).
  // The hunt in the park: over, or worse, or a game that somebody plays (ring.js, chase.js).
  wants(n) {
    const veil = this.facts.get('veil'); if (n.biome === 'domaine') { n = this.by.chase.wants(n); return !n.rare && (veil === 'back' || veil === 'kept') ? { ...n, [veil === 'back' ? 'peace' : 'chased']: true } : n; }
    return this.facts.get('tide') === 'loose' && n.biome === 'camp' && /solitude|meute/.test(n.kind) && !n.quest && !n.rare && !n.precedent ? { ...n, tide: true } : n;
  }
  // Whose bodies have to be there with it.
  get brings() { const { n, bare } = this.by.company; return n > 0 ? [bare ? 'gueux' : 'ancien'] : []; }
  *touches(m) { yield* m.by.touched(m); }
  // The country he goes into next, by any of the ways out: null at the end.
  get ahead() { const { run } = this, l = run.plan?.steps || [], id = String(run.node?.id).replace('*', ''), i = l.findIndex((q) => q.some((n) => n.id === id)); return i < 0 ? null : l[i + 1]?.[0]?.biome || null; }
  told({ p, f, v, ...m }) { if (f) this.facts.set(f, v); else this.by[p]?.told(m); }
  welcomes(seat) { const { net } = this.ctx; if (net?.busy) for (const [f, v] of this.facts) net.say('quest', { f, v }, seat); for (const p of this.parts) p.welcomes(seat); }
}
