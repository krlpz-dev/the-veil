import { WebGLRenderer, WebGLRenderTarget, Scene, Mesh, SkinnedMesh, BufferGeometry, BufferAttribute, Vector2, Vector3, Vector4, LinearFilter, NoColorSpace, RGBAFormat, UnsignedByteType } from 'three';
import { lightUniforms, MAX_FIRES } from './light.js';
import { Cam, SIN, COS } from './camera.js';
import { PolarMap, CastMap } from './shadows.js';
import { Kit } from './kit.js';
import { Packer } from './pack.js';
import { Sheet } from './assets.js';
import { watch } from './ledger.js';
import { Pace, LEVELS } from './pace.js';
import { Ground, Decals as FlatPaint, Abyss } from './ground.js';
import { Masonry } from './masonry.js';
import { Crag } from './crag.js';
import { Lake } from './lake.js';
import { Molten } from './molten.js';
import { Pen } from './pen.js';
import { Prints } from './fx/prints.js';
import { Sprites, HIDE_GLSL } from './sprites.js';
import { charMaterial, rigidMaterial, setNoise } from './materials.js';
import { makeZoneMap } from './zonemap.js';
import { makeFireMap } from './firemap.js';
import { BIOMES } from '../data/biomes.js';
import { PROPS } from '../data/props.js';
import { clamp, damp, smoothstep } from '../core/mathx.js';
import { Fx, Blood, Post, Eye, Gaze, BLOOD_GLSL, EYE_GLSL, flicker } from './fx/index.js';

const STAYS = 1.5;                                                              // seconds the opening round him stays wide after somebody has stood next to him
const ROWS = 24, REACH = 11;
const WELL = [0.115, 0.158, 0.195], NONE = [0, 0, 0], ALIKE = [1, 1];       // the night that comes in where a vault has fallen
const v = new Vector3(), NOWHERE = new Vector4(0, 0, 0, 0), GOLD = new Vector3(1.15, 0.8, 0.46);

