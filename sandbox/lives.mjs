// Whole lives in node, real rules and real bodies, no picture: where one dies, of what, how long a fight lasts.
//   node sandbox/lives.mjs [beginner|decent|expert|master] [lives=40] [seed=1]      SEC=40 stops after 40 seconds, GOD=1 nobody dies: how long a whole run is, WHO=soldat who he is (src/data/survivors.js), MARKS=500 how much he has put in his chart (src/data/stigmata.js), DEPTH=2 how many times the end was reached before, CHARS2=<dir> second place to look for bodies
import { fileURLToPath } from 'node:url';
import { makeGame, play, Bot } from '../tests/harness.js';
import { makeRng } from '../src/core/rng.js';
import { bus } from '../src/core/bus.js';
import { marksOf } from './marks.mjs';
import { HINT_KEYS } from '../src/game/meta.js';

const [, , skill = 'decent', lives = 40, seed = 1] = process.argv, budget = +(process.env.SEC || 60) * 1000;
const dirs = [fileURLToPath(new URL('../public/assets/chars/', import.meta.url)), process.env.CHARS2 && process.env.CHARS2.replace(/\/?$/, '/')].filter(Boolean);
const S = { step: {}, blow: {}, fights: {}, bites: {}, hits: 0, truths: 0, sever: 0, dur: [], wins: 0, perfect: 0, dodges: 0, guards: 0, parries: 0, gasps: 0, miss: 0, swings: 0, time: {}, seen: {}, notch: {}, scars: 0, cards: {}, levels: 0, at: 0, first: [], weight: 0, spare: 0, learnt: [], far: [] };
const inc = (o, k, v = 1) => { o[k] = (o[k] || 0) + v; }, first = new Map();
let g = null, last = null;
bus.on('notice', (e) => { if (!first.has(e.who)) first.set(e.who, { t: g.ctx.time, n: 0 }); });
bus.on('hurt', (e) => { if (e.bite > 0) { last = { type: e.attacker?.type, blow: e.attacker?.blow?.name }; inc(S.bites, last.type); } });
bus.on('hit', (e) => {
  if (e.attacker !== g.ctx.hero || e.result.corpse) return;
  S.hits++; if (e.result.truth) S.truths++; if (e.result.sever >= 0) S.sever++;
  let f = first.get(e.target); if (!f) first.set(e.target, (f = { t: g.ctx.time, n: 0 })); f.n++;
});
bus.on('kill', (e) => { const f = first.get(e.target); if (!f) return; const k = S.fights[e.target.type] ||= { n: 0, t: 0, h: 0, true: 0 }; k.n++; k.t += g.ctx.time - f.t; k.h += f.n; if (e.result.truth) k.true++; });
bus.on('perfect', () => S.perfect++); bus.on('guard', () => S.guards++); bus.on('parry', () => S.parries++); bus.on('gasp', () => S.gasps++); bus.on('dodge', (e) => { if (!e.perfect) S.dodges++; }); bus.on('miss', (e) => { if (e.attacker === g?.ctx.hero) S.miss++; });
bus.on('phase', (e) => { if (e.who === g?.ctx.hero && e.phase === 'hit') S.swings++; });
bus.on('death', (e) => { inc(S.step, e.step); inc(S.blow, `${last?.type}:${last?.blow || 'late'}`); });

bus.on('notch', (e) => { inc(S.notch, e.path); S.life = (S.life || 0) + 1; }); bus.on('card', (e) => { S.scars++; inc(S.cards, e.id); }); bus.on('level', () => { S.levels++; if (!S.at) { S.at = 1; S.first.push(g.run.kills); } }); bus.on('things', () => { S.weight = Math.max(S.weight, g?.ctx.things?.weight || 0); });

