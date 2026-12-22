// Fights on a bare field, in node: what a weapon is worth, what a fight costs, whether the blade or the feet answer better.
//   node sandbox/duels.mjs [skill=decent] [fights=8] [weapons=epee,dague,...] [foes=frais,2frais,frais_f,ancien,abomination]     ONLY=parry|dodge: one answer only
import { makeGame, play, Bot } from '../tests/harness.js';
import { SKILL } from './bot.js';
import { bus } from '../src/core/bus.js';
import { HINT_KEYS } from '../src/game/meta.js';
import { WEAPONS } from '../src/data/weapons.js';

const [, , skill = 'decent', fights = 8, arms = Object.keys(WEAPONS).join(), foes = '2frais,frais_f,ancien'] = process.argv;
const field = (node) => ({ seed: 1, biome: 'foret', kind: node.kind, scene: 'field', bounds: { minX: -20, maxX: 20, minZ: -20, maxZ: 20 }, floor: { polys: [[[-20, -20], [20, -20], [20, 20], [-20, 20]]], abyss: false }, splat: { w: 1, h: 1, data: new Uint8Array(4) }, props: [], decals: [], walls: [], arches: [], lights: [], solids: [], entry: { x: 0, z: 0, yaw: 0 }, exits: [], spawns: [], marks: {} });
const k = { ...SKILL[skill] }; if (process.env.ONLY === 'parry') k.parry = 1; if (process.env.ONLY === 'dodge') k.parry = 0; if (process.env.ONLY === 'none') k.sees = 0;
let S = null; bus.on('hurt', (e) => { if (S && e.bite > 0) { S.light += e.bite; S.wounds++; } }); bus.on('phase', (e) => { if (S && e.who === S.hero && e.phase === 'hit') S.blows++; }); bus.on('hit', (e) => { if (S && e.attacker === S.hero && !e.result.corpse) { S.hits++; if (e.result.truth) S.truths++; } });
bus.on('guard', () => { if (S) S.guards++; }); bus.on('parry', () => { if (S) S.parries++; }); bus.on('gasp', () => { if (S) S.gasps++; }); bus.on('kill', () => { if (S) S.kills++; });
console.log(`${skill}${process.env.ONLY ? ' (' + process.env.ONLY + ' only)' : ''}, ${fights} fights each: light lost / seconds / blows and hits for one death / true / parried / breathless`);
for (const w of arms.split(',')) for (const f of foes.split(',')) {
  const n = parseInt(f) || 1, type = f.replace(/^\d+/, ''); S = { light: 0, wounds: 0, blows: 0, hits: 0, truths: 0, guards: 0, parries: 0, gasps: 0, kills: 0, t: 0 };
  const g = makeGame({ meta: { v: 1, runs: 3, deaths: 2, hints: Object.fromEntries(HINT_KEYS.map((q) => [q, true])) }, real: { generateZone: field } });
  for (let i = 0; i < +fights; i++) {
    g.run.prepare({ seed: 5 + i, step: 3, kind: 'silence', weapon: w }); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true; g.god = true; const h = (S.hero = g.ctx.hero); h.auto = null; h.place(0, 0, Math.PI);
    for (let q = 0; q < n; q++) { const e = g.ctx.director.add({ type, x: (q - (n - 1) / 2) * 1.6, z: -5, yaw: 0, group: 1, trigger: 'sight', weapon: type === 'ancien' ? ['epee_rouillee', 'hachette', 'lance'][i % 3] : null }); e.notice(); }
    S.t += await play(g, new Bot(g, k, i * 7 + 3), { max: 40, until: () => !g.ctx.enemies.some((e) => e.alive) });
  }
  const d = S.kills || 1; console.log(`  ${w.padEnd(6)} ${f.padEnd(12)} ${(S.light / fights).toFixed(2)}  ${(S.t / fights).toFixed(1).padStart(5)} s  ${(S.blows / d).toFixed(1)} / ${(S.hits / d).toFixed(1)}  true ${Math.round(100 * S.truths / Math.max(1, S.hits))}%  parried ${S.parries}/${S.guards}  ${S.gasps}`); g.dispose();
}
