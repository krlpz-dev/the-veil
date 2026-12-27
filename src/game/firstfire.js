import { INSIDE, SENTENCED } from '../data/crowd.js';
import { yawOf } from '../core/mathx.js';
import { lineOfSight } from '../world/collide.js';

// The fire that was there before the kingdom, in the great forge (src/game/giant.js). It is the one the scholars hold in their hand: pale, without smoke. Each of the ten blades that come out of it has kept something of it, and never the same thing.
// WEAPONS[id].first says which (src/data/forged.js); the words are in texts.*.json (WEAPONS[id].effect).
//   front      one charged blow out of two lets it run in front of him                       ring     a charged blow opens it all around him, one time out of two
//   leaps      it goes from the one who has just been killed to the nearest of the others     inward   whoever was struck in the back burns from inside, a moment later
//   heats      after so many blows without a rest the blade is white: relics.heats            shatters whoever cannot move when he is struck bursts into fire
//   sentence   whoever is almost dead may burst, and those beside him are caught in it        pillar   it stands up where the thirteenth blow has fallen
//   needle     it goes out through the back of whoever was pierced, and on                    pool     it stays on the ground where a true blow has been given
// It never touches him, nor whoever is with him, nor those who are not awake.
export const FRONT = { arc: 1.15, reach: 5, speed: 9, dmg: 0.75, odds: 0.5 }, RING = { arc: Math.PI * 2, reach: 3.6, speed: 7.5, dmg: 0.7, odds: 0.5 }, BURST = { arc: Math.PI * 2, reach: 2.3, speed: 8, dmg: 0.8 };
export const LEAPS = { n: 2, reach: 6.5, speed: 8, dmg: 0.55 }, INWARD = { after: 1.3, part: 0.32, most: 3 }, HEATS = { blows: 9, rest: 2.6, lasts: 6 }, SENTENCE = { under: 0.3, odds: 0.5 }, PILLAR = { reach: 1.5, dmg: 1.4 }, NEEDLE = { arc: 0.16, reach: 6.5, speed: 15, dmg: 0.65 }, POOL = { reach: 0.95, lasts: 5, dps: 0.9 };
const LIT = [1, 0.72, 0.4], APART = 0.5, TICK = 0.3, BLOWN = 0.32, AGAIN = 0.9, chance = (o) => Math.random() < o;               // its colour on the ground; metres from one flame to the next; seconds a flame lasts once the front has passed

export class FirstFire {
  constructor(ctx, relics) { this.ctx = ctx; this.relics = relics; this.fronts = []; this.pools = []; this.leaping = []; this.inside = []; this.count = 0; this.rest = 0; this.wait = 0; }
  reset() {
    for (const f of this.fronts) { for (const s of f.flames) s.f?.remove(); f.light?.remove(); } for (const p of this.pools) { for (const f of p.flames) f?.remove(); p.light?.remove(); } for (const l of this.leaping) { l.f?.remove(); l.light?.remove(); }
    this.fronts.length = this.pools.length = this.leaping.length = this.inside.length = 0; this.count = 0; this.rest = this.wait = 0;
  }
  others(p, r, but) { return this.ctx.enemies.filter((e) => e.alive && e !== but && !e.def?.friend && !(e.still && !e.aware) && Math.hypot(e.x - p.x, e.z - p.z) < r + (e.radius || 0.3)); }
  burns(e, dmg, ignites = true) { this.ctx.scorch(e, dmg, 'first'); if (ignites && e.alive) this.relics.ignite(e, true); }
  flame(x, y, z, size) { return this.ctx.stage.fx?.flame?.({ x, y, z }, size, 'first') || null; }
  light(x, y, z, radius, intensity) { return this.ctx.stage.pale?.(x, y, z, { radius, intensity, color: LIT, quick: true }) || null; }
  heard(p, rate = 1, gain = 0.8) { this.ctx.bus.emit('first', { x: p.x, z: p.z, rate, gain }); }

