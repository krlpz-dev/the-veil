import { solidAt } from '../world/collide.js';
import { WOODEN } from '../physics/piece.js';

// A blade that goes through a wall. The blow is neither stopped nor slowed, and does what it would have done: one only sees it and hears it. Between two walls a spear touches nothing, and an axe touches both.
const STONE = /^(column|vault_pillar|statue|stele|sarcophagus|altar|boulders|gisant|slab|grave_a|cairn|ruin_corner|cave$)/, EARTHEN = new Set(['village']);      // what else is made of it; where the walls are not
const MOST = 3, APART = 0.05, HIGH = 0.9, ALONG = [1, 0.74, 0.5];               // in one blow; seconds between two of them; metres: what is lower does not count; where one looks along the blade, from its hilt
const p = { x: 0, y: 0, z: 0 }, v = { x: 0, y: 0, z: 0 };

export class Scrapes {
  constructor(g) { this.g = g; this.ctx = g.ctx; }
  // The stone at that point, if it is some.
  stone(x, y, z) { const { world, build } = this.ctx, s = solidAt(x, z, Math.max(y, HIGH), world); return s && (s.prop === undefined || STONE.test(build.props[s.prop]?.id)) ? s : null; }
  // Once per step, while the blow of somebody is out. strike: that blow, it keeps what it has touched.
  feel(who, strike) {
    const { body } = who, b = body?.blade, { world, stage, audio, build } = this.ctx; if (!strike || !world || !body.weapon || !b?.on) return; const s = (strike.scraped ||= { n: 0, t: APART, in: 0 }); s.t += body.dt || 0; if (s.n >= MOST) return;
    const at = (k) => this.stone((p.x = b.ax + (b.bx - b.ax) * k), (p.y = b.ay + (b.by - b.ay) * k), (p.z = b.az + (b.bz - b.az) * k));
    let was = s.in, now = 0; for (let i = 0; i < ALONG.length; i++) {
      if (!at(ALONG[i])) continue; now |= 1 << i; if (was & (1 << i) || s.t < APART) continue;
      let out = 0, deep = ALONG[i]; for (let n = 0; n < 5; n++) { const k = (out + deep) / 2; if (at(k)) deep = k; else out = k; } at(out);      // where it goes in: from its hilt to the face of the wall
      const l = Math.hypot(b.bx - b.qx, b.by - b.qy, b.bz - b.qz) || 1, r = Math.hypot(b.bx - b.ax, b.bz - b.az) || 1, heavy = body.heft > 1.15, o = { x: p.x - (this.g.tx ?? 0), z: p.z - (this.g.tz ?? 0) }, clay = EARTHEN.has(build.biome), wood = WOODEN.has(body.weapon); s.t = 0; s.n++; was = 7;
      v.x = ((b.bx - b.qx) / l) * 0.8 - ((b.bx - b.ax) / r) * 0.55; v.y = 0.3; v.z = ((b.bz - b.qz) / l) * 0.8 - ((b.bz - b.az) / r) * 0.55;      // off the wall, the way it goes
      if (clay || wood) { stage.fx?.chips?.(p, v, 5, clay ? 'earth' : 'stone'); stage.fx?.dust?.(p, 0.2, 2); audio.stuff?.('knock', { dur: 0.16, gain: 0.4, rate: heavy ? 0.8 : 1.1, made: true, ...o }); } else { stage.fx?.sparks?.(p, v, heavy ? 28 : 18); stage.fx?.chips?.(p, v, heavy ? 4 : 2, 'stone'); audio.stuff?.('strike', { dur: 0.14, gain: heavy ? 0.6 : 0.42, rate: heavy ? 0.72 : 0.95, made: true, ...o }); audio.play?.('clang', { ...o, gain: heavy ? 0.24 : 0.14, rate: heavy ? 0.95 : 1.5 }); }
      if (who === this.ctx.hero) this.ctx.ui.buzz?.(heavy ? 14 : 8);
    }
    s.in = now;
  }
}
