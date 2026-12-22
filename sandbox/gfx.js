import * as THREE from 'three';
import { Stage } from '../src/gfx/stage.js';
import { generateZone } from '../src/world/generate.js';
import { makeWorld } from '../src/world/collide.js';
import { loadChar, loadWeapons } from '../src/anim/assets.js';
import { Body } from '../src/actors/body.js';
import { phys } from '../src/physics/phys.js';
import { ZONES } from './gfx_zones.js';

// The picture alone: a place, a hero, the dead, a gaze. Nothing plays.
//   ?zone=foret|ruines|cour       a hand-made place        ?zone=foret:meute:3   the real one (biome:kind:seed)
//   &still=1  no loop, window.T drives    &q=540  internal width    &empty=1  nobody
const Q = new URLSearchParams(location.search), canvas = document.getElementById('c'), info = document.getElementById('info');
const stage = window.stage = new Stage(canvas, { width: +(Q.get('q') || 540), adaptive: !Q.has('still'), debug: true });
const fit = () => stage.resize(innerWidth, innerHeight, Math.min(devicePixelRatio, 3));
addEventListener('resize', fit); fit();

const BASE = Q.get('assets') || '../assets/', assets = {}, actors = [], DT = 1 / 120;
// bodies that have no movements yet borrow those of the fresh corpse
const real = window.fetch.bind(window); window.fetch = async (u, o) => { const r = await real(u, o); return /\.anim\.(json|bin)$/.test(u) && (!r.ok || /html/.test(r.headers.get('content-type') || '')) ? real(u.replace(/\w+\.anim/, 'frais.anim'), o) : r; };
let weapons = null, time = 0, zone = null, world = null, hero = null;
const CHAR = { precedent: 'hero' }, ARMS = { hero: 'epee', ancien: 'epee_rouillee', noble: 'or' };
const S = window.S = { gaze: null, look: null };       // S.gaze = [x, z]: the gaze goes there instead of following the hero. S.look: the camera too

async function actor(type, x, z, yaw = 0, o = {}) {
  const id = CHAR[type] || type, a = assets[id] || (assets[id] = await loadChar(BASE + 'chars/', id));
  const b = new Body(a, (k) => stage.charMaterial({ ...k.maps, flesh: k.flesh }), weapons);
  b.x = x; b.z = z; b.yaw = yaw; b.type = type; b.speed = o.speed || 0; b.path = o.yaw ?? yaw;
  stage.scene.add(b.group); stage.addCaster(b.group);
  const w = o.weapon === undefined ? ARMS[id] : o.weapon; if (w && weapons.defs[w]) b.equip(w);
  if (o.clip) try { b.anim.pose(o.clip, { loop: true }); } catch { /* not animated yet */ }
  for (let i = 0, n = 1 + ((actors.length * 37) % 90); i < n; i++) one(b, DT);
  actors.push(b);
  return b;
}
function one(b, dt) {
  if (b.speed) { b.x += Math.sin(b.path) * b.speed * dt; b.z += Math.cos(b.path) * b.speed * dt; }
  if (!b.dead) b.anim.loco(b.speed || 0, b.path);
  b.update(dt);
}
function clear() {
  for (const b of actors) { stage.removeCaster(b.group); b.dispose(); }
  actors.length = 0; hero = null; phys.clear();
}

