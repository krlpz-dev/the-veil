import { hash, makeRng } from '../core/rng.js';
import { longAgo } from '../data/seldom.js';
import { TEN } from '../data/forged.js';
import { QUEST } from '../data/texts.js';
import { Crowd } from './crowded.js';
import { Errand } from './errand.js';
import { thing } from './things.js';

// The great forge, at the far end of that country (scene `geante`). It was lit before there was a kingdom, and its fire is not the one of the other hearths (src/game/firstfire.js).
// Somebody has broken a sword into four pieces, and the strongest of those who are still there have taken them away: in each place one of them has one or two. Those that are still missing are with the ones who stand before the forge, so nobody comes there for nothing.
// With the four of them it can be lit again. It takes its time, everybody hears it, and those who come are not the weakest. Then there is a blade in it, one of ten, and not the one of the last lives.
//   pieces    'begun'        forge   'lit' it is at work        'ready' the blade is in it        'done' somebody has it
export const PIECES = ['pommeau_brise', 'garde_brisee', 'lame_haute', 'lame_basse'];
const WORKS = 32, BEAT = 2.4, MANY = 5, FIRST = ['garde', 'fondeur', 'ancien', 'enchaine', 'garde', 'bouclier'], THEN = ['ancien', 'garde', 'seigneur', 'fondeur', 'ancien'], LAST = 'geant';       // seconds before it is done, and between two blows; how many there are where two of them have a piece; who comes, and who comes last
const PALE = [1, 0.74, 0.42], BED = 3.44;                                      // metres: how high the coals are, in front of the painting and as if behind the anvil
export class Giant extends Errand {
  constructor(quests) { super(quests, 'giant'); this.crowd = new Crowd(this.run, 'giant'); this.off = this.ctx.bus.on('kill', (e) => { const o = this.men.find((q) => q.e === e.target); if (o) this.falls(o); }); this.leaves(); }
  dispose() { this.off(); this.leaves(); }
  leaves() { for (const f of this.fires || []) f?.remove?.(); this.fires = []; this.light?.remove?.(); this.light = null; this.at = null; this.men = []; this.crowd.clear(); this.t = -1; this.beat = 0; this.said = false; }
  reset() { this.leaves(); }
  get missing() { const { things } = this.ctx; return PIECES.filter((id) => !things.has(id)); }

  enter(build) {
    this.leaves(); if (build.biome !== 'forges' || this.facts.get('forge')) return; const { marks = {} } = build, l = this.ctx.enemies.filter((e) => e.alive && !e.still && !e.def?.friend).sort((a, b) => b.maxHp - a.maxHp || a.x - b.x), left = makeRng(hash(build.seed ?? 1, 2063)).shuffle(this.missing);
    if (marks.giant) { this.at = marks.giant; this.put('giant', this.at.at, { high: 1.3, reach: 1.35 }); left.forEach((id, i) => { if (l.length) this.carries(l[i % l.length], id); }); if (!l.length) left.forEach((id, i) => this.lies(id, { x: this.at.at.x - 0.9 + 0.6 * i, z: this.at.at.z + 1.2 })); return; }
    left.slice(0, l.length >= MANY ? 2 : l.length ? 1 : 0).forEach((id, i) => this.carries(l[i], id));
  }
  carries(e, id) { const o = this.men.find((q) => q.e === e); if (o) o.ids.push(id); else this.men.push({ e, ids: [id] }); }
  falls(o) { this.men = this.men.filter((q) => q !== o); this.run.marks.searched.add(o.e); o.ids.forEach((id, i) => this.lies(id, { x: o.e.x + 0.35 * i, z: o.e.z }, o.e.body)); }
  lies(id, p, body) { Object.assign(this.put('piece ' + id, p, { high: 0.3, after: body ? 0.9 : 0, ...(body && { body }) }), { piece: id }); this.ctx.stage.fx?.glint?.({ x: p.x, y: 0.4, z: p.z }, 1, 'load'); }

