import { yawOf } from '../core/mathx.js';
import { hash, makeRng } from '../core/rng.js';
import { COMES, DIGS, PACE, WHEN } from '../data/digs.js';
import { DIGGER } from '../data/texts.js';
import { poses } from '../anim/beside.js';
import { wave } from '../data/tocsin.js';
import { villager } from '../data/wear.js';
import { nearestFloor } from '../world/collide.js';
import { thing } from './things.js';

// The last gravedigger (scene `tombe`, src/world/scenes.crypte.js). His wife lies on a bench and he digs her grave. The noise of his spade calls the dead, and he does not stop.
//   digs   nobody is near enough yet      on   they come for him, from every way in (src/data/digs.js): they do not mind anybody else, unless he strikes them
//   last   the grave is deep enough, the spade is still: those who are left turn to whoever is there
//   over   she is in the ground, and he gives what he was going to bury with her       dead   they have had him
// The more he is hurt the slower he digs (PACE), and the longer it lasts. Whoever goes away leaves him there: from the next place he hears the spade for a while, and then he does not hear it any more.
// Several of them: the first of them who is there sends those who come, and says how far the hole is. Who strikes the old man is seen by everybody.
const NEAR = 7, FAR = 5, MOST = 8, LIE = 12;                                                // metres from which it begins; metres between them and where the others come out; how many are up at once; how many dead stay on the ground
const GAP = [0.4, 0.9], SQUAD = [1, 2.4], SIDE = 0.8;                                // seconds between two of a squad, and between two squads; metres between two of them
const LOW = 0.4, DARK = 0.9, UNDER = 2.6, LIGHT = 1.3, SEEN = 2.6;                                 // of his life, below which he can hardly go on; seconds the picture takes to go, to stay away, to come back; how long one looks at him before the ring lies there
const ECHO = [0.8, 6, 3.3], RING = 'noces';                                      // when the first stroke is heard from the next place, how many of them, how long from one to the next

