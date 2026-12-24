import { clamp, lerp } from '../core/mathx.js';
import { J } from '../anim/skeleton.js';
import { hauls } from '../anim/haul.js';
import { Ropes } from '../gfx/ropes.js';
import { moveCircle } from '../world/collide.js';
import { walk } from './reach.js';

// The procession: some of the flayed draw a great chest behind them with ropes, down the way he is walking up (scenes.ruines.js: cortege). Nobody has ever seen where they take it.
// They look at the ground, but not all the time. Whoever stays behind a wall until they are past never fights them, and never knows what was in it. Whoever comes near, or lets himself be seen, has all of them on him: the ropes fall, and the chest stays where it was.
//   state     'hauls', 'left' the chest is there for whoever opens it, 'gone' they have taken it away
//   t         seconds they have been walking. Where all of it is depends on nothing else: it is the same on every phone, and whoever leads says it again now and then
export const BIG = 1.45;                                                              // how much larger than the others that chest is
const PACE = 0.78, HEAVE = 1.7, GIVES = 0.72;                                         // metres a second; seconds from one pull to the next, all together; how much of their pace is in the pull
const FIRST = 2.05, ROW = 1.2, SIDE = 0.52, LEAD = 4.6;                               // metres: from the chest to the first two of them, from two of them to the next two, from the middle of the way to each; and what they need in front of it
const KEEPS = 0.62, OUT = 2.2, FADES = 1.5, FALLS = 0.42, SAYS = 1;                   // metres nobody comes nearer to its middle, and how fast it keeps him off; seconds until they are out of sight; until the ropes are on the ground; from one word to the next
const HEARD = 13, DULL = 0.42;                                                         // from how far one hears it; how much of what the others see and hear reaches somebody who draws that
const TURN = (2 * Math.PI) / HEAVE, gone = (t) => PACE * (t + (GIVES * (1 - Math.cos(t * TURN))) / TURN), pull = (t) => 0.5 + 0.5 * Math.sin(t * TURN);

