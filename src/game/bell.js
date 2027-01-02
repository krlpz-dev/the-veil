import { yawOf } from '../core/mathx.js';
import { hash, makeRng } from '../core/rng.js';
import { CALM, FEW, LATE, SOFT, WAVES, wave } from '../data/tocsin.js';
import { ENEMIES } from '../data/enemies.js';
import { BELL } from '../data/texts.js';
import { nearestFloor } from '../world/collide.js';
import { villager } from '../data/wear.js';
import { offer } from './loot.js';
import { named } from './things.js';
import { shows } from './reach.js';

// The bell of the burnt village (scene `tocsin`, src/world/scenes.village.js). Nobody is there. Whoever rings it calls all those who lived in these houses, and they come: by two, by three, then all together (src/data/tocsin.js).
// Nothing forces him to: he can walk past it, and he can run away from them. The bell says when the next ones come, and it stops when there is nobody left.
//   still   it hangs there      on   it has been rung      over   they are all down
// Several of them: whoever touches it first rings it for everybody. The first of them who is there sends the waves, and says which one it is, so that another can go on in his place.
const MOST = 12, LIE = 12, FAR = 4.6;                                             // how many of them are up at once; how many dead stay on the ground; metres between him and where they come out
const BEAT = 1.55, LAST = 7, TURNS = 3;                                           // seconds from one side to the other and back; until it hangs still again; how many pictures it has on each side
const HANGS = 2.45, SIDE = 0.8, GAP = [0.15, 0.4], SQUAD = [0.2, 0.6];                          // metres from the ground to the foot of the bell; metres between two of a squad; seconds between two of them, and between two squads