export class Stage {
  constructor(canvas, { width = 540, adaptive = true, level = 0, debug = false, pack = false } = {}) {
    this.canvas = canvas;
    const r = this.renderer = new WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    r.setPixelRatio(1); r.autoClear = false; r.info.autoReset = false; r.debug.checkShaderErrors = debug;
    r.setClearColor(0x000000, 1);
    this.ledger = watch(r.getContext()); this.packer = new Packer(r, pack); this.again = [];                 // again: what others have to bring back after a lost context
    this.scene = new Scene(); this.scene.matrixWorldAutoUpdate = false;
    this.cam = new Cam(); this.camera = this.cam.camera;
    this.paper = width; this.adaptive = adaptive; this.pace = new Pace(adaptive ? level : 0); this.plan = LEVELS[this.pace.level]; this.quality = width * this.plan.width;
    this.css = { w: canvas.clientWidth || 432, h: canvas.clientHeight || 936, dpr: 1 };
    this.target = new WebGLRenderTarget(4, 4, { format: RGBAFormat, type: UnsignedByteType, colorSpace: NoColorSpace, depthBuffer: true, stencilBuffer: false, generateMipmaps: false, minFilter: LinearFilter, magFilter: LinearFilter });
    this.lights = { gaze: null, fires: [], dark: 0, shut: 0, fog: 1, exposure: 1 };
    this.slots = new Array(MAX_FIRES).fill(null);
    this.hideUniforms = { uHide: { value: new Vector4() }, uShow: { value: [new Vector4(), new Vector4()] }, uHideZ: { value: new Vector3() } };
    this.hide = true; this.opening = 1.25;          // painted things open in front of the hero (metres), wider when he is not alone
    this.shown = null; this.seen = [{ who: null, k: 0 }, { who: null, k: 0 }];      // shown: up to two {x, z} who are about to strike, given by the game
    this.polar = new PolarMap(1024, 1); this.polarFire = new PolarMap(512, ROWS); this.cast = new CastMap();
    lightUniforms.uPolar.value = this.polar.texture; lightUniforms.uPolarFire.value = this.polarFire.texture;
    this.occluders = [];
    this.still = null; this.lag = 0;                // still: a silence that has been laid over the place (game/works.js), { x, z, r, k, over }: everything that goes by itself stops
    this.gale = null;                               // a gust, laid on the grass by whoever makes it blow (game/wind.js): { x, z, far, k }
    this.zone = null; this.kit = null; this.map = null; this.time = 0; this.frame = 0; this.count = { calls: 0, tris: 0 };
    this.mood = null; this.glow = this.near = 1; this.lean = { x: 0, z: 0 };
    // Effects. Their chunks are compiled into the ground, the walls and the sprites.
    this.decals = new Blood(this); this.eye = new Eye(this); this.gaze = new Gaze(this);
    this.lights.gaze = this.gaze.light || { pos: new Vector3(0, 2.7, 0), aim: new Vector2(), radius: 6.5, intensity: 1, color: new Vector3(0.5, 0.96, 0.62) };
    this.chunks = { blood: BLOOD_GLSL, eye: EYE_GLSL, hide: HIDE_GLSL, shared: Object.assign({}, this.decals.uniforms, this.eye.uniforms) };
    this.ground = new Ground(this); this.abyss = new Abyss(); this.masonry = new Masonry(this); this.crag = new Crag(this); this.lake = new Lake(this); this.molten = new Molten(); this.prints = new Prints(); this.sprites = new Sprites(this); this.paint = new FlatPaint(this);
    this.scene.add(this.ground.mesh, this.abyss.mesh, this.masonry.mesh, this.masonry.cliffs, this.crag.mesh, this.crag.fall, this.lake.mesh, this.lake.her, this.molten.mesh, this.paint.mesh, this.prints.mesh, ...this.sprites.books.map((b) => b.live.mesh));
    this.post = new Post(this); this.fx = new Fx(this); this.cast.extras.push(this.fx.crows.shade(this.cast.uMapW), this.fx.ribbons.shade(this.cast.uMapW));
    canvas.addEventListener('webglcontextlost', () => this.ledger.reset());
    canvas.addEventListener('webglcontextrestored', () => { this.restored = true; });
    this.resize(this.css.w, this.css.h, 1);
  }

  async load(base = 'assets/', onProgress) {
    const kit = new Kit(this.renderer, base, this.packer);
    kit.onProgress = onProgress;
    await kit.load();
    kit.onProgress = null; kit.fill();
    this.kit = kit;
    setNoise(kit.noise); this.abyss.uniforms.uNoise.value = kit.noise;
    // Pictures that come after their place has been drawn.
    kit.onArrival = () => { if (this.zone) { kit.layersOf(this.zone.biome, this.ground.uniforms); this.masonry.dress(kit); this.crag.dress(kit); this.sprites.dress(kit); this.abyss.dress(kit, this.zone.biome, this.zone.snow); } };
    if (this.zone) this.build(this.zone);
    return this;
  }
  // Brings the pictures of a biome, or (given a zone) only those that this place shows. Resolves at once when they are here.
  prepare(what) { return Promise.resolve(this.kit && (typeof what === 'string' ? this.kit.biome(what) : this.kit.need(what))); }

  // A picture of somebody else (bodies, weapons), kept as small as the eye allows. img is let go. again(): brings it back after a lost context.
  async painting(img, o, again) { const s = new Sheet(this.renderer, this.packer, img.width, img.height, o); await s.put(img); this.again.push(async (from) => { s.make(); await s.put(await again(from)); }); return s.texture; }


