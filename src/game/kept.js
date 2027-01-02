import { kindOf } from './things.js';

// A life that is not over, for whoever was playing with others and has been cut off from them, whatever the reason. Of a life lived alone nothing is kept (Karl). Two things are written down: how he came into the place where he is (the door), and how he is now.
//   gone        nobody is there any more. He comes back at the entrance of that place, as he came into it: what he took there lies there again, and those he put down stand there again. The light he has lost since stays lost
//   there       the others have not stopped. He is where he was, with what he had, and they tell him what has happened (src/net)
// Nothing is kept of whoever is dead.
//   HIS      what belongs to him alone        THEIRS   what the world was doing, which is the same for all those who play together
//   A part of the game that carries something from one place to the next says so here. Only what is plain is kept: numbers, words, lists, sets and maps of them.
export const VERSION = 1, EVERY = 3;                                            // seconds between two pages of it
const KEY = 'veil.life', LEFT = 0.35;                                           // how much light he comes back with, when he was lying on the ground and the others are still there
const HIS = {
  boons: ['guard', 'warm', 'luck', 'sewn', 'paid', 'covered', 'crossed', 'wake', 'roped', 'wrong', 'next', 'name'], views: ['shown', 'met', 'land', 'came', 'since'], threshold: ['been'], oaths: ['sworn'], graces: ['had', 'slain', 'rose', 'weight'], casket: ['found'], crown: ['owes', 'gives'], hound: ['with', 'seat'], ledge: ['seen', 'done'], lake: ['due', 'skips', 'art'],
  tally: ['walked', 'time', 'parries', 'unseen'], '': ['kills', 'looked', 'eyeDone', 'offered', 'curse'],
};
const THEIRS = {
  regard: ['value'], trader: ['met', 'gone', 'seen'], dealer: ['met', 'went'], pack: ['tame'], digger: ['far'], meets: ['mercy', 'keys'], strokes: ['on'], behind: ['asked', 'state', 'left', 'touched', 'gap', 'due'], rift: ['lack'], volley: ['known'], quests: ['facts'], 'quests.by.company': ['n', 'by', 'land', 'sort'],
  hunt: ['state', 'left', 'k', 'n', 'pack', 'near', 'gap', 'waited', 'told', 'shown', 'quiet', 'lost', 'mute'], 'hunt.habit': ['ways', 'n', 'known', 'seen'],
};
const BODY = { growth: ['who', 'n', 'part', 'trend', 'cards', 'level', 'xp', 'owed', 'dry', 'dolls', 'cuts', 'stig', 'lay', 'dead', 'clean', 'prayed'], relics: ['grace', 'spared', 'blows', 'more', 'marks'], mind: ['top', 'value', 'told'], wounds: ['list'], 'hero.manner': ['ways', 'n', 'loads', 'steps', 'parries', 'time'] };

// What can be written down of something. undefined: nothing.
export function plain(v) {
  if (v === null || typeof v === 'string' || typeof v === 'boolean') return v; if (typeof v === 'number') return Number.isFinite(v) ? v : undefined;
  if (v instanceof Set) return { $set: plain([...v]) }; if (v instanceof Map) return { $map: plain([...v]) }; if (Array.isArray(v)) return v.map((q) => plain(q) ?? null);
  if (typeof v !== 'object' || Object.getPrototypeOf(v) !== Object.prototype) return undefined; const o = {}; for (const k in v) { const q = plain(v[k]); if (q !== undefined) o[k] = q; } return o;
}
export function whole(v) {
  if (v === null || typeof v !== 'object') return v; if (Array.isArray(v)) return v.map(whole); if (v.$set) return new Set(whole(v.$set)); if (v.$map) return new Map(whole(v.$map)); const o = {}; for (const k in v) o[k] = whole(v[k]); return o;
}
const at = (root, path) => (path ? path.split('.').reduce((o, k) => o?.[k], root) : root);
const reads = (root, list) => { const r = {}; for (const path in list) { const o = at(root, path), q = (r[path] = {}); if (o) for (const k of list[path]) { const v = plain(o[k]); if (v !== undefined) q[k] = v; } } return r; };
const puts = (root, list, r = {}) => { for (const path in list) { const o = at(root, path); if (o && r[path]) for (const k of list[path]) if (r[path][k] !== undefined) o[k] = whole(r[path][k]); } };

