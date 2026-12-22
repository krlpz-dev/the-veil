// Every screen of the interface with invented data, over a painted lie of a forest. And a place to try one's thumbs.
//   ?still=1 : nothing moves by itself. await T.show('loot'), await T.step(0.5)
//   ?safe=1  : pretends there is a notch
import * as texts from '../src/data/texts.en.js';
import { UI } from '../src/ui/ui.js';
import { Input } from '../src/core/input.js';
import { AudioBox } from '../src/audio/audio.js';
import { Things } from '../src/game/things.js';
import { Growth } from '../src/game/growth.js';

const q = new URLSearchParams(location.search), still = q.get('still') === '1', $ = (id) => document.getElementById(id), canvas = $('game'), log = $('log');
document.body.classList.toggle('still', still);

// ---- the forest that is not one
let hero = { x: 0.5, y: 0.52, a: 0 }, lit = 1, flash = 0;
const g = canvas.getContext('2d'), lay = () => { canvas.width = Math.round(innerWidth * 0.75); canvas.height = Math.round(innerHeight * 0.75); paint(); };
const rnd = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
function paint() {
  const w = canvas.width, h = canvas.height; g.fillStyle = '#0a110e'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) { const x = rnd(i) * w, y = rnd(i + 0.3) * h, r = 3 + rnd(i + 0.7) * 16; g.fillStyle = `rgba(${40 + rnd(i + 0.2) * 40 | 0},${62 + rnd(i + 0.4) * 46 | 0},${44 + rnd(i + 0.6) * 24 | 0},.22)`; g.beginPath(); g.ellipse(x, y, r, r * 0.45, rnd(i + 0.9) * 3, 0, 7); g.fill(); }
  const X = hero.x * w, Y = hero.y * h, l = g.createRadialGradient(X, Y, 10, X, Y, w * 0.62 * lit); l.addColorStop(0, 'rgba(150,214,160,.42)'); l.addColorStop(0.45, 'rgba(60,110,80,.25)'); l.addColorStop(1, 'rgba(2,4,3,.93)'); g.fillStyle = l; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 9; i++) { const x = (i % 2 ? 1 - rnd(i) * 0.26 : rnd(i) * 0.26) * w, y = (0.1 + i * 0.105) * h; g.fillStyle = '#040605'; g.fillRect(x, y - 70, 12 + rnd(i) * 10, 84); }
  g.fillStyle = flash > 0 ? '#e9e2c8' : '#16201c'; g.beginPath(); g.ellipse(X, Y, 11, 22, 0, 0, 7); g.fill(); g.strokeStyle = '#97a59b'; g.lineWidth = 2; g.beginPath(); g.moveTo(X, Y); g.lineTo(X + Math.cos(hero.a) * 34, Y - Math.sin(hero.a) * 24); g.stroke();
}
lay(); addEventListener('resize', lay);

const audio = new AudioBox('/assets/audio/'), ui = new UI($('ui'), { texts, audio, base: '/assets/', settings: { sound: true, vibration: true }, onSetting: (k, v) => say(`${k}: ${v}`) });
ui.clock.manual = still; ui.root.style.zIndex = 20;
if (q.has('safe')) { ui.root.style.setProperty('--t', '47px'); ui.root.style.setProperty('--b', '34px'); ui.measure(); }
const input = new Input(canvas); input.enabled = true;
const lines = []; function say(s) { lines.push(s); while (lines.length > 9) lines.shift(); log.textContent = lines.join('\n'); }

// ---- somebody who carries things and has scars: the real rules, on a man of straw
function somebody({ give = ['casque', 'dent', 'fiole', 'bague', 'cloche', 'corde', 'hache'], learn = { strength: 7, dexterity: 4, breath: 2 }, scars = ['shoulder'], owed = 1, light = 0.7, dead = 23, sealed = false } = {}) {
  const man = { weapon: 'epee', weaponDef: {}, alive: true, light, body: null }, bus = { on: () => () => {}, emit: (n, e) => { if (n === 'given') man.light = Math.min(1, man.light + e.light); say(`${n} ${e.thing?.id || e.id || e.path || ''} ${e.place || ''}`); } };
  const ctx = { hero: man, bus, enemies: [], relics: { apply() {}, wear() {}, maxLight: 1 } }, rng = { next: Math.random }; ctx.growth = new Growth(ctx); ctx.things = new Things(ctx); const { growth, things } = ctx;
  for (const id of give) things.accept({ kind: texts.WEAPONS[id] ? 'weapon' : 'relic', id }); things.fresh.clear(); Object.assign(growth.n, learn); for (const id of scars) growth.scars.add(id); growth.owed = owed; growth.part.strength = 1.4;
  return (ui.who = { things, growth, get light() { return man.light; }, dead, memory: (id) => texts.MEMORIES[id][growth.n[id] - 1] || '', known: new Set(['dent', 'epee', 'casque']), here: true, sealed, waits: false, offer: () => growth.offer(rng), done: () => { T.left = things.leave().map((t) => t.id); } });
}

