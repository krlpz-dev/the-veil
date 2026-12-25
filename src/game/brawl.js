import { yawOf } from '../core/mathx.js';
import { hash, makeRng } from '../core/rng.js';
import { BRAWL } from '../data/texts.js';
import { WEAPONS } from '../data/weapons.js';
import { nearestFloor } from '../world/collide.js';
import { offer } from './loot.js';
import { named, thing } from './things.js';

// Two of the living (scene `vivants`, src/world/scenes.village.js). They fight for an open chest, they can hardly stand, and neither of them looks at whoever comes.
//   fight    neither has fallen      seen   he has had his hand in the chest and one of them saw it: they turn round together
//   shares   the one he has helped takes his half and goes      takes   he has only watched: the winner takes all of it and goes      over   it is between him and them, or there is nobody left
// Whoever is struck by him turns to him, and the other one goes on striking: that is how one of them is helped. The one who is left shares, unless he thinks he can have him too (WEAK).
// He can also go: further on he finds the one who has lost, and his sword.
// Several of them: where they are and what they do is on the phone that moves them. Everything else follows from who has struck whom, and everybody sees that.
const WEAK = 0.45, SEES = 7, WIDE = 0.95, HEARS = 5.5;                               // his light, below which the one he has helped tries his luck; metres and radians within which a man who fights sees a hand in the chest; metres from which he knows what they are at
export const BENT = 2;                                                              // seconds he is bent over it
const ALL = 4, COINS = [26, 14], DEAD = { ahead: 5, aside: 1.1 };        // things in it, coins at least and how many more; where the one who has lost lies in the next place, from the door

export class Brawl {
  constructor(run) {
    this.run = run; this.ctx = run.ctx; this.men = []; this.state = 'none'; this.lies = null; const { bus } = this.ctx;
    this.off = [bus.on('hit', (e) => { if (e.attacker?.team === 'hero' && this.men.includes(e.target) && !e.result.corpse) this.struck.add(e.target); }), bus.on('kill', (e) => { if (this.men.includes(e.target)) this.falls(e.target); })];
  }
  dispose() { for (const f of this.off) f(); this.leaves(); }
  leaves() { this.men = []; this.at = null; this.state = 'none'; }
  enter(build) {
    if (this.state === 'fight') this.lies = { ...(makeRng(hash(this.seed, 77)).chance(0.5) ? this.men[0] : this.men[1]).spawn };           // he has left them there: one of them did not live, and the other one went by
    this.leaves(); const at = build.marks?.brawl; if (!at) { this.finds(build); return; }
    this.lies = null; this.at = at; this.seed = build.seed ?? 1; this.men = this.ctx.enemies.filter((e) => e.type === 'vivant'); this.state = 'fight'; this.struck = new Set(); this.heard = false; this.gift = this.went = null; this.pays();
    const m = (this.mark = this.run.marks.add('chest', at)); Object.assign(m, { id: 'chest', flip: at.flip, open: true, uid: 'brawl', who: 'brawl', items: [], coins: 0, sprite: this.ctx.stage.sprite?.('chest_open', at.x, at.z, { flip: at.flip }) || null });
  }
  // Whom each of them strikes at: the other one, as long as he has not turned to somebody else.
  pays() { const [a, b] = this.men; if (!a || !b) return; a.rival = a.aware || !b.alive ? null : b; b.rival = b.aware || !a.alive ? null : a; }
  get left() { return this.men.find((e) => e.alive) || null; }
  say(m, seat) { this.ctx.net?.say?.('brawl', m, seat); }
  step() { if (this.state !== 'none') this.pays(); }

  // ---- the chest -----------------------------------------------------------------------------------------------------------
  // What is in it when a hand goes there: all of it, or the half that was left to him. True: somebody has seen the hand.
  opens(m) {
    if (!this.at || m.filled) return false; const { run } = this, half = this.state === 'shares'; m.filled = true; m.items = offer(run, half ? ALL / 2 : ALL, { weapon: 0.35 }); m.coins = Math.round((COINS[0] + run.rng.next() * COINS[1]) * (half ? 0.5 : 1));
    if (this.state === 'takes') { this.turns(); return true; } if (this.state !== 'fight') return false;
    const { hero, director, world, kit } = this.ctx, sees = (e) => e.alive && Math.hypot(e.x - hero.x, e.z - hero.z) < SEES && Math.abs(Math.atan2(Math.sin(yawOf(hero.x - e.x, hero.z - e.z) - e.yaw), Math.cos(yawOf(hero.x - e.x, hero.z - e.z) - e.yaw))) < WIDE && kit.lineOfSight(e.x, e.z, hero.x, hero.z, world) !== false;
    if (director.stealth <= 0 || !this.men.some(sees)) return false; this.run.lines.say(BRAWL.seen, 2.6, 'low', 5); this.turns(); return true;
  }
  turns(told = false) { if (this.state === 'over') return; this.state = 'over'; if (!told) this.say({ s: 'over' }); for (const e of this.men) if (e.alive) { e.rival = null; e.spawn.goes = null; if (!e.strings) e.notice(); } }