  // ---- a new place
  build(zone) {
    this.zone = zone;
    if (!this.kit) return;
    const kit = this.kit;
    kit.enters(zone.pictures || zone.biome); kit.need(zone);
    lightUniforms.uLeft.value.w = 0; this.lights.shut = 0; clearTimeout(this.rest); const again = () => { kit.biome(zone.biome); kit.need(zone)?.then(() => { if (this.zone === zone) this.rest = setTimeout(again, 8000); }); }; this.rest = setTimeout(again, 4000);      // the rest of the biome, while one walks. What this place shows and has not come is asked for until it is here: nobody walks into what he cannot see
    if (this.map) this.map.dispose();
    this.map = makeZoneMap(zone, (id) => kit.props[id]);
    lightUniforms.uSnow.value = zone.snow || 0; lightUniforms.uPale.value = zone.pale || 0; this.ground.build(zone, this.map, kit);
    this.masonry.build(zone, kit); this.crag.build(zone, kit); this.lake.build(zone, kit); this.molten.build(zone, kit); this.prints.clear();
    this.sprites.build(zone, this.map, kit);
    this.paint.build(zone, this.map, kit);
    this.abyss.mesh.visible = !!(zone.floor && zone.floor.abyss); this.abyss.dress(kit, zone.biome, zone.snow);
    this.occluders = this.findOccluders(zone);
    this.mood = this.moodOf(zone.biome, zone.mood); this.buildFires(zone); const b = zone.bounds, e = zone.floor?.under ? 3.2 : 0; if (b) lightUniforms.uEnds.value.set(b.minZ, b.maxZ, e, 0);
    if (zone.snow) this.mood.shafts = 0; const q = zone.sky; lightUniforms.uHole.value.set(q?.x ?? 0, q?.z ?? 0, q?.r ?? 0, 0); if (q) Object.assign(this.mood, { shafts: 2.6, well: WELL });
    // A house of stone: the picture stops at its walls, it is darker towards its edges, and one does not see what is behind its doors.
    const I = zone.inside; this.cam.room = I ? { x0: I.x0, x1: I.x1, v0: I.z0 * SIN - I.top * COS, v1: I.z1 * SIN } : null; this.post.room = I ? this.mood.edges : 0; this.abyss.uniforms.uWalls.value.set(I?.x0 ?? 0, I?.x1 ?? 0, I ? 1 : 0);
    lightUniforms.uDoor.value.forEach((d, i) => { const o = I && zone.exits?.[i]; if (o && !o.back) d.set(o.x, o.z, o.out?.[0] ?? 0, o.out?.[1] ?? -1); else d.set(0, 0, 0, 0); });
    this.cam.cut(); this.fresh = true; if (this.adaptive && this.pace.turn()) this.level(this.pace.level); this.pace.rest();
    if (this.decals.build) this.decals.build(zone);
    if (this.eye.build) this.eye.build(zone);
    if (this.fx.build) this.fx.build(zone);
  }
  // What stops light: walls, and the foot of every painted thing that has one.
  findOccluders(zone) {
    const out = [], props = zone.props || [];
    for (const s of zone.solids || []) {
      if (s.open) continue;                                                                  // a rope: it stops a body, nothing else
      if (s.type === 'seg') { out.push(s.dark ? { ...s, h: s.dark } : s); continue; }
      const p = s.prop !== undefined ? props[s.prop] : props.find((q) => Math.abs(q.x - s.x) < 0.3 && Math.abs(q.z - s.z) < 0.3), d = p && (PROPS[p.id] || PROPS[p.id.replace(/_\d+$/, '')]);
      const r = s.cast !== undefined ? s.cast : d ? d.cast * (p.s || 1) : s.r;
      if (r > 0) out.push({ type: 'circle', x: s.x, z: s.z, r, h: s.h || (d ? d.h : 2), src: s });
    }
    if (zone.absent) out.push(...zone.absent);                                               // what stood there: nobody sees it any more, and light does not know that yet (game/absent.js)
    return out;
  }
  buildFires(zone) {
    const list = this.lights.fires; list.length = 0;
    this.slots.fill(null);
    (zone.lights || []).slice(0, ROWS).forEach((l, i) => list.push(this.kindled(l, i)));
    this.reach();
  }
  kindled(l, i) {
    const c = l.color || [1, 0.5, 0.2], f = { kind: l.kind, index: i, pos: new Vector3(l.x, l.up ?? l.y ?? 0.6, l.z), radius: (l.radius || 5) * (l.kind === 'moon' ? 1 : this.mood?.fires[1] ?? 1), intensity: l.intensity ?? 1, color: new Vector3(c[0], c[1], c[2]), light: Math.max(l.up ?? l.y ?? 0.6, 0.5) + 0.35, on: 0, lit: 1, slot: -1, row: i, now: 1 };
    this.polarFire.build(i, f.pos.x, f.light, f.pos.z, this.occluders, f.radius); return f;
  }
  // What each of them reaches on the ground.
  reach() {
    this.polarFire.texture.needsUpdate = true; const U = lightUniforms; if (this.fireMap) this.fireMap.dispose();
    this.fireMap = U.uFireMap.value = makeFireMap(this.map.rect, this.lights.fires.filter((f) => f.row >= 0), this.polarFire); U.uFireRect.value.fromArray(this.map.rect);
  }
  // One more, made while they are there: { intensity, remove() }. The trees and the walls throw their shadows from it as they do from the others.
  fire(l) {
    const list = this.lights.fires; let i = 0; while (list.some((f) => f.row === i)) i++; if (i >= ROWS) { const [r, g, b] = l.color; return this.pale(l.x, l.y + 0.35, l.z, { ...l, color: [r, g * 0.88, b * 0.75] }); }
    const f = this.kindled(l, i); f.remove = () => this.puts(f); list.push(f); this.reach(); return f;
  }
  puts(f) { f.lit = 0; const { fires } = this.lights, i = fires.indexOf(f), k = this.slots.indexOf(f); if (i >= 0) fires.splice(i, 1); if (k >= 0) this.slots[k] = null; }        // out
  // more: what this one place changes in the night of its country.
  moodOf(id, more) {
    const b = { ...(BIOMES[id] || BIOMES.foret), ...more }, by = (c) => c.map((v, i) => v * b.night * b.hue[i]);
    return { sky: by(b.sky), under: by(b.under), moon: by(b.moon), fog: b.fog, mist: b.mist, glow: b.glow, near: b.near ?? 1, fires: b.fires || ALIKE, edges: b.edges ?? 1, shafts: b.shafts || 0, well: NONE };
  }

