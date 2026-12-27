import { J, SEG } from '../anim/skeleton.js';
import { bus } from '../core/bus.js';
import { clamp, smooth, wrapPi, yawOf } from '../core/mathx.js';
import { MORE } from './darker.js';

// What each piece of black magic does once it has left the hand. (ctx, who, def, call) => { step(dt): false when it is over, end() }, or nothing when it is already done.
// Every wound goes through applyHit, like any other one: it only has no blade, and nothing can be put in its way.
// Somebody else may have called it, on another phone (src/net/net.js): then his own phone does what it does, and here it is only seen. Those of STAYS remain in the place, and each phone lets them act on the dead it moves.
// What is seen of them is drawn from the numbers they keep: src/gfx/fx/black.js. What is heard, and what is felt in the hand: juice.js, on 'work'.
export const STAYS = new Set(['noon', 'hush', 'wave', 'double', 'hands']);
const RUN = 0.12, OPEN = 0.3, CLOSE = 0.55;              // the tear, seconds: from his hand to its end, wide open, shut again
const OUT = 0.1, TAUT = 0.07, PULL = 0.28, FALLS = 0.45; // the thread: until it has him, until it is stretched, until he is there, until it lies on the ground
const GAPES = 0.4, SHUTS = 0.7, MIRE = 0.6, COLD = 0.035; // the noon: until it is open, until it is shut; what is left of his own steps in it, and the light it takes from him every second
export const contact = (target, x, y, z, ux, uz, seg = SEG.torso) => ({ target, seg, t: 0, speed: 12, along: 0.5, edge: 'void', point: { x, y, z }, vel: { x: ux * 12, y: 0, z: uz * 12 } });
const PALE = [1, 0.72, 0.4], SEARS = 1, FLIES = 16, SPREADS = 5;                     // the fire of the scholars: its colour on what is round it, how long it is held against a wound, metres a second
const grown = (growth, id) => 1 + ((growth?.stigma(id)?.by ?? 1) - 1) * (growth?.less ?? 1);          // what the mark of that name makes of it (src/data/stigmata.js)
export const HEAVY = 4;
const STOUT = 1.5;                                       // how many men it weighs: what does not come all the way

// The palm he holds out, or where it would be.
export const vec = (x, y, z) => ({ x, y, z, set(a, b, c) { this.x = a; this.y = b; this.z = c; return this; } });
export function palm(who, o = vec(0, 0, 0)) { o.set(who.x + Math.sin(who.yaw) * 0.55, 1.25, who.z + Math.cos(who.yaw) * 0.55); who.body?.hand?.(o, 'L'); return o; }
// The middle of somebody's chest.
export function heart(e, o = vec(0, 0, 0)) { o.set(e.x, e.low ? 0.35 : 1.15, e.z); if (e.body?.ready) e.body.at?.(o, J.Spine01); return o; }

