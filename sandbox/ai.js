// Fights to look at: the real game, a place and corpses of my choice, a bot (or your thumbs) for the hero.
//   ?foe=frais,ancien:lance    who (type, or type:weapon)          ?n=1        how many times the list
//   ?kind=solitude&step=1&seed=3  the place (WORLD)                ?own=1      keep the corpses that WORLD has put there
//   ?bot=beginner|decent|expert|none     ?weapon=epee   ?light=1   ?god=1      ?pose=stand|scratch|lie   ?trigger=hunt|sight|near|wake
//   ?map=1 states above the heads        ?still=1 only window.T moves the page
// T.go(s): plays s seconds, then draws. T.until(fn, s). T.act(i, blow, o): corpse i starts this blow. T.cut(i, seg): something comes off.
import { makeKit } from '/src/game/kit.js';
import { Game } from '/src/game/game.js';
import { makeT } from '/src/game/testapi.js';
import { QuietUI } from '/sandbox/quiet.js';
import { bus } from '/src/core/bus.js';
import { makeRng } from '/src/core/rng.js';
import { ENEMIES } from '/src/data/enemies.js';
import { Bot } from '/sandbox/ai/bots.js';
import { Rules } from '/sandbox/ai/rules.js';

const q = new URLSearchParams(location.search), get = (k, d) => (q.has(k) ? q.get(k) : d), num = (k, d) => +get(k, d);
const canvas = document.getElementById('c'), over = document.getElementById('o'), info = document.getElementById('info'), g2 = over.getContext('2d');
const nop = () => {}, quiet = { unlock: async () => true, load: async () => {}, prepare: async () => {}, play: nop, loop: nop, stop: nop, music: nop, duck: nop, hush: nop, muffle: nop, eye: () => 4.62, on: true };
const still = q.has('still'), kit = await makeKit({ canvas, ui: new QuietUI(), audio: quiet, quality: num('width', 540), adaptive: false });
const foes = get('foe', 'frais').split(','), n = num('n', 1), rng = makeRng(num('seed', 1) + 11), real = kit.generateZone;
if (!q.has('own')) kit.generateZone = (node, meta) => {
  const b = real(node, meta), list = b.spawns; b.spawns = []; const lane = b.lanes?.[0], e = b.entry, fx = Math.sin(e.yaw), fz = Math.cos(e.yaw);
  for (let i = 0; i < foes.length * n; i++) {
    const [type, weapon] = foes[i % foes.length].split(':'), at = type === 'noble' ? list.find((s) => s.type === 'noble') : null, d = 6 + (i >> 1) * 1.1, s = foes.length * n > 1 ? ((i % 2) * 2 - 1) * (0.8 + rng.next()) : 0;
    let x = e.x + fx * d + fz * s, z = e.z + fz * d - fx * s;
    if (lane?.length) { let best = 1e9; for (const p of lane) { const k = Math.abs(Math.hypot(p[0] - e.x, p[1] - e.z) - d) + ((p[0] - e.x) * fx + (p[1] - e.z) * fz > 0 ? 0 : 9); if (k < best) { best = k; x = p[0] + s; z = p[1]; } } }
    b.spawns.push(at || { type, weapon, x, z, yaw: Math.atan2(e.x - x, e.z - z), group: 0, trigger: get('trigger', 'sight'), pose: get('pose', 'stand') });
  }
  return b;
};
const game = (window.GAME = new Game(kit)), { ctx } = game, size = () => { kit.stage.resize(innerWidth, innerHeight, Math.min(devicePixelRatio || 1, 2)); over.width = innerWidth; over.height = innerHeight; };
size(); addEventListener('resize', size);
await kit.loader.first();
for (const f of foes) await kit.loader.char(ENEMIES[f.split(':')[0]].char);
for (const k of ['move', 'strike', 'dodge', 'heavy']) ctx.meta.hints[k] = true;
ctx.meta.runs = Math.max(1, ctx.meta.runs || 0);
await game.run.prepareAsync({ seed: num('seed', 1), step: num('step', 1), kind: get('kind', 'solitude'), weapon: get('weapon', 'epee') });
game.god = q.has('god'); ctx.hero.light = num('light', 1);

const T = (window.T = makeT(game, still)), level = get('bot', 'none'), bot = level === 'none' ? null : new Bot(ctx.hero, { get enemies() { return ctx.enemies; }, get world() { return ctx.world; }, get build() { return ctx.build; }, kit: ctx.kit }, level, makeRng(num('seed', 1) + 5));
const rules = new Rules({ get ctx() { return ctx; }, get t() { return ctx.time; }, get hero() { return ctx.hero; }, director: ctx.director }), log = (T.log = []);
bus.on('hurt', (e) => log.push(`${ctx.time.toFixed(2)} HURT ${e.bite.toFixed(2)} by ${e.attacker?.type}:${e.attacker?.blow?.name}`));
bus.on('hit', (e) => { if (e.attacker === ctx.hero) log.push(`${ctx.time.toFixed(2)} hit ${e.target.type} seg ${e.contact.seg} dmg ${e.result.dmg.toFixed(2)} ${e.result.truth || ''}${e.result.sever >= 0 ? ' CUT ' + e.result.sever : ''}`); });
bus.on('kill', (e) => log.push(`${ctx.time.toFixed(2)} KILL ${e.target.type} ${e.result.kind || ''}`));
T.rules = rules; T.bot = bot;
{ const d = ctx.director, step = d.step.bind(d); d.step = (dt) => { step(dt); rules.step(dt); }; }
// The bot decides at each step of the simulation, like in node.
if (bot) { const step = ctx.hero.step.bind(ctx.hero); ctx.hero.step = (dt) => { if (game.run.playing) bot.step(dt); step(dt); }; }

