// The four things node does not have: a picture, a sound, screens and fingers. Everything else is the real game.
import fs from 'node:fs';
import { Matrix4, Vector3 } from 'three';
import { Input } from '../src/core/input.js';

const nop = () => {};

// Counts what it is asked to draw and calls back like the real one, so that a wrong name or a wrong argument breaks a test.
export class SilentStage {
  constructor() {
    const n = this.n = {}, note = (k) => { n[k] = (n[k] || 0) + 1; }, num = (k, ...a) => { note(k); for (const v of a) if (!Number.isFinite(v)) throw new Error(`${k}: not a number`); };
    this.scene = { children: new Set(), add(o) { this.children.add(o); o.parent = this; }, remove(o) { this.children.delete(o); o.parent = null; } };
    this.casters = new Set(); this.souls = []; this.voids = []; this.flames = new Set(); this.beats = []; this.time = 0;
    this.cam = { target: new Vector3(), zoom: 1, kick: (x, z, a) => num('kick', x, z, a), shake: (a, d) => num('shake', a, d), cut: () => note('cut') };
    this.lights = { gaze: { pos: new Vector3(0, 1.5, 0), radius: 7, intensity: 1 }, fires: [], dark: 0, fog: 1, exposure: 1 };
    const out = () => new Vector3();
    this.fx = {
      blood: (p, d, a) => num('blood', p.x, p.y, p.z, d.x, d.z, a), spurt: (getP, getDir, dur) => { num('spurt', dur); this.beats.push({ getP, getDir, dur, a: out(), b: out() }); },
      gibs: (p, d, k) => num('gibs', p.x, d.x, k), sparks: (p) => num('sparks', p.x, p.y), dust: (p, r, k) => num('dust', p.x, p.z, r, k), chips: (p, d, k) => num('chips', p.x, d.x, k), lure: (key, p, k) => num('lure', p.x, p.z, k), glint: (p, s) => num('glint', p.x, p.y, p.z, s),
      eyes: (k, l, r, i, f) => num('eyes', l.x, r.x, i, typeof f === 'number' ? f : 0), trail: (k, a, b, s) => num('trail', a.x, b.x, s), cleave: (p, d, f) => num('cleave', p.x, d.x, f.x), wave: (p, r, d) => num('wave', p.x, r, d), embers: (p, k) => num('embers', p.x, k), ambient: nop,
      flame: (p, size) => { num('flame', p.x, p.y, p.z, size); const f = { x: p.x, y: p.y, z: p.z, power: 1, target: 1, remove: () => { this.flames.delete(f); } }; this.flames.add(f); return f; },
      soul: (p, to, k, done) => { num('soul', p.x, p.y, p.z, k); this.souls.push({ t: 0, k, i: 0, to, done }); }, void: (t, { dur = 1, onDone } = {}) => { note('void'); this.voids.push({ t: 0, dur, onDone }); },
    };
    this.decals = { splat: (x, z, s) => num('splat', x, z, s), pool: (x, z, r, d) => num('pool', x, z, r, d), drag: (a, b, c, d) => num('drag', a, b, c, d), foot: (x, z) => num('foot', x, z), walk: (who, x, z, y) => num('walk', x, z, y), wet: () => 0, clear: () => note('clear') };
    this.post = { night: 0, desat: 0, dying: 0, flash: () => note('flash'), hit: (a) => num('hurt', a) };
    this.eye = { visible: false, open: (x, z, s) => { num('eye', x, z, s); this.eye.visible = true; }, look: (x, z) => num('look', x, z), close: () => { this.eye.visible = false; } };
    this.gaze = { fear: 0, set: (v) => num('life', v), wound: nop, stretch: nop, feed: nop, setWhite: (k) => { this.gaze.white = k; }, follow: (o) => { this.gaze.owner = o; }, die: () => note('dies'), revive: () => note('revives') };
  }
  async load(base, p) { p?.(1); return this; }
  async prepare() {}
  build(zone) { this.zone = zone; this.flames.clear(); this.beats.length = 0; }
  addCaster(o) { this.casters.add(o); } removeCaster(o) { this.casters.delete(o); }
  // What was stood somewhere, and who took a light with them: both can be looked for afterwards.
  sprite(id, x, z, o = {}) { const s = { id, x, z, y: 0, s: 1, alpha: 1, visible: true, ...o, remove: () => { s.gone = true; } }; (this.stood ||= []).push(s); return s; }
  pale(x, y, z, { radius = 4, intensity = 1 } = {}) { const l = { pos: new Vector3(x, y, z), radius, intensity, lit: 1, remove: () => { l.gone = true; } }; if (!Number.isFinite(x + y + z + radius + intensity)) throw new Error('pale: not a number'); (this.pales ||= []).push(l); return l; }
  left(x, z, { radius = 1 } = {}) { const l = { x, z, radius, lit: 0, most: 0, remove: () => { l.gone = true; } }; if (!Number.isFinite(x + z + radius)) throw new Error('left: not a number'); (this.lefts ||= []).push(l); return l; }
  // Lit and blackened while one plays: a fire, and what it leaves on the ground.
  fire({ x, z, y = 0, radius = 4, intensity = 1 }) { if (!Number.isFinite(x + y + z + radius + intensity)) throw new Error('fire: not a number'); const l = { x, y, z, radius, intensity, lit: 1, index: 0, remove: () => { l.gone = true; } }; (this.fired ||= []).push(l); return l; }
  stain(id, x, z, { size = 1, alpha = 1 } = {}) { if (!Number.isFinite(x + z + size + alpha)) throw new Error('stain: not a number'); const s = { id, x, z, alpha, dims: (k) => { if (!Number.isFinite(k)) throw new Error('stain: not a number'); s.alpha = k; }, remove: () => { s.gone = true; } }; (this.stains ||= []).push(s); return s; }
  resize() {}
  // Seen from the south, the hero in the middle, 36 dots to a metre.
  toScreen(p) { const t = this.cam.target; return { x: 224 + (p.x - t.x) * 36 * this.cam.zoom, y: 450 + (p.z - t.z) * 36 * this.cam.zoom - (p.y || 0) * 40 }; }
  render(dt, time, real) {
    if (!(dt >= 0) || !(real >= 0) || !Number.isFinite(this.cam.target.x + this.cam.target.z)) throw new Error('bad picture');
    for (const s of this.souls) { s.t += dt; while (s.i < s.k && s.t > 0.55 + s.i * 0.06) { s.to?.({ x: 0, y: 0, z: 0 }); s.done?.(s.i++); } }
    if (this.souls.length) this.souls = this.souls.filter((s) => s.i < s.k);
    for (const v of this.voids) if ((v.t += dt) >= v.dur && !v.over) { v.over = true; v.onDone?.(); }
    for (const b of this.beats) { b.dur -= dt; const p = b.getP(b.a) || b.a, d = b.getDir(b.b) || b.b; if (!Number.isFinite(p.x + p.y + p.z + d.x + d.y + d.z)) throw new Error('spurt: not a number'); }
    if (this.beats.length) this.beats = this.beats.filter((b) => b.dur > 0);
  }
}

