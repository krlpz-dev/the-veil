import { BEASTS, beastAsset } from '../actors/beast.js';
import FINE from '../data/harness.json' with { type: 'json' };
import { forged, loadChar, loadGear, loadWeapons, stout } from '../anim/assets.js';
import { maws } from '../anim/maw.js';
import { SHAPES, shaped } from '../anim/grow.js';
import { airOf } from '../data/biomes.js';
import { ENEMIES } from '../data/enemies.js';
import { FOLK, ironOf } from '../data/wear.js';
import { comers } from './crowded.js';
import { decode, glbPictures } from '../gfx/assets.js';
import { coarse } from '../gfx/shadows.js';
import { segmentsAt } from '../gfx/materials.js';
import { Wardrobe, readGarment, whole } from '../gfx/wardrobe.js';
import { visage } from '../anim/visage.js';
import { small } from '../gfx/small.js';

const geared = (s) => !!(s.wears || ironOf(s.look).length || ENEMIES[s.type].wears || ENEMIES[s.type].weapons?.includes('doree')), breath = () => new Promise((ok) => setTimeout(ok));                       // between two heavy things the picture moves

// Brings things when they are about to be needed: first the forest, the hero and one villager, the rest while one walks.
export class Loader {
  constructor(stage, audio, base = 'assets/') {
    this.stage = stage; this.audio = audio; this.base = base; this.chars = {}; this.weapons = null; this.waiting = new Map(); this.done = new Set();
    this.wardrobe = new Wardrobe(stage, base); this.wardrobe.model = () => this.char('hero').then((a) => a.arms); stage.again?.push(() => this.wardrobe.restore());
  }

  // What the first place needs. onProgress(0..1)
  async first(onProgress = () => {}) {
    const parts = [0, 0, 0, 0, 0], w = [0.55, 0.05, 0.15, 0.15, 0.1], tell = () => onProgress(parts.reduce((s, p, i) => s + p * w[i], 0));
    const mark = (i) => (v) => { parts[i] = 1; tell(); return v; };
    await Promise.all([
      this.stage.load(this.base, (p) => { parts[0] = typeof p === 'number' ? p : 0; tell(); }).then(mark(0)),
      this.arms().then(mark(1)), this.char('hero').then(mark(2)), this.char('frais').then(mark(3)),
      Promise.all(['body', 'shirt', 'rags'].map((f) => this.wardrobe.file(f))).then(mark(4)),
    ]);
  }

  async arms() {
    const w = await loadWeapons(this.base + 'weapons/'), m = {};
    for (const f in w.maps) m[f] = this.stage.rigidMaterial({ map: (w.maps[f] = await this.paint(w.maps[f], f, `weapons/${f}.glb`)) });
    w.sheets = m; w.material = (id) => m[w.sheet[id]] || m.weapons; w.small = { shape: small, material: this.stage.rigidMaterial({ vertexColors: true, shine: 0.3 }) };
    this.weapons = w;
    return w;
  }

  char(id) {
    let p = this.waiting.get(id);
    if (!p) {
      p = BEASTS[id] ? (id === 'dog' ? this.dog() : this.hide(id)).then((a) => (this.chars[id] = beastAsset(id, a))) : loadChar(this.base + 'chars/', id, (k) => this.char(k)).then(async (a) => {
        if (Object.hasOwn(a, 'maps')) { await this.dress(id, a); if (a.geometry) { await breath(); coarse(a.geometry); await breath(); segmentsAt(a.geometry); } }      // who borrows a body borrows its skin, which is there already
        this.chars[id] = a; return a;
      });
      this.waiting.set(id, p); p.catch(() => this.waiting.delete(id));        // it did not come: the next one who asks tries again
    }
    return p;
  }
  // Textures go to the graphics card now, not in the middle of a fight. A body is 115 pixels high on a phone: its skin has 350 texels per metre
  // where 65 are shown, so the two largest levels of its relief are never read. They are not kept, nor is any decoded picture.
  async dress(id, a) {
    const file = `chars/${id}.glb`, { map, normalMap, ormMap } = a.maps, relief = id === 'abomination' ? 0 : 1;
    const [m, n, o] = await Promise.all([this.paint(map, 'color', file), this.paint(normalMap, 'normal', file, { srgb: false, pack: false, drop: relief }), this.paint(ormMap, 'orm', file, { srgb: false, pack: false, drop: 1 })]);
    a.maps = { map: m, normalMap: n, ormMap: o };
  }
  async paint(t, name, file, o = {}) {
    const st = this.stage; if (!t?.image || !st.painting) return t;                                       // silent stages have no pictures
    const url = this.base + file, all = (from) => { if (!from.has(url)) from.set(url, glbPictures(url)); return from.get(url); };
    return st.painting(t.image, { ...o, aniso: 1 }, async (from) => (await all(from))[name]);
  }

