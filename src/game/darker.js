import { J, NJ } from '../anim/skeleton.js';
import { bus } from '../core/bus.js';
import { clamp, smooth } from '../core/mathx.js';
import { HEAVY, contact, heart, palm, vec } from './works.js';

// More of what the pages teach: the black fire, what pushes, what is not there, what is shared, what holds. The same rules as in works.js. What is seen of them: src/gfx/fx/blacker.js.
const JUMPS = 1.3, MOST = 5, EVERY = 0.4, ASHES = 1.3;       // the black fire: metres from one to the next; how many burn at once; seconds between two tries; seconds it goes on over somebody who has fallen
const SPREADS = 0.35, CARRIES = 0.34;                        // the wave: seconds until it has gone as far as it goes, seconds during which it carries somebody
const REACHES = 0.12, DRINKS = 0.35;                         // the cold hand: seconds until it has him, until it has what it wants
const GRIPS = 0.35, LETS = 0.4;                              // the hands: seconds until they are out, until they are gone
const NEAR = 0.75, RIPENS = 0.5;                             // the shadow: metres at which somebody touches it, seconds before it can tear
const void_ = (name, dmg) => ({ name, clip: 'void', hold: true, dmg }), dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const strikes = (ctx, who, e, name, dmg, power, y = e.low ? 0.35 : 1.1) => { const dx = e.x - who.x, dz = e.z - who.z, l = Math.hypot(dx, dz) || 1; return ctx.kit.applyHit(who, e, contact(e, e.x, y, e.z, dx / l, dz / l), void_(name, dmg), null, { dmg: power, void: true, spell: name, push: 0 }); };
// Less and less of him, without a blow. The last of it is a wound like any other: he falls by it, and a bone may keep it.
function wanes(ctx, who, e, less, name) {
  const hp = e.hp - less; if (hp > 0 || e.least > 0 || e.doom > 0) e.hp = Math.max(e.least || 0, Math.min(e.hp, Math.max(hp, 0.001))); else ctx.kit.applyHit(who, e, contact(e, e.x, 0.9, e.z, 0, 0), void_(name, 0.6), null, { dmg: (e.hp + 0.1) / 0.6, void: true, spell: name, push: 0 });
}

// Black fire on somebody. It gives no light, it eats him, and it goes over to whoever comes close. Only one at a time on each of them: a second one makes the first last.
export function kindle(ctx, who, e, name, def, power = 1, left = def.burns) {
  const { magic, enemies } = ctx, lit = (o) => magic.running.find((r) => r.id === 'burning' && r.target === o && !r.over), was = lit(e); if (was) { was.left = Math.max(was.left, left); return null; }
  const mine = enemies.includes(e), w = {
    id: 'burning', who, target: e, t: 0, k: 0, left, next: EVERY, big: e.radius > 0.6,
    step(dt) {
      w.t += dt; w.left -= dt; if (!e.alive) w.left = Math.min(w.left, w.fallen ? w.left : ASHES), w.fallen = true; w.k = Math.min(clamp(w.t / 0.25), clamp(w.left / 0.6));
      if (mine && e.alive) {
        if (!e.strings) wanes(ctx, who, e, def.dmg * power * dt, name);
        if ((w.next -= dt) <= 0) { w.next = EVERY; if (e.alive) e.claim?.(); let n = 0; for (const r of magic.running) if (r.id === 'burning' && !r.over) n++; if (n < MOST) for (const o of enemies) if (o !== e && o.alive && !o.husk && dist(o, e) < JUMPS + o.radius && !lit(o)) { kindle(ctx, who, o, name, def, power, def.burns * 0.7); break; } }
      }
      return w.left > 0;
    },
    end() { w.over = true; },
  };
  if (mine && e.alive) { e.claim?.(); e.woken?.(who); } magic.running.push(w); bus.emit('work', { hero: who, id: 'burning', what: 'lit', work: w, target: e }); return w;
}