  // ---- when it comes ----------------------------------------------------------------------------------------------------
  struck(t, r, act, w) {
    const { hero } = this.ctx, once = !act.first; act.first = true; if (w.first === 'heats') { if (once) { this.rest = HEATS.rest; if (!(this.relics.hot > 0) && ++this.count >= HEATS.blows) { this.count = 0; this.relics.heats(HEATS.lasts, true); this.heard(hero, 1.5, 0.7); } } return; }
    if (once && act.heavy && w.first === 'front' && chance(FRONT.odds)) this.runs(hero, hero.yaw, FRONT, w); else if (once && act.heavy && w.first === 'ring' && chance(RING.odds)) this.runs(hero, 0, RING, w);
    if (w.first === 'needle' && once && (r.truth || act.heavy)) { const a = yawOf(t.x - hero.x, t.z - hero.z); this.runs({ x: t.x, z: t.z }, a, NEEDLE, w, t); }
    if (w.first === 'pillar' && act.last && once) this.rises(t, w);
    if (w.first === 'pool' && r.truth && this.wait <= 0) { this.wait = AGAIN; this.stays(t); }
    if (w.first === 'shatters' && r.truth && this.wait <= 0) { this.wait = AGAIN; this.bursts(t, w); }
    if (!t.alive) return;
    if (w.first === 'inward' && r.truth && !this.inside.some((q) => q.e === t)) this.inside.push({ e: t, t: INWARD.after });
    if (w.first === 'sentence' && t.hp < t.maxHp * SENTENCE.under && !(t.least > 0) && once && chance(SENTENCE.odds)) { this.ctx.stage.fx?.gibs?.({ x: t.x, y: 1, z: t.z }, { x: 0, y: 1, z: 0 }, 5, 'red'); this.ctx.scorch(t, t.great ? t.maxHp * SENTENCED : t.hp + 0.1, 'first'); this.bursts(t, w); }
  }
  killed(t, w) {
    if (w.first !== 'leaps' || !t) return; const l = this.others(t, LEAPS.reach, t).sort((a, b) => Math.hypot(a.x - t.x, a.z - t.z) - Math.hypot(b.x - t.x, b.z - t.z)).slice(0, LEAPS.n); if (l.length) this.heard(t, 1.25, 0.7);
    for (const e of l) this.leaping.push({ e, x: t.x, y: 0.7, z: t.z, t: 0, dmg: LEAPS.dmg * w.dmg / 0.8, f: this.flame(t.x, 0.7, t.z, 3.4), light: this.light(t.x, 0.9, t.z, 4, 2) });
  }

  // ---- what it does -----------------------------------------------------------------------------------------------------
  // It runs along the ground from p: a wide front, a circle, or a thread. k.shown: it is somebody else's, and it only has to be seen.
  runs(p, yaw, k, w, but = null) { this.fronts.push({ x: p.x, z: p.z, yaw, k, r: 0.5, next: 0.55, met: new Set(but ? [but] : []), dmg: k.dmg * w.dmg / 0.8, flames: [], light: this.light(p.x, 0.7, p.z, 6.5, 3.4) }); this.heard(p, k === NEEDLE ? 1.5 : 0.85, 1); if (k !== NEEDLE) this.ctx.stage.cam?.shake?.(0.07, 0.3); }
  bursts(t, w) { this.runs({ x: t.x, z: t.z }, 0, BURST, w, t); this.ctx.stage.fx?.wave?.({ x: t.x, y: 0.02, z: t.z }, 1.7, 0.4); }
  rises(t, w) { const l = []; for (let i = 0; i < 5; i++) l.push(this.flame(t.x + (i ? 0.34 * Math.cos(i * 1.57) : 0), 0, t.z + (i ? 0.2 * Math.sin(i * 1.57) : 0), i ? 6.5 : 13)); this.pools.push({ x: t.x, z: t.z, t: 0.9, tick: 9, r: PILLAR.reach, dps: 0, flames: l, size: l.map((_, i) => (i ? 6.5 : 13)), light: this.light(t.x, 1.4, t.z, 8, 4) }); this.heard(t, 0.65, 1); this.ctx.stage.cam?.shake?.(0.1, 0.35); for (const e of this.others(t, PILLAR.reach)) this.burns(e, PILLAR.dmg * w.dmg / 0.8); }
  stays(t) { const l = [], s = []; for (let i = 0; i < 6; i++) { const a = i * 2.4, q = i ? POOL.reach * (0.45 + 0.1 * i) : 0; s.push(3.4 - 0.25 * i); l.push(this.flame(t.x + q * Math.cos(a), 0, t.z + q * Math.sin(a) * 0.8, 0.01)); } this.pools.push({ x: t.x, z: t.z, t: POOL.lasts, tick: 0.2, r: POOL.reach, dps: POOL.dps, flames: l, size: s, light: this.light(t.x, 0.5, t.z, 4.6, 2) }); this.heard(t, 1.1, 0.7); }

