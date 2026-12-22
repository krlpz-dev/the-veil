// Fights without pictures. Everything that thinks is real (src/game/ai, director, player); bodies are light unless `kit` says otherwise.
import { bus } from '../../src/core/bus.js';
import { makeRng } from '../../src/core/rng.js';
import { makeWorld, moveCircle, lineOfSight, floorAt } from '../../src/world/collide.js';
import { Flow } from '../../src/world/flow.js';
import { Player } from '../../src/actors/player.js';
import { Director } from '../../src/game/director.js';
import { planRun, nextNode, generateZone } from '../../src/world/generate.js';
import { StubBody, StubStrike, stubApplyHit } from './stub.js';
import { Bot } from './bots.js';

export const STUB = { Strike: StubStrike, applyHit: stubApplyHit, moveCircle, lineOfSight, floorAt };

// A plain rectangle with a few trunks: enough to turn round.
export function yard(kind = 'solitude', spawns = [], { w = 14, l = 30, solids = [], abyss = false, step = 0 } = {}) {
  const x = w / 2, z = l / 2, b = { minX: -x, maxX: x, minZ: -z, maxZ: z };
  return { seed: 1, biome: abyss ? 'ruines' : 'foret', kind, step, bounds: b, floor: { polys: [[[-x, -z], [x, -z], [x, z], [-x, z]]], abyss }, props: [], decals: [], walls: [], arches: [], lights: [], solids, entry: { x: 0, z: z - 1.5, yaw: Math.PI }, exits: [{ x: 0, z: -z + 1.2, r: 1.5, side: 'only', next: null }], spawns, marks: {} };
}
export const trunks = (rng, n, w = 14, l = 30) => Array.from({ length: n }, () => ({ type: 'circle', x: rng.range(-w / 2 + 1, w / 2 - 1), z: rng.range(-l / 2 + 5, l / 2 - 5), r: rng.range(0.4, 0.8), h: 4 }));

export class Sim {
  constructor({ seed = 1, weapon = 'epee', level = 'decent', kit = STUB, makeBody = null, light = 1, depth = 0 } = {}) {
    this.rng = makeRng(seed); const rng = this.rng;
    const ctx = this.ctx = { enemies: [], rng: rng.fork(), bus, kit, stage: null, audio: null, ui: null, relics: null, meta: { depth }, run: { step: 0 }, time: 0, feel: null };
    ctx.makeBody = makeBody || ((id, w) => new StubBody(id, w, rng.fork()));
    const h = this.hero = ctx.hero = new Player(ctx);
    h.body = ctx.makeBody('hero', weapon); h.equip(weapon); h.light = light;
    this.director = new Director(ctx);
    this.bot = level ? new Bot(h, ctx, level, rng.fork()) : null;
    this.t = 0; this.stop = 0; this.slow = 0; this.log = { hurts: 0, perfect: 0, kills: 0, true: 0, clash: 0, starts: 0, lost: 0, by: {}, notices: 0 };
    const L = this.log;
    this.off = [
      bus.on('hurt', (e) => { L.hurts++; L.lost += e.bite; const n = e.attacker?.type + ':' + (e.attacker?.blow?.name || '?'); L.by[n] = (L.by[n] || 0) + 1; }),
      bus.on('dodge', (e) => { if (e.perfect) { L.perfect++; this.slow = 0.4; } }),
      bus.on('kill', (e) => { L.kills++; if (e.result.crit) L.true++; if (h.alive && e.target.team === 'dead') h.feed(e.result.crit ? 0.12 : 0.05); }),
      bus.on('clash', () => { L.clash++; }), bus.on('notice', () => { L.notices++; }),
      bus.on('phase', (e) => { if (e.phase === 'wind' && e.who.team === 'dead') L.starts++; }),
    ];
  }
  enter(build, followers) {
    const c = this.ctx; c.build = build; this.stats = { ...this.log, by: null }; c.world = makeWorld(build); c.flow = new Flow(c.world);
    this.hero.place(build.entry.x, build.entry.z, build.entry.yaw ?? Math.PI);
    this.director.enter(build, followers); this.t = 0;
    if (this.bot) { this.bot.forget(); const g = build.exits.length ? this.rng.pick(build.exits) : null; this.exit = g; if (!g) { this.bot.goal = null; return; } const f = new Flow(c.world); f.target(g.x, g.z); this.bot.goal = { x: g.x, z: g.z, flow: f }; }
  }
  // One step of game time. The clock of the player's nerves runs in real time: slow motion helps him.
  step(dt) {
    this.t += dt; this.ctx.time += dt;
    if (this.bot) this.bot.step(this.slow > 0 ? dt / 0.3 : dt);
    if (this.slow > 0) this.slow -= dt / 0.3;
    this.hero.step(dt); this.director.step(dt);
    if (this.hero.light <= 1e-6 && this.hero.alive) { this.hero.alive = false; bus.emit('death', {}); }
  }
  get out() { return this.exit && Math.hypot(this.hero.x - this.exit.x, this.hero.z - this.exit.z) < this.exit.r; }
  // Until somebody wins. Returns 'win' | 'dead' | 'time'
  fight(max = 90, dt = 1 / 120) {
    while (this.t < max) { this.step(dt); if (!this.hero.alive) return 'dead'; if (this.director.alive === 0 && this.director.cleared) return 'win'; }
    return 'time';
  }
  // Until the hero has left the place.
  cross(max = 150, dt = 1 / 120) {
    while (this.t < max) { this.step(dt); if (!this.hero.alive) return 'dead'; if (this.out && (this.director.engaged === 0 || this.t > 100)) return 'out'; }
    return 'time';
  }
  dispose() { for (const f of this.off) f(); this.director.destroy(); }
}

