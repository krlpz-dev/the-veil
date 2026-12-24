import { clamp, wrapPi } from '../../core/mathx.js';
import { Brain } from './brain.js';

// An old wolf, and there is no other one. He goes round the light, where one hardly sees him, and waits until nobody looks at him. Then he throws himself at it, once, and whatever has come of it he is gone.
// He would rather have one of the flayed: they do not look behind them. He stays by what he has brought down and eats, and whoever walks on can walk on.
//   dormant  nobody yet: his nose on the ground         stalks  behind one of them                       feeds   over it         guards  somebody comes too near it
//   prowls   round him                                  nears   he has made up his mind                  leaves  he runs, and is not there any more
const { abs, atan2, cos, hypot, max, min, sin } = Math;
const RX = 3.45, RZ = 4.8, SCENE = 11, HUNTS = 13;                               // metres: how far from him he walks, to the sides, where the picture ends, and along the way; from where one can see him hunt; how far he smells one of them
const LONG = [7, 11], SOON = 2.2, LEAPS = 3.35, LEAST = 2;                       // seconds he goes round before he does it anyway; before he does it because nobody looks; metres: from where at most, at least
const EATS = [11, 17], SPARES = 3.1, OVER = 0.74;                                // seconds; metres: who comes nearer than that is told so; from the chest of the one he eats
const RUNS = 5.9, LIMPS = 3.3, LOST = 7.5;                                       // metres a second: whole, wounded; metres from everybody: there nobody sees him any more

export class Loup extends Brain {
  constructor(e) {
    super(e); this.leapt = false; this.tries = 0; this.look = 0.6; this.mood = 0; this.fast = 1.3; this.unseen = 0; this.sung = false; this.limps = false; this.turned = 0; this.wide = 0; this.close = false; this.left = 0; this.bites = 0; this.sound = 0; this.fade = 0; this.path = null; this.to = null; this.meat = null;
    const { audio } = this.ctx; audio?.keep?.('howl', 3.4, 1); audio?.keep?.('growl', 1.6); audio?.keep?.('snarl', 0.62, 2);
  }
  get home() { return this.leapt ? 'leaves' : 'prowls'; }
  says(what, dur, gain, rate = 1) { this.ctx.audio?.stuff?.(what, { dur, gain, rate: rate * (0.96 + 0.08 * this.rng.next()), ...this.e.director.from(this.e) }); }
  // By the way that leads there, whatever stands in between. How far it still is.
  follows(x, z, speed) {
    const e = this.e, d = hypot(x - e.x, z - e.z), f = d < 1.2 ? null : (this.path ||= e.ctx.flow?.apart?.() || null); W.x = W.z = 0; if (f) { f.target(x, z); f.dir(e.x, e.z, W); }
    this.sets(W.x || W.z ? atan2(W.x, W.z) : atan2(x - e.x, z - e.z), min(speed, d * 5)); return W.x || W.z ? max(d, W.d) : d;
  }
  // That way, or the nearest one that is free. false: there is none.
  sets(yaw, speed) { const e = this.e, y = e.heads(yaw, clamp(speed * 0.4, 0.7, 1.6)); if (y === null) { e.stop(); return false; } e.run(y, speed); return true; }

