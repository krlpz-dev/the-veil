import { yawOf } from '../core/mathx.js';
import { hash, makeRng } from '../core/rng.js';
import { courtier } from '../data/wear.js';
import { nearestFloor } from '../world/collide.js';
import { Errand } from './errand.js';

// The park and those who hunt in it. A hedge is not a wall: one walks into it, and whoever is inside is hardly seen any more. Those who were after him lose him there, and look for him where he went in.
//   marks.hedges   [[x1, z1, x2, z2, r]]    where they are: from one end to the other, and how far on each side
// There is no hunt as long as nobody calls one. Whoever beats the hedges has a horn (game/ai/rabatteur.js); once it has been heard, somebody from the court comes with his dogs, from where one does not look. Once in each place.
//   quiet   nobody has called       called   they are on their way        over   they have come
// When there are several of them the first one sends the pack.
const DOUBTS = 0.7, LOOKS = [3.5, 6], BESIDE = 1.15;                  // seconds until whoever does not see him begins to look for him, and how long; metres: he can be touched
const COMES = [3.4, 4.8], EACH = 0.5, FAR = 7, MOST = 9;                         // seconds from the horn to the first of them; from one to the next; metres from him, where they come in; how many of them can be up at once
const RUSTLE = 0.42, FRESH = 1.6, CHASED = 7;                                    // seconds from one rustle to the next, while he moves; seconds: he has just been in there; seconds before those who are after the veil are there

export class Park extends Errand {
  constructor(quests) { super(quests, 'park'); this.leaves(); this.off = this.ctx.bus.on('kill', (e) => this.falls(e)); }
  dispose() { this.off(); this.leaves(); }
  leaves() { this.hedges = null; this.state = 'none'; this.queue = []; this.left = 0; this.since = 99; this.rustle = 0; if (this.ctx.director) this.ctx.director.hid = false; }
  reset() { this.leaves(); }
  enter(build) {
    this.leaves(); const { marks = {} } = build; if (build.biome !== 'domaine' || !marks.hedges) return; this.hedges = marks.hedges; this.state = 'quiet'; this.rng = makeRng(hash(build.seed ?? 1, 1741)); this.late = this.facts.get('veil') === 'kept' && !build.spawns?.some((s) => s.husband) && /solitude|meute|embuscade/.test(build.kind) && !this.run.node?.rare ? CHASED : 0;
  }
  // Whether somebody would still come.
  get waits() { return this.state === 'quiet' && !this.run.node?.rare && this.facts.get('veil') !== 'back'; }
  inside(x, z) { for (const [a, b, c, d, r] of this.hedges || []) { const u = c - a, v = d - b, k = Math.max(0, Math.min(1, ((x - a) * u + (z - b) * v) / (u * u + v * v || 1))); if (Math.hypot(x - a - u * k, z - b - v * k) < r) return true; } return false; }

  // ---- in the hedge --------------------------------------------------------------------------------------------------------
  step(dt) {
    if (!this.hedges) return; const { hero, enemies, director } = this.ctx, hid = (director.hid = hero.alive && this.inside(hero.x, hero.z)); this.since = hid ? 0 : this.since + dt; if (!hid) { for (const e of enemies) if (e.sought) e.sought = 0; return; }
    if (Math.hypot(hero.vx || 0, hero.vz || 0) > 0.4 && (this.rustle -= dt) <= 0) { this.rustle = RUSTLE; this.rustles(hero, 0.3); }
    for (const e of enemies) { if (!e.alive || !e.aware || e.strings || e.still) continue; e.sought = e.astray > 0 || e.blow || e.act || e.d < BESIDE ? 0 : (e.sought || 0) + dt; if (e.sought > DOUBTS) { e.sought = 0; e.lose(e.rng.range(...LOOKS)); } }
  }
  // Leaves, wherever something goes into them.
  rustles(p, gain) { const { audio, stage, hero } = this.ctx, t = stage?.cam?.target || hero; audio?.stuff?.('cloth', { dur: 0.36, gain, rate: 1.7 + 0.3 * Math.random(), x: p.x - t.x, z: p.z - t.z }); stage?.fx?.chips?.({ x: p.x + Math.sin(p.yaw) * 0.5, y: 0.85, z: p.z + Math.cos(p.yaw) * 0.5 }, { x: 0, y: 0.5, z: 0 }, 3, 'earth'); }
  falls({ target: e, attacker }) {
    if (!e || !this.hedges) return; const { hero, bus } = this.ctx; if (attacker && attacker !== hero) return; if (e.type === 'rabatteur' && !e.brain.blew && this.state === 'quiet') bus.emit('deed', { of: 'park_silent' }); if (this.since < FRESH && Math.hypot(e.x - hero.x, e.z - hero.z) < 3) bus.emit('deed', { of: 'park_hedge' });
  }

