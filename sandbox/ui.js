import { about } from '../src/ui/about.js';
import { help } from '../src/ui/help.js';
import { rules } from '../src/ui/rules.js';
// Every screen of the interface with invented data, over a painted lie of a forest. And a place to try one's thumbs.
//   ?still=1 : nothing moves by itself. await T.show('loot'), await T.step(0.5)
//   ?lang=fr : in the other language
//   ?safe=1  : pretends there is a notch
import { Hidden } from '../src/game/hidden.js';
import { Chat } from '../src/ui/chat.js';
import { ranks } from '../src/ui/daily.js';
import * as texts from '../src/data/texts.js';
import { UI } from '../src/ui/ui.js';
import { Input } from '../src/core/input.js';
import { AudioBox } from '../src/audio/audio.js';
import { Things, thing } from '../src/game/things.js';
import { BREWS } from '../src/data/items.js';
import { Growth } from '../src/game/growth.js';
import { Magic } from '../src/game/magic.js';
import { Wounds } from '../src/game/wounds.js';
import { PartyView } from '../src/ui/party.js';
import { Shop } from '../src/game/shop.js';
import { Profile } from '../src/game/profile.js';
import { CHAPTERS } from '../src/data/book.js';
import { FEATS } from '../src/data/feats.js';
import { ALL } from '../src/data/survivors.js';
import { raise } from '../src/game/stigmata.js';
import { wearing } from '../src/ui/effigy.js';
import { SEG } from '../src/anim/skeleton.js';

const q = new URLSearchParams(location.search), still = q.get('still') === '1', $ = (id) => document.getElementById(id), canvas = $('game'), log = $('log');
document.body.classList.toggle('still', still); const asked = q.get('lang') || 'en'; await texts.brings(asked); texts.speak(asked);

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

// ---- somebody who carries things and is hurt: the real rules, on a man of straw
const SEGS = { head: SEG.head, chest: SEG.torso, arm: SEG.foreR, leg: SEG.thighL };
function somebody({ give = ['casque', 'dent', 'fiole', 'bague', 'cloche', 'corde', 'hache', 'herbs', 'bandage'], learn = { strength: 7, dexterity: 4, breath: 2 }, cards = { edge: 2, knees: 1, cry: 1, skin: 1 }, three = null, owed = 1, light = 0.7, hurt = [], sealed = false, who = null } = {}) {
  const man = { weapon: 'epee', weaponDef: {}, alive: true, light, body: null, breath: 0.3, x: 0, z: 0, yaw: 0, inhale() {}, bear() {}, act: {}, mods: {} }, bus = { on: () => () => {}, emit: (n, e) => { if (n === 'learn') ui.powers.learn(e.path); if (n === 'notch') ui.powers.learn(e.path, e.n); say(`${n} ${e.thing?.id || e.id || e.path || e.wound?.part || ''} ${e.place || ''}`); } };
  const ctx = { hero: man, bus, enemies: [], relics: { apply() {}, wear() {}, maxLight: 1, ignite() {}, burning: () => false } }, rng = { next: Math.random }; ctx.growth = new Growth(ctx); ctx.things = new Things(ctx); ctx.wounds = new Wounds(ctx); ctx.magic = new Magic(ctx); const { growth, things, wounds } = ctx;
  growth.give = (v) => { man.light = Math.min(1, man.light + v); }; for (const part of hurt) wounds.opens({ hero: man, bite: 0.3, contact: { seg: SEGS[part] } });
  for (const id of give) things.accept(thing(id)); things.fresh.clear(); Object.assign(growth.n, learn); for (const id in cards) growth.cards.set(id, cards[id]); if (who) growth.who = who; growth.count(); growth.level = 3 + owed; growth.xp = 1.2; growth.owed = owed; if (three) growth.choices = three; growth.part.strength = 1.4;
  return (ui.who = { things, growth, magic: ctx.magic, get light() { return man.light; }, get breath() { return man.breath; }, get most() { return 1 - ctx.wounds.less; }, wounds: wounds.list, heals: (t) => wounds.heals(t), treat: (t, o) => wounds.treats(t, o), drop: (p) => !!things.drops(p), brews: (t) => BREWS.flask.of.includes(t.id) && !!things.brews('flask'), brew: () => say('brews'), together: false, quits: () => say('quits'), here: true, near: sealed, bound: false, sealed, waits: false, draw: () => growth.offer(rng), take: (id) => growth.take(id), power: (id) => growth.use(id), at: () => ({ x: innerWidth / 2, y: innerHeight * 0.52 }) });
}