// One enemy, one hero.
export function duel(type, { seed = 1, level = 'decent', weapon = 'epee', foe = {}, light = 1, max = 90, kit, makeBody, dt } = {}) {
  const s = new Sim({ seed, level, weapon, light, kit, makeBody });
  s.enter(yard(type === 'noble' ? 'boss' : 'solitude', [{ type, x: 0, z: -1, yaw: Math.PI, group: 0, trigger: type === 'noble' || type === 'precedent' ? 'sight' : 'hunt', ...foe }], { l: 22, step: 1 }));
  const r = s.fight(max, dt);
  const o = { r, t: s.t, first: 0, light: s.hero.light, ...s.log }; s.dispose();
  return o;
}

// A whole descent, in the real places of WORLD. Fires give back half of the light, nothing else is picked up.
export function descend({ seed = 1, level = 'decent', weapon = 'epee', kit, makeBody, dt, depth = 0, meta = { runs: 5 }, from = 0, light = 1, trace = null } = {}) {
  const plan = planRun(seed, { ...meta, depth }), s = new Sim({ seed, level, weapon, light, kit, makeBody, depth });
  let node = from ? plan.steps[from - 1][0] : plan.start, t = 0, follow = [], r = 'won'; const places = [];
  while (node) {
    const build = generateZone(node, meta); build.step = node.step;
    s.enter(build, follow);
    if (node.kind === 'feu') s.hero.feed(0.5);
    const l0 = s.hero.light, k0 = s.log.kills, h0 = s.log.hurts;
    const res = build.exits.length ? s.cross(150, dt) : s.fight(200, dt);
    t += s.t; places.push({ step: node.step, kind: node.kind, res, t: s.t, light: [l0, s.hero.light], kills: s.log.kills - k0, hurts: s.log.hurts - h0 });
    if (trace) trace(places[places.length - 1], s);
    if (res === 'dead') { r = 'dead'; break; }
    if (res === 'time') { r = 'time'; break; }
    follow = s.director.followers; node = build.exits.length ? nextNode(plan, s.exit) : null;
  }
  const o = { r, t, step: places[places.length - 1].step, places, light: s.hero.light, ...s.log }; s.dispose();
  return o;
}
