// One phone of a party, played by a bot. Everything but the picture is real. The hub (tests/net.test.js) gives the time, so that they all live in the same one.
import { parentPort, workerData as W } from 'node:worker_threads';
import { makeGame, Bot } from './harness.js';
import { EYE } from '../src/data/eye.js';
import { obey } from '../sandbox/bot.js';
import { near } from '../src/net/link.js';
import { Party } from '../src/net/party.js';

let time = 0; const errors = []; const wrong = console.error; console.error = (...a) => { errors.push(a.map((x) => x?.stack || String(x)).join(' ')); wrong(...a); }; const warn = console.warn; console.warn = (...a) => { errors.push(a.join(' ')); warn(...a); };
const game = makeGame({ meta: { v: 1, runs: 5, deaths: W.seat === 0 ? 4 : 0 } }), { ctx } = game, party = new Party({ tie: (c) => near(c, { lag: W.lag ?? 0.04 }), game, version: W.version || '1', made: W.made || 0, patience: W.patience, renew: (...m) => { T.renewed = m; return !W.stuck; }, clock: () => time, delay: 0.12 }); ctx.ui.party = party;
ctx.meta = { ...ctx.meta, hints: { move: true, trace: true, back: true, parry: true, swipe: true, hold: true, use: true, search: true, tool: true } };
game.run.prepare({ seed: 100 + W.seat, ...W.start }); const bot = new Bot(game, W.skill || 'decent', 5 + W.seat, { marks: false, ...W.bot }), log = [], seen = new Map(), T = { game, ctx, party, bot, log, errors, kept: new URL('../src/game/kept.js', import.meta.url).href };
for (const k of ['kill', 'clear', 'zone', 'death']) ctx.bus.on(k, (e) => log.push({ k, t: +time.toFixed(2), n: e.target?.nid, p: ctx.net?.epoch, who: e.attacker?.ally ? e.attacker.seat : e.attacker === ctx.hero ? party.me : null, node: e.node?.id }));
const drive = W.drive ? (await import(W.drive))[W.how] : null;
parentPort.on('message', async (m) => {
  if (m.k === 'step') { for (let i = 0; i < m.n; i++) { time += 1 / 60; drive?.(T, 1 / 60); if (bot.build && bot.build === ctx.build) bot.exit = ctx.build.exits[0] || null; if (!W.idle) obey(ctx.input.sim, bot.think(1 / 60)); else ctx.input.sim.stick(...(T.stick || [0, 0])); game.frame(1 / 60); } await null; parentPort.postMessage({ k: 'done' }); }
  else if (m.k === 'do') { try { const r = await new Function('T', 'EYE', `return (async () => { ${m.code} })()`)(T, EYE); parentPort.postMessage({ k: 'did', r: r === undefined ? null : JSON.parse(JSON.stringify(r)) }); } catch (e) { parentPort.postMessage({ k: 'did', error: e.stack }); } }
});
void seen; parentPort.postMessage({ k: 'ready' });