  // An animal: its skin, cut limb by limb, and its three pages.
  async hide(id) {
    const r = await fetch(`${this.base}${id}.glb`); if (!r.ok) throw new Error(`${r.status} ${id}`); const { meshes, pages } = readGarment(await r.arrayBuffer()), geometry = whole(meshes[id]), maps = {}; await breath(); coarse(geometry); segmentsAt(geometry);
    for (const [k, as, o] of [['map', 'color', {}], ['normalMap', 'normal', { srgb: false, pack: false }], ['ormMap', 'orm', { srgb: false, pack: false }]]) maps[k] = await this.paint({ image: await decode(pages[as]) }, as, `${id}.glb`, o);
    return { geometry, maps };
  }
  // The dog. He comes the first time somebody meets him.
  dog() { return (this.hound ||= this.hide('dog').then((a) => (this.hound.here = a)).catch((e) => { this.hound = null; throw e; })); }

  // Shields, helmets, gold: what only a few of them have on. The same.
  gear(names = []) {
    if (names.some((n) => FINE[n])) return Promise.all([this.fine(), names.some((n) => !FINE[n]) && this.gear()]);
    return (this.forge ||= (async () => {
      const w = this.weapons, { meshes: { doree, ...meshes }, map } = await loadGear(this.base + 'weapons/'), material = this.stage.rigidMaterial({ map: await this.paint(map, 'gear', 'weapons/gear.glb') });
      Object.assign(meshes, maws(), { visage: visage() }); w.meshes.doree = stout(doree); w.sheet.doree = 'gear'; w.sheets.gear = material; return (w.gear = { meshes, material });
    })().catch((e) => { this.forge = null; throw e; }));
  }

  // What was made to be looked at. Heavier than the rest, and only he can have it on: it comes when he finds it.
  fine() {
    return (this.master ||= (async () => {
      const { meshes, map } = await loadGear(this.base + 'weapons/', 'fine'), material = this.stage.rigidMaterial({ map: await this.paint(map, 'fine', 'weapons/fine.glb') }); return (this.weapons.fine = { meshes, material });
    })().catch((e) => { this.master = null; throw e; }));
  }