export class Bell {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.at = null; this.state = 'none'; this.off = this.ctx.bus.on('kill', (e) => { if (e.target?.spawn?.rings && this.at) this.falls(e.target); }); }
  dispose() { this.off?.(); this.leaves(); }
  leaves() { this.sprite?.remove?.(); this.sprite = null; this.at = null; this.state = 'none'; this.queue = []; }
  enter(build) {
    this.leaves(); const at = build.marks?.bell; if (!at) return; const { stage, ui, net, kit, world } = this.ctx, way = new kit.Flow(world); way.target(build.entry.x, build.entry.z); this.at = { ...at, doors: at.doors.filter((p) => way.dist(p.x, p.z) < 1e3) }; this.state = 'still'; this.n = 0; this.left = 0; this.t = 0; this.swing = 0; this.tolls = 0; this.next = 0; this.age = 0; this.gift = [];
    this.rng = makeRng(hash(build.seed ?? 1, 733, net?.seat || 0)); this.sprite = stage.sprite?.('bell_hung_0', at.x + at.dx, at.z + 0.02, { s: at.s, y: HANGS * at.s, wall: 0 }) || null; this.mark = this.run.marks.add('bell', at.to); ui.brings?.('clocher');
  }
  get leads() { const { net } = this.ctx; return !net?.busy || net.leads; }
  say(m, seat) { this.ctx.net?.say?.('bell', m, seat); }

  // ---- he stands in front of it ------------------------------------------------------------------------------------------
  *deals(m) {
    const { run, at } = this, { hero, ui } = this.ctx; if (this.state !== 'still') return; const still = () => hero.alive && hero.phase === 'free' && (this.state === 'still' || this.mine);
    run.hold(); hero.gaze = yawOf(at.x - hero.x, at.z - hero.z); run.look((at.x + hero.x) / 2, at.z - 0.6, 0.8, 1.05); yield 0.6; this.mine = false;
    const how = still() ? yield* shows(run, 'meet', { art: 'clocher', line: BELL.line, ways: ['yes', 'no'].map((w) => ({ how: w, text: BELL[w] })), ends: { yes: BELL.taken, no: BELL.left }, chosen: (w) => { if (w === 'yes' && this.state === 'still') { this.mine = true; this.rings(offer(run, 2, { weapon: 0.7 }).map(named)); } return w; } }, still) : null;
    hero.gaze = null; if (how === 'yes') { this.toll(3); yield 1.6; } run.look(null); yield 0.2; run.release(); this.mine = false; m.away = false; m.asked = how === 'no';
  }
  // It has been rung, by him or by one of the others. gift: what the last of them had on him.
  rings(gift, told = false) {
    if (this.state !== 'still') return; const { director, bus, kit, build } = this.ctx; this.state = 'on'; this.gift = gift; this.mark.done = true; this.left = CALM[0]; this.age = 0; director.waits = true; director.cleared = false;
    kit.bodies?.(WAVES.flatMap((_, n) => wave(n, makeRng(n + 1)).flat()).map((s) => this.dress(s))); if (!told) this.say({ s: 'on', g: gift }); bus.emit('deed', { of: 'bell' }); this.run.omens.flight(12, this.at.x, build.entry.z);
  }
  dress(s) { return ENEMIES[s.type].char === 'gueux' && !s.look ? { ...s, look: villager(this.rng, s.weapon === 'faux' ? 'reaper' : null) } : s; }

  // ---- the waves ---------------------------------------------------------------------------------------------------------
  // Where they come from: the doors of the houses and the ends of the way, out of the picture when there is one, never on top of him. Not twice from the same side.
  door(was) {
    const { build, hero, director, net } = this.ctx, all = [hero, ...(net?.there || [])].filter((h) => h.alive !== false), near = (p) => Math.min(...all.map((h) => Math.hypot(p.x - h.x, p.z - h.z)));
    let best = null, bv = -1e9; for (const p of [...this.at.doors, build.entry, ...build.exits]) { const d = near(p); if (d < FAR) continue; const v = this.rng.range(0, 5) - Math.abs(d - 7) * 0.5 - (director.visible(p, 0.3) ? 4 : 0) - (was.includes(p) ? 9 : 0); if (v > bv) { bv = v; best = p; } } return best || build.entry;
  }
  comes(n) {
    const { net } = this.ctx, was = []; let at = 0.4; this.n = n + 1; this.age = 0; this.toll(n === WAVES.length - 1 ? 5 : 2); this.say({ s: 'wave', n: this.n });
    for (const squad of wave(n, this.rng, this.run.regard.level, net?.busy ? net.size - 1 : 0)) { const p = this.door(was); was.push(p); squad.forEach((s, i) => { this.queue.push({ at, p, i, s: { ...this.dress(s), ...(!s.rings && { soft: SOFT }) } }); at += this.rng.range(...GAP); }); at += this.rng.range(...SQUAD); }
  }
  sends({ p, i, s }) {
    const { director, world, hero, flow } = this.ctx, a = i * 2.4, r = i ? SIDE : 0, f = nearestFloor(p.x + Math.sin(a) * r, p.z + Math.cos(a) * r, world, 0.4, {}), q = flow.dist(f.x, f.z) < 1e3 ? f : p; director.add({ ...s, x: q.x, z: q.z, yaw: yawOf(hero.x - q.x, hero.z - q.z), trigger: 'hunt', group: 'bell' }).emerge?.();
  }
  // Their dead do not pile up without end: those he can no longer see go, the oldest first.
  buries() { const { enemies, director } = this.ctx; let n = 0; for (const e of enemies) if (!e.alive) n++; for (let i = 0; i < enemies.length && n > LIE; i++) { const e = enemies[i]; if (!e.alive && !e.spawn.rings && !director.visible(e, 1.5)) { director.loses(e, i--); n--; } } }

  update(dt) {
    if (!this.at || !(dt > 0)) return; this.sways(dt); const { director, hero, net } = this.ctx; if (this.state !== 'on' || this.run.state !== 'place' || (!hero.alive && !net?.hope)) return;
    this.age += dt; if (!this.leads) return; this.buries();
    for (let k = 0; k < this.queue.length; k++) { const q = this.queue[k]; if ((q.at -= dt) <= 0 && director.alive < MOST) { this.queue.splice(k--, 1); this.sends(q); } } if (this.queue.length) return;
    if (this.n >= WAVES.length) { if (director.alive === 0) this.ends(); return; }
    if (director.alive > (this.n ? FEW : 0) && (this.n === 0 || this.age < LATE)) { if (this.n) this.left = CALM[1]; return; } if ((this.left -= dt) <= 0 || (this.n && this.age > LATE)) { this.comes(this.n); this.left = CALM[1]; }
  }
  ends(told = false) { if (this.state !== 'on') return; this.state = 'over'; this.ctx.director.waits = false; if (!told) this.say({ s: 'over' }); this.ctx.bus.emit('deed', { of: 'bell_end' }); this.toll(1); this.run.lines.say(BELL.over, 3.4, 'low', 5); }
  falls(e) { this.run.marks.spoils(e, { on: this.gift }); }

  // ---- the others --------------------------------------------------------------------------------------------------------
  told({ s, g, n }) { if (!this.at) return; if (s === 'on') { this.rings(g, true); this.toll(3); } else if (s === 'wave') { if (this.state === 'still') this.rings([], true); this.n = n; this.age = 0; this.left = CALM[1]; this.toll(n === WAVES.length ? 5 : 2); } else if (s === 'over') this.ends(true); }
  welcomes(seat) { if (this.state === 'none' || this.state === 'still') return; this.say({ s: 'on', g: this.gift }, seat); if (this.n) this.say({ s: 'wave', n: this.n }, seat); if (this.state === 'over') this.say({ s: 'over' }, seat); }

  // ---- the bronze --------------------------------------------------------------------------------------------------------
  toll(n) { this.tolls = n; this.next = 0; }
  sways(dt) {
    const { stage, hero, audio, ui } = this.ctx, { sprite: s, at } = this; if (this.tolls > 0 && (this.next -= dt) <= 0) {
      if (this.swing < 0.05) this.t = 0; this.tolls--; this.next = BEAT; this.swing = 1; const t = stage?.cam?.target || hero, o = { x: at.x - t.x, z: at.z - t.z }; audio.play?.('bell_far', { gain: 1, rate: 0.72, ...o }); audio.play?.('clang', { gain: 0.35, rate: 0.36, ...o }); ui.buzz?.(24); stage?.cam?.shake?.(0.03, 0.4); stage?.fx?.dust?.({ x: at.x, y: 2.6, z: at.z + 0.1 }, 0.5, 4);
    }
    if (!s || this.swing <= 0) return; this.t += dt; this.swing = Math.max(0, this.swing - dt / LAST); const a = this.swing ** 0.7 * Math.sin((this.t / BEAT) * Math.PI * 2) * (TURNS + 0.49), k = Math.round(Math.abs(a)); s.id = 'bell_hung_' + Math.min(TURNS, k); s.flip = a < 0;
  }
}
