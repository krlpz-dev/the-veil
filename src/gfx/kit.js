import { fetchImage, letGo, Sheet, noiseTexture, dataTexture, luminance } from './assets.js';
import { propRects, trim } from './sprites.js';
import { BIOMES } from '../data/biomes.js';

// Everything painted for the world, on the graphics card: what the first place shows first, the rest when a place asks for it.
const GROUNDS = ['grass', 'dirt', 'leaves', 'flags', 'cobbles', 'mud', 'ash', 'turf', 'rock', 'tombs', 'shingle', 'sand', 'silt', 'wrack', 'fish', 'slates'];
// Mean luminance (linear) every painting is brought to, so that no ground is lighter than the plan says.
const LEVEL = { grass: 0.112, dirt: 0.052, leaves: 0.075, flags: 0.078, cobbles: 0.078, mud: 0.048, ash: 0.074, turf: 0.088, rock: 0.066, tombs: 0.074, shingle: 0.06, sand: 0.082, silt: 0.05, wrack: 0.042, fish: 0.086, slates: 0.05, wall: 0.082, walltop: 0.105, cliff: 0.07, daub: 0.08, colombage: 0.066, suie: 0.05, basalt: 0.066, niches: 0.08, cave: 0.074, hedge: 0.03, hedgetop: 0.05 };
// Contrast given back to the paintings that a phone would show flat (exponent - 1).
const PUNCH = { grass: 0.25, dirt: -0.2, leaves: 0.15, flags: 0.2, cobbles: 0, mud: 0.4, ash: 0.2, turf: 0.25, rock: 0.1, tombs: 0.15, shingle: 0.1, sand: 0.2, silt: 0.2, wrack: 0.25, fish: 0.1, slates: 0.2 };
// Tiles laid wider than they were painted: on a phone a blade of grass must stay a blade. Relief: how much the hollows darken a painting.
const WIDER = { grass: 1.4, dirt: 1.2, leaves: 1.25, flags: 1, cobbles: 1, mud: 1.2, ash: 1.1, turf: 1.2, rock: 1.1, tombs: 1, shingle: 1, sand: 1.4, silt: 1.5, wrack: 1.1, fish: 1, slates: 0.42 };
const RELIEF = { grass: 0.25, dirt: 0.75, leaves: 0.45, flags: 1, cobbles: 1, mud: 0.8, ash: 0.5, turf: 0.35, rock: 0.9, tombs: 1, shingle: 0.9, sand: 0.9, silt: 0.8, wrack: 0.5, fish: 0.7, slates: 1 };
// How much of the water of the strand each of them holds (src/gfx/ground.js, only where a land has a tide).
const SOAK = { sand: 0.62, silt: 1, wrack: 0.12, fish: 0.62, shingle: 0.3 };
const STONES = ['wall', 'walltop', 'cliff', 'daub', 'basalt', 'niches', 'cave', 'hedge', 'hedgetop', 'colombage', 'suie'], USUAL = ['wall', 'walltop', 'cliff'], SIZE = 1024;     // a land may be built of something else (data/biomes.js): faces, tops, rock under the floor. SIZE: pixels of one tile; its relief is kept at half that: a phone shows 65 pixels per metre, a tile has 128
// The desktop version: the same paintings, larger (pc/tools, public/assets/env/hd). A sheet of things is twice as wide and still counts its places in the small one's pixels; a tile of ground or masonry is BIG.
const HD = new Set(typeof __HD__ === 'undefined' ? [] : __HD__), BIG = 1536, TILES = new Set([...GROUNDS.map((g) => 'ground_' + g), ...STONES]), scale = (name) => (HD.has(name) && !TILES.has(name) ? 2 : 1);
const large = async (im) => { if (im.width === BIG) return im; const b = await createImageBitmap(im, { resizeWidth: BIG, resizeHeight: BIG, resizeQuality: 'high' }); letGo(im); return b; };
const FIRST = ['grass', 'dirt', 'leaves'];                                 // what the first place always shows, the rest comes when asked for

