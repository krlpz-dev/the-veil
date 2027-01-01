import { hash, makeRng } from '../core/rng.js';
import { clamp, smooth } from '../core/mathx.js';
import { kneels, rises, shows } from './reach.js';
import { thing } from './things.js';
import { LAKE, longAgo } from '../data/seldom.js';
import { ENCOUNTERS } from '../data/texts.js';

// The lake of the White Lady (src/world/lac.js, src/gfx/lake.js). It is on no plan: now and then the next place of the forest is not the one that was meant to be there, and the way comes out on black water instead.
// She stands on it, far away, and one sees her once as she is: a painting. After that nothing asks anything of him: the way goes on, round the water. Whoever goes down to the shore can put his hand in it. Hers comes. Whoever leaves his hand there lets her come to him, and she holds out a dagger over the water.
// When there are several of them they all see her with the first who does, and she comes to one: whoever has his hand in the water. While she does nobody else is asked, and there is one dagger. If he is not there any more she goes back to where she stood.
// sure: a tester asks for it (?lake=1).   by: the seat of whoever she is going to, when it is not him
const SEEN = 12.6, NEAR = 1.25, AWAY = 2.4;                                       // metres: from where one sees her; from where he goes down on his knee; how far he has to go before he is asked again
const WALKS = 1.9, LATE = 4, SLOW = 5, COMES = 3.6, GOES = 2.4, SINKS = 0.35, REACH = 1.15;      // metres a second; seconds he has to get there; that a slow network has; she needs to come to him, and to go; how far down she goes; metres between them in the end
const GLOW = { radius: 5.5, intensity: 0.85, color: [0.72, 0.95, 1.05] }, MENDS = 0.25;             // her light; what she gives back of what is lost for good
const ALONE = ['trader', 'meet', 'sign', 'precedent', 'knight', 'foe', 'watcher', 'locked'];         // whoever has something to do there keeps his place

export const PAINTED = ['dame_eau', 'dame_reflet'];                                // how she looks, from one lake to the next