export class Digger {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.clear(); this.far = null; this.off = this.ctx.bus.on('kill', (e) => { if (this.at && e.target === this.him) this.falls(); }); }
  dispose() { this.off?.(); this.leaves(); this.far = null; }
  reset() { this.far = null; }
  clear() { this.at = this.him = this.mark = null; this.state = 'none'; this.queue = []; this.gave = this.weak = false; this.dug = 0; this.n = 0; this.was = 0; }
  leaves() { this.her?.remove?.(); this.over?.remove?.(); this.her = this.over = null; this.clear(); }
  enter(build) {
    if ((this.state === 'digs' || this.state === 'on') && this.him?.alive) this.far = { at: ECHO[0], n: ECHO[1] }; else this.far = null;
    this.leaves(); const at = build.marks?.digger; if (!at) return; this.far = null; const { stage, enemies, net, kit } = this.ctx; const f = new kit.Flow(this.ctx.world); f.target(build.entry.x, build.entry.z); this.at = { ...at, ways: at.ways.filter((p) => f.dist(p.x, p.z) < 200) }; this.him = enemies.find((e) => e.type === 'fossoyeur') || null; this.state = this.him ? 'digs' : 'none'; if (!this.him) return;
    this.rng = makeRng(hash(build.seed ?? 1, 419, net?.seat || 0)); if (at.her) this.her = stage.sprite?.('shroud_bench', at.her.x, at.her.z, { s: at.her.s, flip: at.her.flip }) || null; if (this.him.body.asset?.clips?.skel) poses(this.him.body.asset, 'gives');
    kit.bodies?.(COMES.flatMap((_, n) => wave(n, makeRng(n + 1), 6, 0, COMES).flat()).map((s) => this.dress(s)));
  }
  get leads() { const { net } = this.ctx; return !net?.busy || net.leads; }
  get digs() { return this.state === 'digs' || this.state === 'on'; }
  get pace() { const { him } = this; return him?.alive ? PACE[0] + (PACE[1] - PACE[0]) * Math.max(0, him.hp / him.maxHp) : 0; }
  say(m, seat) { this.ctx.net?.say?.('digger', m, seat); }
  dress(s) { return s.type === 'gueux' && !s.look ? { ...s, look: villager(this.rng, s.weapon === 'faux' ? 'reaper' : null) } : s; }

  begins(told = false) { if (this.state !== 'digs') return; const { director } = this.ctx; this.state = 'on'; director.waits = true; director.cleared = false; this.run.lines.say(DIGGER.line, 4, 'low', 5); if (!told) this.say({ s: 'on' }); }

  // ---- those who come --------------------------------------------------------------------------------------------------------
  // Out of the picture when there is one, never on top of anybody, not twice from the same side.
  door(was) {
    const { build, hero, director, net } = this.ctx, all = [this.him, hero, ...(net?.there || [])].filter((h) => h.alive !== false), near = (p) => Math.min(...all.map((h) => Math.hypot(p.x - h.x, p.z - h.z)));
    let best = null, bv = -1e9; for (const p of [build.entry, ...build.exits, ...this.at.ways]) { const d = near(p); if (d < FAR) continue; const v = this.rng.range(0, 4) - (director.visible(p, 0.3) ? 4 : 0) - (was.includes(p) ? 9 : 0) - (p === this.last ? 3 : 0); if (v > bv) { bv = v; best = p; } } return (this.last = best || build.entry);
  }
  comes(n) {
    const { net } = this.ctx, was = []; let at = 0.2; this.n = n + 1; this.say({ s: 'wave', n: this.n, d: this.dug });
    for (const squad of wave(n, this.rng, this.run.regard.level, net?.busy ? net.size - 1 : 0, COMES)) { const p = this.door(was); was.push(p); squad.forEach((s, i) => { this.queue.push({ at, p, i, s: this.dress(s) }); at += this.rng.range(...GAP); }); at += this.rng.range(...SQUAD); }
  }
  sends({ p, i, s }) {
    const { director, world, flow } = this.ctx, a = i * 2.4, r = i ? SIDE : 0, f = nearestFloor(p.x + Math.sin(a) * r, p.z + Math.cos(a) * r, world, 0.4, {}), q = flow.dist(f.x, f.z) < 1e3 ? f : p, e = director.add({ ...s, x: q.x, z: q.z, yaw: yawOf(this.him.x - q.x, this.him.z - q.z), trigger: 'hunt', group: 'called', called: true }); e.emerge?.(); this.after(e);
  }
  // The old man, unless somebody else has just struck it.
  after(e) { e.rival = this.state === 'on' && this.him.alive && !(e.sore > e.now) ? this.him : null; }
  buries() { const { enemies, director } = this.ctx; let n = 0; for (const e of enemies) if (!e.alive) n++; for (let i = 0; i < enemies.length && n > LIE; i++) { const e = enemies[i]; if (!e.alive && e !== this.him && !director.visible(e, 1.5)) { director.loses(e, i--); n--; } } }

  step(dt) {
    if (!this.at || this.state === 'none' || this.run.state !== 'place') return; const { hero, enemies, director, net } = this.ctx; for (const e of enemies) if (e.alive && e.spawn.called) this.after(e);
    if (this.state === 'digs') { if (hero.alive && Math.hypot(hero.x - this.him.x, hero.z - this.him.z) < NEAR) this.begins(); return; }
    if (this.state === 'on') this.dug = Math.min(DIGS, this.dug + dt * this.pace);
    if (!this.leads || (!hero.alive && !net?.hope)) return; this.buries();
    for (let k = 0; k < this.queue.length; k++) { const q = this.queue[k]; if ((q.at -= dt) <= 0 && director.alive < MOST) { this.queue.splice(k--, 1); this.sends(q); } }
    if (this.state === 'on') { if (this.n < WHEN.length && this.dug >= WHEN[this.n]) this.comes(this.n); else if (this.dug >= DIGS) this.done(); }
    if (this.queue.length || director.alive > 0) return; if (this.state === 'last') this.ends(); else if (this.state === 'dead') director.waits = false;
  }
  done(told = false) { if (this.state !== 'on') return; this.state = 'last'; this.dug = DIGS; this.queue = []; if (!told) this.say({ s: 'last' }); this.run.lines.say(DIGGER.last, 3.2, 'low', 5); }
  falls() { if (this.state === 'over' || this.state === 'none') return; const was = this.state; this.state = 'dead'; this.queue = []; this.run.marks.searched.add(this.him); if (was === 'digs') this.ctx.director.waits = false; this.run.lines.say(DIGGER.dead, 3.4, 'low', 5); }

  // ---- she is in the ground ----------------------------------------------------------------------------------------------------
  ends(told = false) {
    if (this.state !== 'last') return; this.state = 'over'; if (!told) this.say({ s: 'over' }); const { director, bus } = this.ctx; director.waits = false; bus.emit('deed', { of: 'digger' }); this.run.script(this.closes());
  }
  *closes() {
    const { run } = this, { ctx } = run, { hero, audio, build, stage, wounds } = ctx, here = () => ctx.build === build && hero.alive; yield 0.8; if (!here()) return; const seen = run.playing && hero.phase === 'free'; if (seen) { run.hold(); yield* run.shut(DARK); }
    const { him, at } = this; this.her?.remove?.(); this.her = null; this.over = stage.sprite?.('pit_full', at.x, at.z, { s: at.s, y: 0.015 }) || null; if (him.armed && him.weapon) { him.body.drop?.(); him.weapon = null; }
    for (let i = 0; i < 3; i++) { audio.stuff?.('earth', { dur: 0.55, gain: 0.4 - i * 0.07, rate: 0.9 }); yield UNDER / 3; } if (!here()) { if (seen) { run.setLid(0); run.release(); } return; }
    if (seen) { let t = 0; yield (dt) => { t += dt; run.setLid(Math.max(0, 1 - t / LIGHT)); return t >= LIGHT; }; run.setLid(0); run.release(); }
    const w = wounds?.worst; if (w) wounds.closes(w); run.lines.say(w ? DIGGER.heals : DIGGER.gives, 4, 'low', 5);
    yield SEEN; if (ctx.build !== build || this.mark) return;
    const a = yawOf(hero.x - him.x, hero.z - him.z), m = (this.mark = run.marks.add('rest', this.beside(a))); m.uid = 'digger'; m.items = [thing(RING)]; run.marks.hears(m); run.marks.shows(m);
  }
  // At his feet, on the side of whoever is there, and not in the hole.
  beside(a) { const { him, at, ctx } = this; for (const u of [0, 0.6, -0.6, 1.2, -1.2, 1.8, -1.8, 3]) { const x = him.x + Math.sin(a + u) * 0.95, z = him.z + Math.cos(a + u) * 0.95; if (Math.hypot(x - at.x, z - at.z) > 1.15 && ctx.director.kit.onFloor(x, z, ctx.world)) return { x, z }; } return { x: him.x, z: him.z + 0.9 }; }

  // ---- every picture -------------------------------------------------------------------------------------------------------------
  update(dt) {
    if (!(dt > 0)) return; if (this.far) this.hears(dt); const { him } = this; if (!this.at || !him) return; if (this.mark?.done) this.gave = true; if (!him.alive) return;
    if (!this.weak && this.state === 'on' && him.hp < him.maxHp * LOW) { this.weak = true; this.run.lines.say(DIGGER.weak, 3, 'low', 4); }
    const s = him.body.anim?.still; if (!this.digs || s?.name !== 'dig') { this.was = 0; return; } const { dur, def } = s.clip, t = s.t % dur, at = def.marks?.at || []; s.rate = this.pace; for (let i = 0; i < at.length; i++) if (t >= this.was ? at[i] > this.was && at[i] <= t : at[i] > this.was || at[i] <= t) this.ctx.director.toil(him, 'dig', i); this.was = t;
  }
  // From the next place.
  hears(dt) {
    const o = this.far; if ((o.at -= dt) > 0 || this.run.state !== 'place') return; if (o.n <= 0) { this.far = null; this.run.lines.say(DIGGER.far, 3.2, 'low', 3); return; }
    const { audio, build } = this.ctx, { hero } = this.ctx, { x, z } = build.entry; o.at = ECHO[2] * (o.n-- > 1 ? 1 : 1.6); audio.stuff?.('spade', { dur: 0.2, gain: 0.1 + 0.03 * o.n, rate: 0.8, x: x - hero.x, z: z - hero.z + 3 });
  }

  // ---- the others ----------------------------------------------------------------------------------------------------------------
  told({ s, n, d }) { if (!this.at) return; if (s === 'on') this.begins(true); else if (s === 'wave') { this.begins(true); this.n = n; this.dug = Math.max(this.dug, d); } else if (s === 'last') { this.begins(true); this.done(true); } else if (s === 'over') this.ends(true); }
  welcomes(seat) { if (!this.at || this.state === 'digs' || this.state === 'dead' || this.state === 'none') return; this.say({ s: 'wave', n: this.n, d: this.dug }, seat); if (this.state !== 'on') this.say({ s: 'last' }, seat); if (this.state === 'over') this.say({ s: 'over' }, seat); }
}