  // ---- materials and casters
  charMaterial(o = {}) { return charMaterial(o); }
  rigidMaterial(o = {}) { return rigidMaterial(o); }
  addCaster(obj) { this.cast.add(obj); }
  removeCaster(obj) { this.cast.remove(obj); }
  sprite(id, x, z, o) { return this.sprites.sprite(id, x, z, o); }
  lid(id, x, z, o) { return this.sprites.lid(id, x, z, o); }
  // A cage one can sit in, and its door (pen.js). It is there until remove().
  pen(at, seed) { const { kit } = this; if (!kit?.propC) return null; if (!this.oak) { this.oak = rigidMaterial({ map: kit.propC, vertexColors: true, side: 0, rim: 0 }); this.oak.uniforms.uSteel.value = 0; } return new Pen(this.scene, this.oak, kit.props, at, seed); }
  stain(id, x, z, o) { return this.paint.add?.({ id, x, z, ...o }) || null; }

  // ---- size
  resize(cssW, cssH, dpr = 1) {
    this.css = { w: Math.max(1, cssW), h: Math.max(1, cssH), dpr };
    this.cam.screen(this.css.w, this.css.h); const aspect = this.css.w / this.css.h, span = Math.max(this.cam.height, this.cam.width / aspect), ppm = this.quality / this.cam.width;
    let h = span * ppm, w = h * aspect;
    const k = Math.min(1, Math.sqrt(1000000 / (w * h)));
    w = Math.max(2, Math.round((w * k) / 2) * 2); h = Math.max(2, Math.round((h * k) / 2) * 2);
    this.w = w; this.h = h;
    this.target.setSize(w, h);
    const up = clamp((this.css.w * dpr) / w, 1, this.plan.out);
    this.renderer.setSize(Math.round(w * up), Math.round(h * up), false);
    if (this.fx && this.fx.resize) this.fx.resize(w, h);
    this.canvas.style.width = this.css.w + 'px'; this.canvas.style.height = this.css.h + 'px';
  }
  // Follows the phone: ms between two pictures, as the browser counts them.
  follow(ms) { if (this.adaptive && this.pace.tick(ms)) this.level(this.pace.level); }
  level(n) { this.plan = LEVELS[n]; this.quality = this.paper * this.plan.width; this.resize(this.css.w, this.css.h, this.css.dpr); }

