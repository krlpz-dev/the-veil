// What a card does when he touches it. (ctx, growth, tier) => true when it has happened: a card that finds nobody is not spent. How it looks and sounds is in juice.js.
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
};
