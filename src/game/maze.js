import { QUEST } from '../data/texts.js';
import { hash, makeRng } from '../core/rng.js';
import { nearestFloor } from '../world/collide.js';
import { Errand } from './errand.js';
import { standing } from '../gfx/small.js';
import { thing } from './things.js';

// A gold cup in the middle of a maze (scene `labyrinthe`, src/world/scenes.domaine.js). It is lit as long as nobody touches it. Then the lanterns go out one after the other, from the way in to the middle, and somebody has come in behind him.
// He does not know where he is either: he goes to where he has heard him last. There is one door in each hedge, and two ways round to it.
//   full   the cup is there      taken   it is dark, and he is coming
export const CUP = 'hanap';
const FIRST = 1.4, EACH = 2.6, COMES = 5.5, SEES = 6.5, THERE = 2.1, LISTENS = 1.8, GUESS = 0.35;            // seconds to the first lantern, and to each of the next ones; until he has come in; metres: he sees him; he is where the noise was; how much further he hears than the others; how often he goes the right way when he has heard nothing

export class Maze extends Errand {
  constructor(quests) { super(quests, 'maze'); this.leaves(); }
  leaves() { for (const l of this.lamps || []) l.sprite?.remove?.(); this.cup?.removeFromParent(); this.cup = null; this.lamps = []; this.at = null; this.state = 'none'; this.him = null; this.t = 0; this.out = 0; this.ghost = null; }
  reset() { this.leaves(); }
  dispose() { this.leaves(); }
  enter(build) {
    if (this.state === 'taken' && this.ctx.hero.alive && this.ctx.things.has(CUP)) this.ctx.bus.emit('deed', { of: 'park_cup' }); this.leaves(); const { marks = {}, props, seed } = build; if (!marks.maze) return; const { stage, kit, hero } = this.ctx; this.at = marks.maze; this.state = 'full'; this.rng = makeRng(hash(seed ?? 1, 1759));
    this.lamps = marks.maze.lamps.map(({ i, light }) => { const p = props[i]; return { p, sprite: stage.sprite?.(p.id, p.x, p.z, { s: p.s, flip: p.flip }) || null, light: stage.lights?.fires?.[light] || null }; }); const by = hero.body?.weapons?.small; if (by?.shape && stage.scene) { this.cup = standing(by, 'goblet', { x: marks.cup.x, y: marks.cup.high, z: marks.cup.z, k: 2 }); stage.scene.add(this.cup); }
    this.put('cup', { x: marks.cup.x, z: marks.cup.z + 0.75 }, { high: marks.cup.high, reach: 1.2 }); kit.bodies?.([{ type: 'maudit' }]);
  }
  *touched(m) {
    if (this.state !== 'full') { m.done = true; return; } const how = yield* this.asks(m, 'maze', 'maze', ['take', 'leave']); if (how !== 'take' || this.state !== 'full') return; m.done = true; let got = false; yield* this.hands([thing(CUP)], m, () => { got = true; }); if (!got) { m.done = false; return; } this.takes();
  }
  takes(told = false) { if (this.state !== 'full') return; this.state = 'taken'; this.t = 0; this.cup?.removeFromParent(); this.cup = null; this.ctx.director.waits = true; this.ctx.director.cleared = false; if (!told) this.say({ s: 'taken' }); }

  update(dt) {
    if (this.state !== 'taken' || !(dt > 0)) return; this.t += dt; const { audio, stage, hero, director } = this.ctx;
    while (this.out < this.lamps.length && this.t > FIRST + this.out * EACH) { const l = this.lamps[this.out++], t = stage.cam?.target || hero; if (l.light) l.light.lit = 0; audio?.stuff?.('snap', { dur: 0.18, gain: 0.3, rate: 0.7, x: l.p.x - t.x, z: l.p.z - t.z }); }
    if (!this.him) { this.him = this.ctx.enemies.find((e) => e.group === 'maze') || null; if (this.him) { director.waits = false; this.run.lines.say(QUEST.maze.out, 3, 'low', 5); } else if (this.t > COMES && this.leads && !this.sent) { this.sent = true; const q = nearestFloor(this.at.door.x, this.at.door.z + 1.6, this.ctx.world, 0.6, {}); director.add({ type: 'maudit', weapon: 'or', x: q.x, z: q.z, yaw: Math.PI, trigger: 'hunt', group: 'maze' }).emerge?.(); } }
  }
  // Where he goes: to what he has heard, and when he is there and there is nobody, somewhere else.
  step() {
    const { him: e } = this; if (!e || !e.alive || e.strings) return; const { hero, director: d } = this.ctx, far = Math.hypot(hero.x - e.x, hero.z - e.z), sees = far < 1.6 || (far < SEES && d.kit.lineOfSight(e.x, e.z, hero.x, hero.z, this.ctx.world, 1) !== false); if (sees || !hero.alive) { e.quarry = null; this.ghost = null; return; }
    if (!this.ghost) this.ghost = { x: hero.x, z: hero.z, vx: 0, vz: 0, alive: true, ghost: true, loud: true }; const g = this.ghost; if (d.noise * LISTENS > far * 0.8) { g.x = d.sound.x; g.z = d.sound.z; g.loud = true; }
    if (Math.hypot(g.x - e.x, g.z - e.z) < THERE) { const { x, z, half } = this.at, a = this.rng.range(0, 6.283), r = half * this.rng.range(0.4, 0.95), q = this.rng.chance(GUESS) ? hero : { x: x + Math.cos(a) * r, z: z + Math.sin(a) * r }, p = nearestFloor(q.x, q.z, this.ctx.world, 0.6, {}); if (this.ctx.flow.dist(p.x, p.z) < 1e3 && Math.hypot(p.x - e.x, p.z - e.z) > THERE) { g.x = p.x; g.z = p.z; g.loud = false; } }
    e.quarry = g;
  }
  told({ s }) { if (s === 'taken') this.takes(true); }
  welcomes(seat) { if (this.state === 'taken') this.say({ s: 'taken' }, seat); }
}