export class Haul {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.ctx.haul = this; this.state = null; }
  get on() { return this.state === 'hauls'; }
  dispose() { this.leaves(); }
  leaves() { this.ropes?.remove(); this.ropes = null; if (this.state !== 'left') this.sprite?.remove(); this.sprite = this.mark = null; this.state = null; }

  enter(build) {
    this.leaves(); const at = build.marks?.haul; if (!at) return; const { stage, enemies, hero } = this.ctx; let s = 0; this.path = at.path.map(([x, z], i, l) => { if (i) s += Math.hypot(x - l[i - 1][0], z - l[i - 1][1]); return { x, z, s }; });
    this.end = s - LEAD; this.t = 0; this.fades = 0; this.falls = 0; this.says = 0; this.state = 'hauls'; this.crew = enemies.filter((e) => e.spawn.hauls !== undefined).sort((a, b) => a.nid - b.nid); if (!this.crew.length) { this.state = null; return; }
    const p = this.at(0), by = hero.body?.weapons?.small; this.x = p.x; this.z = p.z; this.flip = !!at.flip; this.sprite = stage.sprite?.('chest', p.x, p.z, { s: BIG, flip: this.flip }) || null;
    this.crew.forEach((e, i) => { hauls(e.body.asset); e.dull = DULL; const q = this.slot(e, i); e.x = q.x; e.z = q.z; e.yaw = q.yaw; e.place(); }); this.styles(true);
    if (by?.material && stage.scene) this.ropes = new Ropes(stage.scene, by.material, this.crew.length);
  }
  styles(on) { for (const e of this.crew) if (e.alive) e.body.anim.style(on ? { walk: 'haul', idle: 'haul_rest' } : { walk: 'walk', idle: 'idle' }); }

  // ---- where everything is --------------------------------------------------------------------------------------------
  // So many metres down the way, and where it goes from there.
  at(s) { const l = this.path; let i = 1; while (i < l.length - 1 && l[i].s < s) i++; const a = l[i - 1], b = l[i], k = clamp((s - a.s) / (b.s - a.s || 1)), d = b.s - a.s || 1; return { x: lerp(a.x, b.x, k), z: lerp(a.z, b.z, k), tx: (b.x - a.x) / d, tz: (b.z - a.z) / d }; }
  get done() { return Math.min(gone(this.t), this.end); }
  // Two by two, and the last one alone in front of the others.
  slot(e, i = this.crew.indexOf(e)) { const n = this.crew.length, side = i === n - 1 && n % 2 ? 0 : i % 2 ? 1 : -1, p = this.at(this.done + FIRST + Math.floor(i / 2) * ROW), v = this.done < this.end ? PACE * (1 + GIVES * Math.sin(this.t * TURN)) : 0; return { x: p.x - p.tz * side * SIDE, z: p.z + p.tx * side * SIDE, yaw: Math.atan2(p.tx, p.tz), vx: p.tx * v, vz: p.tz * v }; }

  // ---- every step -----------------------------------------------------------------------------------------------------
  update(dt) {
    if (!this.state || this.state === 'gone') return; const { ctx } = this, { net, stage, audio, hero } = ctx;
    if (dt > 0) this.off(dt);
    if (this.state === 'left') { if (this.falls < 1 && dt > 0) { this.falls = Math.min(1, this.falls + dt / FALLS); this.drops(); } return; }
    if (this.crew.some((e) => e.aware || (!e.alive && !e.gone))) { this.lets(); return; }
    if (dt <= 0) return; const was = this.t % HEAVE; this.t += dt; const now = this.t % HEAVE, p = this.at(this.done), k = pull(this.t); this.x = p.x; this.z = p.z; const o = this.sprite;
    if (o) { o.x = p.x; o.z = p.z; o.turn = 0.02 * Math.sin(this.t * TURN + 0.6) + 0.008 * Math.sin(this.t * 23) * k; }
    if (now < was && !this.fades) { const d = Math.hypot(p.x - hero.x, p.z - hero.z); if (d < HEARD) { const v = (1 - d / HEARD) ** 0.8, x = p.x - hero.x; audio.stuff?.('rope', { dur: 0.9, gain: 0.34 * v, rate: 0.72 + Math.random() * 0.12, x }); audio.stuff?.('lid', { dur: 0.8, gain: 0.2 * v, rate: 0.55, x }); } stage.fx.dust({ x: p.x, y: 0.05, z: p.z + 0.2 }, 0.45, 4); }
    if (gone(this.t) >= this.end) { this.fades = Math.min(1, this.fades + dt / FADES); if (o) o.alpha = 1 - this.fades; if (this.ropes) this.ropes.mesh.visible = this.fades < 0.5; if (this.fades >= 1) { this.state = 'gone'; o?.remove(); this.ropes?.remove(); this.sprite = this.ropes = null; return; } }
    if (net?.busy && net.leads && (this.says -= dt) <= 0) { this.says = SAYS; this.tells(); } this.draws();
  }
  // What one of the others has said: how far they are, or that they have let it go, and where.
  tells(seat) { this.ctx.net?.say?.('haul', { t: +this.t.toFixed(2), l: this.state === 'left' ? 1 : 0 }, seat); }
  told({ t, l }) { if (!this.on) return; if (l) { this.t = t; const p = this.at(this.done); this.x = p.x; this.z = p.z; this.lets(true); } else if (Math.abs(t - this.t) > 0.6) this.t = t; else this.t += (t - this.t) * 0.3; }
  welcomes(seat) { if (this.on || this.state === 'left') this.tells(seat); }
  // Nobody walks through it.
  off(dt) {
    const { hero, enemies, world } = this.ctx; for (const w of [hero, ...enemies]) {
      if (!w || w.alive === false || w.strings) continue; const dx = w.x - this.x, dz = w.z - this.z, d = Math.hypot(dx, dz) || 0.01, r = KEEPS + (w.radius || 0.2); if (d >= r) continue;
      const v = Math.min(r - d, OUT * dt) / d, turn = w === hero ? 0 : 0.6, m = moveCircle(w.x, w.z, w.radius || 0.2, (dx - dz * turn) * v, (dz + dx * turn) * v, world, {}); w.x = m.x; w.z = m.z;      // the dead slide round it: there is no way through on their map
    }
  }

  // ---- they have seen him -----------------------------------------------------------------------------------------------
  lets(told = false) {
    const { ctx, run } = this, { stage, audio, director, hero, world } = ctx, p = { x: this.x, z: this.z }; this.state = 'left'; this.falls = 0; this.styles(false); if (!told) this.tells();
    for (const e of this.crew) { e.dull = 1; if (e.alive && !e.aware && !e.strings) director.rouse(e, 0.15 + e.rng.range(0, 0.5)); }
    const o = this.sprite; if (o) { o.x = p.x; o.z = p.z; o.turn = 0; o.alpha = 1; } const d = Math.hypot(p.x - hero.x, p.z - hero.z); if (d < HEARD) audio.stuff?.('knock', { dur: 0.3, gain: 0.7 * (1 - d / HEARD), rate: 0.5, x: p.x - hero.x }); stage.fx.dust({ x: p.x, y: 0.05, z: p.z + 0.2 }, 0.6, 9);
    const m = (this.mark = run.marks.add('chest', p)); Object.assign(m, { id: 'chest', s: BIG, uid: 'haul', who: 'haul', items: [], coins: 0, sprite: o }); m.flip = [this.flip, !this.flip].sort((a, b) => walk(hero, { ...m, flip: a }, world) - walk(hero, { ...m, flip: b }, world))[0]; if (o) o.flip = m.flip; run.marks.hears(m);
    this.lines = this.ends();
  }

  // ---- the ropes --------------------------------------------------------------------------------------------------------
  // From one of the two rings of the chest, over his shoulder, to his two hands.
  ends() {
    const p = this.at(this.done); return this.crew.map((e, i) => {
      const b = e.body, side = i % 2 ? 1 : -1, j = (n, x = 0, y = 0) => [b.pos[n * 3] + x, b.pos[n * 3 + 1] + y, b.pos[n * 3 + 2]], ring = [this.x + p.tx * 0.34 - p.tz * side * 0.3, 0.5, this.z + p.tz * 0.34 + p.tx * side * 0.3]; return [ring, j(J.RightArm, 0, 0.075), j(J.RightHand), j(J.LeftHand)];
    });
  }
  draws() { const { ropes } = this; if (!ropes) return; const sag = 0.05 + 0.13 * (1 - pull(this.t)); this.ends().forEach((l, i) => ropes.lay(i, l, sag + 0.02 * (i % 3))); ropes.sent(); }
  // Nobody holds them any more.
  drops() { const { ropes, falls: k } = this; if (!ropes) return; this.lines.forEach((l, i) => ropes.lay(i, l.map(([x, y, z], n) => [x + (n ? 0.1 * k * Math.sin(i * 2.4 + n * 1.9) : 0), n ? lerp(y, 0.02, k * k) : y, z + (n ? 0.1 * k * Math.cos(i * 1.7 + n * 2.6) : 0)]), lerp(0.1, 0.4, k * k))); ropes.sent(); }
}
