// The bell of the burnt village (src/game/bell.js): who gets through, how long it takes, how many of them are up around him. In node, no picture.
//   node sandbox/bell.mjs [beginner|decent|expert|master] [fights=20] [step=3] [seed=1]
import { makeGame, play, Bot } from '../tests/harness.js';
import { bus } from '../src/core/bus.js';
import { HINT_KEYS } from '../src/game/meta.js';

const [, , skill = 'decent', fights = 20, step = 3, seed = 1] = process.argv, S = { won: 0, t: [], n: [], up: 0, none: 0, few: 0, all: 0, most: 0, kills: 0, near: 0 }; let dead = false;
bus.on('death', () => { dead = true; }); bus.on('kill', () => S.kills++);
const mid = (l) => [...l].sort((a, b) => a - b)[l.length >> 1] ?? 0;
for (let i = 0; i < +fights; i++) {
  const g = makeGame({ meta: { v: 1, runs: 9, deaths: 5, hints: Object.fromEntries(HINT_KEYS.map((k) => [k, true])), road: { n: 99, view: 999, meet: 999, met: [], lives: { first: 1 } } } }); g.run.rare = 'cloche'; await g.run.prepare({ seed: +seed * 50 + i, step: +step, weapon: 'epee' }); g.run.open(); dead = false;
  const { ctx } = g, { bell } = g.run, { to } = bell.at; await play(g, null, { max: 1 }); ctx.hero.place(to.x, to.z + 1.2, Math.PI); bell.rings([]);
  const bot = new Bot(g, skill, +seed * 7 + i, { marks: false }), comes = bot.enter.bind(bot); bot.enter = (b) => { comes(b); bot.exit = null; };          // he stays there until the end
  const t = await play(g, bot, { max: 400, until: () => dead || bell.state !== 'on', each: () => {
    if (!bell.n) return; const up = ctx.director.alive; S.all++; S.up += up; if (!up) S.none++; if (up < 3) S.few++; S.most = Math.max(S.most, up); S.near += ctx.enemies.filter((e) => e.alive && Math.hypot(e.x - ctx.hero.x, e.z - ctx.hero.z) < 4).length;
  } });
  if (bell.state === 'over') { S.won++; S.t.push(t); } else S.n.push(bell.n); g.dispose();
}
const p = (v) => `${Math.round((v / S.all) * 100)}%`;
console.log(`${skill}, place ${step}: ${S.won} of ${fights} get through, in ${mid(S.t).toFixed(0)} s; falls at wave ${mid(S.n)}; up: ${(S.up / S.all).toFixed(1)}, within 4 m ${(S.near / S.all).toFixed(1)}, most ${S.most}; nobody ${p(S.none)}, fewer than three ${p(S.few)}; dead per fight ${(S.kills / fights).toFixed(1)}`);
process.exit(0);