const SPOT = { foret: [0.1, 0.6], ruines: [0.2, -0.2], cour: [1.4, 0.2] };
const CROWD = { foret: [['frais', -1.2, -3.2, 0.3], ['frais_f', 2.3, 3.3, -2.4]], ruines: [['ancien', -2.4, -4.4, 0.6], ['ancien', 2.6, -4.2, -0.4]], cour: [['noble', 0, -4.6, 0], ['ancien', -3.2, 2.8, 2.0], ['ancien', 3.6, 3.0, -2.2]] };
// at: 0..1 along the way (real places), or [x, z]
async function place(name, at) {
  clear();
  const [biome, kind, seed] = name.split(':');
  let spot, crowd = [];
  if (kind) {
    zone = generateZone({ biome, kind, seed: (+seed || 1) * 7919 + 13 }, {});
    if (Array.isArray(at)) spot = at; else {
      const l = zone.lanes[0], e = zone.exits[0]?.z ?? l[l.length - 1][1], z = zone.entry.z + (e - zone.entry.z) * (at ?? 0.3); let b = l[0];
      for (const q of l) if (Math.abs(q[1] - z) < Math.abs(b[1] - z)) b = q; spot = b;
    }
    crowd = zone.spawns.map((s) => [s.type, s.x, s.z, s.yaw, { weapon: s.weapon ?? undefined, clip: s.pose === 'scratch' ? 'scratch' : null }]);
  } else { zone = ZONES[biome](); spot = at || SPOT[biome]; crowd = CROWD[biome]; }
  world = makeWorld(zone); phys.setWorld(world); window.zone = zone;
  await stage.prepare(zone);
  hero = await actor('hero', spot[0], spot[1], Math.PI);
  if (!Q.has('empty')) for (const c of crowd) if (Math.hypot(c[1] - spot[0], c[2] - spot[1]) < 11) await actor(...c);
  view(); stage.build(zone); S.tied = null;
  return `${name}: ${zone.props.length} props, ${zone.walls.length} walls, ${actors.length} bodies`;
}
// as the game frames it: on the hero, inside the painted land
function view() {
  const c = stage.cam, b = zone.bounds, at = S.look || [hero.x, hero.z], half = (c.span || 18) / 2 / 0.669, hx = c.width / 2;
  const hold = (v, a, q) => (a > q ? (a + q) / 2 : Math.max(a, Math.min(q, v)));
  if (zone.lanes) c.target.set(hold(at[0], b.minX + hx, b.maxX - hx), 0, hold(at[1], b.minZ + half, b.maxZ - half + 0.7)); else c.target.set(at[0], 0, at[1]);
  stage.hero = { x: hero.x, y: 0, z: hero.z };
}
const ghost = { x: 0, z: 0, yaw: Math.PI };
function frame(dt) {
  time += dt;
  for (let left = dt; left > 1e-6; left -= DT) { const h = Math.min(left, DT); for (const b of actors) one(b, h); phys.step(h); }
  view();
  const key = S.gaze ? 'at' : 'hero';
  if (S.gaze) { ghost.x = S.gaze[0] + 0.42; ghost.z = S.gaze[1] - 0.18; }
  if (S.tied !== key) { stage.gaze.follow(S.gaze ? ghost : hero, true); S.tied = key; }
  stage.render(dt, time, dt);
}
// Shows one of the internal maps on the whole screen: T.map(stage.cast.soft.texture, 'rrr')
let peek;
function map(tex, swizzle = 'rgb', k = 1) {
  peek = peek || new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  peek.material = new THREE.ShaderMaterial({ depthTest: false, uniforms: { t: { value: tex } }, vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: `varying vec2 v; uniform sampler2D t; void main() { vec2 q = vec2(v.x, 1. - (v.y - .5) * ${(innerHeight / innerWidth).toFixed(3)} - .5); if (q.y < 0. || q.y > 1.) discard; gl_FragColor = vec4(texture2D(t, q).${swizzle} * ${k.toFixed(2)}, 1.); }` });
  peek.frustumCulled = false;
  const s = new THREE.Scene(); s.add(peek); stage.renderer.setRenderTarget(null); stage.renderer.clear(); stage.renderer.render(s, stage.camera);
}
window.T = {
  map, stage, actors, S, THREE, phys, actor: (...a) => actor(...a).then(() => 0), zone: place, clear,
  get hero() { return hero; }, get place() { return zone; },
  step(dt = 1 / 60, n = 1) { for (let i = 0; i < n; i++) frame(dt); return `${stage.count.calls} calls ${stage.count.tris} tris`; },
  set(o) { Object.assign(S, o); return 0; },
  to(x, z, yaw) { hero.x = x; hero.z = z; if (yaw !== undefined) hero.yaw = yaw; hero.ready = false; S.tied = null; stage.cam.cut(); frame(0.05); frame(0.05); return 0; },
};
[weapons] = await Promise.all([loadWeapons(BASE + 'weapons/'), stage.load(BASE, (p) => { info.textContent = 'loading ' + Math.round(p * 100) + ' %'; })]);
weapons.material = stage.rigidMaterial({ map: weapons.map }); weapons.plain = weapons.material;
console.log(await place(Q.get('zone') || 'foret', Q.has('at') ? +Q.get('at') : undefined));
info.textContent = '';
frame(1 / 60);
window.READY = true;
if (!Q.has('still')) {
  let last = performance.now(), n = 0, acc = 0;
  const loop = (now) => { const dt = Math.min(0.05, (now - last) / 1000); last = now; frame(dt); acc += dt; if (++n === 60) { info.textContent = `${Math.round(60 / acc)} fps  ${stage.w}x${stage.h}  ${stage.count.calls} calls  ${stage.count.tris} tris`; n = 0; acc = 0; } requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  const keys = new Set(); addEventListener('keydown', (e) => { keys.add(e.key.toLowerCase()); steer(); }); addEventListener('keyup', (e) => { keys.delete(e.key.toLowerCase()); steer(); });
  const steer = () => { const k = (...a) => (a.some((q) => keys.has(q)) ? 1 : 0), x = k('d', 'arrowright') - k('q', 'a', 'arrowleft'), z = k('s', 'arrowdown') - k('z', 'w', 'arrowup'); hero.speed = x || z ? 4.4 : 0; if (x || z) hero.yaw = hero.path = Math.atan2(x, z); };
}