  // ---- one of them is down -------------------------------------------------------------------------------------------------
  falls(e) {
    const o = this.left; if (e === this.went) { if (this.gift) this.run.marks.spoils(e, { on: this.gift }); return; } if (!o || this.state !== 'fight') { this.state = 'over'; return; }
    if (o.aware || this.struck.has(o)) { this.turns(true); return; }
    const helped = this.struck.has(e); this.state = helped ? 'shares' : 'takes'; if (o.strings) return;                                        // the phone that moves him says what he makes of it
    const { hero, net } = this.ctx, near = [hero, ...(net?.there || [])].filter((h) => h.alive).sort((p, q) => Math.hypot(p.x - o.x, p.z - o.z) - Math.hypot(q.x - o.x, q.z - o.z))[0];
    if (helped && near && near.light < WEAK) { this.betrays(); this.say({ s: 'betrays' }); return; } o.rival = null; o.brain.then = helped ? 'nods' : 'rests';
    if (helped) this.run.lines.say(BRAWL.shares, 3.2, 'low', 5);
  }
  betrays() { this.run.lines.say(BRAWL.betrays, 3, 'low', 5); this.turns(true); }
  // He bends over it, then he goes. All of it, if nobody was there before him.
  took(e) {
    const { mark: m } = this; e.spawn.goes = this.at.road; e.brain.then = null; this.went = e; if (this.state === 'takes' && !m.filled) { m.filled = m.done = true; this.gift = offer(this.run, ALL / 2, { weapon: 0.35 }).map(named); this.say({ s: 'took', g: this.gift }); } else this.gift = []; e.brain.go('dormant');
  }

  // ---- further on ----------------------------------------------------------------------------------------------------------
  finds(build) {
    const l = this.lies; if (!l || build.kind === 'boss' || !WEAPONS[l.weapon]) return; this.lies = null; const { world, stage, flow } = this.ctx, { x, z, yaw } = build.entry, s = Math.sin(yaw), c = Math.cos(yaw), k = this.seed % 2 ? 1 : -1;
    for (const d of [DEAD.ahead, DEAD.ahead - 1.2, DEAD.ahead + 1.2, 2.6]) {
      const u = x + s * d + c * k * DEAD.aside, v = z + c * d - s * k * DEAD.aside, f = nearestFloor(u, v, world, 0.45, {}); if (Math.hypot(f.x - u, f.z - v) > 1 || !(flow.dist?.(f.x, f.z) < 1e3 || !flow.dist)) continue;
      stage.sprite?.('corpse_lying', f.x, f.z, { flip: k < 0 }); const m = this.run.marks.add('rest', { x: f.x + 0.35 * k, z: f.z + 0.35 }); m.items = [thing(l.weapon, Math.round(WEAPONS[l.weapon].lasts * 0.5))]; m.uid = 'brawl dead'; this.run.marks.shows(m); return;
    }
  }

  update(dt) {
    if (this.state !== 'fight' || !(dt > 0) || this.heard) return; const { hero } = this.ctx;
    if (this.men.some((e) => Math.hypot(e.x - hero.x, e.z - hero.z) < HEARS)) { this.heard = true; this.run.lines.say(BRAWL.line, 3.4, 'low', 4); }
  }
  // ---- the others ----------------------------------------------------------------------------------------------------------
  told({ s, g }) { if (!this.at) return; if (s === 'over') this.turns(true); else if (s === 'betrays') this.betrays(); else if (s === 'took') { this.mark.filled = this.mark.done = true; this.gift = g; this.went = this.left; } }
  welcomes(seat) { if (this.state === 'over') this.say({ s: 'over' }, seat); else if (this.gift?.length) this.say({ s: 'took', g: this.gift }, seat); }
}