export class Lake {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.sure = null; this.at = null; this.due = false; }
  reset(seed) { this.leaves(); const r = makeRng(hash(seed, 733)); this.due = r.chance(LAKE) && longAgo(this.ctx.meta || {}, 'place.lac'); this.skips = r.int(0, 2); this.art = r.pick(PAINTED); }
  dispose() { this.leaves(); }
  leaves() { this.light?.remove?.(); this.light = this.at = null; this.state = 'none'; this.by = null; this.mine = false; if (this.her) this.her.k = 0; this.her = null; }
  node(n) { const q = { ...n }; for (const k of ALONE) delete q[k]; return { ...q, id: n.id.replace('*', '') + '*', biome: 'foret', kind: 'silence', scene: 'lac', rare: 'lac', odd: 0, budget: 0 }; }
  // What is behind the place he leaves. It takes the place of a wood where nothing was going to happen that cannot happen elsewhere, never of the first one he could have met it in, and never while something is after him.
  after(next, chased = false) {
    if (!this.due || this.at || chased || !next || next.biome !== 'foret' || !/^(solitude|silence|meute|embuscade)$/.test(next.kind) || ALONE.some((k) => next[k])) return next;
    const all = this.run.plan?.steps.flat() || []; if (all.some((q) => q.rare)) return next;                    // one place like that in a life
    if (this.skips-- > 0) return next; this.due = false; for (const q of all) delete q.meet; return this.node(next);                    // nobody else is beside the way in that life
  }

  enter(build) {
    this.leaves(); if (build.marks?.meet) this.due = false; const at = build.marks?.lake; if (!at) return; const { stage, ui } = this.ctx, { lady } = at; this.at = at; this.due = false; for (const q of this.run.plan?.steps.flat() || []) delete q.meet; this.state = 'far'; this.t = 0; this.drip = 0;
    this.her = stage.lake?.lady || {}; Object.assign(this.her, { x: lady.x, z: lady.z, k: 1, sinks: 0 }); this.light = stage.pale?.(lady.x, 1.1, lady.z + 0.5, GLOW) || null; this.here = false;
    Promise.all([this.art, 'lac', 'dame_dague'].map((a) => ui.brings?.(a))).then(() => { if (this.at === at) this.here = true; }, () => {});
  }
  // The others: 'comes', she goes to somebody; 'goes', it is over. at: where she was.
  tell(w, seat) { const { net } = this.ctx, { x, z } = this.her; if (net?.busy) net.say('lake', { w, x: +x.toFixed(2), z: +z.toFixed(2) }, seat); }
  told({ w, x, z }, a) {
    if (!this.at || this.state === 'gone') return; const { at } = this;
    if (w === 'comes') { this.by = a.seat; if (x !== undefined) { this.her.x = x; this.her.z = z; } this.goes({ x: at.x, z: at.z - REACH }, COMES); } else { this.by = null; this.state = 'gone'; this.goes({ x, z: z - (w === 'given' ? 1.6 : 0) }, GOES, true); }
  }
  gone(seat) { if (!this.at || this.by !== seat) return; this.by = null; this.goes({ ...this.at.lady }, COMES); }
  welcomes(seat) { if (!this.at) return; if (this.mine) this.tell('comes', seat); else if (this.state === 'gone' && this.ctx.net.leads) this.tell('goes', seat); }
  still() { const { hero } = this.ctx; return hero.alive && hero.phase === 'free'; }

  update(dt) {
    const { at, run, her } = this; if (!at) return; run.eyeAt = 1e9; const { hero, ui, stage } = this.ctx; this.moves(dt);
    if (this.light) { this.light.pos?.set?.(her.x, 1.1, her.z + 0.5); this.light.lit = her.k; } if (this.state === 'gone' || !run.playing || ui.busy || run.co.busy || !this.still()) return; run.views.here = true;                       // no other painting comes here
    const far = Math.hypot(at.x - hero.x, at.z - hero.z);
    if (this.state === 'far' && hero.z - at.lady.z < SEEN) { this.state = 'there'; run.script(this.shows()); return; }
    if (this.state === 'asked' && far > AWAY) this.state = 'there'; if (this.state === 'there' && far < NEAR && this.by === null && run.marks.reaches('lac')) { this.state = 'asked'; run.script(this.asks()); }
    if ((this.drip -= dt) < 0) { this.drip = 3 + Math.random() * 4; if (her.k > 0.5) stage.lake?.falls(her.x, her.z + 0.05, 0.22); }
  }
  // She does not walk: she is nearer.
  moves(dt) {
    const q = this.way; if (!q) return; q.t = Math.min(1, q.t + dt / q.dur); const k = smooth(q.t), { her } = this; her.x = q.from.x + (q.to.x - q.from.x) * k; her.z = q.from.z + (q.to.z - q.from.z) * k;
    if (q.ends) { her.k = 1 - clamp(q.t * 1.25 - 0.1); her.sinks = SINKS * q.t * q.t; } if ((q.ring -= dt) < 0 && q.t < 0.9) { q.ring = 0.9; this.ctx.stage.lake?.falls(her.x, her.z + 0.05, 0.22); } if (q.t >= 1) { if (q.ends) her.k = 0; this.way = null; }
  }
  goes(to, dur, ends = false) { this.way = { from: { x: this.her.x, z: this.her.z }, to, dur, ends, t: 0, ring: 0 }; }

  // He stops as soon as he sees her.
  *shows() {
    const { run, at } = this, { hero, ui, audio, bus } = this.ctx, from = run.g.time, since = () => run.g.time - from, L = at.lady; run.hold(); run.look(L.x, L.z + 1.2, 0.72, 1.06); hero.gaze = Math.atan2(L.x - hero.x, L.z - hero.z); audio.play('whisper', { gain: 0.14, rate: 0.6 });
    yield 1.5; yield () => this.here || since() > SLOW; if (this.still()) { bus.emit('deed', { of: 'dame' }); yield* shows(run, 'vision', { art: [this.art], pace: 'look' }, () => this.still(), ['lake']); }
    hero.gaze = null; run.look(null); run.release();
  }
  // At the edge of the water.
  *asks() {
    const { run, at } = this, { marks } = run, ends = (w) => { this.mine = false; marks.empties('lac'); this.tell(w); }, { hero, ui, audio, bus, stage } = this.ctx, from = run.g.time, late = () => run.g.time - from > LATE, T = ENCOUNTERS.dame_eau; run.hold(); run.look((at.x + this.her.x) / 2, at.z - 1.6, 0.85, 1.25);
    hero.auto = { x: at.x, z: at.z, speed: WALKS }; yield () => !this.still() || late() || Math.hypot(at.x - hero.x, at.z - hero.z) < 0.14; hero.auto = null; if (!this.still() || !marks.has('lac')) { marks.lets('lac'); run.release(); return; }
    hero.gaze = Math.PI; yield 0.35; kneels(hero); yield 0.7; let how = null;
    const page = { art: 'lac', line: T.line, ways: [{ how: 'yes', text: T.yes }, { how: 'no', text: T.no }], ends: {}, next: { yes: { line: T.hers, ways: [{ how: 'stays', text: T.stays }, { how: 'pulls', text: T.pulls }], ends: { pulls: T.left } } } };
    if (this.still()) how = yield* shows(run, 'meet', page, () => this.still()); const back = () => { rises(hero); hero.gaze = null; run.look(null); run.release(); };
    if (how !== 'stays' && how !== 'pulls') { marks.lets('lac'); back(); return; }                    // the water has not been touched: he can come back
    bus.emit('deed', { of: 'met', id: 'dame_eau' }); this.state = 'gone'; stage.lake?.falls(at.x, at.z - 0.7, 1);
    if (how === 'pulls') { ends('goes'); this.goes({ ...at.lady }, GOES, true); audio.play('light_out', { gain: 0.2, rate: 1.3 }); yield 1.2; back(); return; }
    // She comes, and she holds it out over the water.
    this.mine = true; this.tell('comes'); run.look(at.x, at.z - 1.0, 0.9, 1.5); audio.play('whisper', { gain: 0.2, rate: 0.5 }); this.goes({ x: at.x, z: at.z - REACH }, COMES); yield () => !this.way || !this.still(); if (!this.still()) { ends('goes'); this.goes({ x: this.her.x, z: this.her.z }, GOES, true); run.release(); return; }
    yield 0.35; const t = thing('dame'), got = yield* shows(run, 'unveils', { art: 'dame_dague', t }, () => this.still());
    if (this.still()) { this.ctx.mind.mends(MENDS); const p = { x: at.x, z: at.z - 0.55, high: 0.75 }; if (got === 'leave') run.marks.left([t]); else if (got) yield* run.marks.grants(t, p); else yield* run.marks.offers([t], p); }
    ends('given'); this.goes({ x: this.her.x, z: this.her.z - 1.6 }, GOES, true); audio.play('light_out', { gain: 0.18, rate: 1.4 }); yield 1.1; back();
  }
}