g = makeGame({ dirs }); for (const k of HINT_KEYS) g.ctx.meta.hints[k] = true;       // not the first evening
g.ctx.meta.runs = 1; g.ctx.meta.depth = +(process.env.DEPTH || 0); g.god = !!process.env.GOD; if (process.env.WHO) { const open = g.run.open.bind(g.run); g.run.open = () => { if (g.run.step === 1 && g.run.marks.first) g.run.becomes(process.env.WHO); if (process.env.MARKS) g.ctx.growth.bears(marksOf(process.env.WHO, +process.env.MARKS)), g.run.marks.betters(), (g.ctx.hero.light = g.ctx.relics.maxLight); return open(); }; }
g.run.prepare({ seed: +seed }); g.run.open();
// He takes one of the three without thinking, and uses what he has as soon as somebody is near. CARDS=0: he leaves them.
const dice = makeRng(+seed + 9), cards = () => { const { growth, director, hero } = g.ctx; if (process.env.CARDS === '0' || !hero.alive) return; if (growth.owed) { const three = growth.offer(dice); growth.take(three[Math.floor(dice.next() * three.length)]?.id); } if (director.engaged > 0 && dice.next() < 0.02) for (const id of growth.actives) growth.use(id); };
const bot = new Bot(g, skill, +seed + 3), t0 = performance.now(), over = () => g.ctx.meta.deaths + g.ctx.meta.victories; let n = 0;
while (n < +lives && performance.now() - t0 < budget) {
  const was = over(), wins = g.ctx.meta.victories, at = g.time; let step = 0, since = at;
  await play(g, bot, { max: 3600, until: () => over() > was, each: () => { cards(); if (g.run.step !== step) { if (step) { inc(S.time, step, g.time - since); inc(S.seen, step); } step = g.run.step; since = g.time; } } });
  if (over() === was) {                                                       // a place without a way out, or a bot without ideas: show it
    const h = g.ctx.hero; console.log('STUCK', g.run.state, g.run.step, g.ctx.build.kind, g.ctx.build.scene, 'seed', g.run.seed, `hero ${h.x.toFixed(2)} ${h.z.toFixed(2)} ${h.phase} ${h.weapon} loading ${h.loading} held ${h.held} wants ${h.want} waiting ${h.waiting} breath ${h.breath.toFixed(2)} since ${h.act.t.toFixed(1)} s, playing ${g.run.playing}`, 'exit', JSON.stringify(bot.exit), 'marks', JSON.stringify(g.run.marks.list.map((m) => [m.kind, m.x, m.z, m.waits, m.done])), 'eye', g.run.eyeOpen, 'paused', g.paused, 'time', g.ctx.feel.k, 'scripts', g.run.co.list.length, 'bot', JSON.stringify({ out: bot.out, stay: bot.stay, stuck: bot.stuck, hold: bot.hold, calm: bot.calm, w: bot.w }));
    const free = []; for (let i = 0; i < 16; i++) { const a = i * 0.3927, m = g.ctx.kit.moveCircle(h.x, h.z, h.radius, Math.sin(a) * 0.2, Math.cos(a) * 0.2, g.ctx.world); free.push(Math.hypot(m.x - h.x, m.z - h.z).toFixed(2)); }
    console.log('  room round him', free.join(' ')); if (process.env.DUMP) (await import('node:fs')).writeFileSync(process.env.DUMP, JSON.stringify({ node: g.run.node, meta: g.ctx.meta, hero: [h.x, h.z] }));
    for (const e of g.ctx.enemies) if (e.alive) console.log('  ', e.type, e.x.toFixed(2), e.z.toFixed(2), 'hp', e.hp.toFixed(2), e.awake ? 'awake' : 'asleep', e.hidden ? 'hidden' : '', e.phase, e.brain?.state, 'pattern' in (e.brain || {}) ? e.brain.pattern : '');
    break;
  }
  if (g.ctx.meta.victories > wins) S.wins++;
  S.dur.push(g.time - at); S.far.push([g.run.node?.place || 1, g.run.graces.slain.slice(), g.ctx.meta.victories > wins]); S.learnt.push(S.life || 0); S.life = 0; S.at = 0; n++; g.ctx.meta = { ...g.ctx.meta, depth: +(process.env.DEPTH || 0) };
}
S.dur.sort((a, b) => a - b);
const pc = (a, b) => Math.round((100 * a) / Math.max(b, 1)) + '%';
console.log(`${skill}: ${n} lives, ${S.wins} reach the end (${pc(S.wins, n)}); a life lasts ${S.dur[n >> 1]?.toFixed(0)} s (${S.dur[0]?.toFixed(0)} to ${S.dur[n - 1]?.toFixed(0)}); computed in ${((performance.now() - t0) / 1000).toFixed(0)} s`);
if (process.env.FAR) console.log('FAR', JSON.stringify(S.far));
console.log('  dies in place', JSON.stringify(S.step), 'of', JSON.stringify(S.blow));
console.log('  wounds per life', (Object.values(S.bites).reduce((a, b) => a + b, 0) / n).toFixed(1), JSON.stringify(S.bites));
console.log(`  blows ${S.swings}, hits ${S.hits}, true ${pc(S.truths, S.hits)}, severed ${pc(S.sever, S.hits)}, missed ${pc(S.miss, S.swings)}; dodges ${S.dodges}, perfect ${S.perfect}; blades up ${S.guards}, parried ${S.parries} (${pc(S.parries, S.guards)}); out of breath ${S.gasps}`);
S.learnt.sort((a, b) => a - b); console.log(`  ranks per life ${(S.learnt.reduce((a, b) => a + b, 0) / n).toFixed(1)}, half of them have ${S.learnt[n >> 1]}, at most ${S.learnt[n - 1]}; ${JSON.stringify(S.notch)}; levels per life ${(S.levels / n).toFixed(1)}, cards taken ${(S.scars / n).toFixed(1)}, the first level after ${(S.first.reduce((a, b) => a + b, 0) / Math.max(1, S.first.length)).toFixed(1)} killed; the heaviest bag ${S.weight}`);
console.log('  seconds spent per place', JSON.stringify(Object.fromEntries(Object.entries(S.time).map(([k, v]) => [k, Math.round(v / S.seen[k])]))));
for (const [k, f] of Object.entries(S.fights)) console.log(`  ${k.padEnd(12)} ${String(f.n).padStart(4)} killed, ${(f.h / f.n).toFixed(1)} hits, ${(f.t / f.n).toFixed(1)} s from the first look to death, ${pc(f.true, f.n)} by a true blow`);