export const MORE = {
  // The office. All those who can hear it kneel, one after the other as it reaches them, and what strikes them then goes all the way in.
  psaume(ctx, who, def, call) {
    const { enemies } = ctx, met = new Set(), w = {
      id: 'psaume', who, x: who.x, z: who.z, t: 0, r: 0,
      step(dt) {
        w.t += dt; w.r = def.reach * (1 - (1 - clamp(w.t / 0.7)) ** 1.6);
        for (const e of enemies) { if (!e.alive || e.strings || e.still || e.asleep || met.has(e) || dist(e, w) - e.radius > w.r) continue; met.add(e); e.stun?.(def.lasts * (call.power ?? 1) * (e.mass > HEAVY ? 0.5 : 1), 'knees'); }
        return w.t < 0.8;
      },
      end() { w.over = true; },
    };
    return w;
  },
  // His weapon burns, whatever it is, and gives no light. Everybody it opens burns too. stays (a bone, spells.js): until he leaves the place, and if he falls and is raised there it burns again.
  flame(ctx, who, def, call) {
    who.brand?.end?.(); const mine = who === ctx.hero, stays = !!call.stays, w = {
      id: 'flame', who, t: 0, k: 0, stays, left: stays ? Infinity : def.lasts * (call.power ?? 1), sharp: def.sharp,
      bites(e, r) { if (!w.over && r && r.dmg > 0 && !r.corpse && !r.spell) kindle(ctx, who, e, 'flame', def, call.power ?? 1); },
      step(dt) { if (stays && who.alive === false) w.t = 0; else w.t += dt; w.left -= dt; if (stays ? who.here === false : mine && !who.alive) w.left = 0; w.k = Math.min(clamp(w.t / 0.45), clamp(w.left / 0.8)); return w.left > 0; },
      end() { if (w.over) return; w.over = true; if (who.brand === w) who.brand = null; bus.emit('work', { hero: who, id: 'flame', what: 'over', work: w }); },
    };
    if (mine) who.brand = w; return w;
  },
  // The same fire, given from afar.
  pyre(ctx, who, def, call) { if (call.target) kindle(ctx, who, call.target, 'pyre', def, call.power ?? 1); return null; },
  // The air is moved, once, from him outwards, and whoever stands in it goes with it. Over an edge too.
  wave(ctx, who, def, call) {
    const { enemies } = ctx, met = new Set(), k = call.power ?? 1, w = {
      id: 'wave', who, x: who.x, z: who.z, t: 0, r: 0,
      step(dt) {
        w.t += dt; w.r = def.reach * (1 - (1 - clamp(w.t / SPREADS)) ** 1.7);
        for (const e of enemies) {
          const d = dist(e, w); if (!e.alive || e.strings || met.has(e) || d - e.radius > w.r) continue; met.add(e); const heavy = e.mass > HEAVY, ux = d > 0.01 ? (e.x - w.x) / d : Math.sin(who.yaw), uz = d > 0.01 ? (e.z - w.z) / d : Math.cos(who.yaw), go = def.push * Math.min(1.3, k) * (heavy ? 0.35 : 1) * (1.1 - 0.5 * clamp(d / def.reach));
          strikes(ctx, who, e, 'wave', def.dmg, k); if (!e.alive) continue; e.stun?.(heavy ? 0.5 : 0.95, 'stagger'); if (e.drag && !e.body?.tumble) e.drag(e.x + ux * go, e.z + uz * go, CARRIES);
        }
        return w.t < SPREADS + 0.1;
      },
      end() { w.over = true; },
    };
    return w;
  },
  // He is here, then he is there. He has not been anywhere in between, so nothing low and nobody is in his way; a wall is.
  step(ctx, who, def, call) {
    const { kit, enemies, world } = ctx, from = { x: who.x, z: who.z }, mine = who === ctx.hero, at = call.at || { x: who.x + Math.sin(who.yaw) * def.reach, z: who.z + Math.cos(who.yaw) * def.reach };
    if (mine) {
      const dx = at.x - who.x, dz = at.z - who.z, r = who.radius || 0.32; let to = null;
      for (let k = 1; k > 0.15 && !to; k -= 0.06) {
        const x = who.x + dx * k, z = who.z + dz * k; if (kit.floorAt(x, z, world) < -0.5 || kit.lineOfSight(who.x, who.z, x, z, world) === false) continue;
        const m = kit.moveCircle(x, z, r, 0, 0, world), px = m.x, pz = m.z; if (Math.hypot(px - x, pz - z) > 0.4 || enemies.some((e) => e.alive && Math.hypot(e.x - px, e.z - pz) < e.radius + r + 0.05)) continue; to = { x: px, z: pz };
      }
      if (to) who.place(to.x, to.z, who.yaw); call.at = { x: who.x, z: who.z }; who.safe = Math.max(who.safe || 0, 0.45); for (const e of enemies) e.lose?.(0.7 + e.rng.range(0, 0.4));
    }
    const shape = stands(who, mine ? from : null), w = { id: 'step', who, from, to: { x: call.at?.x ?? who.x, z: call.at?.z ?? who.z }, shape, t: 0, k: 1, step(dt) { w.t += dt; w.k = 1 - clamp(w.t / 0.5); return w.k > 0; }, end() { w.over = true; } };
    return w;
  },
  // What is warm in somebody comes to him. The other one is cold for a while, and slow.
  leech(ctx, who, def, call) {
    const { enemies } = ctx, a = palm(who), b = vec(0, 0, 0), e = call.target, mine = enemies.includes(e); if (!e) return null; heart(e, b);
    const w = {
      id: 'leech', who, target: e, a, b, t: 0, k: 0, cold: 0,
      step(dt) {
        const t0 = w.t; w.t += dt; palm(who, a); if (e.alive || e.body?.ready) heart(e, b); w.k = Math.min(clamp(w.t / REACHES), 1 - clamp((w.t - REACHES - DRINKS) / 0.2));
        if (t0 < REACHES && w.t >= REACHES) { if (mine && e.alive) { strikes(ctx, who, e, 'leech', def.dmg, call.power ?? 1); if (e.alive) e.stun?.(0.5, 'stagger'); } bus.emit('work', { hero: who, id: 'leech', what: 'has', work: w, target: e, gives: who === ctx.hero ? def.gives * (call.power ?? 1) : 0 }); }
        w.cold = w.t < REACHES ? 0 : 1 - clamp((w.t - def.chills) / 0.5); if (mine && e.alive && w.cold > 0) e.mud = Math.min(e.mud, e.mass > HEAVY ? (1 + def.slow) / 2 : def.slow);
        return w.t < def.chills + 0.5 && (e.alive || w.t < REACHES + DRINKS + 0.2);
      },
      end() { w.over = true; },
    };
    return w;
  },
  // Something of his height stays where he stood. They have seen it better than they have seen him. Whoever puts a hand on it opens it.
  double(ctx, who, def, call) {
    const { enemies } = ctx, k = call.power ?? 1, met = new Set(), w = {
      id: 'double', who, x: who.x, z: who.z, shape: stands(who), t: 0, k: 0, left: def.lasts * k, torn: 0,
      draws(e) { if (met.has(e) || !e.alive || !e.aware || e.strings || dist(e, w) > def.reach) return; met.add(e); e.astray = 0; e.lose?.(w.left + 0.2); if (e.astray > 0) { e.trace.x = w.x; e.trace.z = w.z; } },
      step(dt) {
        w.t += dt; if (w.torn > 0) { w.torn += dt; w.k = 1 - clamp((w.torn - 0.12) / 0.4); return w.k > 0; }
        w.left -= dt; w.k = Math.min(clamp(w.t / 0.3), clamp(w.left / 0.5)); let near = false; for (const e of enemies) { w.draws(e); if (e.alive && dist(e, w) < NEAR + e.radius) near = true; }
        if (near && w.t > RIPENS) {
          w.torn = 1e-4; for (const e of enemies) if (e.alive && !e.strings && dist(e, w) < def.radius + e.radius) { strikes(ctx, who, e, 'double', def.dmg, k); if (e.alive) e.stun?.(e.mass > HEAVY ? 0.6 : 1.2, 'knees'); } w.frees(0.3); bus.emit('work', { hero: who, id: 'double', what: 'tears', work: w, target: w });
        }
        return w.left > 0;
      },
      frees(t) { for (const e of met) if (e.astray > t) e.astray = t; },
      end() { w.over = true; off(); w.frees(0.1); },
    }, off = bus.on('hit', ({ attacker, target, result: r }) => { if (attacker?.team === 'hero' && !r.spell && met.has(target) && target.astray > 0.15) target.astray = 0.15; });      // he has struck it: it knows better now
    return w;
  },
  // One thread through two of them, or three. What opens one of them opens the others.
  knot(ctx, who, def, call) {
    const { enemies } = ctx, first = call.target, held = !first ? [] : [first, ...enemies.filter((e) => e !== first && e.alive && !e.hidden && dist(e, first) < def.wide).sort((a, b) => dist(a, first) - dist(b, first)).slice(0, 2)];
    for (const e of held) if (enemies.includes(e)) { e.claim?.(); e.woken?.(who); }
    const w = {
      id: 'knot', who, held, target: first, t: 0, k: 0, beat: 0, left: def.lasts * (call.power ?? 1),
      step(dt) { w.t += dt; w.left -= dt; w.beat = Math.max(0, w.beat - dt * 4); if (held.filter((e) => e.alive).length < 2) w.left = Math.min(w.left, 0.35); w.k = Math.min(clamp(w.t / 0.25), clamp(w.left / 0.35)); return w.left > 0; },
      end() { w.over = true; off(); },
    }, off = bus.on('hit', ({ target, result: r }) => {
      if (w.over || r.spell === 'knot' || r.corpse || !(r.dmg > 0) || !held.includes(target)) return; w.beat = 1; bus.emit('work', { hero: who, id: 'knot', what: 'shares', work: w, target });
      for (const e of held) if (e !== target && e.alive && enemies.includes(e)) strikes(ctx, who, e, 'knot', r.dmg * def.share, 1);
    });
    return w;
  },
  // They have been down there for a long time, and they hold on to whatever has legs. The legs stay; the arms can still reach.
  hands(ctx, who, def, call) {
    const { enemies } = ctx, at = call.at || { x: who.x + Math.sin(who.yaw) * 2.6, z: who.z + Math.cos(who.yaw) * 2.6 }, k = call.power ?? 1, met = new Set(), w = {
      id: 'hands', who, x: at.x, z: at.z, r: def.radius, t: 0, k: 0, left: GRIPS + def.lasts * k, held: [], spots: grows(ctx, at, def.radius),
      step(dt) {
        w.t += dt; w.left -= dt; w.k = Math.min(smooth(clamp(w.t / GRIPS)), clamp(w.left / LETS));
        if (w.t > GRIPS * 0.6) for (const e of enemies) {
          if (!e.alive || e.strings || met.has(e) || dist(e, w) > def.radius + e.radius * 0.3 || w.left < 0.5) continue; met.add(e); w.held.push(e); e.woken?.(who); strikes(ctx, who, e, 'hands', def.dmg, k, 0.45); if (e.alive) e.stun?.((w.left - 0.2) * (e.mass > HEAVY ? 0.45 : 1), 'nail'); bus.emit('work', { hero: who, id: 'hands', what: 'has', work: w, target: e });
        }
        return w.left > 0;
      },
      end() { w.over = true; },
    };
    return w;
  },
};
// Where the others come out: only where there is ground, and nothing on it.
function grows({ kit, world }, at, r, l = []) { for (let i = 0; i < 7; i++) { const s = (i * 0.618 + 0.13) % 1, a = (i / 7) * 6.283 + s, d = r * (0.45 + 0.5 * s), x = at.x + Math.cos(a) * d, z = at.z + Math.sin(a) * d; if (kit.floorAt(x, z, world) < -0.5) continue; const m = kit.moveCircle(x, z, 0.12, 0, 0, world); if (Math.hypot(m.x - x, m.z - z) < 0.05) l.push({ x, z, s }); } return l; }
// The way he stands now, joint by joint: x, y, z of each. from: where he was, when he is not there any more.
function stands(who, from = null) { const p = who.body?.pos; if (!p || !who.body.ready) return null; const o = Float32Array.from(p.slice(0, NJ * 3)), dx = from ? from.x - o[J.Hips * 3] : 0, dz = from ? from.z - o[J.Hips * 3 + 2] : 0; if (from && Math.hypot(dx, dz) > 0.6) for (let i = 0; i < NJ; i++) { o[i * 3] += dx; o[i * 3 + 2] += dz; } return o; }