export class SilentAudio {
  constructor() { this.n = {}; this.on = true; this.loops = new Set(); }
  async unlock() { return true; } async load() {} async prepare() {}
  // made: a yes or a no, everything else is a number
  stuff(k, { made = false, ...o } = {}) { if (typeof made !== 'boolean') throw new Error('stuff ' + k + ': made is a yes or a no'); this.play('stuff ' + k, o); }
  sings(k, o) { this.play('sings ' + k, o); const s = { over: false, x: o.x, z: o.z, at(x, z) { if (!Number.isFinite(x + z)) throw new Error('song: not a number'); s.x = x; s.z = z; }, stop() { s.over = true; } }; (this.songs ||= []).push(s); return s; }
  play(k, o) { this.n[k] = (this.n[k] || 0) + 1; if (o) for (const v of Object.values(o)) if (!Number.isFinite(v)) throw new Error('sound ' + k + ': not a number'); }
  loop(k) { this.loops.add(k); } stop(k) { this.loops.delete(k); } music(m) { this.m = m; } duck() {} hush() {} muffle(v) { if (!Number.isFinite(v)) throw new Error('muffle'); } eye() { return 4.62; }
}

// Answers at once. `choose`, `look` and `end` change its mind.
export class SilentUI {
  constructor() { this.log = []; this.pause = false; this.settings = { sound: true, vibration: true }; }
  progress() {} whisper(t) { if (t) this.log.push(t); } announce(name, line) { this.log.push(`names:${name}/${line}`); } hint(k) { if (k) this.log.push('hint:' + k); }
  points(at) { if (at) { const p = at(); if (!Number.isFinite(p.x + p.y)) throw new Error('points nowhere'); } this.pointed = !!at; this.log.push(at ? 'points' : 'points:no'); }
  graces() { this.log.push('graces'); return true; }
  async title(o) { this.log.push('title' + (o?.open ? ':open' : '')); }
  // `telling`: how long it lasts.
  // Of those who sleep there, the one everybody begins with.
  async sleepers(some) { return { id: (some.find((w) => w.id === 'vagabond') || some[0]).id }; }
  async tale(again) { this.log.push(again ? 'tale:next' : 'tale'); await this.telling; }
  async dawn(where) { this.log.push('dawn:' + where); await this.dawning; return !!this.comes; }
  // Takes all he is shown, one after the other, as long as there is room. `choose(t)`: false, he throws it away; null, he leaves it where it is. `leaves`: how many he does not want.
  async take({ items, from, to, finds, keep, leave }) {
    if (!items.length) throw new Error('empty hands'); this.log.push('take:' + items.map((t) => t.id)); if (!Number.isFinite(from().x + to().y)) throw new Error('take: nowhere');
    for (const t of items.slice(0, items.length - (this.leaves || 0))) { const yes = this.choose ? this.choose(t) : true; if (yes === false) leave(t); else if (yes !== null && finds(t)) keep(t); }
  }
  // Sees what he has carried piece by piece become one thing.
  async joins({ of, whole, makes, asks, place = makes && 'asked' }) { if (makes && of.length > 1) { this.log.push(`brews:${asks ? 'asked' : 'sure'}`); await null; if (!asks || this.brews !== false) makes(); return; } if (!whole?.id || !place || of.length < 2) throw new Error('nothing to join'); this.log.push(`joins:${of.map((t) => t.id).sort()}:${whole.id}:${place}`); await null; }
  // Kneels down in front of whoever sells. `deal`: what is done there with his page.
  async trade(o) { this.log.push('trade'); for (const w of o.wares) if (!(w.cost > 0) || !w.t.id) throw new Error('sold for nothing'); await this.deal?.(o); }
  // What he sees when he comes in: nothing is asked.
  // The painting of something there is only one of. `finds`: what he answers, 'take' or 'leave'; null, he has not seen it to the end.
  async unveils(o) { this.log.push(`unveils:${o.art}`); if (!o.t?.id) throw new Error('a painting of nothing'); return this.finds === undefined ? 'take' : this.finds; }
  // No room for it. `gives(list)`: what goes, null: nothing does.
  async lets({ t, list, title }) { this.log.push(`lets:${t.id}`); if (!list.length || !title) throw new Error('nothing to let go of'); return this.gives ? this.gives(list) : list[0]; }
  async vision(o) { this.log.push(`vision:${o.art}`); if (o.boss) this.log.push(`called:${o.boss}`); return null; }
  // Kneels at the shore of a breach. `dips`: what he puts in it, 'hand' if there is something in it for her, else his cape; null, nothing.
  async dip(o) { this.log.push('dip'); this.dipped = o; if (!o.hand && !o.cape) throw new Error('nothing to put in it'); for (const q of [o.hand, o.cape]) if (q && !(q.line && q.does)) throw new Error('a choice without its words'); const w = this.dips === undefined ? (o.hand ? 'hand' : 'cape') : typeof this.dips === 'function' ? await this.dips(o) : this.dips; if (w && !o[w]) throw new Error('that was not there to choose'); return w; }
  // Stops in front of somebody. `answers`: what she answers, 'yes', 'no', or null when she goes on without a word; a voice is heard to its end.
  async meet(o) {
    this.log.push('meet:' + o.art); this.met = o; if (!o.art) throw new Error('nothing to look at'); if (o.talk ? !o.talk.length || o.talk.some((q) => !q.says) : !(o.line && o.ways.length && o.ways.every((w) => w.how && w.text && o.ends[w.how]))) throw new Error('somebody without his words');
    const how = this.answers === undefined ? (o.talk ? 'heard' : 'yes') : typeof this.answers === 'function' ? await this.answers(o) : this.answers; if (!how || o.talk) return how; if (!o.ways.some((w) => w.how === how)) throw new Error('that was not there to choose'); const given = o.chosen(how) || how; if (!o.ends[given]) throw new Error('nothing says what happened'); await null; return given;
  }
  coins(n, at) { if (!(n > 0) || !Number.isFinite(at.x + at.y)) throw new Error('coins from nowhere'); this.log.push('coins:' + n); }
  async page() { this.log.push('page'); return this.look ?? true; }
  async leaf(id) { this.log.push('leaf:' + id); return null; }
  // `lets`: which of the three he knows he lets go of, false when he leaves this one.
  async pageResult(k, o) { this.log.push('page:' + k); this.told = o || null; return o?.known ? this.lets ?? false : null; }
  async ranks(day) { this.log.push('ranks'); this.ranked = day; }
  async death(o) { this.log.push('death'); this.last = o; if (this.stays) await this.stays; return this.leaves ?? 'again'; }
  buzz() {}
  async ending() { this.log.push('ending'); return this.end ?? 'look'; }
  // Chooses at once: `card` changes its mind.
  async cards() { const { who } = this, got = []; while (who.growth.owed) { const three = who.draw(); if (!three.length) break; const c = this.card ? this.card(three) : three[0]; if (!who.take(c.id)) throw new Error('not one of the three'); got.push(c.id); this.log.push(`card:${c.id}:${c.tier}`); } return got; }
  get powers() { return (this.thumb ||= { learn: (path, n = 0) => { if (!path) throw new Error('learnt nothing'); if (n) this.log.push(`rank:${path}:${n}`); }, touch: () => false }); }
  // Whoever looks at himself and leaves everything as it is.
  async pack() { this.log.push('pack'); await this.sort?.(this.who); }
}

// The real gestures, without a screen: the simulated hand draws, with a clock that goes on by one picture each time somebody asks.
export class QueueInput extends Input {
  constructor() { const c = { ms: 0 }; super(null, { ring: false, clock: () => c.ms }); this.time = c; }
  poll() { this.time.ms += 1000 / 60; return super.poll(); }
}
export const silentInput = () => new QueueInput();

export const memory = (meta) => { let saved = meta ? JSON.stringify(meta) : null; return { getItem: () => saved, setItem: (k, v) => { saved = v; }, removeItem: () => { saved = null; }, get json() { return saved ? JSON.parse(saved) : null; } }; };
export const reader = (dir) => (name) => fs.readFileSync(dir + name);
void Matrix4;