  // ---- nobody yet
  dormant(dt) {
    const e = this.e; e.rest(); if (!this.sung && (this.sings = (this.sings ?? this.rng.range(1.6, 3)) - dt) <= 0) { this.sung = true; this.ctx.audio?.stuff?.('howl', { dur: 3.4, gain: 0.34, rate: 0.97, x: clamp((e.x - this.ctx.hero.x) * 0.6, -6, 6), z: -9 }); }
    if ((this.look -= dt) <= 0) { this.look = 0.4; const q = this.picks(); if (q) { e.quarry = q; this.tries = 0; this.go('stalks'); return; } }
    if ((this.mood -= dt) <= 0) { this.walks = !this.walks; this.mood = this.walks ? this.rng.range(1.2, 2.6) : this.rng.range(1.6, 3.6); this.drift = e.yaw + this.rng.range(-1.3, 1.3); }
    if (this.walks && e.suspicion < 0.3) { e.pose('stand'); if (!this.sets(this.drift, e.def.walk * 0.8)) this.drift += 1.2; } else { e.stop(); e.pose(e.suspicion > 0.3 ? 'prowl' : 'sniff'); if (e.suspicion > 0.3) { e.watch(); e.faceHero(0.4); } }
    if (!this.ctx.run?.pack?.tame && e.suspect(dt)) e.notice();
  }
  // One of them that can be taken: alone, its back turned, and not in his hands already.
  picks() {
    const { e, ctx: { hero, enemies } } = this; if (this.leapt || e.far > SCENE) return null; let best = null, top = -7;
    for (const o of enemies) {
      if (!o.alive || o.still || o.asleep || o.lying || o.def.beast || o.def.shape || o.def.voice !== 'flayed' || o.mass > 1.2) continue; const dx = e.x - o.x, dz = e.z - o.z, d = hypot(dx, dz); if (d > HUNTS) continue;
      let v = -0.32 * d + (abs(wrapPi(atan2(dx, dz) - o.yaw)) > 1.5 ? 1.6 : 0) - (hypot(o.x - hero.x, o.z - hero.z) < 2.6 ? 5 : 0); for (const p of enemies) if (p !== o && p !== e && p.alive && !p.still && hypot(p.x - o.x, p.z - o.z) < 2.4) v -= 1.4; if (v > top) { top = v; best = o; }
    }
    return best;
  }
  // ---- one of the flayed
  stalks(dt) {
    const e = this.e, q = e.quarry; if (!q?.alive || this.t > 15) { this.drops(); return; } if (e.far < 2.4 && !this.ctx.run?.pack?.tame) { this.drops(); e.notice(); return; }
    e.watch(); e.eyesTo = 0.7; e.pose(e.d > 6 ? 'stand' : 'prowl'); this.follows(q.x, q.z, e.d > 6 ? 3 : e.d > LEAPS + 0.7 ? 1.9 : 1.25);
    if (e.d < LEAPS && e.d > 1.4 && e.los && abs(e.off) < 0.35) e.attack('pounce', { free: true, lead: 0.8, k: 0.8 });
  }
  drops() { const e = this.e; e.quarry = null; if (e.aware) this.go(this.home); else this.go('dormant'); }
  // His jaws have closed on it. It does not get up again.
  catches(t) { const e = this.e; if (t !== e.quarry || !t.alive) return; t.claim?.(); t.lastBy = e; t.perish(sin(e.yaw), cos(e.yaw), 0.6, 'bite'); this.says('snarl', 0.62, 0.8, 0.9); }
  on_feeds() { this.left ||= this.rng.range(...EATS); this.bites = 0.7; this.e.eyesTo = 0.35; }
  feeds(dt) {
    const e = this.e, q = this.meat, p = q?.body?.pos; if (!p) { this.go('leaves'); return; } const x = p[9], z = p[11], d = hypot(x - e.x, z - e.z), yaw = atan2(x - e.x, z - e.z); e.rest();
    if (e.far < SPARES) { this.go('guards'); return; } if (d > OVER + 0.14) { e.pose('sniff'); this.sets(yaw, d > 1.5 ? 1.5 : 0.8); return; } if (d < OVER - 0.16) e.run(yaw + Math.PI, 0.4); else e.stop(); e.turnTo(yaw, 0.6); e.pose('eats');
    if ((this.left -= dt) <= 0) { this.full = true; this.go('leaves'); return; } if ((this.bites -= dt) <= 0 && abs(wrapPi(yaw - e.yaw)) < 0.4) { this.bites = this.rng.range(0.9, 2.1); this.tears(q); }
  }
  tears(q) {
    const e = this.e, { stage, audio } = this.ctx, b = e.body, f = b.fists?.R, at = f ? { x: f.bx, y: max(0.08, f.by), z: f.bz } : { x: e.x, y: 0.2, z: e.z }, s = this.rng.sign(), c = cos(e.yaw), n = sin(e.yaw); b.anim.play('tears', { dur: 0.75, blend: 0.1 });
    q.body.rag?.impulse?.(at.x, at.y, at.z, -n * 0.6 + c * s * 0.5, 0.35, -c * 0.6 - n * s * 0.5, 0.35); if (q.body.gore) q.body.gore[1] = min(1, q.body.gore[1] + 0.12); stage?.fx?.blood?.(at, { x: c * s * 1.4, y: 0.8, z: -n * s * 1.4 }, 0.22); if (e.far < 15) { e.director.play('hit_flesh', e, 0.3, { rate: 1.15 }); audio?.stuff?.('tear', { dur: 0.3, gain: 0.22, rate: 0.7, delay: 0.1, ...e.director.from(e) }); }
  }
  // Somebody comes near what is his. He says it once, with his teeth.
  on_guards() { this.sound = 0; const e = this.e; e.quarry = null; e.eyesTo = 0.95; }
  guards(dt) {
    const e = this.e; e.stop(); e.watch(); e.faceHero(0.8); e.pose('growl'); if ((this.sound -= dt) <= 0) { this.sound = 2.3; this.says('growl', 1.6, 0.75, 0.86); }
    if (e.d > SPARES + 0.8) { this.go('feeds'); return; } if (!this.ctx.run?.pack?.tame && (e.d < 1.8 || this.t > 4.2)) { this.until = 0.1; this.hot = true; e.notice(); }
  }

