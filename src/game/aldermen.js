import { yawOf } from '../core/mathx.js';
import { hash, makeRng } from '../core/rng.js';
import * as TEXTS from '../data/texts.js';
import { wordsOf } from '../ui/stuff.js';
import { courtier } from '../data/wear.js';
import { Crowd } from './crowded.js';
import { Errand } from './errand.js';
import { offer } from './loot.js';
import { thing } from './things.js';

// The three aldermen of the town (src/data/quests.js: echevins). They had each a key to what was put aside. One was hanged over the square with his, one has shut himself in with his, and the third walks east in the street, with the others, and will not stop.
// All three keys and the door opens. With two of them it can be forced, and the whole street hears it. With fewer it does not give.
//   treasury   'open'
export const KEYS = ['cle_pendu', 'cle_maison', 'cle_marcheur'];
const COINS = 60, THREE = 3, CROWD = ['gueux', 'frais', 'veilleur', 'gueux', 'frais_f', 'gueux', 'frais'], SWINGS = 0.05, NECK = 2.5;       // what there is in it; how many things one can choose from; radians; metres from the ground to where the rope is made fast
const CHAIN = [[0.95, 0.62, 0.42], [0.5, 0.42, 0.62]];                                    // what is left of the colours of their gowns

export class Aldermen extends Errand {
  constructor(quests) { super(quests, 'aldermen'); this.crowd = new Crowd(this.run, 'treasury'); this.leaves(); this.off = this.ctx.bus.on('kill', (e) => { for (const o of this.men) if (e.target === o.e) this.falls(o); }); }
  dispose() { this.off(); this.leaves(); }
  leaves() { this.all = null; this.lifted = false; this.box?.remove?.(); this.box = null; this.hung?.remove?.(); this.hung = null; this.door?.remove?.(); this.door = null; this.men = []; this.crowd.clear(); this.at = null; this.t = 0; }
  reset() { this.leaves(); }

  enter(build) {
    this.leaves(); const { marks = {} } = build, { stage } = this.ctx; this.rng = makeRng(hash(build.seed ?? 1, 2027));
    if (marks.gallows) { const { x, z, flip } = marks.gallows; this.hung = stage.sprite?.('hung_c', x, z, { flip, y: NECK - 1.48 }) || null; this.put('hanged', { x, z: z + 0.55 }, { high: 1.3, reach: 1.1 }); }
    if (marks.council) { this.house = marks.council; this.put('council', marks.council, { high: 1.1, reach: 1.1 }); }
    if (marks.walker && this.leads) { const [x, z] = marks.walker[0], [a, b] = marks.walker[1]; this.has('cle_marcheur', this.gown({ x, z, yaw: yawOf(a - x, b - z), goes: marks.walker, trigger: 'near', pose: 'stand', group: 'walker' })); }
    if (marks.treasury) { this.at = marks.treasury; this.door = stage.sprite?.('door_treasury', this.at.x, this.at.dz, { s: 1.05, flip: false }) || null; this.put('treasury', this.at, { high: 1.2, reach: 1.15 }); }
  }
  // One of them, still in the gown of his office.
  gown(o) { const look = courtier(this.rng); return this.ctx.director.add({ type: 'gueux', weapon: 'troncon', ...o, look: { ...look, dyes: { ...look.dyes, top: this.rng.pick(CHAIN) } } }); }
  has(key, e) { this.men.push({ key, e }); }
  falls(o) { this.men = this.men.filter((q) => q !== o); this.run.marks.searched.add(o.e); Object.assign(this.put('key ' + o.key, { x: o.e.x, z: o.e.z }, { body: o.e.body, after: 0.9, high: 0.3 }), { key: o.key }); this.say({ s: 'key', k: o.key, x: o.e.x, z: o.e.z }); }

  *touched(m) {
    if (m.key) { m.done = true; this.begins(); this.say({ s: 'got', k: m.key }); yield* this.hands([thing(m.key)], m, () => this.got()); return; }
    if (m.who === 'hanged') yield* this.cuts(m); else if (m.who === 'council') yield* this.knocks(m); else if (m.who === 'pick') yield* this.picks(m); else yield* this.unlocks(m);
  }
  begins() { this.quests.begins('echevins'); }
  got() { if (KEYS.every((k) => this.ctx.things.has(k))) this.ctx.bus.emit('deed', { of: 'ville_keys' }); }
  *cuts(m) {
    const how = yield* this.asks(m, 'hanged', 'street', ['take', 'leave']); if (how !== 'take' || m.done) return; m.done = true; this.begins(); this.say({ s: 'cut' }); this.drops(); yield 0.6; yield* this.hands([thing(KEYS[0])], { ...m, high: 0.4 }, () => this.got());
  }
  drops() { const { audio, stage } = this.ctx, { hung } = this; if (!hung) return; this.hung = null; const { x, z } = hung; hung.remove(); stage.sprite?.('laid_a', x, z + 0.2, {}); audio.stuff?.('snap', { dur: 0.2, gain: 0.5, rate: 1.1 }); audio.play?.('body_fall', { gain: 0.8, rate: 0.8 }); stage.fx?.dust?.({ x, y: 0.05, z: z + 0.2 }, 0.5, 6); }
  *knocks(m) { const how = yield* this.asks(m, 'council', 'street', ['open', 'leave']); if (how !== 'open' || m.done) return; m.done = true; this.begins(); this.say({ s: 'comes' }); this.comes(); }
  // He comes out himself, and he does not know who it is.
  comes() {
    const { house: o } = this, { audio, hero, director } = this.ctx; audio.stuff?.('split', { dur: 0.6, gain: 0.8, rate: 0.7, x: o.dx - hero.x, z: o.dz - hero.z }); if (!this.leads) return;
    const e = this.gown({ x: o.x + o.side * 0.25, z: o.z - 0.05, yaw: yawOf(hero.x - o.x, hero.z - o.z), trigger: 'hunt', group: 'council' }); e.emerge?.(); director.cleared = false; this.has(KEYS[1], e);
  }