  // Every shader before the first picture, on the threads of the driver where it has some. One silent twin of each kind of body stays for ever:
  // without it their shaders would go with the last body of a place, and be learnt again in the next one.
  async warm() {
    const r = this.renderer, was = r.getRenderTarget(), jobs = [], cast = this.cast;
    if (!this.twins) {
      const bare = new BufferGeometry(), full = new BufferGeometry(); for (const g of [bare, full]) g.setAttribute('position', new BufferAttribute(new Float32Array(9), 3));
      full.setAttribute('normal', new BufferAttribute(new Float32Array(9), 3)); full.setAttribute('uv', new BufferAttribute(new Float32Array(6), 2));
      const body = new SkinnedMesh(full, this.charMaterial({})), thing = new Mesh(full, this.rigidMaterial({})), t = this.twins = { real: new Scene(), flat: new Scene() };
      const dressed = new SkinnedMesh(full, this.charMaterial({ layers: new Float32Array(8), dyes: Array.from({ length: 8 }, () => new Vector3(1, 1, 1)) }));
      const toned = full.clone(); toned.setAttribute('color', new BufferAttribute(new Float32Array(9), 3)); t.real.add(body, dressed, thing, new Mesh(toned, this.rigidMaterial({ vertexColors: true }))); for (const g of [bare, full]) t.flat.add(new SkinnedMesh(g, cast.flat(body, false)), new Mesh(g, cast.flat(thing, false)));
      for (const m of [this.lake.black, this.lake.milk]) t.real.add(new Mesh(bare, m)); t.flat.children.push(cast.spots.mesh, ...cast.extras);
    }
    const make = (scene, cam, target) => { r.setRenderTarget(target); jobs.push(r.compileAsync(scene, cam)); };
    make(this.scene, this.camera, this.target); make(this.twins.real, this.camera, this.target); make(this.twins.flat, cast.camera, this.target);
    make(cast.statScene, cast.camera, this.target); make(cast.blurScene, cast.camera, this.target);
    if (this.decals.dryScene) { make(this.decals.scene, this.decals.cam, this.target); make(this.decals.dryScene, this.decals.cam, this.target); }
    make(this.post.scene, this.post.cam, null);
    r.setRenderTarget(was); this.keep();
    await Promise.race([Promise.all(jobs), new Promise((ok) => setTimeout(ok, 8000))]).catch((e) => console.warn('[gfx]', e));
  }
  // A shader once learnt is never forgotten.
  keep() { const all = this.renderer.info.programs; for (const p of all) if (!p.kept) { p.kept = true; p.usedTimes++; } this.known = all.length; }