  *touched(m) {
    if (m.piece) { if (m.done) return; m.done = true; const first = this.missing.length === 4; yield* this.hands([thing(m.piece)], m); this.quests.begins('forge'); if (first) this.run.lines.say(QUEST.giant.piece, 3.4, 'low', 5); if (!this.missing.length) { this.run.lines.say(QUEST.giant.four, 3.4, 'low', 5); this.ctx.bus.emit('deed', { of: 'forges_pieces' }); } return; }
    if (m.who === 'forged') { yield* this.blade(m); return; }
    const n = this.missing.length, T = QUEST.giant, how = yield* this.asks(m, 'giant', 'forge', n ? ['leave'] : ['light', 'leave'], { line: n === 4 ? T.line : n ? T.some : T.all }); if (how !== 'light' || this.missing.length || m.done) return;
    m.done = true; for (const id of PIECES) this.ctx.things.lose(id); this.quests.sets('forge', 'lit'); this.say({ s: 'lit' }); this.lights();
  }
  // Fire in its mouth, and somebody has heard it.
  lights() {
    const { stage, audio, director } = this.ctx, { mouth } = this.at; this.t = 0; this.beat = 1.2; const big = this.run.marks.list.find((m) => m.by === this && m.who === 'giant'); if (big) big.done = true; this.light = stage.pale?.(mouth.x, 1.3, mouth.z + 0.4, { radius: 9, intensity: 0, color: PALE }) || null;
    this.fires = [-0.62, -0.1, 0.42, 0.92, 1.36].map((k) => stage.fx?.flame?.({ x: mouth.x + k, y: BED, z: mouth.z + 0.9 }, 0.1, 'first') || null); audio.play?.('fire_ignite', { gain: 1, rate: 0.5 }); audio.stuff?.('breath', { dur: 2.4, gain: 1, rate: 0.35 }); stage.cam?.shake?.(0.1, 0.8); this.run.lines.say(QUEST.giant.lit, 3.2, 'low', 5);
    if (!this.leads) return; const place = this.run.node?.place ?? this.run.node?.step ?? 8, l = [...FIRST, ...(place > 9 ? THEN.slice(0, Math.min(THEN.length, Math.floor((place - 6) / 3))) : []), LAST]; director.cleared = false; this.crowd.calls(l, { gap: [2.4, 3.6], wait: 2.6, up: 3 });
  }
  update(dt) {
    if (!(dt > 0)) return; this.crowd.update(dt); if (this.t < 0 || !this.at) return; const { stage, audio, hero, director } = this.ctx, { mouth } = this.at; this.t += dt; const k = Math.min(1, this.t / WORKS), at = { x: mouth.x - hero.x, z: mouth.z - hero.z };
    if (this.light) this.light.intensity = (0.8 + 2.4 * k) * (0.92 + 0.08 * Math.sin(this.t * 9)); this.fires.forEach((f, i) => { if (f) f.size = (3.5 + 6.5 * k) * (i % 4 ? 1 : 0.7) * (0.85 + 0.15 * Math.sin(this.t * 5 + i * 2)); });
    if (k < 1 && (this.beat -= dt) <= 0) { this.beat = BEAT; audio.play?.('clang', { gain: 0.8, rate: 0.42, ...at }); audio.play?.('bell_far', { gain: 0.35, rate: 0.6, ...at }); stage.fx?.sparks?.({ x: mouth.x, y: 1, z: mouth.z + 0.2 }, { x: 0, y: 1.2, z: 1 }, 14); stage.cam?.shake?.(0.035, 0.2); }
    if (k < 1) { director.waits = true; return; } if (this.crowd.left || this.ready) return; this.ready = true; director.waits = false; this.quests.sets('forge', 'ready'); this.t = -1; for (const f of this.fires) if (f) f.size = 3; if (this.light) this.light.intensity = 1.4; this.put('forged', this.at.at, { high: 1.1, reach: 1.35 }); this.run.lines.say(QUEST.giant.ready, 3, 'low', 5); audio.play?.('bell_far', { gain: 0.7, rate: 0.8, ...at });
  }
  // One of the ten. Everybody who was there has his own.
  get which() { const { meta, things, build } = this.ctx, r = makeRng(hash(build.seed ?? 1, 2069)), all = r.shuffle(Object.keys(TEN).filter((id) => !things.has(id))), old = all.filter((id) => longAgo(meta, 'forged.' + id)); return old[0] || all[0]; }
  *blade(m) {
    if (m.done) return; const id = (this.id ||= this.which), how = yield* this.asks(m, 'forged', 'forge', ['take', 'leave']); if (how !== 'take' || m.done) return; m.done = true; this.id = null; this.run.keeps('forged.' + id); this.facts.set('forge', 'done'); this.ctx.audio.stuff?.('sigh', { dur: 1.6, gain: 0.8, rate: 1.2 }); this.ctx.bus.emit('deed', { of: 'forges_giant' }); this.ctx.bus.emit('deed', { of: 'forged_' + id });
    yield* this.hands([{ kind: 'weapon', id }], { ...m, high: 1.1 });
  }
  told({ s }) { if (s === 'lit' && this.at && this.t < 0) this.lights(); }
}