export const WORKS = {
  // The flame of the scholars, on his open hand. Whoever is close to it is better at once, its light goes with him for a while, and the flayed who come into that light stop and look at it.
  lueur(ctx, who, def) {
    const { hero, stage, wounds, growth, enemies } = ctx, met = new Set(); if (hero.alive && Math.hypot(who.x - hero.x, who.z - hero.z) < def.near) { growth.give(def.gives); if (wounds.worst) wounds.closes(wounds.worst); }
    const p = palm(who), light = stage.pale?.(p.x, p.y + 0.3, p.z, { radius: 6.5, intensity: 0, color: [1, 0.66, 0.34] }), flame = stage.fx?.flame?.(p, 2.4, 'candles'), w = {
      id: 'lueur', who, t: 0, left: def.lasts,
      step(dt) {
        w.t += dt; w.left -= dt; if (!who.alive) w.left = 0; const k = Math.min(clamp(w.t / 0.35), clamp(w.left / 2)); palm(who, p); if (light) { light.pos.set(p.x, p.y + 0.3, p.z); light.intensity = 2 * k; } if (flame) { flame.x = p.x; flame.y = p.y; flame.z = p.z; flame.target = k; flame.size = 2.4 * k; }
        for (const e of enemies) if (e.alive && !met.has(e) && e.def?.voice === 'flayed' && Math.hypot(e.x - who.x, e.z - who.z) < def.reach) { met.add(e); e.stun?.(def.stops, 'freeze'); }
        return w.left > 0;
      },
      end() { light?.remove?.(); flame?.remove?.(); },
    };
    return w;
  },
  // The same flame, held against his worst wound until it has closed it.
  cautere(ctx, who, def) {
    const { hero, stage, wounds, growth } = ctx; if (who === hero && hero.alive) { growth.give(def.gives * growth.heal * grown(growth, 'cautere')); if (wounds.worst) wounds.closes(wounds.worst); }
    const p = palm(who), light = stage.pale?.(p.x, p.y, p.z, { radius: 4, intensity: 0, color: PALE }), flame = stage.fx?.flame?.(p, 2.6, 'first'), w = {
      id: 'cautere', who, t: 0,
      step(dt) { w.t += dt; const k = who.alive ? Math.sin(Math.PI * clamp(w.t / SEARS)) : 0; heart(who, p); p.x += Math.sin(who.yaw) * 0.2; p.z += Math.cos(who.yaw) * 0.2; light?.pos.set(p.x, p.y, p.z); if (light) light.intensity = 2.4 * k; if (flame) { flame.x = p.x; flame.y = p.y - 0.1; flame.z = p.z; flame.size = 2.6 * k; } return who.alive && w.t < SEARS; },
      end() { light?.remove?.(); flame?.remove?.(); },
    };
    return w;
  },
  // It flies from his palm to somebody's chest and stays on him. Relics.fires does the rest, and it goes over to whoever is close (relics.js).
  brandon(ctx, who, def, call) {
    const { stage, relics, scorch, enemies, growth } = ctx, e = call.target || null, p = palm(who), to = vec(0, 0, 0), light = stage.pale?.(p.x, p.y, p.z, { radius: 4.5, intensity: 2.2, color: PALE, quick: true }), flame = stage.fx?.flame?.(p, 3, 'first'), w = {
      id: 'brandon', who, target: e, t: 0,
      step(dt) {
        w.t += dt; if (!e?.alive || w.t > 1.2) return false; heart(e, to); const dx = to.x - p.x, dy = to.y - p.y, dz = to.z - p.z, d = Math.hypot(dx, dy, dz), s = FLIES * dt;
        if (d > s + 0.15) { p.set(p.x + (dx / d) * s, p.y + (dy / d) * s, p.z + (dz / d) * s); light?.pos.set(p.x, p.y, p.z); if (flame) { flame.x = p.x; flame.y = p.y; flame.z = p.z; } return true; }
        if (enemies.includes(e)) { scorch(e, def.dmg * (call.power ?? 1), 'first'); if (e.alive) { relics.ignite(e, true, def.burns * (call.power ?? 1)); e.stun?.(0.5, 'stagger'); } const more = who !== ctx.hero ? 0 : growth?.stigma('brandon')?.more ?? 0, near = more ? enemies.filter((q) => q !== e && q.alive && !relics.burning(q) && Math.hypot(q.x - e.x, q.z - e.z) < SPREADS).sort((a, b) => Math.hypot(a.x - e.x, a.z - e.z) - Math.hypot(b.x - e.x, b.z - e.z)) : []; for (const q of near.slice(0, more)) relics.ignite(q, true, def.burns * (call.power ?? 1)); } return false;
      },
      end() { light?.remove?.(); flame?.remove?.(); },
    };
    return w;
  },
  // It runs along the ground, wide, as far as it finds something to burn (firstfire.js). Called on another phone, it is only seen here.
  brasier(ctx, who, def, call) { ctx.relics.first.runs(who, who.yaw, { arc: def.arc, reach: def.reach * (who === ctx.hero ? grown(ctx.growth, 'brasier') : 1), speed: def.speed, dmg: def.dmg, shown: who !== ctx.hero }, { dmg: 0.8 * (call.power ?? 1) }); return null; },
  // A line at the height of the heart, from his palm to where the picture gives way. It runs, it stays open for as long as a breath, it shuts. Whoever stood in it is not there any more.
  // Walls, trunks and other people are only part of the picture.
  tear(ctx, who, def, call) {
    const { kit, enemies } = ctx, p = palm(who), ux = Math.sin(who.yaw), uz = Math.cos(who.yaw), met = new Set(), move = { name: 'tear', clip: 'void', heavy: true, hold: true, dmg: def.dmg }, mods = { dmg: call.power ?? 1, void: true, spell: 'tear', push: 0.15 };
    const w = {
      t: 0, x: p.x, y: 1.12, z: p.z, ux, uz, len: def.reach, run: 0, open: 0,
      step(dt) {
        w.t += dt; w.run = clamp(w.t / RUN); w.open = w.t < RUN + OPEN ? Math.min(1, w.t / RUN) ** 0.6 : 1 - clamp((w.t - RUN - OPEN) / CLOSE) ** 1.6;
        if (w.t < RUN + OPEN) for (const e of enemies) {
          if (!e.alive || met.has(e)) continue; const dx = e.x - who.x, dz = e.z - who.z, f = dx * ux + dz * uz; if (f < 0 || f - e.radius > 0.55 + w.run * w.len || Math.abs(dx * uz - dz * ux) > def.wide + e.radius * 0.8) continue;
          met.add(e); const y = e.low ? 0.35 : 1.12, r = kit.applyHit(who, e, contact(e, e.x, y, e.z, ux, uz), move, null, mods); if (r && e.alive && r.kind !== 'none' && r.kind !== 'clash') e.stun?.(def.knees * (e.mass > 4 || e.poise > 2 ? 0.8 : 1), 'knees');
        }
        return w.t < RUN + OPEN + CLOSE;
      },
    };
    return w;
  },
  // A thread, from his palm to somebody's chest. It is slack, it has him, it is stretched, and he comes: his chest first, then his knees, where a blade can reach him. What is too heavy only comes part of the way.
  thread(ctx, who, def, call) {
    const { kit, enemies } = ctx, a = palm(who), b = vec(0, 0, 0), e = call.target || null, mine = !!e && enemies.includes(e), move = { name: 'thread', clip: 'void', hold: true, dmg: def.dmg }, mods = { dmg: call.power ?? 1, void: true, spell: 'thread', push: 0 };
    b.set(who.x + Math.sin(who.yaw) * def.reach * 0.6, 0.9, who.z + Math.cos(who.yaw) * def.reach * 0.6);
    const w = {
      id: 'thread', who, target: e, a, b, t: 0, out: 0, taut: 0, loose: 0, has: false,
      step(dt) {
        const t0 = w.t; w.t += dt; palm(who, a); w.out = clamp(w.t / OUT); w.taut = w.has ? clamp((w.t - OUT) / TAUT) : 0;
        if (e && !(w.loose > 0) && (e.body?.ready || e.alive)) heart(e, b);
        if (e && t0 < OUT && w.t >= OUT && e.alive !== false) {
          w.has = true; const dx = e.x - who.x, dz = e.z - who.z, l = Math.hypot(dx, dz) || 1; if (mine) kit.applyHit(who, e, contact(e, b.x, b.y, b.z, -dx / l, -dz / l), move, null, mods); bus.emit('work', { hero: who, id: 'thread', what: 'has', work: w });
        }
        if (w.has && t0 < OUT + TAUT && w.t >= OUT + TAUT) { if (mine && e.alive) comes(who, e, def); bus.emit('work', { hero: who, id: 'thread', what: 'pulls', work: w }); }
        const over = w.has ? OUT + TAUT + PULL : OUT + 0.06; if (w.t > over) w.loose = clamp((w.t - over) / FALLS);
        return w.t < over + FALLS;
      },
      end() { w.over = true; },
    };
    return w;
  },
  // The sun that went under the ground. A place where there is nothing to stand on, and one stands there all the same: everything about whoever is in it is slow, and he has less and less of himself.
  // It does not know who has called it. It only leaves alone those who came with him.
  noon(ctx, who, def, call) {
    const { kit, enemies, hero } = ctx, at = call.at || { x: who.x + Math.sin(who.yaw) * 2.6, z: who.z + Math.cos(who.yaw) * 2.6 }, k = call.power ?? 1, move = { name: 'noon', clip: 'void', hold: true, dmg: 0.6 }, met = new Set();
    const w = {
      id: 'noon', who, x: at.x, z: at.z, t: 0, r: 0, open: 0, most: def.radius,
      holds(o, more = 0) { const dx = o.x - w.x, dz = o.z - w.z, r = w.r * 0.94 + more; return w.open > 0.35 && dx * dx + dz * dz < r * r; },
      step(dt) {
        w.t += dt; const left = GAPES + def.lasts + SHUTS - w.t; w.open = w.t < GAPES ? 1 - (1 - w.t / GAPES) ** 2.4 : left < SHUTS ? smooth(left / SHUTS) : 1; w.r = def.radius * w.open;
        for (const e of enemies) {
          if (!e.alive || e.strings || e.y < -0.3 || !w.holds(e, e.radius * 0.3)) continue; const big = e.mass > HEAVY; e.mud = Math.min(e.mud, big ? (1 + def.slow) / 2 : def.slow); if (!met.has(e)) { met.add(e); e.woken?.(who); bus.emit('work', { hero: who, id: 'noon', what: 'has', work: w, target: e }); }
          const less = def.dmg * k * dt, hp = e.hp - Math.min(less, e.room ?? less); if (hp > 0 || e.least > 0 || e.doom > 0) e.bleeds?.(less), e.hp = Math.max(e.least || 0, Math.min(e.hp, Math.max(hp, 0.001)));
          else kit.applyHit(who, e, contact(e, e.x, 0.45, e.z, 0, 0, SEG.pelvis), move, null, { dmg: (e.hp + 0.1) / 0.6, void: true, spell: 'noon', push: 0 });
        }
        if (hero === who && hero.alive && !hero.iframe && w.holds(hero)) { hero.mire = Math.min(hero.mire, MIRE); hero.light = Math.max(Math.min(hero.light, 0.12), hero.light - COLD * dt); }
        return left > 0;
      },
      end() { w.over = true; },
    };
    return w;
  },
  // His name, crossed out until nobody can read it. They look at the place where he was. It lasts until he strikes, and that blow is true, whatever it touches.
  rubbed(ctx, who, def, call) {
    const { enemies, relics } = ctx, mine = who === ctx.hero, long = def.lasts * (call.power ?? 1); if (mine) { who.unseen = long; relics.ring = Math.max(relics.ring, long + 0.4); for (const e of enemies) e.lose?.(long + e.rng.range(0, 0.7)); }
    const w = {
      id: 'rubbed', who, t: 0, k: 0, left: long,
      step(dt) {
        w.t += dt; w.left -= dt; if (mine) { if (who.phase === 'hit' && w.left > 0.22) { w.left = 0.22; for (const e of enemies) if (e.astray > 0) e.astray = Math.min(e.astray, 0.3 + e.rng.range(0, 0.25)); } if (!who.alive || who.phase === 'stagger') w.left = Math.min(w.left, 0); who.unseen = Math.max(0, w.left); }
        w.k = Math.min(clamp((w.t - 0.06) / 0.34), clamp(w.left / 0.2)); who.body?.hatch?.(w.k); return w.left > 0;
      },
      end() { w.over = true; if (mine) { who.unseen = 0; relics.ring = Math.min(relics.ring, 0.3); } who.body?.hatch?.(0); bus.emit('work', { hero: who, id: 'rubbed', what: 'over', work: w }); },
    };
    return w;
  },
  // The night, worn. What reaches it goes on into it and does not come out, up to the elbow.
  cloth(ctx, who, def, call) {
    const { kit } = ctx, mine = who === ctx.hero, long = def.lasts * (call.power ?? 1); who.cloak?.end?.();
    const w = {
      id: 'cloth', who, t: 0, k: 0, left: long, takes: def.takes, hand: vec(0, 0, 0),
      // Called by applyHit when something was going to reach him. True: it has not.
      take(by, c, move) {
        if (w.over || w.left <= 0.1 || w.takes <= 0) return false; w.takes--; w.left = Math.min(w.left, 0.5); who.safe = Math.max(who.safe || 0, 0.35); w.hand.set(c.point.x, c.point.y, c.point.z); bus.emit('work', { hero: who, id: 'cloth', what: 'takes', work: w, target: by });
        const dx = by.x - who.x, dz = by.z - who.z, l = Math.hypot(dx, dz) || 1, seg = strikes(by, c, move); by.cancel?.(); by.setPhase?.('free');
        if (by.alive && by.body && c.edge !== 'ground') { kit.applyHit(who, by, contact(by, c.point.x, c.point.y, c.point.z, dx / l, dz / l, seg), { name: 'cloth', clip: 'void', hold: true, dmg: 1.1 }, null, { dmg: Math.max(1, call.power ?? 1), void: true, spell: 'cloth', push: 0.4 }); if (by.alive) by.stun?.(0.7, 'stagger'); }
        return true;
      },
      step(dt) { w.t += dt; w.left -= dt; if (mine && !who.alive) w.left = 0; w.k = Math.min(clamp(w.t / 0.5), clamp(w.left / 0.5)); who.body?.stars?.(w.k); return w.left > 0; },
      end() { if (w.over) return; w.over = true; if (who.cloak === w) who.cloak = null; who.body?.stars?.(0); if (w.takes > 0) bus.emit('work', { hero: who, id: 'cloth', what: 'over', work: w }); },
    };
    if (mine) who.cloak = w; return w;
  },
  // Nothing, said once, in the middle of them. They have stopped, and they try to hear it again.
  hush(ctx, who, def, call) {
    const { enemies } = ctx, long = def.lasts * (call.power ?? 1), met = new Set();
    const w = {
      id: 'hush', who, x: who.x, z: who.z, t: 0, k: 0, r: 0, left: long + 0.35,
      step(dt) {
        w.t += dt; w.left -= dt; w.r = def.reach * 1.15 * (1 - (1 - clamp(w.t / 0.45)) ** 2); w.k = Math.min(clamp(w.t / 0.12), clamp(w.left / 0.5));
        if (w.t < 0.6) for (const e of enemies) { if (!e.alive || e.strings || met.has(e) || e.asleep || e.still || e.frozen || e.doom > 0 || e.dark > 0.5 || Math.hypot(e.x - w.x, e.z - w.z) - e.radius > Math.min(w.r, def.reach)) continue; met.add(e); e.stun?.((w.left - 0.2) * (e.mass > HEAVY || e.type === 'noble' ? 0.6 : 1), 'listen'); }
        return w.left > 0;
      },
      end() { w.over = true; bus.emit('work', { hero: who, id: 'hush', what: 'over', work: w }); },
    };
    return w;
  },
  ...MORE,
};

// He is pulled as far as an arm and a blade from whoever holds the thread, and turned towards him on the way.
export function comes(who, e, def) {
  const dx = e.x - who.x, dz = e.z - who.z, l = Math.hypot(dx, dz) || 1, near = def.near + e.radius, share = e.mass > HEAVY ? 0.4 : e.mass > STOUT ? 0.7 : 1, go = Math.max(0, l - near) * share, down = def.knees * (e.mass > HEAVY ? 0.7 : 1);
  e.stun?.(PULL + down, 'haul'); if (!e.alive) return; e.twist = wrapPi(yawOf(-dx, -dz) - e.yaw); if (go > 0.05 && e.drag && !e.body?.tumble) e.drag(e.x - (dx / l) * go, e.z - (dz / l) * go, PULL);
}
// What he was striking with: the arm that carried the blow, or the one that is left, or his head.
function strikes(by, c, move) {
  const m = by.missing || 0, R = !(m & (1 << SEG.foreR)), L = !(m & (1 << SEG.foreL)), left = move?.hands === 'L'; if (c.edge === 'body') return SEG.torso; return left && L ? SEG.foreL : R ? SEG.foreR : L ? SEG.foreL : SEG.head;
}
