// The last one, against whoever has come that far: how many of them win, how long it takes, what of. In node, no picture.
//   node sandbox/last.mjs [decent|expert|master] [fights=12] [seed=1]     KIT=poor|good|best|whole what he has on him and what he has learnt      FOE=noble the one before her      MARKS=500 how much he has put in his chart, WHO=soldat whose
import { makeGame, play, Bot } from '../tests/harness.js';
import { makeRng } from '../src/core/rng.js';
import { bus } from '../src/core/bus.js';
import { HINT_KEYS } from '../src/game/meta.js';
import { marksOf } from './marks.mjs';
import { makeT } from '../src/game/testapi.js';

const [, , skill = 'expert', fights = 12, seed = 1] = process.argv, noble = process.env.FOE === 'noble';
const KIT = { poor: { ranks: 2, level: 3, on: [], sips: 1, arm: 'epee' }, good: { ranks: 4, level: 6, on: ['jerkin'], sips: 2, arm: 'epee' }, best: { ranks: 6, level: 9, on: ['cuirass', 'greaves', 'mantle'], sips: 3, arm: 'longue' }, whole: { ranks: 11, level: 10, on: ['cuirass', 'greaves', 'mantle'], sips: 3, arm: 'longue' } }[process.env.KIT || 'good'];
const S = { won: 0, t: [], left: [], by: {}, parry: 0, dodge: 0, hits: 0, hurt: 0 }; let g = null, dead = false;
bus.on('hurt', (e) => { if (e.bite > 0) { S.hurt++; g.last = `${e.attacker?.type}:${e.attacker?.blow?.name}`; } }); bus.on('parry', () => S.parry++); bus.on('perfect', () => S.dodge++); bus.on('hit', (e) => { if (e.attacker === g?.ctx.hero && !e.result.corpse) S.hits++; }); bus.on('death', () => { dead = true; });
g = makeGame({ meta: { v: 1, runs: 9, deaths: 8, hints: Object.fromEntries(HINT_KEYS.map((k) => [k, true])) } }); const T = makeT(g, true);
for (let i = 0; i < +fights; i++) {
  const r = makeRng(+seed * 100 + i); g.run.prepare({ seed: +seed * 50 + i, step: 9, kind: noble ? 'boss' : 'fin', weapon: KIT.arm }); g.run.open(); dead = false; const { growth } = g.ctx; if (process.env.MARKS) { growth.who = process.env.WHO || null; growth.bears(marksOf(growth.who || 'vagabond', +process.env.MARKS)); g.ctx.hero.light = g.ctx.relics.maxLight; }
  for (const id of KIT.on) T.give(id); for (let k = 0; k < KIT.sips; k++) T.give('flask'); for (const p of ['strength', 'dexterity', 'breath', 'endurance']) T.learn(p, KIT.ranks); growth.owed = 0;
  T.level(KIT.level); while (growth.owed) { const l = growth.offer(r); growth.take(l[Math.floor(r.next() * l.length)]?.id); }
  const her = g.ctx.enemies.find((e) => e.type === (noble ? 'noble' : 'gardienne')); let from = 0;
  const t = await play(g, new Bot(g, skill, +seed * 7 + i), { max: 400, until: () => dead || !her.alive, each: (_, q) => { if (!her.aware) from = q; } });
  S.t.push(t - from); if (!her.alive) S.won++; else { S.left.push(her.hp / her.maxHp); S.by[g.last] = (S.by[g.last] || 0) + 1; }
}
const mid = (l) => [...l].sort((a, b) => a - b)[l.length >> 1] ?? 0;
console.log(`${skill}, ${process.env.KIT || 'good'}: ${S.won} of ${fights} win; ${mid(S.t).toFixed(0)} s; what is left of her when he falls ${Math.round(mid(S.left) * 100)}%; per fight: hits ${(S.hits / fights).toFixed(0)}, wounds ${(S.hurt / fights).toFixed(1)}, parried ${(S.parry / fights).toFixed(1)}, dodged ${(S.dodge / fights).toFixed(1)}; dies of ${JSON.stringify(S.by)}`);
process.exit(0);
