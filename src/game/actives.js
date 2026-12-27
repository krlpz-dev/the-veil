import { KNELLED } from '../data/crowd.js';
import { comes } from './works.js';
// What a card does when he touches it. (ctx, growth, tier) => true when it has happened: a card that finds nobody is not spent. How it looks and sounds is in juice.js.
// The great ones do not stay down as long.
export const slow = (e) => (e.mass > 4 ? 0.5 : 1);
const KNELL = 3;                                                         // what the bell takes at most: more than anybody has left then, except the greatest
const near = (ctx, reach) => { const { hero, enemies } = ctx, d = (e) => Math.hypot(e.x - hero.x, e.z - hero.z) - e.radius; return enemies.filter((e) => e.alive && !e.hidden && d(e) < reach).sort((a, b) => d(a) - d(b)); };

export const use = {
  cry: (ctx, g, t) => { const l = near(ctx, t.reach); for (const e of l) e.stun?.(t.stun, 'stagger'); return l.length > 0; },
  verdict: (ctx, g, t) => { g.sure = t.lasts; return true; },
  nail: (ctx, g, t) => { const [e] = near(ctx, t.reach).filter((q) => q.awake !== false); if (!e) return false; e.stun?.(t.stun, 'nail'); ctx.bus.emit('nail', { target: e }); return true; },
  second: (ctx, g, t) => { g.free = Math.max(g.free, t.lasts); ctx.hero.inhale(1); return true; },
  bleed: ({ hero }, g, t) => { if (hero.breath > 0.95 || hero.light <= t.costs + 0.02) return false; hero.light -= t.costs; hero.inhale(1); return true; },
  stone: (ctx, g, t) => { g.hard = t.lasts; ctx.relics.apply(); return true; },
  suture: ({ hero, relics, wounds }, g, t) => { if (!wounds.list.length && hero.light >= relics.maxLight - 0.01) return false; if (t.all) wounds.rest(); else wounds.closes(wounds.worst); g.give(t.gives); return true; },
  smoke: (ctx, g, t) => { const l = near(ctx, t.reach).filter((e) => e.awake !== false); if (!l.length) return false; for (const e of l) e.stun?.(t.stun, 'freeze'); g.sure = Math.max(g.sure, t.stun + 1); return true; },
  cinder: (ctx, g, t) => { const l = near(ctx, t.reach).slice(0, 5); for (const e of l) ctx.relics.ignite(e); return l.length > 0; },
  blackstep: ({ hero }, g, t) => { hero.safe = Math.max(hero.safe, t.lasts); g.gone = t.lasts; return true; },
  // The farthest of those he can reach: the others are there already.
  hook: (ctx, g, t) => { const e = near(ctx, t.reach).filter((q) => !q.def?.friend && Math.hypot(q.x - ctx.hero.x, q.z - ctx.hero.z) - q.radius > t.near + 0.4).pop(); if (!e) return false; ctx.bus.emit('power', { hero: ctx.hero, id: 'hooked', target: e }); comes(ctx.hero, e, t); return true; },
  offering: ({ hero }, g, t) => { if (hero.light <= t.costs + 0.05) return false; hero.light -= t.costs; g.rage = t.lasts; return true; },
  fever: (ctx, g, t) => { g.hot = t.lasts; ctx.relics.apply(); return true; },
  gust: (ctx, g, t) => { const { hero } = ctx, l = near(ctx, t.reach); for (const e of l) { e.stun?.(t.stun * slow(e), 'stagger'); e.shove?.(e.x - hero.x, e.z - hero.z, t.push); } return l.length > 0; },
  knell: (ctx, g, t) => { const l = near(ctx, t.reach).filter((e) => !e.def?.friend && e.hp < e.maxHp * t.under); for (const e of l) ctx.scorch(e, e.great ? Math.min(KNELL, e.maxHp * KNELLED) : KNELL, 'knell'); return l.length > 0; },
};
