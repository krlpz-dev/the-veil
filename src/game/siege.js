import { SEG } from '../anim/skeleton.js';
import { RELICS } from '../data/relics.js';
import { QUEST } from '../data/texts.js';
import { nearestFloor } from '../world/collide.js';
import { Errand } from './errand.js';
import { bone } from './pockets.js';
import { offer } from './loot.js';

// A siege machine, loaded, and turned to the road (scene `machine`, src/world/scenes.camp.js). What comes up that road is taller than the tents. There are three stones: he lets one go when it is where the stone will fall, winds the arm back while soldiers come at him, and what is left of it has to be fought on foot.
//   state   'waits' nobody has come near        'comes' it is on the road        'here' there is nothing between it and him        'over'
// Whoever goes on before it is there leaves it behind him; it may be met once more, further on in the camp (facts.tide).
const SHOTS = 3, FLIES = 1.35, WIDE = 1.9, WINDS = 5.5, WAKES = 8.5, LATE = 6, CLOSE = 4.6;                    // stones; seconds in the air; metres round the place where it falls; seconds to wind it back; metres from which it has begun; seconds, whatever he does; metres from the machine
const AT = [0.3, 0.56, 0.8], HIT = { name: 'stone', clip: 'charge', bite: 0.55, dmg: 1.7, stop: 0.12, wild: true, hold: true, sever: 2 }, HIGH = 9, STONE = 'boulders_b';

export class Siege extends Errand {
  constructor(quests) { super(quests, 'siege'); this.leaves(); this.off = this.ctx.bus.on('kill', (e) => { if (this.it && e.target === this.it) this.falls(); }); }
  dispose() { this.off(); this.leaves(); }
  reset() { this.leaves(); }
  leaves() { this.sign?.remove?.(); this.stone?.remove?.(); this.sign = this.stone = this.it = this.at = this.mark = null; this.state = 'none'; this.shots = this.hits = 0; this.t = 0; this.fly = -1; }

  enter(build) {
    if (this.at && this.it?.alive && this.state !== 'none') this.facts.set('tide', 'loose'); this.leaves(); const { marks = {} } = build, { ctx } = this;
    if (marks.siege) { this.at = marks.siege; this.it = ctx.enemies.find((e) => e.type === 'colosse') || null; if (!this.it) return; this.state = 'waits'; this.road = this.it.spawn.road; this.mark = this.put('crank', this.at.crank, { high: 0.9, reach: 1.25 }); this.mark.hot = true; this.aims(); return; }
    const it = ctx.enemies.find((e) => e.group === 'tide'); if (it) { this.quests.sets('tide', 'met'); this.it = it; this.state = 'here'; }
  }
  // Where the next one falls: a place on the road that one can see from there.
  aims() { this.sign?.remove?.(); this.sign = null; if (this.shots >= SHOTS) return; const n = Math.min(this.road.length - 1, Math.round(this.road.length * AT[this.shots])), [x, z] = this.road[n]; this.spot = { x, z }; this.sign = this.ctx.stage.fx?.shades?.cast(x, z, WIDE, { sign: true, k: 0.95 }) || null; }

  *touched(m) {
    if (this.shots >= SHOTS || !/waits|comes/.test(this.state) || this.fly >= 0) return; const { hero, audio } = this.ctx, { run } = this; run.hold(); hero.gaze = Math.atan2(this.at.x - hero.x, this.at.z - hero.z); audio.stuff?.('links', { dur: 0.5, gain: 0.4, rate: 0.8 }); yield 0.35; hero.gaze = null; run.release(); m.away = true; m.asked = false; m.after = WINDS; this.shoots();
  }
  shoots(told = false) {
    if (this.fly >= 0 || this.shots >= SHOTS) return; this.shots++; if (!told) this.say({ s: 'shoots' }); this.begins(true); const { audio, stage } = this.ctx; this.fly = 0; this.stone = stage.sprite?.(STONE, this.at.x, this.at.z + 0.1, { s: 0.62, y: 5 }) || null; this.shade = stage.fx?.shades?.cast(this.spot.x, this.spot.z, WIDE * 0.9) || null; audio.stuff?.('snap', { dur: 0.4, gain: 0.7, rate: 0.35 }); audio.stuff?.('whistle', { dur: 1.1, gain: 0.2, rate: 0.5, delay: 0.2 }); stage.cam?.shake?.(0.05, 0.25);
    if (this.mark) this.mark.done = this.shots >= SHOTS;
  }
  begins(told = false) { if (this.state !== 'waits') return; this.state = 'comes'; this.t = 0; if (!told) this.say({ s: 'comes' }); this.run.lines.say(QUEST.machine.comes, 3, 'low', 5); this.it.spawn.halts = false; }