export class Kit {
  constructor(renderer, base, packer) {
    this.renderer = renderer; this.base = base + 'env/'; this.packer = packer; this.sheets = [];
    this.noise = noiseTexture(256, 11);
    this.jobs = new Map(); this.here = new Set(); this.shown = []; this.props = {}; this.decals = {}; this.done = 0; this.total = 0; this.onProgress = null;
    this.groundMetres = 8; this.gain = {}; this.pages = {}; this.lands = {};
  }
  async image(name) {
    this.total++;
    const im = await this.fetch(name, 3);
    this.done++;
    if (this.onProgress) this.onProgress(this.done / this.total);
    return im;
  }
  // A phone loses its network now and then: a few tries, further and further apart.
  async fetch(name, tries) {
    for (let n = 1; ; n++) {
      try { const im = await fetchImage(this.base + (HD.has(name) ? 'hd/' : '') + name + '.webp'); return TILES.has(name) ? await large(im) : im; } catch (e) { if (n >= tries) { console.warn('[gfx] missing', name, e.message); return null; } }
      await new Promise((r) => setTimeout(r, 300 * n));
    }
  }
  async load() {
    let env = {};
    try { const r = await fetch(this.base + 'env.json'); env = await r.json(); } catch { console.warn('[gfx] no env.json yet'); }
    this.env = env;
    const metres = (g, k, d) => (env[g] && env[g][k] && env[g][k].metres) || d;
    this.groundMetres = (metres('ground', 'grass', 8) + metres('ground', 'flags', 8)) / 2;     // one scale for all, or their joints would show
    const props = this.sheet('prop', 'props'), decals = this.sheet('decal', 'decals');
    await Promise.all([props, decals, ...FIRST.map((g) => this.ground(g))]);
    for (const [id, l] of Object.entries(env.lands || {})) for (const [k, r] of Object.entries(propRects({ ppm: env.ppm, props: l.props }, l.w, l.h, 'props'))) (this.lands[id] ||= {})[k] = this.props[k] = Object.assign(r, { page: id });
    return this;
  }
  // Several lands may show the same thing, each from its own picture: this is the one that is being walked through.
  enters(id) { Object.assign(this.props, this.lands[id]); }
  async sheet(kind, file) {
    const [c, n] = await Promise.all([this.image(file), this.image(file + '_n')]), W = c ? c.width / scale(file) : 1, H = c ? c.height / scale(file) : 1, rects = c ? propRects(this.env, W, H, kind + 's') : {};
    if (c && kind === 'prop') await trim(c, rects, W, H);                            // while the picture is still in our hands
    for (const [k, im, name, alpha] of [['C', c, file, true], ['N', n, file + '_n', false]]) {
      if (!im) { this[kind + k] = dataTexture(new Uint8Array(alpha ? [0, 0, 0, 0] : [128, 128, 128, 0]), 1, 1); continue; }
      const s = this.own(new Sheet(this.renderer, this.packer, im.width, im.height, { alpha, srgb: alpha, pack: alpha, repeat: false })); this[kind + k] = s.texture;
      await s.put(im); this.shown.push({ name, put: (v) => s.put(v) });
    }
    this[kind + 'Texel'] = [1 / W, 1 / H];
    this[kind + 's'] = rects;
  }
  // What only one land shows has a picture of its own.
  land(id) {
    const l = this.env.lands?.[id]; if (!l) return null;
    return this.once('land ' + id, async () => {
      const [c, n] = await Promise.all([this.image(id), this.image(id + '_n')]); if (!c || !n) return [false];
      const W = c.width / scale(id), H = c.height / scale(id); await trim(c, this.lands[id], W, H);
      const page = { texel: [1 / W, 1 / H] };
      for (const [k, im, name, alpha] of [['C', c, id, true], ['N', n, id + '_n', false]]) {
        const s = this.own(new Sheet(this.renderer, this.packer, im.width, im.height, { alpha, srgb: alpha, pack: alpha, repeat: false })); page[k] = s.texture;
        await s.put(im); this.shown.push({ name, put: (v) => s.put(v) });
      }
      this.pages[id] = page; return [true];
    });
  }
  // The water under a land that has some: { texture, deep } once it is here.
  water(id) {
    const { sea } = BIOMES[id] || BIOMES.foret; if (!sea) return null;
    return this.once('sea', async () => { const im = await this.image('sea'); if (!im) return [false]; const s = this.own(new Sheet(this.renderer, this.packer, im.width, im.height, { srgb: true, aniso: 2 })); this.waves = s.texture; await s.put(im); this.shown.push({ name: 'sea', put: (v) => s.put(v) }); return [true]; });
  }
  // The black birds that hang in the air there (tools/birds.py, src/gfx/fx/flock.js).
  birds(id) {
    if (!BIOMES[id]?.birds) return null;
    return this.once('birds', async () => { const im = await this.image('birds'); if (!im) return [false]; const s = this.own(new Sheet(this.renderer, this.packer, im.width, im.height, { srgb: true, repeat: false, aniso: 1 })); this.flock = s.texture; await s.put(im); this.shown.push({ name: 'birds', put: (v) => s.put(v) }); return [true]; });
  }
  // The masses of the smoke that the wind drives across it (tools/smoke_sheet.py, src/gfx/fx/drift.js).
  smoke(id) {
    if (!BIOMES[id]?.smoke) return null;
    return this.once('soot', async () => { const im = await this.image('soot'); if (!im) return [false]; const s = this.own(new Sheet(this.renderer, this.packer, im.width, im.height, { srgb: false, repeat: false, aniso: 1 })); await s.put(im); this.soot = s.texture; this.shown.push({ name: 'soot', put: (v) => s.put(v) }); return [true]; });
  }
  sea(id) { const { sea } = BIOMES[id] || BIOMES.foret; return sea && this.here.has('sea') ? { texture: this.waves, deep: sea } : null; }
  own(s) { this.sheets.push(s); return s; }
  // The arrays exist from the start, layers fill when their pictures arrive.
  stack(key, size, layers, srgb) {
    if (!this[key]) this[key] = this.own(new Sheet(this.renderer, this.packer, size, size, { layers, srgb, pack: srgb }));
    return this[key];
  }
  async layer(key, i, name, srgb, layers) {
    const im = await this.image(name);
    if (!im) return false;
    if (srgb) { const n = name.replace('ground_', ''); this.gain[n] = Math.min(2.6, Math.max(0.5, LEVEL[n] / luminance(im))); }
    const s = this.stack(key, srgb ? BIG : SIZE, layers, srgb);
    await s.put(im, i); this.shown.push({ name, put: (v) => s.put(v, i) });
    return true;
  }
  once(name, load) {
    if (!this.jobs.has(name)) this.jobs.set(name, load().then((all) => { if (all.includes(false)) this.jobs.delete(name); else { this.here.add(name); if (this.onArrival) this.onArrival(name); } }));
    return this.jobs.get(name);
  }
  // Faces, tops, rock: what the walls of a land are made of.
  built(id) { return (BIOMES[id] || BIOMES.foret).stones || USUAL; }
  stone(n) { const i = STONES.indexOf(n), all = STONES.length; return this.once(n, () => Promise.all([this.layer('stoneC', i, n, true, all), this.layer('stoneN', i, n + '_n', false, all)])); }
  stones(id) { return Promise.all(this.built(id).map((n) => this.stone(n))); }
  ground(g) { const i = GROUNDS.indexOf(g), all = GROUNDS.length; return this.once(g, () => Promise.all([this.layer('groundC', i, 'ground_' + g, true, all), this.layer('groundN', i, 'ground_' + g + '_n', false, all)])); }
  // Everything a biome can show. Safe to call twice.
  biome(id) { return Promise.all([...(BIOMES[id] || BIOMES.foret).ground.map((g) => this.ground(g)), this.stones(id), this.land(id), this.water(id), this.birds(id), this.smoke(id)]); }
  // What one place shows and is not here yet: a promise, or null when nothing is missing.
  need(zone) {
    const d = zone.splat && zone.splat.data, used = (k) => { if (!d) return true; for (let i = k; i < d.length; i += 4) if (d[i] > 8) return true; return false; };
    const jobs = this.grounds(zone.biome, zone).filter((g, k) => !this.here.has(g) && used(k)).map((g) => this.ground(g));
    if (!this.walled(zone.biome) && ((zone.walls || []).length || (zone.arches || []).length || (zone.floor && zone.floor.abyss) || zone.relief)) jobs.push(this.stones(zone.biome));
    const land = zone.pictures || zone.biome; if (this.env.lands?.[land] && !this.pages[land]) jobs.push(this.land(land));       // pictures: a place that has a sheet of its own
    if (BIOMES[zone.biome]?.sea && !this.here.has('sea')) jobs.push(this.water(zone.biome));
    if (zone.hanging?.length && !this.here.has('birds')) jobs.push(this.birds(zone.biome));
    if (BIOMES[zone.biome]?.smoke && !this.here.has('soot')) jobs.push(this.smoke(zone.biome));
    return jobs.length ? Promise.all(jobs) : null;
  }
  // The four layers of the splat map. A place can lay something else in the last one (zone.floor.last).
  grounds(id, zone) { const all = (BIOMES[id] || BIOMES.foret).ground, last = zone?.floor?.last; return last ? [...all.slice(0, 3), last] : all; }
  // Fills the uniforms of the ground for one biome.
  layersOf(id, { uLayer, uGain, uLevel, uPunch, uTurn, uScale, uRelief, uWorn, uLush, uWet }, zone) {
    const g = this.grounds(id, zone).map((n) => (this.here.has(n) ? n : 'dirt'));    // earth stands in for what is still on its way
    const { soft } = BIOMES[id] || BIOMES.foret, wild = soft ? 1 : 0.7;          // weeds between stones stay under the light of the stones
    const dim = (n) => (n === 'grass' || n === 'leaves' ? wild : 1);
    uLayer.value.set(...g.map((n) => GROUNDS.indexOf(n))); uGain.value.set(...g.map((n) => (this.gain[n] || 1) * dim(n)));
    uLevel.value.set(...g.map((n) => 1 / (LEVEL[n] * dim(n)))); uPunch.value.set(...g.map((n) => PUNCH[n]));
    uScale.value.set(...g.map((n) => 1 / (WIDER[n] * this.groundMetres))); uRelief.value.set(...g.map((n) => RELIEF[n])); uWet.value.set(...g.map((n) => SOAK[n] || 0));
    uWorn.value.set(...g.map((n) => (soft && n === 'dirt' ? 0.55 : 0)));
    uLush.value.set(...g.map((n) => (n === 'turf' || n === 'grass' ? 1 : 0)));                             // what the wind lays down
    uTurn.value.set(...g.map((n) => (n === 'cobbles' || n === 'flags' ? 1 : 0)));                       // only paving follows the walls
  }
  walled(id) { return this.built(id).every((n) => this.here.has(n)); }
  // What goes up beside the way: the first ground of the land and the one of its paths, and its rock (src/gfx/crag.js). True when all three are here.
  raised(id, { uTurf, uPath, uRock, uTouch }) {
    const { ground: [top, trod] } = BIOMES[id] || BIOMES.foret, rock = this.built(id)[2], g = (n, u) => u.value.set(GROUNDS.indexOf(n), this.gain[n] || 1, 1 / (WIDER[n] * this.groundMetres), 1 / LEVEL[n]);
    g(top, uTurf); g(trod, uPath); uTouch.value.set(PUNCH[top], RELIEF[top], PUNCH[trod], RELIEF[trod]); uRock.value.set(STONES.indexOf(rock), this.gain[rock] || 1, 1 / (this.env.walls?.[rock]?.metres || 7), 0);
    return [top, trod, rock].every((n) => this.here.has(n));
  }
  // The same for the walls: which pictures, how light, and the metres that each of them covers.
  stoneOf(id, { uStoneLayer, uStoneGain }) { const b = this.built(id); uStoneLayer.value.set(...b.map((n) => STONES.indexOf(n))); uStoneGain.value.set(...b.map((n) => this.gain[n] || 1)); }
  stoneScale(id) { const [wall, top, cliff] = this.built(id).map((n) => this.env.walls?.[n]?.metres || 4); return { wall, top, cliff }; }
  // Placeholders for what could not be loaded, so that nothing is ever null in a shader.
  fill() {
    for (const [k, n, s] of [['groundC', GROUNDS.length, true], ['groundN', GROUNDS.length, false], ['stoneC', STONES.length, true], ['stoneN', STONES.length, false]]) this.stack(k, s ? BIG : SIZE, n, s);
  }
  // After a lost context: the pictures were let go, the browser still has the files.
  restore() {
    for (const s of this.sheets) s.make();
    return Promise.all(this.shown.map(async (s) => { const im = await this.fetch(s.name, 6); if (im) s.put(im); }));
  }
}