  // ---- one picture
  render(dt = 1 / 60, time = this.time + dt, realDt = dt) {
    const r = this.renderer, L = this.lights, U = lightUniforms;
    if (this.restored) { this.restored = false; this.away = this.restore().finally(() => { this.away = null; }); }
    if (this.away) return;                          // the paintings are on their way back
    r.info.reset();
    this.time = time; this.frame++;
    this.cam.update(realDt, this.w, this.h);
    if (this.still?.over) this.still = null; const go = 1 - (this.still?.k || 0); this.lag += dt * (1 - go); const slow = time - this.lag;
    U.uTime.value = slow; U.uDark.value = L.dark; U.uExposure.value = L.exposure;
    U.uFocus.value.copy(this.cam.target);
    const wind = this.gale, G = U.uGale.value; U.uShaft.value.set(slow * 0.36, slow * 0.3, 0.62 + 0.3 * Math.sin(slow * 0.071 + 2) + 0.14 * Math.sin(slow * 0.19), this.mood?.shafts || 0); if (wind) G.set(wind.x, wind.z, wind.far, wind.k); else G.w = 0;
    this.gaze.update(dt, time);
    if (this.eye.update) this.eye.update(dt, time, realDt);
    const w = L.gaze; if (this.mood?.near < 1) this.leans(w.pos, dt); this.fades(realDt); const reach = w.radius * this.near;
    U.uGazePos.value.copy(w.pos); U.uGazeAim.value.copy(w.aim); U.uGazeRad.value = Math.max(reach, 0.05);
    const c = w.color, r0 = c.isColor ? c.r : c.x, g0 = c.isColor ? c.g : c.y, b0 = c.isColor ? c.b : c.z;
    U.uGazeCol.value.set(r0 * 0.95, g0 * 1.02, b0 * 1.3);                      // emerald rather than lime
    const warm = this.zone?.mood?.gaze; if (warm) U.uGazeCol.value.lerp(GOLD, warm);           // where there is a fire and nothing to fear, what he sees by is the colour of the fire
    U.uGazeInt.value = w.intensity * this.glow * (1 - L.shut);                 // shut: how much of what he sees by is gone too
    this.fires(realDt, slow);
    this.sprites.update(realDt * go, slow); this.lake.update(dt * go); this.prints.update(dt * go);
    this.hideHero(realDt);

    // shadows of the gaze
    this.polar.build(0, w.pos.x, Math.max(w.pos.y, 0.4), w.pos.z, this.occluders, Math.min(REACH, reach + 1 + w.aim.length()));
    this.polar.texture.needsUpdate = true;
    this.scene.updateMatrixWorld();
    this.abyss.update(this.camera);
    this.cast.fireReach = this.mood?.near < 1 ? 6.5 : 4.5; const second = this.bodyFire(realDt); if (this.plan.cast === 1 || this.frame & 1) this.cast.render(r, w.pos, second, reach, w.aim);

    this.fx.update(dt, time, realDt, slow, dt * go);
    if (!this.plan.mist) this.fx.mist.mesh.visible = false;
    if (this.decals.render) this.decals.render(dt); else if (this.decals.update) this.decals.update(dt, time);
    this.scene.updateMatrixWorld(); if (this.lake.mirror.on) this.lake.reflects(r, this.scene, this.camera, this.target);

    r.setRenderTarget(this.target);
    r.clear(true, true, false);
    r.render(this.scene, this.camera);
    r.setRenderTarget(null);
    this.post.render(r, this.target.texture, dt, time, realDt);
    if (r.info.programs.length !== this.known) this.keep();
    this.count.calls = r.info.render.calls; this.count.tris = r.info.render.triangles;
  }
  // In a closed place the light that follows him comes down on his side of the wall, however near he walks to it: it slides in front of him, then over his head.
  // It never goes round to his other hand: every shadow would cross with it.
  leans(p, dt) {
    const { x, z } = this.gaze.pos, dx = p.x - x, dz = p.z - z, l = this.lean, free = (ax, az) => {
      let k = 1; const off = 0.35 / (Math.hypot(ax, az) || 1); for (const s of this.occluders) {
        if (s.type !== 'seg' || s.h < 1.5) continue; const ex = s.x2 - s.x1, ez = s.z2 - s.z1, v = ax * ez - az * ex; if (Math.abs(v) < 1e-6) continue;
        const t = ((s.x1 - x) * ez - (s.z1 - z) * ex) / v, u = ((s.x1 - x) * az - (s.z1 - z) * ax) / v; if (t > 0 && t - off < k && u > -0.02 && u < 1.02) k = Math.max(0, t - off);
      } return k; };
    const w = dx * free(dx, dz), k = free(w, dz), go = (c, t) => (this.fresh ? t : damp(c, t, Math.abs(t) < Math.abs(c) ? 8 : 1.5, dt));
    l.x = go(l.x, w * k); l.z = go(l.z, dz * k); p.x = x + l.x; p.z = z + l.z;
  }
  fades(dt) {
    const m = this.mood; if (!m) return;
    const U = lightUniforms, k = this.fresh ? 1 : 1 - Math.exp(-dt * 1.6);
    const f = this.night = 0.4 + 0.6 * smoothstep(2.4, 6, this.lights.gaze.radius);     // the night closes in as the gaze dies
    const go = (u, c, f) => { const a = u.value; a.x += (c[0] * f - a.x) * k; a.y += (c[1] * f - a.y) * k; a.z += (c[2] * f - a.z) * k; };
    go(U.uSky, m.sky, f); go(U.uUnder, m.under, f); go(U.uMoon, m.moon, f); go(U.uWell, m.well, f); go(U.uFog, m.fog, this.lights.fog * f);
    U.uMist.value += (m.mist - U.uMist.value) * k; this.glow += (m.glow - this.glow) * k; this.near += (m.near - this.near) * k;
    this.fresh = false;
  }
  // The light that is left on one thing, and the dust round it (fx/specks.js). lit: 0 to 1.
  left(x, z, { radius = 1.3 } = {}) { const u = lightUniforms.uLeft.value; u.set(x, z, radius, 0); return { x, z, radius, get lit() { return u.w; }, set lit(k) { u.w = k; }, remove: () => { u.w = 0; } }; }
  // A light that goes about: { pos, radius, intensity, lit, remove() }. No wall stops it, and it does not tremble. quick: it bursts, it is there at once. It lasts as long as the place does.
  pale(x, y, z, { radius = 4, intensity = 1, color = [0.9, 1, 1.06], quick = false } = {}) {
    const list = this.lights.fires, f = { kind: 'pale', index: 0, pos: new Vector3(x, y, z), radius, intensity, color: new Vector3(...color), light: y, on: 1, lit: 1, slot: -1, row: -1, now: 1, quick, channel: NOWHERE, remove: () => this.puts(f) };
    list.push(f); return f;
  }
  // The fires that matter, faded in and out so that none ever pops.
  fires(dt, time) {
    const list = this.lights.fires, U = lightUniforms, f0 = this.cam.at, s = this.slots, burns = this.mood?.fires[0] ?? 1;
    for (const f of list) {
      f.far = Math.max(0, Math.hypot(f.pos.x - f0.x, (f.pos.z - f0.z) * 0.6) - f.radius * 0.4 - (f.slot >= 0 ? 0.8 : 0) - (f.quick ? 2.5 : 0));
      f.want = false;
    }
    for (let n = 0; n < s.length; n++) {
      let best = null;
      for (const f of list) if (!f.want && f.lit > 0 && (!best || f.far < best.far)) best = f;
      if (best && best.far < 14) best.want = true;
    }
    for (const f of list) {
      f.on = this.frame < 3 ? (f.want ? 1 : 0) : damp(f.on, f.want ? 1 : 0, f.quick ? 26 : 7, dt);
      if (!f.want && f.on < 0.02 && f.slot >= 0) { s[f.slot] = null; f.slot = -1; }
      if (f.want && f.slot < 0) { let i = s.indexOf(null); if (i < 0 && f.quick) { i = s.findIndex((q) => !q.want); if (i >= 0) { s[i].slot = -1; s[i].on = 0; } } if (i >= 0) { s[i] = f; f.slot = i; f.on = this.frame < 3 ? 1 : 0; } }
      f.now = (f.kind === 'moon' || f.kind === 'pale' ? 1 : burns * flicker(f.index, time)) * f.intensity * f.lit * f.on * (f.swell ?? 1);      // swell: something has just fallen in it
    }
    for (let i = 0; i < s.length; i++) {
      const f = s[i], p = U.uFirePos.value[i], c = U.uFireCol.value[i];
      if (!f) { p.w = 0; c.set(0, 0, 0); continue; }
      if (f.kind === 'pale') { p.set(f.pos.x, f.pos.y, f.pos.z, f.radius); c.copy(f.color).multiplyScalar(f.now); U.uFireRow.value[i] = -1; U.uFireChan.value[i].copy(f.channel); continue; }
      const j = f.index * 1.7;
      p.set(f.pos.x + Math.sin(time * 7.1 + j) * 0.03, f.pos.y + 0.35 + Math.sin(time * 9.3 + j) * 0.03, f.pos.z + Math.cos(time * 6.3 + j) * 0.03, f.radius);
      c.copy(f.color).multiplyScalar(f.now); c.y *= 0.88; c.z *= 0.75;                // the ground turns to rust, not to gold
      U.uFireRow.value[i] = f.row; U.uFireChan.value[i].copy(f.channel);
    }
  }
  // The fire closest to the hero gives a second shadow to the bodies around it. It keeps it until another one is clearly nearer, and that shadow is gone before the next one comes: it never jumps from one side to the other.
  bodyFire(dt) {
    const o = this.fireShadow || (this.fireShadow = Object.assign(new Vector3(), { of: null, k: 0, slot: -1 })), far = (f) => Math.hypot(f.pos.x - this.cam.target.x, f.pos.z - this.cam.target.z);
    let best = null, d = 9; for (const f of this.slots) if (f && f.lit > 0) { const e = far(f) - (f === o.of ? 1 : 0); if (e < d) { d = e; best = f; } }
    if (o.of && this.slots[o.of.slot] !== o.of) { o.of = null; o.k = 0; }                       // it does not burn any more
    if (o.of !== best) { o.k = damp(o.k, 0, 9, dt); if (!o.of || o.k < 0.03 || this.frame < 3) { o.of = best; o.k = 0; } }
    if (!o.of) return null;
    if (o.of === best) o.k = this.frame < 3 ? 1 : damp(o.k, 1, 5, dt);
    o.copy(o.of.pos); o.slot = o.of.slot; return o;
  }
  hideHero(dt) {
    const h = this.hideUniforms, t = this.hero || this.cam.target;         // hero: {x, y, z}, kept up to date by the game
    const z = h.uHideZ.value;
    this.beside = this.cast.crowd > 1 ? STAYS : Math.max(0, (this.beside || 0) - dt); this.opening = damp(this.opening, this.beside > 0 ? 2 : 1.25, 2.5, dt);          // somebody who comes and goes at its edge does not make it beat
    this.open(h.uHide.value, t.x, t.y, t.z, this.hide ? this.opening : 0); z.x = t.z;
    const list = this.shown, seen = this.seen;
    for (let i = 0; list && i < list.length; i++) if (seen[0].who !== list[i] && seen[1].who !== list[i]) { const s = !seen[0].who ? seen[0] : !seen[1].who ? seen[1] : null; if (s) { s.who = list[i]; s.k = 0; } }
    for (let i = 0; i < 2; i++) {
      const s = seen[i], here = !!s.who && !!list && list.includes(s.who);
      s.k = damp(s.k, here ? 1 : 0, here ? 9 : 4, dt);
      if (!here && s.k < 0.03) s.who = null;
      if (s.who) { this.open(h.uShow.value[i], s.who.x, 0, s.who.z, this.hide ? s.k : 0); if (i) z.z = s.who.z; else z.y = s.who.z; } else h.uShow.value[i].z = 0;
    }
  }
  open(u, x, y, z, r) {
    v.set(x, y + 0.9, z).project(this.camera);
    const ppm = 1 / this.cam.px;
    u.set((v.x * 0.5 + 0.5) * this.w, (v.y * 0.5 + 0.5) * this.h, r * ppm, r * 1.12 * ppm);
  }
  toScreen(p) { v.copy(p).project(this.camera); return { x: (v.x * 0.5 + 0.5) * this.css.w, y: (0.5 - v.y * 0.5) * this.css.h }; }
  // Point of the ground under a css pixel.
  toGround(x, y) {
    const t = Math.tan((this.camera.fov * Math.PI) / 360), nx = (x / this.css.w) * 2 - 1, ny = 1 - (y / this.css.h) * 2, c = this.camera.position;
    const dx = nx * t * this.camera.aspect, dy = -SIN + ny * t * COS, dz = -COS - ny * t * SIN, k = -c.y / dy;
    return { x: c.x + dx * k, z: c.z + dz * k };
  }
  async restore() {
    this.packer.start(); const from = new Map();
    await Promise.all([this.kit && this.kit.restore(), ...this.again.map((f) => f(from))]);
    this.polar.texture.needsUpdate = true; this.polarFire.texture.needsUpdate = true;
    if (this.decals.restore) this.decals.restore();
    await this.warm();
  }
  dispose() { clearTimeout(this.rest); this.cast.dispose(); this.target.dispose(); this.renderer.dispose(); }
}