  update(dt) {
    if (!(dt > 0) || this.state === 'none') return; this.t += dt; const { it } = this;
    if (this.state === 'waits' && (this.near(this.at, WAKES) || this.t > LATE)) this.begins();
    if (this.fly >= 0) this.flies(dt); if (!this.at || !it?.alive) return;
    if (this.state === 'comes' && (it.aware || Math.hypot(it.x - this.at.x, it.z - this.at.z) < CLOSE || Math.hypot(it.x - this.road.at(-1)[0], it.z - this.road.at(-1)[1]) < 1)) this.arrives();
  }
  flies(dt) {
    this.fly += dt; const k = Math.min(1, this.fly / FLIES), { at, spot, stone } = this; if (stone) { stone.x = at.x + (spot.x - at.x) * k; stone.z = at.z + (spot.z - at.z) * k; stone.y = 5 * (1 - k) + 4 * (HIGH - 4) * k * (1 - k); stone.turn = this.fly * 5; } this.shade?.set?.(0.2 + 0.6 * k, k); if (k >= 1) this.lands();
  }
  lands() {
    this.fly = -1; const { hero, enemies, stage, audio, kit } = this.ctx, { spot, it } = this; if (this.stone) { this.stone.y = 0; this.stone.turn = 0; this.stone = null; } this.shade?.remove?.(); this.shade = null; stage.fx?.dust?.({ x: spot.x, y: 0.1, z: spot.z }, 1.6, 22); stage.fx?.chips?.({ x: spot.x, y: 0.3, z: spot.z }, { x: 0, y: 2, z: 0 }, 1); audio.stuff?.('earth', { dur: 0.9, gain: 0.9, rate: 0.5, x: spot.x - hero.x }); stage.cam?.shake?.(0.16, 0.5);
    const from = { x: spot.x, z: spot.z, team: 'sky', stone: true, alive: true, yaw: 0, def: {} }, meets = (t, seg, y) => ({ target: t, seg, t: 0.5, along: 0.3, u: 1, order: 0, edge: 'blade', weapon: false, waist: false, level: 0, strike: null, speed: 12, point: { x: t.x, y, z: t.z }, vel: { x: 1, y: -9, z: 1 } });
    for (const e of [...enemies]) if (e.alive && !e.strings && !e.def.friend && Math.hypot(e.x - spot.x, e.z - spot.z) < WIDE + e.radius * 0.5) { if (e === it) { e.hp = Math.max(e.maxHp * 0.12, e.hp - e.maxHp * 0.12); kit.applyHit(from, e, meets(e, [SEG.armR, SEG.armL, SEG.foreR][this.hits % 3], 2.6), { ...HIT, dmg: 1.1 }, null, {}); e.stagger?.(1.1); } else kit.applyHit(from, e, meets(e, SEG.torso, 1.3), { ...HIT, dmg: 4 }, null, {}); }
    if (it && Math.hypot(it.x - spot.x, it.z - spot.z) < WIDE + it.radius * 0.5) { this.hits++; this.ctx.bus.emit('deed', { of: 'camp_stone' }); if (this.hits >= SHOTS) this.ctx.bus.emit('deed', { of: 'camp_stones' }); }
    if (hero.alive && !(hero.safe > 0) && Math.hypot(hero.x - spot.x, hero.z - spot.z) < WIDE) kit.applyHit(from, hero, { ...meets(hero, SEG.torso, 1.3), edge: 'body' }, HIT, null, hero.mods || {});
    this.aims(); if (this.leads) this.soldiers();
  }
  // Somebody has heard it.
  soldiers() {
    const { director, world, rng = this.run.rng } = this.ctx, h = this.at, n = this.shots >= 2 ? 2 : 1; for (let i = 0; i < n; i++) { const k = i ? -1 : 1, q = nearestFloor(h.x + h.side * -k * 6.5, h.z - 5 - i, world, 0.5, {}); void rng; director.add({ type: i ? 'frais' : 'gueux', x: q.x, z: q.z, yaw: 0, weapon: i ? null : 'troncon', weak: true, trigger: 'hunt', group: 'siege', ...(!i && { look: this.look }) }).emerge?.(); }
  }
  get look() { return this.at.look || null; }
  arrives(told = false) { if (this.state !== 'comes') return; this.state = 'here'; this.sign?.remove?.(); this.sign = null; if (this.mark) this.mark.done = true; this.shots = SHOTS; if (!told) this.say({ s: 'here' }); const { it } = this; this.ctx.director.cleared = false; if (it.still && !it.strings) it.stirs(); if (!it.aware && !it.strings) it.notice(); }
  falls() {
    if (this.state === 'over') return; this.state = 'over'; this.sign?.remove?.(); this.sign = null; if (this.mark) this.mark.done = true; const { run } = this, { rng } = run, dark = Object.keys(RELICS).filter((id) => RELICS[id].void && !RELICS[id].alone && !run.offered.has(id) && !this.ctx.things.has(id)), one = dark.length ? [rng.pick(dark)] : offer(run, 1, { weapon: 0, least: 3 }).map((t) => t.id), bones = []; for (let i = 0; i < 2 + (this.hits >= SHOTS ? 2 : 0); i++) bones.push(bone(this.ctx.magic, rng).id);
    run.marks.spoils(this.it, { on: [...one, ...bones] }); this.quests.sets('tide', 'dead'); this.ctx.bus.emit('deed', { of: 'camp_tide' });
  }
  told({ s }) { if (s === 'comes') this.begins(true); else if (s === 'shoots') this.shoots(true); else if (s === 'here') this.arrives(true); }
  welcomes(seat) { if (this.state === 'comes' || this.state === 'here') this.say({ s: 'comes' }, seat); if (this.state === 'here') this.say({ s: 'here' }, seat); }
}