const order = texts.PAGE_ORDER, upTo = (n) => ({ uncovered: order.slice(0, n), fresh: n ? order[n - 1] : null });
const pairs = [['relic:bague', 'relic:dent'], ['weapon:hache', 'relic:main'], ['relic:alliance', 'relic:meche'], ['weapon:or', 'weapon:lance'], ['relic:page', 'relic:cendre']], items = (l) => l.map((s) => { const [kind, id] = s.split(':'); return { kind, id }; });
let turn = 0, deaths = 7;
const SHOW = {
  title: (o) => ui.title({ deaths: 7, ...o }),
  'title, open': () => ui.title({ deaths: 23, open: true }),
  whisper: (o = {}) => ui.whisper(o.text || texts.PLACES.foret[turn++ % 6], { dur: 2.4, ...o }),
  loot: (o = {}) => ui.loot({ items: items(o.items || pairs[turn++ % pairs.length]), known: new Set(o.known || ['dent']) }),
  'loot, one': (o = {}) => ui.loot({ items: items(o.items || ['relic:os_noir']), known: new Set() }),
  page: async (o = {}) => { const yes = await ui.page(); const r = !yes ? 'refused' : o.result || ['won', 'lost', 'spent'][turn++ % 3]; await ui.pageResult(r); return r; },
  death: (o = {}) => { const n = o.n ?? deaths++; return ui.death({ ...upTo(Math.min(15, n)), step: 1 + (n % 8), kills: n * 2, best: 6, ...(n > 15 ? { fresh: null } : {}), ...o }); },
  ending: (o) => ui.ending({ depth: 0, ...o }),
  hold: () => { ui.who = null; return ui.hold(); },
  tomb: (o) => { somebody(o); return ui.hold(); }, scar: (o) => { const w = somebody(o); return ui.scar({ choices: w.offer() }); },
  notch: (o = {}) => { const path = texts.PATHS[o.path] ? o.path : ['strength', 'dexterity', 'breath'][turn++ % 3]; ui.notch({ path, n: turn + 3, line: texts.MEMORIES[path][turn % 8], scar: turn % 3 === 0, ...o }); },
  move: () => ui.hint('move'), strike: () => ui.hint('strike'), dodge: () => ui.hint('dodge'), heavy: () => ui.hint('heavy'), 'no hint': () => ui.hint(null),
  sound: () => { audio.unlock(); audio.play('hit_flesh'); say('hit_flesh'); }, forest: () => { audio.unlock(); audio.loop('amb_forest', { gain: 0.8, fade: 1 }); audio.music(['explore', 'combat', 'boss', null][turn++ % 4], { fade: 1.5 }); }, hush: () => audio.hush(1.5, 1),
};
const show = (name, o) => Promise.resolve(SHOW[name](o)).then((r) => { if (r !== undefined) say(`${name} -> ${r}`); T.last = r; return r; });
for (const k of Object.keys(SHOW)) { const b = document.createElement('button'); b.textContent = k; b.onclick = () => { ui.started = true; audio.unlock(); show(k); }; $('menu').append(b); }

// ---- thumbs
let last = performance.now(), loaded = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!ui.busy && !ui.pause) {
    for (const e of input.poll()) { if (e.type === 'any') continue; say(`${e.type}${e.type === 'dodge' ? ` ${e.x.toFixed(2)} ${e.y.toFixed(2)}` : ''}${e.held ? ` ${e.held.toFixed(2)} s` : ''}`); flash = 0.12; if (e.type === 'dodge') { hero.x += e.x * 0.16; hero.y -= e.y * 0.08; } if (e.type === 'load') loaded = 1; if (e.type === 'release') loaded = 0; }
    const m = input.move, s = Math.hypot(m.x, m.y); if (s) { hero.x += m.x * dt * 0.34; hero.y -= m.y * dt * 0.16; hero.a = Math.atan2(m.y, m.x); }
    hero.x = Math.min(0.95, Math.max(0.05, hero.x)); hero.y = Math.min(0.92, Math.max(0.08, hero.y));
  }
  flash -= dt; lit = 1 + loaded * 0.15; paint(); requestAnimationFrame(frame);
}
if (!still) requestAnimationFrame(frame);

const breath = () => new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });
const T = (window.T = {
  ui, input, audio, texts, items, order,
  // Starts a screen and gives the pictures time to load. Does not wait for its answer (T.last).
  async show(name, o, warm = 0) { ui.started = true; show(name, o); for (let i = 0; i < 60; i++) { await new Promise((r) => setTimeout(r, 15)); if (i > 8 && !document.querySelector('.veil img[loading]')) break; } if (warm) await T.step(warm); },
  async step(dt = 1 / 30) { for (let t = dt; t > 1e-6; t -= 1 / 30) { ui.clock.manual = true; ui.clock.step(Math.min(t, 1 / 30)); await breath(); } },
  // A finger, in css px.
  touch(type, x, y, o = {}) { const el = document.elementFromPoint(x, y) || document.body; const e = new PointerEvent('pointer' + type, { bubbles: true, cancelable: true, pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y, pressure: type === 'up' ? 0 : 0.5, buttons: type === 'up' ? 0 : 1, ...o }); (T.target && type !== 'down' ? T.target : el).dispatchEvent(e); T.target = type === 'up' ? null : type === 'down' ? el : T.target; },
  async tap(x, y, hold = 0.04) { T.touch('down', x, y); await T.step(hold); T.touch('up', x, y); await breath(); },
  // Taps the middle of the first button whose label has this text.
  async press(text, hold) { const b = [...document.querySelectorAll('.veil button')].filter((n) => n.offsetParent !== null && getComputedStyle(n).pointerEvents !== 'none').reverse().find((n) => (n.getAttribute('aria-label') || n.textContent).includes(text)); if (!b) return 'no ' + text; const r = b.getBoundingClientRect(); await T.tap(r.left + r.width / 2, r.top + r.height / 2, hold); return undefined; },
  real: (ms) => new Promise((r) => setTimeout(r, ms)),
});
await ui.fonts; window.READY = true;