  // null when everybody of this place is here, otherwise a promise.
  need(build, extra = []) {
    const jobs = this.cast(build.spawns, extra), late = comers(build), w = this.wardrobe; if (late.length) { jobs.push(...this.cast(late.map(({ look, ...s }) => s))); for (const { look } of late) if (look && !w.ready(look)) jobs.push(w.need(look)); }
    if (!this.done.has(build.biome) && build.biome !== 'foret') jobs.push(this.biome(build.biome));
    if (build.marks?.meet?.key === 'chien_garde' && !this.hound?.here) jobs.push(this.dog().catch((e) => console.warn(e)));
    const art = this.stage.kit?.need?.(build); if (art) jobs.push(art);        // a wall or mud in the first forest: only what this place shows
    return jobs.length ? Promise.all(jobs) : null;
  }
  // Bodies, and what those who still have their clothes on are wearing.
  cast(spawns, extra = []) {
    const ids = new Set(extra); for (const s of spawns) { const { char, shape } = ENEMIES[s.type], moves = SHAPES[shape]?.moves; ids.add(char); if (moves) ids.add(moves); }
    const jobs = [...ids].filter((id) => !this.chars[id]).map((id) => this.char(id)); if (this.weapons && !this.weapons.gear && spawns.some(geared)) jobs.push(this.gear().catch((e) => console.warn(e)));
    const worn = spawns.flatMap((s) => ironOf(s.look)); if (this.weapons && !forged(this.weapons, worn)) jobs.push(this.gear(worn).catch((e) => console.warn(e)));
    for (const s of spawns) {
      const w = this.wardrobe, def = ENEMIES[s.type], how = def.shape || (s.void && def.far ? 'far' : s.twist || null), { char } = def, has = (g) => !!g?.userData.long?.[how];
      if (s.look) { if (!w.sewn(s.look) || (how && !has(w.cut(s.look)))) jobs.push(w.need(s.look).then(breath).then(() => w.cut(s.look)).then(() => how && this.stretch(char, s.look, how))); }
      else if (how && !has(this.chars[char]?.geometry)) jobs.push(this.char(char).then(() => this.stretch(char, null, how)));
    }
    return jobs;
  }
  // Somebody the void has taken hold of: the same clothes, on what he has become (SHAPES, src/anim/grow.js).
  async stretch(id, look, how) { await breath(); const own = await this.char(id), { moves } = SHAPES[how]; if (moves) await this.char(moves); const g = shaped(look ? this.wardrobe.dress(own, look) : own, how, this.chars).geometry; await breath(); coarse(g); segmentsAt(g);
  }
  // The same for somebody who arrives while one plays: null when they can come at once.
  bodies(spawns) { const jobs = this.cast(spawns); return jobs.length ? Promise.all(jobs) : null; }
  // Those who still have their clothes on: how they move, and everything they may be dressed with.
  folk() { return Promise.all([this.char('gueux'), ...Object.keys(FOLK).map((as) => this.wardrobe.need({ ...FOLK[as], flayed: true }))]); }
  biome(id) { const p = Promise.resolve(this.stage.prepare?.(id)).then(() => this.done.add(id)); return p; }

  // Called on entering a place: what comes next arrives while one walks. next: the places in front of him, this one first. level: how strong those who stand there may be.
  // worn: the clothes that somebody has on now, the others may go.
  ahead({ level, next, worn }) {
    if (worn) this.wardrobe.tidy(worn);
    const later = (ms, f) => setTimeout(() => f().catch?.((e) => console.warn(e)), ms), once = (k, f, ms = 900) => { if (!this.done.has(k)) { this.done.add(k); later(ms, f); } };
    const hear = (name) => this.audio.prepare?.(name) ?? Promise.resolve(), odd = next.some((n) => n.odd > 0);
    once('frais_f', () => this.char('frais_f'), 100); once('folk', () => this.folk(), 100); once('music', () => hear('music_combat'), 300); once('ancien', () => this.char('ancien'), odd ? 100 : 2200);
    for (const n of next.slice(1)) { once('land ' + n.biome, () => this.biome(n.biome), n.biome === 'foret' ? 3200 : 900); once('air ' + airOf(n), () => this.audio.fetches?.(airOf(n), 'far_' + n.biome) ?? Promise.resolve(), 2500); }
    if (level >= 2) once('gear', () => this.gear(), 1600);
    if (level >= 2) once('fine', () => this.fine(), 3000);
    if (next.some((n) => n.meet === 'chien_garde')) once('dog', () => this.dog(), 600);
    if (level >= 2 && next.some((n) => n.biome === 'foret')) { once('wolf', () => this.char('wolf'), 2600); once('boar', () => this.char('boar'), 3400); }
    if (level >= 2 && next.some((n) => n.biome === 'village')) once('stray', () => this.char('dog'), 2600);
    if (level >= 4 || (level >= 2 && odd)) once('abomination', () => this.char('abomination'));
    if (next.some((n) => n.kind === 'boss')) { once('noble', () => this.char('noble'), 1500); once('last', () => hear('music_boss'), 4000); }
  }
}
