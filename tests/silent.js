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
      gibs: (p, d, k) => num('gibs', p.x, d.x, k), sparks: (p) => num('sparks', p.x, p.y), dust: (p, r, k) => num('dust', p.x, p.z, r, k), chips: (p, d, k) => num('chips', p.x, d.x, k), glint: (p, s) => num('glint', p.x, p.y, p.z, s),
      eyes: (k, l, r, i, f) => num('eyes', l.x, r.x, i, typeof f === 'number' ? f : 0), trail: (k, a, b, s) => num('trail', a.x, b.x, s), wave: (p, r, d) => num('wave', p.x, r, d), embers: (p, k) => num('embers', p.x, k), ambient: nop,
      flame: (p, size) => { num('flame', p.x, p.y, p.z, size); const f = { x: p.x, y: p.y, z: p.z, power: 1, target: 1, remove: () => { this.flames.delete(f); } }; this.flames.add(f); return f; },
      soul: (p, to, k, done) => { num('soul', p.x, p.y, p.z, k); this.souls.push({ t: 0, k, i: 0, to, done }); }, void: (t, { dur = 1, onDone } = {}) => { note('void'); this.voids.push({ t: 0, dur, onDone }); },
    };
    this.decals = { splat: (x, z, s) => num('splat', x, z, s), pool: (x, z, r, d) => num('pool', x, z, r, d), drag: (a, b, c, d) => num('drag', a, b, c, d), foot: (x, z) => num('foot', x, z), walk: (who, x, z, y) => num('walk', x, z, y), wet: () => 0, clear: () => note('clear') };
    this.post = { eyelid: 0, desat: 0, dying: 0, flash: () => note('flash'), hit: (a) => num('hurt', a) };
    this.eye = { visible: false, open: (x, z, s) => { num('eye', x, z, s); this.eye.visible = true; }, look: (x, z) => num('look', x, z), close: () => { this.eye.visible = false; } };
    this.gaze = { fear: 0, set: (v) => num('life', v), wound: nop, stretch: nop, feed: nop, setWhite: (k) => { this.gaze.white = k; }, follow: (o) => { this.gaze.owner = o; }, die: () => note('dies'), revive: () => note('revives') };
  }
  async load(base, p) { p?.(1); return this; }
  async prepare() {}
  build(zone) { this.zone = zone; this.flames.clear(); this.beats.length = 0; }
  addCaster(o) { this.casters.add(o); } removeCaster(o) { this.casters.delete(o); }
  sprite(id, x, z) { return { id, x, z, y: 0, s: 1, alpha: 1, visible: true, remove: nop }; }
  resize() {} toScreen() { return { x: 0, y: 0 }; }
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
  play(k, o) { this.n[k] = (this.n[k] || 0) + 1; if (o) for (const v of Object.values(o)) if (!Number.isFinite(v)) throw new Error('sound ' + k + ': not a number'); }
  loop(k) { this.loops.add(k); } stop(k) { this.loops.delete(k); } music(m) { this.m = m; } duck() {} hush() {} muffle(v) { if (!Number.isFinite(v)) throw new Error('muffle'); } eye() { return 4.62; }
}

// Answers at once. `choose`, `look` and `end` change its mind.
export class SilentUI {
  constructor() { this.log = []; this.pause = false; this.settings = { sound: true, vibration: true }; }
  progress() {} whisper(t) { if (t) this.log.push(t); } hint(k) { if (k) this.log.push('hint:' + k); }
  async title(o) { this.log.push('title' + (o?.open ? ':open' : '')); }
  async loot({ items, fire }) { if (!items?.length) throw new Error('empty hands'); this.log.push((fire ? 'fire:' : 'loot:') + items.map((i) => i.id)); return this.choose ? this.choose(items) : items[0].id; }
  async page() { this.log.push('page'); return this.look ?? true; }
  async pageResult(k) { this.log.push('page:' + k); }
  async death(o) { this.log.push('death'); this.last = o; }
  async ending() { this.log.push('ending'); return this.end ?? 'look'; }
  notch({ path, n, line }) { if (!line || !(n > 0)) throw new Error('an empty notch'); this.log.push(`notch:${path}:${n}`); }
  async scar({ choices }) { if (!choices?.length) throw new Error('no scar'); this.log.push('scar:' + choices); return this.wound ? this.wound(choices) : choices[0]; }
  // Whoever looks at himself and leaves everything as it is.
  async tomb() { this.log.push('tomb'); await this.sort?.(this.who); this.who.done(); }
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
