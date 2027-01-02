// What the game remembers. Pure functions on a plain object (each one returns a new object), and a thin storage layer
// that never throws: private mode, full storage or a damaged save only mean that nothing is remembered.
import { SIZES, SKINS } from '../data/dungeons.js';
import { TONGUES } from '../data/texts.js';
import { MEETS } from '../data/meets.js';
import { ROAD, nextMeet, nextView } from '../data/seldom.js';
import { VIEWS } from '../data/views.js';
import { WEAPONS, lastsOf, varies } from '../data/weapons.js';
import { RELICS } from '../data/relics.js';
import { GEAR, cleanLook } from '../data/wear.js';
import { kindOf } from './things.js';
import { cleanManner } from './manner.js';
import { KEPT } from './bodies.js';

export const KEY = 'the-veil';
export const VERSION = 1;
export const HINT_KEYS = ['move', 'trace', 'back', 'parry', 'swipe', 'hold', 'use', 'search', 'tool', 'wound', 'cast', 'rift', 'fire', 'run', 'slip', 'chest', 'loot', 'heal', 'gear', 'bone', 'spells', 'level', 'power', 'camp', 'brew', 'piece', 'trinket', 'coins', 'coffer', 'page', 'leaf', 'trader', 'meet'];                          // what the hand has to learn. The first saves knew other words: only the first one still means the same thing

export const LOUD = 10, LEVELS = ['loud', 'music'];          // how loud it can be, and what has a level of its own
export function freshMeta() {
  return {
    v: VERSION,
    runs: 0, deaths: 0, kills: 0, victories: 0,
    depth: 0,            // how many times the player looked into the pupil: later runs are harder
    best: 0,             // farthest step ever reached (1..9)
    relics: [],          // relics held in this life
    weapons: [],         // weapons held in this life
    last: null,          // the former body, and what it sits on:
                         //   step, place, depth   how far he had gone        at     { biome, kind, scene, seed, ways, x, z }: the very place, and where in it. null when nobody can wait there
                         //   weapon               in his hands, or null      on, bag, coins   what he had on him, in his bag, in his purse      left   what his tools could still do
                         //   look, manner         who he was, how he fought  void   it had looked back at him: he is not one of the flayed      buried   he had paid for his grave (burier.js)
                         //   n                    which death it was         t      when, ms: his page in the grimoire (profile.js)          dog        a dog was with him (faithful.js)
    leaves: { n: 0, at: 0 },          // how many leaves of Malthaus have been read (src/data/leaves.js), and in which life, counted in runs, the last one was
    older: [],           // the bodies before that one, those nobody has put down (bodies.js)
    said: 0,             // which line the last death had (DEATH.lines, texts), counted from 1
    got: 0,              // the life, counted in runs, in which something of an earlier one was last taken back: once in a life, whoever had it
    heard: { strength: 0, dexterity: 0, breath: 0 }, // how far into each of the three stories the player has been told
    views: [],           // what the night has shown him (src/data/views.js), the last one at the end
    road: { ...ROAD },   // how far he has walked in all his lives, and when the next rare thing may come (src/data/seldom.js). null in a save from before that: game.js asks his grimoire
    pawn: null,          // what somebody has left behind the grille of the town, and what was lent on it: { kind, id, left, lent } (src/game/pawn.js)
    hints: {},           // hints already given: { move: true... }
    settings: { sound: true, vibration: true, hints: true, left: false, feed: true, heads: true, loud: LOUD, music: LOUD, tongue: null },          // left: the other hand draws. hints: he wants to be shown (first.js). feed, heads: what they say to each other, in the corner and over their heads (ui/heard.js). loud, music: 0..LOUD. tongue: 'en' or 'fr', once he has chosen it. null: the one of his phone
  };
}

const level = (v) => Math.max(0, Math.min(LOUD, Math.round(+v || 0)));
const int = (v, d = 0) => (Number.isFinite(v) && v >= 0 ? Math.floor(v) : d);
const isWeapon = (id) => typeof id === 'string' && Object.hasOwn(WEAPONS, id);
const ids = (a, all) => (Array.isArray(a) ? [...new Set(a.filter((x) => typeof x === 'string' && Object.hasOwn(all, x)))] : []);

