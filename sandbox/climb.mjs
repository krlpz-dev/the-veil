// How hard the way becomes: whole runs by a hand that nobody can kill, and what each place takes from it. In node, no picture.
//   node sandbox/climb.mjs [beginner|decent|expert|master] [runs=4] [seed=1]
// light: how many whole lives of light a place takes. dead: how many he puts down there. The countries are counted from the first one.
import { makeGame, play, Bot } from '../tests/harness.js';
import { makeRng } from '../src/core/rng.js';
import { bus } from '../src/core/bus.js';
import { HINT_KEYS } from '../src/game/meta.js';

const [, , skill = 'decent', runs = 4, seed = 1] = process.argv, P = [], L = [], B = {};
let g = null, at = null; const add = (l, i, k, v) => { (l[i] ||= { n: 0, light: 0, dead: 0, t: 0 })[k] += v; }, take = (k, v) => { if (!at) return; add(P, at.place, k, v); add(L, `${at.country + 1}.${at.inside + 1}`, k, v); };
bus.on('hurt', (e) => { if (e.bite > 0) { take('light', e.bite); B[e.attacker?.type] = (B[e.attacker?.type] || 0) + e.bite; } }); bus.on('kill', () => take('dead', 1));
g = makeGame({ meta: { v: 1, runs: 9, deaths: 8, hints: Object.fromEntries(HINT_KEYS.map((k) => [k, true])) } }); g.god = true;
const dice = makeRng(+seed + 9), cards = () => { const { growth } = g.ctx; if (growth.owed) { const three = growth.offer(dice); growth.take(three[Math.floor(dice.next() * three.length)]?.id); } };
let boss = [];
for (let i = 0; i < +runs; i++) {
  g.run.prepare({ seed: +seed * 1000 + i }); g.run.open(); const bot = new Bot(g, skill, +seed + i), was = g.ctx.meta.victories, steps = g.run.plan.steps; let node = null, here = 0, country = -1, inside = 0, last = null, lost = 0;
  await play(g, bot, { max: 3600, until: () => g.ctx.meta.victories > was || here > 240, each: () => {
    cards(); if (g.run.node !== node) { node = g.run.node; here = 0; if (node.biome !== last) { country++; inside = 0; last = node.biome; } else inside++; at = { place: node.place, country, inside }; take('n', 1); } here += 1 / 60; take('t', 1 / 60);
  } });
  if (g.ctx.meta.victories === was) console.log('stopped at', node?.place, 'of', steps.length, g.ctx.build.scene, node?.seed); at = null;
}
const show = (k, o) => console.log(`  ${String(k).padStart(5)}  ${String(o.n).padStart(2)} times  light ${(o.light / o.n).toFixed(2)}  dead ${(o.dead / o.n).toFixed(1)}  ${(o.t / o.n).toFixed(0)} s  ${'#'.repeat(Math.round((o.light / o.n) * 10))}`);
console.log(`${skill}, ${runs} runs. By place:`); P.forEach((o, i) => show(i, o)); console.log('By country, then place inside it:'); for (const k of Object.keys(L)) show(k, L[k]);
const five = []; P.forEach((o, i) => { const q = (five[Math.floor((i - 1) / 5)] ||= { n: 0, light: 0, dead: 0, t: 0 }); for (const k in q) q[k] += o[k]; }); console.log('Five by five:'); five.forEach((o, i) => show(`${i * 5 + 1}-${i * 5 + 5}`, o)); console.log('  who:', Object.entries(B).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', '));
process.exit(0);
