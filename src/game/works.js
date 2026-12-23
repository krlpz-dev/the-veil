import { SEG } from '../anim/skeleton.js';
import { clamp } from '../core/mathx.js';

// What each piece of black magic does once it has left the hand. (ctx, who, def, call) => { step(dt): false when it is over, end() }, or nothing when it is already done.
// Every wound goes through applyHit, like any other one: it only has no blade, and nothing can be put in its way.
const RUN = 0.12, OPEN = 0.3, CLOSE = 0.55;              // seconds: from his hand to its end, wide open, shut again
const contact = (target, x, y, z, ux, uz) => ({ target, seg: SEG.torso, t: 0, speed: 12, along: 0.5, edge: 'void', point: { x, y, z }, vel: { x: ux * 12, y: 0, z: uz * 12 } });

// The palm he holds out, or where it would be.
const vec = (x, y, z) => ({ x, y, z, set(a, b, c) { this.x = a; this.y = b; this.z = c; return this; } });
export function palm(who, o = vec(0, 0, 0)) { o.set(who.x + Math.sin(who.yaw) * 0.55, 1.25, who.z + Math.cos(who.yaw) * 0.55); who.body?.hand?.(o, 'L'); return o; }

export const WORKS = {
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
};
