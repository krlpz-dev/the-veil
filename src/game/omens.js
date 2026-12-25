import { clamp, damp, lerp, smooth } from '../core/mathx.js';
import { hash, makeRng } from '../core/rng.js';
import { BIOMES } from '../data/biomes.js';
import { air, floorAt } from '../world/collide.js';
import { roosts } from '../world/roosts.js';
import { Draught } from './draught.js';
import { Vermin } from './vermin.js';

// What the world shows of the thing that looks at him (regard.js). No gauge, no number, nothing on the glass.
//   weight  slowly, all along a life: the crows go away, the colours, the far sounds; black threads come up in the ground
//   quiet   somebody will come from behind him before long: the crows stop calling to each other and all look that way
//   near    a few seconds: something is on its way. The black comes from where he came from, over the ground and up the picture, and the country stops talking
const HEAR = 8, DEAF = 0.72, SOON = 12, TALK = [6, 15];                                                 // metres: how far a blow frightens a bird; how much of the country he does not hear any more when his mind is gone (mind.js); seconds before the first bird leaves; seconds between two calls

export class Omens {
  constructor(run) {
    this.run = run; this.ctx = run.ctx; this.from = { x: 0, z: 0 }; this.mist = 0.8; this.draught = new Draught(run); this.vermin = new Vermin(run); this.reset();
    const on = (n, f) => this.ctx.bus.on(n, f), h = (r) => (e) => { const p = e.point || e.target || e.who || this.ctx.hero; this.birds?.scare(p.x, p.z, r); this.vermin.scare(p.x, p.z, r * 0.8); };
    this.off = [on('hit', h(HEAR)), on('kill', h(HEAR + 3)), on('clash', h(HEAR + 2)), on('quake', h(14)), on('crash', h(12)), on('scream', h(16))];
    if (this.birds) this.birds.onLeave = (c) => this.gone(c);
  }
  dispose() { for (const f of this.off) f(); if (this.birds) this.birds.onLeave = null; this.vermin.dispose(); }
  get birds() { return this.below ? null : this.ctx.stage?.fx?.crows; }      // below: under the ground the flames say it instead of them (draught.js)
  // A new life: it has not found him yet.
  reset() { this.quiet = false; this.talk = 4; this.k = 0; this.near = this.to = 0; this.pulse = 0; this.wake = 0; this.hush = 0; }

  enter(build) {
    const { stage, world, director } = this.ctx; if (build.floor?.under) this.birds?.clear?.(); this.below = !!build.floor?.under; this.draught.enter(build); this.vermin.enter(build); const b = this.birds, w = this.run.regard.weight; this.mist = (BIOMES[build.biome]?.mist ?? 0.35) * 2.2; this.k = smooth(w); this.wake = 0;
    if (stage?.post && this.near < 0.02) stage.post.swell = this.run.rng.next();
    this.quiet = false; if (!b) return; if (build.kind === 'boss') { b.clear(); return; }
    this.talk = 2 + Math.random() * 5;
    const g = build.marks?.ring, ring = g ? Array.from({ length: g.n }, (_, i) => { const a = g.a + (i / g.n) * Math.PI * 2, at = { x: g.x, z: g.z, r: g.r, a }; return { x: g.x + Math.sin(a) * g.r, y: 0, z: g.z + Math.cos(a) * g.r, yaw: a + Math.PI, ring: at }; }) : [];
    b.settle(ring.concat(roosts(build, w, makeRng(hash(build.seed ?? 1, 91 + (build.step | 0))), (x, z) => floorAt(x, z, world) === 0 && air(x, z, x, z, world, 0) > 0.1, (x, z) => !director?.masked?.(x, z) && !(g && Math.hypot(x - g.x, z - g.z) < g.r + 1.2))));
    this.ctx.audio?.keep?.('wings', 1.1); this.ctx.audio?.keep?.('caw', this.run.rng.chance(0.5) ? 0.34 : 0.8);
  }

