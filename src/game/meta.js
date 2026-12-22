// What survives death. Pure functions on a plain object (each one returns a new object), and a thin storage layer
// that never throws: private mode, full storage or a damaged save only mean that nothing is remembered.
import { PAGE_ORDER } from '../data/texts.en.js';
import { WEAPONS } from '../data/weapons.js';
import { RELICS } from '../data/relics.js';

export const KEY = 'the-veil';
export const VERSION = 1;
export const HINT_KEYS = ['move', 'trace', 'back', 'parry', 'swipe', 'hold'];                          // what the hand has to learn. The first saves knew other words: only the first one still means the same thing

export function freshMeta() {
  return {
    v: VERSION,
    runs: 0, deaths: 0, kills: 0, victories: 0,
    depth: 0,            // how many times the player looked into the pupil: later runs are harder
    best: 0,             // farthest step ever reached (1..9)
    fragments: 0,        // how many fragments of the page are out of the ink (order: PAGE_ORDER)
    relics: [],          // relics held at least once
    truths: [],          // weapons whose truth is understood
    weapons: ['epee'],   // weapons held at least once
    last: null,          // the former body: { step, weapon, relics, depth }
    heard: { strength: 0, dexterity: 0, breath: 0 }, // how far into each of the three stories the player has been told
    hints: {},           // hints already given: { move: true... }
    settings: { sound: true, vibration: true },
  };
}

const int = (v, d = 0) => (Number.isFinite(v) && v >= 0 ? Math.floor(v) : d);
const ids = (a, all) => (Array.isArray(a) ? [...new Set(a.filter((x) => typeof x === 'string' && Object.hasOwn(all, x)))] : []);

// Accepts anything (older version, half-written, edited by hand) and gives back something the game can trust.
export function cleanMeta(raw) {
  const m = freshMeta();
  if (!raw || typeof raw !== 'object') return m;
  for (const k of ['runs', 'deaths', 'kills', 'victories', 'depth', 'best']) m[k] = int(raw[k]);
  m.best = Math.min(m.best, 9); m.fragments = Math.min(int(raw.fragments), PAGE_ORDER.length);
  m.relics = ids(raw.relics, RELICS); m.truths = ids(raw.truths, WEAPONS); m.weapons = ids(raw.weapons, WEAPONS);
  if (!m.weapons.includes('epee')) m.weapons.unshift('epee');
  const l = raw.last;
  if (l && typeof l === 'object' && int(l.step) >= 1 && int(l.step) <= 9 && Object.hasOwn(WEAPONS, l.weapon)) m.last = { step: int(l.step), weapon: l.weapon, relics: ids(l.relics, RELICS), depth: int(l.depth) };
  if (raw.heard && typeof raw.heard === 'object') for (const k of Object.keys(m.heard)) m.heard[k] = int(raw.heard[k]);
  if (raw.hints && typeof raw.hints === 'object') for (const k of HINT_KEYS) if (raw.hints[k] === true) m.hints[k] = true;
  if (raw.settings && typeof raw.settings === 'object') for (const k of ['sound', 'vibration']) if (typeof raw.settings[k] === 'boolean') m.settings[k] = raw.settings[k];
  return m;
}

export const isFirstRun = (m) => m.runs === 0 && m.deaths === 0;
export const startRun = (m) => ({ ...m, runs: m.runs + 1 });

// Fragments of the page already readable: indexes in PAGE, in the order they came out.
export const uncovered = (m) => PAGE_ORDER.slice(0, m.fragments);
export const nextFragment = (m) => (m.fragments < PAGE_ORDER.length ? PAGE_ORDER[m.fragments] : null);

// run: { step, weapon, relics, kills }. Returns { meta, fresh }: fresh = index in PAGE of the fragment this death uncovers, or null.
export function recordDeath(m, { step = 1, weapon = 'epee', relics = [], kills = 0 } = {}) {
  const fresh = nextFragment(m);
  return {
    fresh,
    meta: {
      ...m, deaths: m.deaths + 1, kills: m.kills + int(kills), best: Math.max(m.best, int(step)), fragments: fresh === null ? m.fragments : m.fragments + 1,
      last: { step: int(step, 1), weapon: Object.hasOwn(WEAPONS, weapon) ? weapon : 'epee', relics: ids(relics, RELICS), depth: m.depth },
    },
  };
}
// The end of a run. looked: the player looked into the pupil, the next descent goes deeper.
export function recordVictory(m, { looked = false, kills = 0 } = {}) {
  return { ...m, victories: m.victories + 1, kills: m.kills + int(kills), best: 9, depth: looked ? m.depth + 1 : m.depth, last: null };
}
export const reachStep = (m, step) => (step > m.best ? { ...m, best: Math.min(9, int(step)) } : m);
// The former body was put down (or what it carried was taken).
export const forgetLast = (m) => (m.last ? { ...m, last: null } : m);

const add = (m, k, id, all) => (!Object.hasOwn(all, id) || m[k].includes(id) ? m : { ...m, [k]: [...m[k], id] });
export const knowRelic = (m, id) => add(m, 'relics', id, RELICS);
export const knowWeapon = (m, id) => add(m, 'weapons', id, WEAPONS);
export const knowTruth = (m, id) => add(knowWeapon(m, id), 'truths', id, WEAPONS);
export const knownIds = (m) => new Set([...m.relics, ...m.truths]); // for ui.loot: their effect or truth can be shown
export const hear = (m, path) => ({ ...m, heard: { ...m.heard, [path]: m.heard[path] + 1 } });
export const hintDone = (m, key) => (m.hints[key] ? m : { ...m, hints: { ...m.hints, [key]: true } });
export const setSetting = (m, key, value) => ({ ...m, settings: { ...m.settings, [key]: !!value } });

// ---------------------------------------------------------------- storage
function box() { try { return globalThis.localStorage ?? null; } catch { return null; } }
export function loadMeta(store = box()) { try { return cleanMeta(JSON.parse(store.getItem(KEY))); } catch { return freshMeta(); } }
export function saveMeta(m, store = box()) { try { store.setItem(KEY, JSON.stringify(m)); return true; } catch { return false; } }
export function wipeMeta(store = box()) { try { store.removeItem(KEY); return true; } catch { return false; } }