const colour = { free: '#9ab', wind: '#fd6', hit: '#f54', recover: '#6d8', stagger: '#6af', down: '#777', dodge: '#fff' }, P = { x: 0, y: 0, z: 0 };
function map() {
  g2.clearRect(0, 0, over.width, over.height); if (!q.has('map')) return;
  g2.font = '10px monospace'; g2.textAlign = 'center';
  for (const e of [ctx.hero, ...ctx.enemies]) {
    if (!e.alive) continue;
    P.x = e.x; P.y = (e.def?.height || 1.8) + 0.35; P.z = e.z; const s = kit.stage.toScreen(P), b = e.blow; g2.fillStyle = colour[e.phase] || '#fff';
    g2.fillText(e === ctx.hero ? e.phase : `${e.brain.state}${b ? ' ' + b.name + ' ' + b.stage : e.act ? ' ' + e.act.clip : ''}${e.guard ? ' [' : ''}${e.token ? ' *' : ''}`, s.x, s.y);
    if (e.maxHp > 1e-3 && e !== ctx.hero) { g2.fillRect(s.x - 14, s.y + 3, 28 * Math.max(0, e.hp / e.maxHp), 2); }
  }
}
const draw = kit.stage.render.bind(kit.stage); let dt0 = 0, r0 = 0, skip = false;
kit.stage.render = (d, at, r) => { dt0 += d; r0 += r; if (skip) return; draw(dt0, at, r0); dt0 = r0 = 0; map(); if (!still) info.textContent = T.brief(); };
// Plays without drawing, then draws once.
T.go = (s = 0.1, stop = null) => { skip = true; let t = 0; while (t < s - 1e-6) { if (t + 1 / 60 >= s - 1e-6 || stop?.()) skip = false; game.frame(1 / 60); t += 1 / 60; if (!skip) break; } skip = false; return `${ctx.time.toFixed(2)} s, light ${ctx.hero.light.toFixed(2)}, ` + ctx.enemies.filter((e) => e.alive).map((e) => `${e.type} ${e.brain.state}${e.blow ? '/' + e.blow.name + '/' + e.blow.stage : ''} d ${e.d.toFixed(1)} hp ${e.hp.toFixed(2)}`).slice(0, 6).join('; '); };
T.until = (fn, s = 20) => T.go(s, fn);
T.foe = (i = 0) => ctx.enemies[i];
T.act = (i, blow, o = {}) => { const e = ctx.enemies[i]; e.brain.step = nop; e.cancel(); e.setPhase('free'); const p = e.phase; const ok = e.attack(blow, { free: true, ...o }); return `${p} ${ok}`; };
T.cut = (i, seg) => { const e = ctx.enemies[i], c = e.body.capsules.find((k) => k.seg === seg); const p = { x: (c.ax + c.bx) / 2, y: (c.ay + c.by) / 2, z: (c.az + c.bz) / 2 }; e.body.sever(seg, p, { x: 1, y: 0, z: 0 }, 1); e.maim(); return e.missing; };
T.put = (i, x, z, yaw) => { const e = i < 0 ? ctx.hero : ctx.enemies[i]; e.x = x; e.z = z; if (yaw !== undefined) e.yaw = yaw; if (i < 0) game.aim(x, z); };
// The most open spot of the place: nothing solid for as far as possible all round.
T.open = () => {
  if (T.spot) return T.spot; const b = ctx.build, e = b.entry, L = [...(b.clearings || []).map((c) => [c.x, c.z]), ...(b.lanes || []).flatMap((l) => l.slice(l.length * 0.25, l.length * 0.75 + 1))]; let best = -1;
  for (const [x, z] of L) { if (ctx.kit.floorAt(x, z, ctx.world) < -0.5 || Math.hypot(x - e.x, z - e.z) < 4) continue; let room = 9; for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6, m = ctx.kit.moveCircle(x, z, 0.35, Math.sin(a) * 4, Math.cos(a) * 4, ctx.world, {}); room = Math.min(room, Math.hypot(m.x - x, m.z - z)); } if (room > best) { best = room; T.spot = { x, z }; } }
  return T.spot;
};
// Hero in the middle of it, corpse i at an angle (0 = above him in the picture, PI/2 = on his right) and a distance, face to face, waiting. The gaze has time to come.
T.stage = (i = 0, a = 0.9, d = 2.4, turn = 0) => { const c = T.open(), x = c.x + Math.sin(a) * d, z = c.z - Math.cos(a) * d, yaw = Math.atan2(c.x - x, c.z - z), e = ctx.enemies[i]; T.put(-1, c.x, c.z, yaw + Math.PI); T.put(i, x, z, yaw + turn); if (!e.aware) { e.aware = true; e.eyesTo = 0.8; } e.noticedAt = -9; ctx.hero.auto = null; ctx.hero.gaze = yaw + Math.PI; const mind = e.brain.step; e.brain.step = () => e.stop(); T.go(1.6); T.put(-1, c.x, c.z, yaw + Math.PI); T.put(i, x, z, yaw + turn); T.go(0.05); e.brain.step = mind; return `${c.x.toFixed(1)} ${c.z.toFixed(1)}`; };
game.run.open(); game.run.setLid(0); game.warm();
if (bot && ctx.build.exits[0]) { const x = ctx.build.exits[0], flow = new ctx.kit.Flow(ctx.world); flow.target(x.x, x.z); bot.goal = { x: x.x, z: x.z, flow }; }      // it wants to leave, like everybody
if (!still) { let last = performance.now(); const tick = (now) => { requestAnimationFrame(tick); const d = (now - last) / 1000; last = now; if (d > 0) game.frame(d); }; requestAnimationFrame(tick); }
window.READY = true;