  // How near they are (0 nobody, 1 they are here), and where the black comes from.
  sign(k, x, z) { if (this.near < 0.02 || this.to === 0) { this.from.x = x; this.from.z = z; } this.to = clamp(k); this.at = x === undefined ? null : { x, z }; }
  // Everything that has wings leaves, and more of them come over from behind him: they have seen it.
  flight(n, x, z) { this.draught.blows(x, z); this.vermin.passes(); const b = this.birds, { hero } = this.ctx; if (!b) return; b.scare(hero.x, hero.z, 40, 0.9); b.flight(n, hero.x, Math.min(z, hero.z + 11)); this.call('wings', { x: 0, z: 6 }, 0.5); this.call('caw', { x: -2, z: 5 }, 0.42, 0.25); this.call('caw', { x: 2.5, z: 2 }, 0.34, 0.9); }
  // Something is about to come up there: those who are on this side of the wood have felt it through their feet.
  leave(x, z) { if (this.below) return; this.birds?.scare(x, z, 40, 0.7); this.call('wings', { x: 1, z: -3 }, 0.4, 0.1); this.call('caw', { x: -3, z: -5 }, 0.3, 0.7); }
  // They call to each other, here and there. When they do not any more, it is that something comes from behind him.
  chatter(dt, birds) {
    const { hunt } = this.run, quiet = (hunt?.soon ?? 99) < SOON; if (quiet !== this.quiet) { this.quiet = quiet; birds?.heeds(quiet ? hunt.behind() : null); this.talk = 2 + Math.random() * 4; }
    if (!birds || quiet || this.run.ring?.holds || (this.talk -= dt) > 0 || !this.ctx.hero.alive) return; this.talk = lerp(TALK[0], TALK[1], Math.random()) * (1 + 1.6 * this.k); if (this.near > 0.02) return;
    const t = this.ctx.stage.cam.target, c = birds.calls(), x = c ? c.x - t.x : (Math.random() < 0.5 ? -1 : 1) * 7, z = c ? c.z - t.z : -9, d = Math.hypot(x, z); this.call('caw', { x, z }, c && d < 11 ? 0.2 : 0.09);          // the others are farther than one sees
  }
  gone(c) { const t = this.ctx.stage.cam.target, at = { x: c.x - t.x, z: c.z - t.z }; this.call('wings', at, 0.34); if (Math.random() < 0.3) this.call('caw', at, 0.3, 0.1 + Math.random() * 0.4); }
  call(kind, at, gain, delay = 0) { this.ctx.audio?.stuff?.(kind, { dur: kind === 'wings' ? 1.1 : 0.34, gain, rate: 0.92 + Math.random() * 0.18, delay, ...at }); }

  update(real, sim) {
    const { stage, hero, audio } = this.ctx, birds = this.birds; if (!stage?.post) return;
    if (sim > 0) { this.chatter(sim, birds); birds?.step(sim, hero.alive ? hero : null); this.draught.update(sim); this.vermin.update(sim); }
    if (!hero.alive) this.mourn(real, birds);
    this.k = damp(this.k, smooth(this.run.regard.weight), 0.4, real); this.near = damp(this.near, hero.alive ? this.to : 0, this.to > this.near ? 2.6 : 0.8, real); if (this.near < 0.004) this.near = 0;
    if (this.at) { const s = 1 - Math.exp(-0.9 * real); this.from.x += (this.at.x - this.from.x) * s; this.from.z += (this.at.z - this.from.z) * s; }
    const k = this.k, n = this.near, f = this.run.rift?.felt || 0, lost = this.ctx.mind?.shown || 0, u = stage.ground?.uniforms, fog = stage.fx?.mist?.uniforms?.uAmount;
    if (fog) fog.value = this.mist * (1 + 0.45 * k + 1.1 * n + 0.8 * lost + 0.7 * f);
    stage.lights.fog = 1 + 0.25 * k + 0.45 * n + 0.2 * f;
    stage.post.drain = 0.2 * k + 0.55 * Math.max(n, 0.6 * f); stage.post.tide = 0.8 * smooth((n - 0.25) / 0.75);
    if (u?.uVein) { u.uVein.value.set(this.from.x, this.from.z, 16.5 * n, 3 * smooth((n - 0.35) / 0.65)); const b = this.ctx.build; u.uVeil.value = b?.snow || BIOMES[b?.biome]?.tide ? 0 : k * k; }
    const still = this.ctx.director?.hushed ? 0.72 : this.run.ring?.holds ? 0.6 : this.quiet ? 0.36 : 0; this.hush = damp(this.hush, still, still ? 1.6 : 0.7, real); audio?.shut?.(Math.max(0.12 * k + 0.78 * n, 0.88 * f, this.hush, DEAF * lost ** 0.8));
    const beat = Math.round(Math.max(clamp((n - 0.15) / 0.85), 0.5 * clamp((f - 0.2) / 0.8)) * 8) / 8; if (beat !== this.pulse && audio?.loop) { if (beat > 0) audio.loop('void_pulse', { gain: 0.62 * beat, fade: 0.7 }); else audio.stop('void_pulse', { fade: 1.4 }); this.pulse = beat; }
  }
  // They come back for whoever has stopped moving. Not for those it was looking at too hard: nothing wants to eat that.
  mourn(real, birds) {
    const was = this.wake; this.wake += real; if (!birds || this.k > 0.55) return; const h = this.ctx.hero;
    for (const [at, a, r] of [[2.6, 0.7, 1.0], [4.1, -0.9, 1.25], [5.2, 2.4, 0.9]]) if (was < at && this.wake >= at) birds.land(h.x + Math.sin(a) * r * 1.2, h.z + Math.cos(a) * r);
  }
}