  // ---- him
  noticed() { if (this.leapt) { this.go('leaves'); return; } this.e.quarry = null; this.go(this.hot ? 'nears' : 'prowls'); }
  on_prowls() { this.until = this.rng.range(...LONG); this.mood = 0; this.unseen = 0; this.e.eyesTo = 0.95; }
  // Round him, on the edge of what one sees: he walks, he trots, he stands. His head stays turned to him.
  prowls(dt) {
    const e = this.e, h = this.ctx.hero; e.watch(); e.pose('prowl'); if (e.d < 1.4 && this.t > 0.8) { this.go('nears'); return; }
    if ((this.mood -= dt) <= 0) { const s = this.fast; this.fast = s === 0 ? this.rng.pick([1.25, 2.7]) : this.rng.pick([0, 1.25, 2.7, 2.7]); this.mood = this.fast === 0 ? this.rng.range(0.5, 1) : this.rng.range(0.9, 2.1); if (this.rng.chance(0.22)) this.side = -this.side; if (this.rng.chance(0.35)) this.says('growl', 1.6, 0.4, 0.86); }
    const u = -e.dx / RX, w = -e.dz / RZ, r = hypot(u, w), a = atan2(u, w) + this.side * (r > 1.5 ? 0.25 : 0.5), pushed = r < 0.8, v = pushed ? 2.9 : r > 1.7 ? 2.7 : this.fast;
    this.turned -= dt; if (v <= 0) { e.stop(); e.faceHero(0.5); } else if (r > 2.2) this.follows(h.x, h.z, v);
    else { const x = h.x + sin(a) * RX - e.x, z = h.z + cos(a) * RZ - e.z, y = atan2(x, z); if ((!this.sets(y, v) || abs(e.head) > 1.3) && this.turned <= 0) { this.side = -this.side; this.turned = 1.2; } }
    // the moment nobody looks, or he cannot wait any longer
    this.unseen = this.behind > 2 || this.heroBusy || h.light < 0.35 ? this.unseen + dt : max(0, this.unseen - dt); if (this.t > SOON && (this.unseen > 0.45 || this.t > this.until) && e.los && e.director.visible(e)) this.go('nears');
  }
  // Straight at him, faster and faster, and then he is in the air.
  on_nears() { this.wide = 0; this.close = false; }
  nears(dt) {
    const e = this.e, h = this.ctx.hero; e.watch(); e.eyesTo = 1.2; e.pose('prowl'); if (this.t > 3) { this.go('prowls'); this.t = SOON - 1; return; }
    if (e.d < LEAST && !this.close) { this.wide += dt; if (this.wide < 0.7 && this.sets(e.yawTo + Math.PI, 3.4)) return; this.close = true; }                   // he needs room for that
    if (e.d > LEAPS) this.follows(h.x, h.z, clamp(2 + this.t * 6, 2, RUNS)); else { e.stop(); e.faceHero(1.3); }
    if (e.d < LEAPS + 0.35 && e.los && abs(e.off) < 0.4) this.may('pounce', dt, { lead: 0.55 });
  }

  // ---- and then
  after() { const e = this.e; if (e.quarry) { if (!e.quarry.alive) { this.meat = e.quarry; this.go('feeds'); } else if (++this.tries < 2) this.go('stalks'); else this.drops(); return; } this.leapt = true; this.go('leaves'); }
  hurt(r) { const e = this.e; this.leapt = true; this.limps ||= r.dmg > 0.15; this.says('whine', 0.45, 0.6, 1.3); if (!e.felled && e.hold <= 0 && !e.blow) this.go('leaves'); }
  downed() { this.leapt = true; this.says('whine', 0.45, 0.6, 1.25); }
  // Where he goes: to the end of the way that is far from everybody, and not past him.
  on_leaves() {
    const { e, ctx: { build: b, hero: h } } = this; let top = -1e9; this.to = null; e.quarry = null; this.fade = 0; e.eyesTo = this.full ? 0.4 : 0.6; for (const p of [b.entry, ...(b.exits || [])]) { const x = p.x - e.x, z = p.z - e.z, l = hypot(x, z) || 1, v = hypot(p.x - h.x, p.z - h.z) - 0.35 * l - 7 * max(0, (x * e.dx + z * e.dz) / (l * e.d)); if (v > top) { top = v; this.to = p; } }
    if (this.limps && this.t === 0) this.says('whine', 0.7, 0.4);
  }
  leaves(dt) {
    const e = this.e, to = this.to || e, calm = this.full && e.d > 4, d = this.follows(to.x, to.z, this.limps ? LIMPS : calm ? 2.6 : min(RUNS, e.def.run)); e.rest(); e.pose(this.limps ? 'hurt' : 'stand'); if (d < 0.9) e.stop();
    const seen = min(e.d, ...(this.ctx.net?.there || []).map((a) => hypot(a.x - e.x, a.z - e.z))); if (this.fade > 0 || (seen > LOST && !e.director.visible(e, 0.6)) || this.t > 11 || (d < 0.9 && this.t > 1.5)) { this.fade += dt / 0.7; e.body.fade?.(this.fade); if (this.fade >= 1) e.quits(); }
  }
}
const W = { x: 0, z: 0, d: 0 };