const finds = [['relic:main'], ['weapon:epee', 'wear:coat', 'wear:boots', 'wear:hood', 'item:herbs'], ['weapon:fourche'], ['item:flask'], ['trinket:letter'], ['weapon:or', 'relic:page', 'item:salve']], items = (l) => l.map((s) => { const [kind, id] = s.split(':'); return { kind, id }; });
let turn = 0, deaths = 7;
// Somebody who has played a good deal: a page out of `every`, a deed out of as many. fresh: how many of the pages he has not looked at.
function known({ every = 2, fresh = 6, name = 'Aldric', cloud = null } = {}) {
  const p = new Profile(null, () => Date.UTC(2026, 11, 12)); let i = 0; for (const c of CHAPTERS) for (const e of c.list) if ((i++ * 7) % (every * 3) < 3) p.finds(e.key); i = 0; for (const id in FEATS) if ((i++ * 5) % (every * 4) < 3) p.earns(id);
  for (const [k, v] of Object.entries({ lives: 34, ends: 3, kills: 412, parries: 96, hours: 11.4, km: 41.2, 'arm.epee': 160, 'kill.frais': 88, 'kill.gueux': 41, severs: 30, chests: 22 })) p.add(k, v); p.most('level', 17); const keep = new Set(p.p.fresh.filter((_, n) => n % 9 === 0).slice(0, fresh)); for (const k of [...p.p.fresh]) if (!keep.has(k)) p.looked(k); p.rename(name); for (const [i, o] of [['soldat', 'ruines_colonnade', 'chevalier', 812, 640, 6, { held: 'batarde', top: 'mail', legs: 'hose', cape: 'mantle' }], ['erudit', 'foret_souche', 'frais', 233, 190, 2, { held: 'couteau', top: 'coat', legs: 'hose' }], ['chasseur', 'village_puits', 'abomination', 1540, 1210, 14, { held: 'or', top: 'peau', legs: 'greaves', cape: 'loup' }]].entries()) { const [who, land, by, m, sec, n, on] = o; p.buries({ t: Date.UTC(2026, 11, 11 - i), vows: i ? [] : ['armure', 'remede', 'nuit'], who, land, by, m, s: sec, n, on }); if (i === 1) p.heir(Date.UTC(2026, 11, 10)); }
  ui.cloud = cloud && { state: cloud, on: () => () => {}, ready: async () => {}, enter: async () => 'failed', leave: async () => {} }; return (ui.profile = p);
}
const paid = (p) => { p.add('glow', 240); for (const id of ['force', 'force', 'vie']) raise(p, 'nonne', id); return p; };          // his stigmata, and some of them spent on the nun
// Somebody who has not bought the game (src/game/shop.js). how: what comes of it when he wants to.
function sold({ price = '4,99 €', full = '6,99 €', how = 'bought' } = {}) { const w = {}, tells = (o) => setTimeout(() => w.VEIL_SHOP(o), 600); ui.shop = new Shop({ owns: () => false, shops() {}, buys: () => tells(how === 'bought' ? { has: true } : { what: how }), restores: () => tells({ what: 'none' }) }, w); if (price) w.VEIL_SHOP({ price, full }); }
const SHOW = {
  gate: (o = {}) => { known({ cloud: 'out' }); Object.assign(ui.cloud, { later() {}, enter: async () => o.enter ?? 'failed' }); return ui.gate(); },
  honours: (o = {}) => { known(); for (const id of o.ids || ['kills_50', 'looks_4']) ui.honours(id); },
  book: (o = {}) => { known(o); ui.open('title', 'black'); return ui.book({ at: o.at }); }, 'book, empty': () => { ui.profile = new Profile(null); ui.open('title', 'black'); return ui.book(); },
  title: (o = {}) => { known({ cloud: 'in', ...o }); if (o.shop) { sold(o); ui.profile.shop = ui.shop; const party = { state: 'alone', others: [], seats: [], on() {} }; ui.party = new PartyView(ui, party); } ui.profile.add('deaths', 3); ui.profile.add('glow', 74); ui.version = 'v0.312'; return ui.title(o); },
  whisper: (o = {}) => ui.whisper(o.text || texts.HUNT.signs[turn++ % texts.HUNT.signs.length], { dur: 2.4, ...o }),
  take: (o = {}) => { somebody(o); const { things } = ui.who, at = (x, y) => () => ({ x: innerWidth * x, y: innerHeight * y }); return ui.take({ items: items(o.items || finds[turn++ % finds.length]), from: at(0.6, 0.66), to: at(0.45, 0.62), finds: (t) => things.finds(t), beside: (t) => things.beside(t), swaps: (t) => things.swaps(t).map((q) => ({ t: q, place: things.where(q) })), keep: (t, give) => things.accept(t, give) !== null, leave: (t) => say(`thrown away: ${t.id}`) }); },
  tale: () => ui.tale(),
  menu: (o = {}) => { known({ cloud: 'in', ...o }); Object.assign(ui.cloud, { held: { in: true }, state: 'in', going: null, erases: async () => { await new Promise((r) => setTimeout(r, 1500)); return o.fails ? 'failed' : undefined; } }); const el = ui.open('title', 'black'); return ui.menu({ host: el }); },
  rules: () => { known({ cloud: 'in' }); const el = ui.open('title', 'black'); return rules(ui, el, null); }, about: () => { known({ cloud: 'in' }); ui.version = 'v1.0.0'; const el = ui.open('title', 'black'); return about(ui, el); }, helps: () => { known({ cloud: 'in' }); const el = ui.open('title', 'black'); return help(ui, el); },
  // The list of the day, and what one says to each other: he can be reported and blocked in both.
  board: (o = {}) => { known({ cloud: 'in', ...o }); ui.hidden ||= new Hidden(null); ui.cloud.reports = async () => !o.fails; const day = new Date().toISOString().slice(0, 10), names = ['Aldric', 'Mahaut', 'Vil Nom', 'Élise d’Ys', 'Gontran', 'Le Borgne'], rows = names.map((name, i) => ({ name, uid: `u${i}`, face: 'scene_crane', m: 4200 - i * 530, n: 61 - i * 9, mine: i === 3 })); ui.roads = { on: true, signed: true, named: true, cloud: ui.cloud, top: async () => ({ rows, mine: { ...rows[3], rank: 4 } }) }; return ui.ranks ? ui.ranks(day) : ranks(ui, day); },
  chat: (o = {}) => { known({ cloud: 'in' }); ui.hidden = new Hidden(null); ui.cloud.reports = async () => !o.fails; const c = new Chat(ui, { me: 0, code: 'x', seats: ['a', 'b', 'c'], talks() {} }); c.hears(0, { t: 'on passe par la crypte ?', n: 'Karl' }); c.hears(1, { t: 'non, sale type, va mourir', n: 'Vil Nom' }); c.hears(2, { t: 'attendez-moi', n: null }); ui.close?.(); c.on = true; c.writes(); window.CHAT = c; },
  sells: (o = {}) => { sold(o); return ui.sells(); }, 'menu, not bought': (o = {}) => { known(); sold(o); const el = ui.open('title', 'black'); return ui.menu({ host: el }); },
  unveils: (o = {}) => { somebody(o); const [t] = items([o.item || ['relic:perles', 'relic:sceau', 'weapon:dame'][turn++ % 3]]); return ui.unveils({ art: o.art || (t.id === 'dame' ? 'dame_dague' : t.id), t, ...o.more }); },
  lets: (o = {}) => { somebody({ give: ['hache', 'epee'], ...o }); const [t] = items([o.item || 'weapon:dame']), l = ui.who.things.swaps(t); return ui.lets({ t, list: l, title: texts.UI.arms, first: l[0] }); },
  void: async (o = {}) => { somebody(o); const { magic, things } = ui.who; for (const id of o.spells || ['flame', 'thread', 'hands']) magic.learn(id); const held = magic.known.length > 2 ? magic.known : null, sign = o.sign || 'tear'; await ui.page({ sign, read: o.read }); const r = await ui.pageResult('won', { sign, held, read: o.read }); if (r !== false && r !== null) magic.learn(sign, held ? things.where(held[r]) : null); return `${r} ${magic.known.map((q) => q.id)}`; },
  trade: (o = {}) => { somebody(o); const { things } = ui.who, burnt = !!o.burnt, wares = items(burnt ? ['bone:bone_double', 'bone:bone_thread', 'bone:bone_leech', 'bone:bone_noon'] : ['item:flask', 'wear:coat', 'relic:main', 'weapon:hache']), sold = new Set(); things.earn(60); return ui.trade({ art: burnt ? 'burnt' : undefined, says: burnt ? '' : texts.TRADER.first, get wares() { return wares.map((q, i) => ({ t: q, i, cost: 9 + i })).filter((w) => !sold.has(w.i)); }, get his() { return burnt ? null : ['rest', 'bag0', 'bag1', 'bag2', 'bag3', 'bag4', 'bag5', 'quick0', 'quick1', 'quick2'].filter((p) => things.at[p]).map((place) => ({ place, t: things.at[place], gives: 3 })); }, get coins() { return things.coins; }, can: (i) => (things.finds(wares[i]) ? 'yes' : 'full'), swaps: (i) => things.swaps(wares[i]), buy: (i, give) => { if (!things.accept(wares[i], give)) return 'full'; things.pay(9 + i); sold.add(i); return 'yes'; }, sell: (p) => { things.drops(p); things.earn(3); return 3; }, beside: (q) => things.beside(q) }); },
  page: async (o = {}) => { const yes = await ui.page(); const r = !yes ? 'refused' : o.result || ['won', 'lost', 'spent'][turn++ % 3]; await ui.pageResult(r); return r; },
  brew: (o = {}) => { somebody({ give: ['herbs', 'herbs', 'herbs', 'vial'], ...o }); const { things } = ui.who; return ui.joins({ of: things.brews('flask'), whole: thing('flask'), asks: !o.sure, makes: () => things.brew('flask') }); },
  death: (o = {}) => { const n = o.n ?? deaths++; return ui.death({ places: n % 8, kills: n * 2, ...o }); }, gone: () => ui.gone(),
  ending: (o) => ui.ending({ depth: 0, ...o }),
  hold: () => { ui.who = null; return ui.hold(); },
  pack: (o) => { somebody(o); return ui.pack(); }, 'pack, hurt': () => { somebody({ hurt: ['chest', 'leg'] }); return ui.pack(); },
  leaf: ({ id = 'l5' } = {}) => ui.leaf(id),
  sleepers: (o = {}) => { if (o.shop) sold(o); return ui.sleepers(ALL.map((id) => ({ id, at: wearing(id), up: !o.up || o.up.includes(id), near: [3, 10] })), { last: o.last || null, profile: o.poor ? null : paid(known()) }); },
  cards: (o) => { somebody(o); return ui.cards(); }, play: (o) => { somebody(o); }, learn: (o = {}) => { ui.who.growth.learn(o.path || 'strength', o.v ?? 0.4); },
  attributes: (o) => { somebody(o); return ui.pack({ tab: 4 }); }, deck: (o) => { somebody(o); return ui.pack({ tab: 5 }); },
  magic: (o = {}) => { somebody({ give: ['herbs', 'bandage'], ...o }); const { magic, things } = ui.who; for (const id of o.spells || ['flame', 'thread', 'hands']) magic.learn(id); for (const id of o.bones || ['tear', 'pyre', 'hush']) things.accept({ kind: 'bone', id: 'bone_' + id }); if (magic.known[1]) magic.known[1].wait = 6; return ui.pack({ tab: 3 }); },
  move: () => ui.hint('move'), strike: () => ui.hint('strike'), dodge: () => ui.hint('dodge'), heavy: () => ui.hint('heavy'), 'no hint': () => ui.hint(null),
  sound: () => { audio.unlock(); audio.play('hit_flesh'); say('hit_flesh'); }, forest: () => { audio.unlock(); audio.loop('amb_foret_1', { gain: 0.8, fade: 1 }); audio.music(['combat', 'boss', null][turn++ % 3], { fade: 1.5 }); }, hush: () => audio.hush(1.5, 1),
};
const show = (name, o) => Promise.resolve(SHOW[name](o)).then((r) => { if (r !== undefined) say(`${name} -> ${r}`); T.last = r; return r; });
for (const k of Object.keys(SHOW)) { const b = document.createElement('button'); b.textContent = k; b.onclick = () => { ui.started = true; audio.unlock(); show(k); }; $('menu').append(b); }