// Accepts anything (older version, half-written, edited by hand) and gives back something the game can trust.
export function cleanMeta(raw) {
  const m = freshMeta();
  if (!raw || typeof raw !== 'object') return m;
  for (const k of ['runs', 'deaths', 'kills', 'victories', 'depth', 'best', 'said']) m[k] = int(raw[k]);
  m.best = Math.min(m.best, 9);
  m.relics = ids(raw.relics, RELICS); m.weapons = ids(raw.weapons, WEAPONS);
  m.pawn = cleanPawn(raw.pawn); m.last = cleanLast(raw.last, m.deaths); m.older = (Array.isArray(raw.older) ? raw.older : []).map((l) => cleanLast(l, m.deaths)).filter(Boolean).slice(0, KEPT); m.got = int(raw.got); if (raw.leaves && typeof raw.leaves === 'object') m.leaves = { n: Math.min(12, int(raw.leaves.n)), at: int(raw.leaves.at) }; m.views = ids(raw.views, VIEWS); m.road = raw.road && typeof raw.road === 'object' ? { n: int(raw.road.n), meet: int(raw.road.meet), view: int(raw.road.view), met: ids(raw.road.met, MEETS), lives: Object.fromEntries(Object.entries(raw.road.lives && typeof raw.road.lives === 'object' ? raw.road.lives : {}).filter(([k, v]) => /^[a-z][\w.]{0,47}$/i.test(k) && Number.isInteger(v) && v >= 0)) } : m.runs > 0 ? null : m.road;
  if (raw.heard && typeof raw.heard === 'object') for (const k of Object.keys(m.heard)) m.heard[k] = int(raw.heard[k]);
  if (raw.hints && typeof raw.hints === 'object') for (const k of HINT_KEYS) if (raw.hints[k] === true) m.hints[k] = true; if (raw.hints?.chest === false) m.hints.chest = false;
  if (raw.settings && typeof raw.settings === 'object') { for (const k of ['sound', 'vibration', 'hints', 'left', 'feed', 'heads']) if (typeof raw.settings[k] === 'boolean') m.settings[k] = raw.settings[k]; for (const k of LEVELS) if (Number.isFinite(raw.settings[k])) m.settings[k] = level(raw.settings[k]); }
  if (raw.settings && Object.hasOwn(TONGUES, raw.settings.tongue)) m.settings.tongue = raw.settings.tongue;
  return m;
}

const carried = (a, most = 9) => (Array.isArray(a) ? a.filter((x) => typeof x === 'string' && kindOf(x)).slice(0, most) : []);
const crafted = (o) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([id, n]) => varies(id) && [1, 2, 3].includes(n)));
const lasting = (o, made) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([id, n]) => int(n) > 0 && kindOf(id) && int(n) < lastsOf({ kind: kindOf(id), id, make: made[id] })).map(([id, n]) => [id, int(n)]));
const FIGHTS = ['solitude', 'meute', 'embuscade'];
function cleanLast(l, deaths = 0) {
  if (!l || typeof l !== 'object' || int(l.step) < 1 || int(l.step) > 9 || !(l.weapon === null || isWeapon(l.weapon))) return null;
  const a = l.at, name = (s) => typeof s === 'string' && /^[a-z_0-9]{1,24}$/.test(s), there = a && typeof a === 'object' && name(a.biome) && FIGHTS.includes(a.kind) && name(a.scene) && [a.seed, a.x, a.z].every(Number.isFinite);
  return {
    step: int(l.step), place: int(l.place) || Math.round(int(l.step) * 1.6), depth: int(l.depth), at: there ? { biome: a.biome, kind: a.kind, scene: a.scene, seed: a.seed, ways: a.ways === 2 ? 2 : 1, ...(a.wide === true && { wide: true }), ...(SKINS[a.below?.skin] && SIZES[a.below.size] && { below: { skin: a.below.skin, size: a.below.size, floors: SIZES[a.below.size].floors, vault: !!a.below.vault } }), x: a.x, z: a.z } : null,
    weapon: l.weapon, on: carried(l.on || [l.weapon, ...(l.relics || [])]), bag: carried(l.bag), left: lasting(l.left, crafted(l.made)), made: crafted(l.made), black: carried(l.black).filter((id) => GEAR[id]?.on === 'cape'), coins: int(l.coins), look: cleanLook(l.look), manner: cleanManner(l.manner), void: l.void === true, buried: l.buried === true,
    n: int(l.n) || deaths, t: int(l.t), dog: l.dog === true,
  };
}

export const isFirstRun = (m) => m.runs === 0 && m.deaths === 0;
// He has read that many leaves.
export const reads = (m, n) => (n > m.leaves.n ? { ...m, leaves: { n, at: m.runs } } : m);
export const startRun = (m) => ({ ...m, runs: m.runs + 1 });