  // ---- what they had put aside -------------------------------------------------------------------------------------------
  *unlocks(m) {
    const { things, audio, bus } = this.ctx, mine = KEYS.filter((k) => things.has(k)), T = TEXTS.QUEST.treasury, how = yield* this.asks(m, 'treasury', 'street', mine.length === 3 ? ['open', 'leave'] : mine.length === 2 ? ['force', 'leave'] : ['leave'], { line: [T.none, T.one, T.two, T.line][mine.length] }); if (!how || how === 'leave' || m.done) return;
    m.done = true; for (const k of mine) things.lose(k); if (how === 'force') for (let i = 0; i < 3; i++) { audio.stuff?.('knock', { dur: 0.35, gain: 1, rate: 0.45 }); this.ctx.stage.cam?.shake?.(0.05, 0.2); yield 0.55; }
    this.opens(how === 'force'); this.say({ s: 'open', f: how === 'force' }); bus.emit('deed', { of: how === 'force' ? 'ville_forced' : 'ville_treasury' });
  }
  opens(forced) {
    const { at, door } = this, { stage, audio } = this.ctx; if (!at) return; this.door = null; this.fades = door; this.quests.facts.set('treasury', 'open'); audio.stuff?.('hinge', { dur: 1.2, gain: 0.8, rate: 0.45 }); stage.fx?.dust?.({ x: at.x, y: 0.1, z: at.z - 0.4 }, 0.8, 9);
    const p = { x: at.x, z: at.z - 0.62 }; this.box = stage.sprite?.('chest', p.x, p.z, { s: 1.25 }) || null; this.put('pick', at, { high: 0.6, reach: 1.15, after: 0.8 });
    if (forced && this.leads) { this.crowd.calls(CROWD, { wait: 2.2 }); this.run.lines.say(TEXTS.QUEST.treasury.heard, 3, 'low', 5); }
  }
  // There is room for one thing under his arm, and for all the coins.
  *picks(m) {
    const { stage, audio, ui } = this.ctx, l = (this.all ||= offer(this.run, THREE, { weapon: 0.5, least: 3 })); if (this.box && !this.lifted) { this.lifted = true; const { x, z } = this.box; this.box.remove?.(); this.box = stage.sprite?.('chest_open', x, z, { s: 1.25 }) || null; audio.stuff?.('lid', { dur: 0.6, gain: 0.6, rate: 0.9 }); ui.buzz?.(12); yield 0.6; }
    const ways = l.map((_, i) => 'pick' + i), how = yield* this.asks(m, 'treasure', 'things', [...ways, 'leave'], { texts: Object.fromEntries(l.map((t, i) => ['pick' + i, wordsOf(TEXTS, t).name])) }); if (!/^pick/.test(how || '') || m.done) return; m.done = true; this.say({ s: 'got', w: 'pick' });
    yield* this.run.marks.gives({ coins: COINS }, m); yield 0.8; yield* this.hands([l[+how.slice(4)]], { ...m, high: 0.7 });
  }
  update(dt) { if (!(dt > 0)) return; this.t += dt; this.crowd.update(dt); if (this.hung) this.hung.turn = SWINGS * Math.sin(this.t * 0.9); if (this.fades && (this.fades.alpha = Math.max(0, this.fades.alpha - dt * 1.4)) <= 0) { this.fades.remove?.(); this.fades = null; } }
  told({ s, k, x, z, f, w }) {
    const mark = (who) => this.run.marks.list.find((m) => m.by === this && m.who === who); if (s === 'cut') { const m = mark('hanged'); if (m) m.done = true; this.drops(); } else if (s === 'comes') { const m = mark('council'); if (m) m.done = true; this.comes(); } else if (s === 'key') { if (!mark('key ' + k)) Object.assign(this.put('key ' + k, { x, z }, { high: 0.3 }), { key: k }); } else if (s === 'got') { const m = mark(w || 'key ' + k); if (m) m.done = true; }
    else if (s === 'open') { const m = mark('treasury'); if (m) m.done = true; this.opens(f); }
  }
}