// ---- thumbs
let last = performance.now(), loaded = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!ui.busy && !ui.pause) {
    for (const e of input.poll()) { if (e.type === 'any') continue; if (e.type === 'tap' && ui.powers.touch(e.px, e.py)) continue; say(`${e.type}${e.type === 'dodge' ? ` ${e.x.toFixed(2)} ${e.y.toFixed(2)}` : ''}${e.held ? ` ${e.held.toFixed(2)} s` : ''}`); flash = 0.12; if (e.type === 'dodge') { hero.x += e.x * 0.16; hero.y -= e.y * 0.08; } if (e.type === 'load') loaded = 1; if (e.type === 'release') loaded = 0; }
    const m = input.move, s = Math.hypot(m.x, m.y); if (s) { hero.x += m.x * dt * 0.34; hero.y -= m.y * dt * 0.16; hero.a = Math.atan2(m.y, m.x); }
    hero.x = Math.min(0.95, Math.max(0.05, hero.x)); hero.y = Math.min(0.92, Math.max(0.08, hero.y));
  }
  flash -= dt; lit = 1 + loaded * 0.15; paint(); requestAnimationFrame(frame);
}
if (!still) requestAnimationFrame(frame);

const breath = () => new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });
const T = (window.T = {
  ui, input, audio, texts, items,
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