  // ---- the horn ------------------------------------------------------------------------------------------------------------
  sounds(e, told = false) {
    if (this.state !== 'quiet') return; const { audio, stage, hero, ui, director } = this.ctx, t = stage?.cam?.target || hero; this.state = 'called'; audio?.stuff?.('horn', { dur: 3.4, gain: 0.62, x: e.x - t.x, z: e.z - t.z }); ui?.buzz?.([20, 60, 40]); if (!told) this.say({ s: 'horn', x: e.x, z: e.z }); director.waits = true; director.cleared = false; this.calls(); this.run.omens?.flight?.(9, e.x, e.z);
  }
  // Who comes: one of the court and two dogs, and then more of them.
  calls() {
    const { rng } = this, climb = this.run.node?.climb || 0, { kit } = this.ctx; let at = rng.range(...COMES); const sends = (s) => { this.queue.push({ at, s }); at += EACH; };
    this.from = this.door(); if (this.facts.get('hound') !== 'named') for (let n = 0; n < 2; n++) sends({ type: 'chien', sent: true, pose: 'stand' }); for (let n = 1 + (climb > 0.45) + (climb > 0.8 && rng.chance(0.5)); n > 0; n--) sends({ type: 'courtisan', weapon: 'doree', look: courtier(rng) }); kit.bodies?.(this.queue.map((q) => q.s));
  }
  // Out of the picture when that is possible, and never on top of him.
  door() {
    const { build, hero, director, net, flow } = this.ctx, all = [hero, ...(net?.there || [])].filter((h) => h.alive !== false), list = [build.entry, ...build.exits.filter((e) => !e.trail)]; for (const l of build.lanes || []) for (let i = 0; i < l.length; i += 3) list.push({ x: l[i][0], z: l[i][1] });
    let best = null, top = -1e9; for (const p of list) { const d = Math.min(...all.map((h) => Math.hypot(p.x - h.x, p.z - h.z))); if (d < FAR || (flow?.dist?.(p.x, p.z) ?? 0) > 1e3) continue; const v = this.rng.range(0, 2) - Math.abs(d - 11) * 0.4 - (director.visible(p, 0.3) ? 6 : 0); if (v > top) { top = v; best = p; } } return best || build.entry;
  }
  sends({ s }, i) { const { director, world, hero } = this.ctx, a = i * 2.4, p = this.from, q = nearestFloor(p.x + Math.sin(a) * 0.8, p.z + Math.cos(a) * 0.8, world, 0.4, {}); director.add({ ...s, x: q.x, z: q.z, yaw: yawOf(hero.x - q.x, hero.z - q.z), trigger: 'hunt', group: 'park' }).emerge?.(); }

  update(dt) {
    if (!(dt > 0) || this.run.state !== 'place') return; const { director, enemies } = this.ctx; if (this.late > 0 && this.state === 'quiet' && !director.frozen && (this.late -= dt) <= 0 && this.leads) { const e = this.door(); this.sounds(e); }
    if (this.state !== 'called') return; if (!this.leads) { if (enemies.some((e) => e.group === 'park')) { this.state = 'over'; director.waits = false; } return; }
    for (let i = 0; i < this.queue.length; i++) { const q = this.queue[i]; if ((q.at -= dt) <= 0 && director.alive < MOST) { this.queue.splice(i--, 1); this.sends(q, this.queue.length); } } if (!this.queue.length) { this.state = 'over'; director.waits = false; }
  }
  // Nobody comes any more: somebody has told them to stop, or has led them away.
  stops() { this.queue = []; if (this.state !== 'none') this.state = 'over'; this.ctx.director.waits = false; }
  told({ s, x, z }) { if (s === 'horn' && this.hedges) this.sounds({ x, z }, true); }
}