// Everything is lost: what he held, what he had understood, how deep he had gone. Only the counts stay, what the thumb has learnt, and a body.
// life: { step, place, at, void, kills } and what keep.js leaves of him.
export function recordDeath(m, { step = 1, place = 1, kills = 0, ...life } = {}) {
  const bare = freshMeta();
  return {
    ...m, deaths: m.deaths + 1, kills: m.kills + int(kills), best: Math.max(m.best, int(step)),
    relics: bare.relics, weapons: bare.weapons, heard: bare.heard, depth: bare.depth,
    older: [m.last, ...(m.older || [])].filter(Boolean).slice(0, KEPT),
    last: cleanLast({ ...life, n: m.deaths + 1, step: int(step, 1), place: int(place, 1), weapon: isWeapon(life.weapon) ? life.weapon : null, depth: m.depth }),
  };
}
// The end of a run. looked: the player looked into the pupil, the next descent goes deeper.
export function recordVictory(m, { looked = false, kills = 0 } = {}) {
  return { ...m, victories: m.victories + 1, kills: m.kills + int(kills), best: 9, depth: looked ? m.depth + 1 : m.depth, last: null, older: [] };
}
export const reachStep = (m, step) => (step > m.best ? { ...m, best: Math.min(9, int(step)) } : m);
// A former body was put down (or what it carried was taken). n: which one, the last when it is not said.
export const forgetLast = (m, n = m.last?.n) => { const is = (b) => !!b && b.n === n, older = m.older || []; return is(m.last) || older.some(is) ? inherits({ ...m, last: is(m.last) ? null : m.last, older: older.filter((b) => !is(b)) }) : m; };
// One life gives back what another one had once, whoever kept it: a body, a grave, a lender. inherits: it has just been taken. inherited: this life has had its share.
export const inherits = (m) => ({ ...m, got: m.runs });
export const inherited = (m) => m.got > 0 && m.got === m.runs;

const add = (m, k, id, all) => (!Object.hasOwn(all, id) || m[k].includes(id) ? m : { ...m, [k]: [...m[k], id] });
// Left behind the grille, or taken back (null).
export const pawns = (m, t) => ({ ...m, pawn: t });
const cleanPawn = (p) => (p && typeof p === 'object' && kindOf(p.id) === p.kind && int(p.lent) > 0 ? { kind: p.kind, id: p.id, ...(int(p.left) > 0 && { left: int(p.left) }), ...(int(p.make) > 0 && int(p.make) < 4 && { make: int(p.make) }), lent: Math.min(200, int(p.lent)) } : null);
export const knowRelic = (m, id) => add(m, 'relics', id, RELICS);
export const knowWeapon = (m, id) => add(m, 'weapons', id, WEAPONS);
export const hear = (m, path) => ({ ...m, heard: { ...m.heard, [path]: m.heard[path] + 1 } });
// One place further. With a stranger in it: whether he speaks to him or not, the next one is far away.
const way = (m, f) => { const r = m.road || ROAD; return { ...m, road: { ...r, ...f(r) } }; };
export const walks = (m, meets = false) => way(m, (r) => { const n = r.n + 1; return { n, ...(meets && { meet: nextMeet({ ...r, n }) }) }; });
// Something rare has come in this life (longAgo, src/data/seldom.js).
export const keeps = (m, key) => way(m, (r) => ({ lives: { ...r.lives, [key]: m.runs } }));
export const speaks = (m, key) => keeps(way(m, (r) => ({ met: [...r.met.filter((q) => q !== key), key] })), 'meet.' + key);
// A painting has come: the next one is far away too.
export const rests = (m) => way(m, (r) => ({ view: nextView(r.n, (m.views || []).length / Object.keys(VIEWS).length) }));
// The night has shown him this one.
export const sees = (m, id) => keeps({ ...m, views: [...(m.views || []).filter((q) => q !== id), id] }, 'view.' + id);
export const hintDone = (m, key) => (m.hints[key] ? m : { ...m, hints: { ...m.hints, [key]: true } });
// All of them once more. chest: false: the triangle of the very first life comes back too, though this is not the first one.
export const hintsAgain = (m) => ({ ...m, hints: { chest: false } });
export const setSetting = (m, key, value) => ({ ...m, settings: { ...m.settings, [key]: key === 'tongue' ? value : LEVELS.includes(key) ? level(value) : !!value } });

// ---------------------------------------------------------------- storage
function box() { try { return globalThis.localStorage ?? null; } catch { return null; } }
export function loadMeta(store = box()) { try { return cleanMeta(JSON.parse(store.getItem(KEY))); } catch { return freshMeta(); } }
export function saveMeta(m, store = box()) { try { store.setItem(KEY, JSON.stringify(m)); return true; } catch { return false; } }
export function wipeMeta(store = box()) { try { store.removeItem(KEY); return true; } catch { return false; } }