export const theirs = (run) => reads(run, THEIRS);
export const setTheirs = (run, r) => puts(run, THEIRS, r);
export function his(run) {
  const { ctx } = run, { things, hero } = ctx;
  return { run: reads(run, HIS), body: reads(ctx, BODY), things: { at: plain(things.at), fresh: Object.keys(things.at).filter((p) => things.fresh.has(things.at[p])), coins: things.coins }, look: plain(hero.look) || null, light: hero.light };
}
export function setHis(run, r) {
  const { ctx } = run, { things, growth } = ctx; puts(run, HIS, r.run); puts(ctx, BODY, r.body);
  for (const p in things.at) { const t = r.things.at[p]; things.at[p] = t && kindOf(t.id) === t.kind ? whole(t) : null; }          // whatever is not in the game any more is gone
  things.fresh = new Set(r.things.fresh.map((p) => things.at[p]).filter(Boolean)); things.coins = r.things.coins; things.parts(); things.act(); growth.count();
}

// The life of whoever has come to the end of what is free, and has not bought the rest yet (shop.js): the one life lived alone that is kept. It waits at the entrance of the next place, as he would have come into it. next, followers: what was behind that way out (run.js, onward).
export function waiting(run, { next, followers }) {
  const me = his(run), door = { node: plain(next), followers: plain(next.rare ? [] : followers), theirs: theirs(run), his: me, first: false };
  return { v: VERSION, at: Date.now(), sill: true, seed: run.seed, salt: run.salt, asked: plain(run.asked), life: run.life, past: run.past, shared: false, own: false, party: null, door, now: { x: 0, z: 0, yaw: 0, light: me.light, his: me, own: null } };
}

// How he stands in the way now, for the next time this page is opened. null: there is nothing to come back to.
export function kept(run) {
  const { ctx, door } = run, { hero, net } = ctx, me = ctx.ui.party?.party || ctx.ui.party; if (!door || run.state !== 'place' || !run.shared || !me?.code) return null;
  const code = { code: me.code, seat: net ? net.seat : me.me, was: me.link?.id || null, epoch: net?.epoch || 0 };
  return { v: VERSION, at: Date.now(), seed: run.seed, salt: run.salt, asked: plain(run.asked), life: run.life, past: run.past, shared: true, own: !!run.shared.own, party: code, door, now: { x: +hero.x.toFixed(2), z: +hero.z.toFixed(2), yaw: hero.yaw, light: Math.max(0, hero.light), his: his(run), own: run.marks.own } };
}
export const lightOf = (k, together) => (together ? (k.now.light > 0 ? k.now.light : LEFT) : k.now.light > 0 ? Math.min(k.now.light, k.door.his.light) : LEFT);

// Where it is written. of: another name for it, when two pages of one phone play together (tests).
export class Shelf {
  constructor(of = '', store = globalThis.localStorage) { this.key = KEY + (of ? '.' + of : ''); this.store = store; }
  read() { try { const k = JSON.parse(this.store.getItem(this.key)); return k?.v === VERSION && this.fits(k) && k.door?.node?.biome && k.door.his && k.door.theirs && k.now ? k : null; } catch { return null; } }
  fits(k) { return !!k.party?.code; }
  write(k) { if (!k) return; try { this.store.setItem(this.key, JSON.stringify(k)); } catch { /* nothing is remembered */ } }
  clear() { try { this.store.removeItem(this.key); } catch { /* there was nothing */ } }
}
// Where the life that waits behind the knight is written. There is one, and only another that has come as far takes its place. It stays there until he has gone on from where it begins again, or has fallen there: whoever has just bought the game cannot lose it by a phone that goes dark.
export class Sill extends Shelf {
  constructor(store) { super('sill', store); }
  fits(k) { return k.sill === true; }
}
