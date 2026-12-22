import { loadChar, loadWeapons } from '../anim/assets.js';
import { ENEMIES } from '../data/enemies.js';

// Brings things when they are about to be needed: first the forest, the hero and one villager, the rest while one walks.
export class Loader {
  constructor(stage, audio, base = 'assets/') {
    this.stage = stage; this.audio = audio; this.base = base; this.chars = {}; this.weapons = null; this.waiting = new Map(); this.done = new Set();
  }

  // What the first place needs. onProgress(0..1)
  async first(onProgress = () => {}) {
    const parts = [0, 0, 0, 0], w = [0.6, 0.05, 0.2, 0.15], tell = () => onProgress(parts.reduce((s, p, i) => s + p * w[i], 0));
    const mark = (i) => (v) => { parts[i] = 1; tell(); return v; };
    await Promise.all([
      this.stage.load(this.base, (p) => { parts[0] = typeof p === 'number' ? p : 0; tell(); }).then(mark(0)),
      this.arms().then(mark(1)), this.char('hero').then(mark(2)), this.char('frais').then(mark(3)),
    ]);
  }

  async arms() {
    const w = await loadWeapons(this.base + 'weapons/');
    w.material = this.stage.rigidMaterial({ map: w.map });
    this.weapons = w; this.upload([w.map]);
    return w;
  }

  char(id) {
    let p = this.waiting.get(id);
    if (!p) {
      p = loadChar(this.base + 'chars/', id).then((a) => { this.chars[id] = a; this.upload(Object.values(a.maps)); return a; });
      this.waiting.set(id, p); p.catch(() => this.waiting.delete(id));        // it did not come: the next one who asks tries again
    }
    return p;
  }
  // Textures go to the graphics card now, not in the middle of a fight.
  upload(list) { const r = this.stage.renderer; if (r?.initTexture) for (const t of list) if (t) { try { r.initTexture(t); } catch { /* later then */ } } }

  // null when everybody of this place is here, otherwise a promise.
  need(build, extra = []) {
    const ids = new Set(extra); for (const s of build.spawns) ids.add(ENEMIES[s.type].char);
    const miss = [...ids].filter((id) => !this.chars[id]), jobs = miss.map((id) => this.char(id));
    if (!this.done.has(build.biome) && build.biome !== 'foret') jobs.push(this.biome(build.biome));
    const art = this.stage.kit?.need?.(build); if (art) jobs.push(art);        // a wall or mud in the first forest: only what this place shows
    return jobs.length ? Promise.all(jobs) : null;
  }
  biome(id) { const p = Promise.resolve(this.stage.prepare?.(id)).then(() => this.done.add(id)); return p; }

  // Called on entering a place: what comes next arrives while one walks.
  ahead(step) {
    const later = (ms, f) => setTimeout(() => f().catch?.((e) => console.warn(e)), ms), once = (k, f, ms = 900) => { if (!this.done.has(k)) { this.done.add(k); later(ms, f); } };
    if (step >= 1) { once('f1', () => this.char('frais_f'), 100); once('a1', () => this.char('ancien')); once('b1', () => this.biome('foret'), 1800); once('m1', () => this.audio.prepare?.('music_combat') ?? Promise.resolve(), 300); }
    if (step >= 2) { once('b2', () => this.biome('ruines')); once('s2', () => this.audio.prepare?.('amb_ruins') ?? Promise.resolve(), 2500); }
    if (step >= 4) once('a4', () => this.char('abomination'));
    if (step >= 6) { once('b6', () => this.biome('cour')); once('a6', () => this.char('noble'), 2500); once('s6', () => this.audio.prepare?.('amb_crypt') ?? Promise.resolve(), 4000); }
    if (step >= 8) once('s8', () => this.audio.prepare?.('music_boss') ?? Promise.resolve(), 300);
  }
}
