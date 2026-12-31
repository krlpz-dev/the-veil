// The dead knight, on a bare field, in node: how long he lasts, and what each of the things he does takes from a hand (src/game/wrath.js).
//   node sandbox/greats.mjs [skill=decent] [fights=8] [weapon=epee]     NONE=1: only his blows
import { makeGame, play, Bot, field } from '../tests/harness.js';
import { bus } from '../src/core/bus.js';
import { HINT_KEYS } from '../src/game/meta.js';

const [, , skill = 'decent', fights = 8, weapon = 'epee'] = process.argv, took = {}, did = {}; let t = 0, dead = 0, perfect = 0;
bus.on('hurt', (e) => { if (e.bite > 0) { const k = e.contact?.strike ? 'blows' : e.contact?.edge || 'blows'; took[k] = (took[k] || 0) + e.bite; } }); bus.on('dodge', (e) => { if (e.perfect) perfect++; });
const g = makeGame({ meta: { v: 1, runs: 3, deaths: 2, hints: Object.fromEntries(HINT_KEYS.map((q) => [q, true])) }, real: { generateZone: field(26) } }), w = g.run.wrath; for (const k of ['falls', 'rends', 'rushes']) { const f = w[k].bind(w); w[k] = (...a) => { did[k] = (did[k] || 0) + 1; return f(...a); }; }
for (let i = 0; i < +fights; i++) {
  g.run.prepare({ seed: 5 + i, step: 5, kind: 'silence', weapon }); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true; g.god = true; const h = g.ctx.hero; h.auto = null; h.place(0, 0, Math.PI);
  const e = g.ctx.director.add({ type: 'chevalier', x: 0, z: -4, yaw: 0, group: 1, trigger: 'near', weapon: 'bourreau' }); e.notice(); if (process.env.NONE) e.brain.greats.tick = () => false; t += await play(g, new Bot(g, skill, i * 7 + 3), { max: 120, until: () => !e.alive }); if (!e.alive) dead++;
}
const each = (o) => Object.entries(o).map(([k, v]) => `${k} ${(v / fights).toFixed(2)}`).join('  ');
console.log(`${skill} ${weapon}: ${dead}/${fights} won, ${(t / fights).toFixed(1)} s each, light lost: ${each(took)}   did: ${each(did)}   perfect ${(perfect / fights).toFixed(1)}`); process.exit(0);
