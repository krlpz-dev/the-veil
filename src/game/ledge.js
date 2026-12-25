import { CASTLE as RARE, longAgo } from '../data/seldom.js';
import { shows } from './reach.js';

// The ledge from where one sees the castle of the scholars. It snows, the white wolf sleeps at the edge, and beyond it there is mist.
// It opens for whoever carries the flame (boons.js) and from whom the void has never kept anything (mind.js). As soon as he comes level with the wolf he goes to the edge by himself, looks up, and the castle is there: nobody can walk past it. For anybody else the mist stays shut.
// Whoever has seen it finds the way up behind the ledge (climb): two nobles are looking for the castle there, and once they are dead it comes back, nearer.
// It is on no plan. Whoever carries the flame, and has not lost anything to the void, comes out on it instead of the next place: as soon as there are cliffs, else two places later. The four places are walked one after the other, and then the way goes on where it had stopped.
// While he is there the flame does not grow weaker (boons.js). 
// When there are several of them one flame is enough for all: each phone says whether its hero carries one (theirs), each of them sees the castle for himself, and once one of them has seen it the way up is there for everybody. sure: a tester asks for it, 'flame' with the flame in his hands, 'climb' for the way up, 'gate' for the door, 'hall' for what is behind it, anything else without the flame.
export const NEAR = 3.4, LEVEL = 2.2;                                             // metres: from there he goes to the edge; or as soon as he is that close to being beside it, wherever he walks
const PALE = 0.72, WALKS = 2.2, LATE = 5, SLOW = 6;                               // how much colour the snow leaves; metres a second; seconds he has to get there; seconds a slow network has to bring the painting
const STAYS = 2;                                                                 // of the places for which the flame still burns: he is led there before there are fewer
export const sees = ({ boons, ctx }) => boons.warm > 0 && ctx.mind.top === 1;

export class Ledge {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.sure = null; this.at = null; this.waits = false; this.theirs = new Map(); this.said = ''; }
  reset() { this.leaves(); this.seen = this.done = false; if (/^(flame|climb|gate|hall)$/.test(this.sure)) this.run.boons.warms(); }
  dispose() { this.leaves(); }
  leaves() { if (this.at) this.ctx.stage.post.desat = 0; this.at = null; this.waits = false; }
  // What the flame of any of them is still worth, in places: his own, or that of somebody who is with him. clear: only of those from whom the void has kept nothing.
  flame(clear = true) { const { run, ctx } = this, own = !clear || sees(run) ? run.boons.warm : 0; return Math.max(own, ...(ctx.net?.allies || []).map((a) => { const q = this.theirs.get(a.seat); return q && (q.c || !clear) ? q.w : 0; })); }
  tells(seat) { const { run, ctx } = this, m = { w: run.boons.warm, c: sees(run) ? 1 : 0, s: this.seen ? 1 : 0 }; if (seat === undefined) { const now = `${m.w} ${m.c} ${m.s}`; if (now === this.said) return; this.said = now; } ctx.net.say('ledge', m, seat); }
  told({ w, c, s }, a) { this.theirs.set(a.seat, { w, c }); if (s && this.at) this.seen = true; }
  // The place a tester wants to see.
  node(n, scene = { climb: 'montee', gate: 'chateau', hall: 'salle' }[this.sure] || 'neige') { const { trader, meet, sign, precedent, knight, foe, watcher, ...q } = n; return { ...q, id: n.id.replace('*', '') + '*', biome: scene === 'salle' ? 'cour' : 'falaises', kind: scene === 'montee' ? 'solitude' : 'silence', scene, rare: RARE, exits: [{ side: 'only', next: n.kind, to: n.id.replace('*', '') }], odd: 0, budget: 0 }; }
  // What is behind the place he leaves: the way up, for whoever has seen the castle, then its door (gate.js), for whoever has seen it again.
  after(next, chased = false) {
    if (this.starts(next, chased)) { this.done = true; if (this.run.lake) this.run.lake.due = false; return this.node(next, 'neige'); }                 // one place like that in a life
    if (this.run.gate.open) return this.node(next, 'salle'); if (!this.seen || !this.at) return next; this.seen = false; return this.node(next, this.at.art ? 'chateau' : 'montee');
  }
  starts(next, chased) {
    const { ctx } = this.run, here = ctx.build?.biome; if (this.done || this.sure || this.at || chased || !next || next.rare || here === 'cour' || !this.flame() || !longAgo(ctx.meta || {}, 'place.' + RARE)) return false;
    return next.biome === 'falaises' || here === 'falaises' || next.biome === 'cour' || this.flame() <= STAYS;
  }
  // Whether it shows itself: on the way up it only asks that nobody is left to stop him.
  opens() { return this.at.art ? !this.ctx.enemies.some((e) => e.alive && e.type === 'voile') : this.flame() > 0; }

  enter(build) {
    this.leaves(); this.seen = false; this.theirs.clear(); this.said = ''; if (this.ctx.net?.busy) this.tells(); if (this.run.node?.rare === RARE) { this.done = true; if (this.run.lake) this.run.lake.due = false; }
    const at = build.marks?.ledge; if (!at) return; const { ctx } = this; this.at = at; ctx.stage.post.desat = PALE;
    this.waits = !!at.art || sees(this.run) || !!ctx.net?.busy; this.here = false; if (this.waits) Promise.resolve(ctx.ui.brings?.(at.art || 'scholars')).then(() => { if (this.at === at) this.here = true; });
  }
  update() {
    const { at, run } = this; if (this.ctx.net?.busy) this.tells(); if (!at || !this.waits) return; run.eyeAt = 1e9; const { hero, ui, director } = this.ctx;
    if (!run.playing || ui.busy || run.co.busy || !hero.alive || hero.phase !== 'free' || director.engaged > 0 || !(hero.z < at.z + LEVEL || Math.hypot(at.x - hero.x, at.z - hero.z) < NEAR) || !this.opens()) return; this.waits = false; run.script(this.rises());
  }
  // He goes to the edge, stops, and looks from the wolf up to the castle.
  *rises() {
    const { run, at } = this, { hero, ui } = this.ctx, from = run.g.time, since = () => run.g.time - from, still = () => hero.alive && hero.phase === 'free'; run.hold(); run.look(at.x + at.nx * 1.2, at.z - 0.4, 0.6, 1.08);
    hero.auto = { x: at.x, z: at.z, speed: WALKS }; yield () => !still() || Math.hypot(at.x - hero.x, at.z - hero.z) < 0.3 || since() > LATE; hero.auto = null; if (!still()) { run.release(); this.waits = hero.alive; return; }
    hero.gaze = Math.atan2(at.nx, at.nz); yield 0.7; yield () => this.here || since() > LATE + SLOW; yield* shows(run, 'vision', { art: at.art || 'scholars', pace: 'rise' }, still, ['ledge']); this.seen = true; hero.gaze = null; run.look(null); run.release();
  }
}