  step(dt) {
    if (this.wait > 0) this.wait -= dt; if (this.count && (this.rest -= dt) <= 0) this.count = 0;
    for (let i = this.fronts.length - 1; i >= 0; i--) {
      const f = this.fronts[i], { k } = f, was = f.r; f.r = Math.min(k.reach, f.r + k.speed * dt); const on = f.r < k.reach;
      while (on && f.next <= f.r) { const n = k.arc < 0.3 ? 1 : Math.min(20, Math.max(3, Math.round(k.arc * f.next / APART))); for (let j = 0; j < n; j++) { const a = f.yaw + (n < 2 ? 0 : ((j + 0.5) / n - 0.5) * k.arc) + Math.sin(j * 7.1 + f.next * 5) * 0.1, x = f.x + Math.sin(a) * f.next, z = f.z + Math.cos(a) * f.next; if (this.ctx.world?.solids && !lineOfSight(f.x, f.z, x, z, this.ctx.world, 0.6)) continue; f.flames.push({ t: BLOWN, size: 3.4 + 1.6 * Math.abs(Math.sin(j * 3.3 + f.next)), f: this.flame(x, 0, z, 0.01) }); } f.next += APART * 1.15; }
      if (!k.shown) for (const e of this.others(f, f.r)) { if (f.met.has(e)) continue; const dx = e.x - f.x, dz = e.z - f.z, d = Math.hypot(dx, dz); if (d + (e.radius || 0.3) < was - 0.4) continue; const a = yawOf(dx, dz) - f.yaw, off = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); if (k.arc < 6 && off > k.arc / 2 + (e.radius || 0.3) / Math.max(0.4, d)) continue; f.met.add(e); if (this.ctx.world?.solids && !lineOfSight(f.x, f.z, e.x, e.z, this.ctx.world, 0.6)) continue; this.burns(e, f.dmg); if (e.alive) e.stun?.(0.5, 'stagger'); }
      for (let j = f.flames.length - 1; j >= 0; j--) { const s = f.flames[j]; s.t -= dt; if (s.f) s.f.size = s.size * Math.max(0, Math.sin(Math.PI * Math.min(1, s.t / BLOWN) * 0.85 + 0.1)); if (s.t <= 0) { s.f?.remove(); f.flames.splice(j, 1); } }
      if (f.light) { const a = k.arc < 6 ? f.r * 0.7 : 0; f.light.pos.set(f.x + Math.sin(f.yaw) * a, 0.7, f.z + Math.cos(f.yaw) * a); if (!on) f.light.intensity = Math.max(0, f.light.intensity - dt * 9); } if (!on && !f.flames.length) { f.light?.remove(); this.fronts.splice(i, 1); }
    }
    for (let i = this.pools.length - 1; i >= 0; i--) {
      const p = this.pools[i]; p.t -= dt; p.tick -= dt; const v = Math.min(1, p.t / 0.5); p.flames.forEach((f, j) => { if (f) f.size += (p.size[j] * v - f.size) * Math.min(1, dt * 9); }); if (p.light && v < 1) p.light.intensity *= 1 - Math.min(1, dt * 6);
      if (p.tick <= 0 && p.dps) { p.tick += TICK; for (const e of this.others(p, p.r)) this.burns(e, p.dps * TICK); } if (p.t <= 0) { for (const f of p.flames) f?.remove(); p.light?.remove(); this.pools.splice(i, 1); }
    }
    for (let i = this.leaping.length - 1; i >= 0; i--) {
      const l = this.leaping[i], dx = l.e.x - l.x, dz = l.e.z - l.z, d = Math.hypot(dx, dz), s = LEAPS.speed * dt; l.t += dt; if (d > s && l.e.alive && l.t < 1.5) { l.x += dx / d * s; l.z += dz / d * s; const y = 0.5 + 0.7 * Math.sin(Math.min(1, l.t * 1.6) * Math.PI); if (l.f) { l.f.x = l.x; l.f.y = y; l.f.z = l.z; } l.light?.pos.set(l.x, y + 0.3, l.z); continue; }
      l.f?.remove(); l.light?.remove(); this.leaping.splice(i, 1); if (l.e.alive) { this.burns(l.e, l.dmg); if (l.e.alive) l.e.stun?.(0.4, 'stagger'); }
    }
    for (let i = this.inside.length - 1; i >= 0; i--) { const q = this.inside[i], { e } = q; q.t -= dt; if (!e.alive) { this.inside.splice(i, 1); continue; } if (q.t > 0) continue; this.inside.splice(i, 1); this.burns(e, Math.min(INWARD.most, e.maxHp * (e.great ? INSIDE : INWARD.part))); this.heard(e, 1.7, 0.35); }
  }
}
