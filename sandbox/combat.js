// Combat lab: the hero against scripted dummies, with every weapon. Nothing here is used by the game.
// ?still=1 stops the page's own loop. T.strip({...}) draws a whole blow as one sheet: one row per camera, one column per instant.
import * as THREE from 'three';
import { loadChar, loadWeapons } from '../src/anim/assets.js';
import { Body } from '../src/actors/body.js';
import { Strike } from '../src/combat/strike.js';
import { applyHit } from '../src/combat/apply.js';
import { feel } from '../src/combat/feel.js';
import { DebugView } from '../src/combat/debug.js';
import { phys } from '../src/physics/phys.js';
import { WEAPONS, MOVES } from '../src/data/weapons.js';
import { ENEMIES, LEFT } from '../src/data/enemies.js';
import { bus } from '../src/core/bus.js';
import { plainMaterial, plainRigid } from './plain.js';

const q = new URLSearchParams(location.search), CH = q.get('chars') || (q.get('raw') ? '/raw/chars/' : '../assets/chars/'), WE = q.get('weapons') || '../assets/weapons/', DT = 1 / 120;
const canvas = document.getElementById('c'), renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true }); renderer.setClearColor(0x3a3d42);
const scene = new THREE.Scene(), grid = new THREE.GridHelper(40, 40, 0x6b6f66, 0x4b4f4c); scene.add(grid);
const debug = new DebugView(scene), log = [], assets = {}; let weapons = null, fighters = [], time = 0;
debug.on = !!q.get('debug');

for (const e of ['hit', 'sever', 'kill', 'clash', 'dodge', 'hurt']) bus.on(e, (d) => {
  const c = d.contact, r = d.result; log.push(`${time.toFixed(2)} ${e}${c ? ` seg ${c.seg} t ${c.t.toFixed(2)} v ${c.speed.toFixed(0)}` : ''}${r && e === 'hit' ? ` dmg ${r.dmg.toFixed(2)} ${r.truth || ''}${r.sever >= 0 ? ' sever ' + r.sever : ''}${r.through ? ' >' : ' |'}` : ''}`);
  if (e === 'hit' && r) { feel.stop(r.stop); debug.contact(c); }
});

async function make(type, x, z, yaw, weapon) {
  const id = ENEMIES[type]?.char || type, a = assets[id] || (assets[id] = await loadChar(CH, id));
  const body = new Body(a, () => plainMaterial(a.maps, a.flesh), weapons), def = ENEMIES[type];
  scene.add(body.group); if (weapon) body.equip(weapon);
  const f = { type, team: type === 'hero' ? 'hero' : 'dead', body, x, z, yaw, vx: 0, vz: 0, radius: def?.radius || 0.32, hp: def?.hp ?? 1, maxHp: def?.hp ?? 1, light: 1, alive: true, phase: 'free', iframe: false, poise: 0, wounds: { total: 0, seg: {} }, weapon, strike: null, speed: 0, moveYaw: yaw, reply: 0,
    onHit(r, c) { if (!this.alive || r.kind === 'clash') return; const s = 1.6 * r.power; this.kx = c.vel.x / c.speed * s; this.kz = c.vel.z / c.speed * s; },
    onFall(px, pz, y) { this.x = px; this.z = pz; this.yaw = y; this.downT = 0; } };
  body.owner = f; body.x = x; body.z = z; body.yaw = yaw; f.kx = f.kz = 0; fighters.push(f); return f;
}

const GAP = { sword: 0.42, dagger: 0.16, spear: 0.7, axe: 0.34 }, off = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// Like the real player: whoever stands in front, within reach.
function pick(f) { let best = null, bd = 3.6; for (const e of fighters) { const d = Math.hypot(e.x - f.x, e.z - f.z); if (e !== f && e.alive && d < bd && Math.abs(off(Math.atan2(e.x - f.x, e.z - f.z) - f.yaw)) < 1.3) { bd = d; best = e; } } return best; }
function room(f, want) { const fx = Math.sin(f.yaw), fz = Math.cos(f.yaw), gap = GAP[WEAPONS[f.weapon]?.class] ?? 0.4; for (const e of fighters) { if (e === f || !e.alive) continue; const dx = e.x - f.x, dz = e.z - f.z, g = dx * fx + dz * fz; if (g > 0 && Math.abs(dx * fz - dz * fx) < e.radius + 0.25) want = Math.min(want, Math.max(0, g - e.radius - f.radius - gap)); } return want; }

function blow(f, name, o = {}) {
  const enemy = ENEMIES[f.type]?.blows?.[name], m = o.def || (enemy ? { ...enemy, clip: name } : MOVES[name]); f.move = m; if (f.team === 'hero') f.target = o.target === undefined ? pick(f) : o.target; f.phase = 'wind'; f.speed = 0; f.strike = null;
  f.body.anim.play(m.clip || name, { wind: m.wind, hit: m.hit, end: m.end, hold: o.hold, mirror: o.mirror, onPhase: (p) => {
    f.phase = p === 'end' ? 'free' : p; if (p === 'hit') f.strike = new Strike(f.body, m, WEAPONS[f.weapon] || null); if (p !== 'hit') f.strike = null; if (p === 'end' && f.queue?.length) blow(f, f.queue.shift());
  } });
}

// Those who have lost a leg come anyway: one pull, a pause, another pull, then a hand at the ankle.
function creep(f, dt) {
  const h = fighters[0], dx = h.x - f.x, dz = h.z - f.z, d = Math.hypot(dx, dz), side = off(Math.atan2(dx, dz) - f.yaw); f.downT = (f.downT || 0) + dt; f.body.look(h.x, 1.4, h.z);
  f.turn = Math.max(-2.2, Math.min(2.2, side * 5)); f.moveYaw = f.yaw; f.speed = f.phase === 'free' && d > 0.9 && f.downT > 0.5 ? 1.5 * Math.max(0, Math.sin(f.downT * 5.2)) : 0;
  if (d < 1.2 && Math.abs(side) < 0.9 && f.phase === 'free' && f.downT > 1) blow(f, 'ankle', { def: LEFT.ankle });
}

function step(dt = DT) {
  time += dt;
  for (const f of fighters) {
    const b = f.body;
    if (f.alive) {
      const k = Math.exp(-9 * dt); f.kx *= k; f.kz *= k; if (b.crawl && f !== fighters[0]) creep(f, dt); let s = f.speed;
      if (f.phase === 'wind' && f.target?.alive) f.yaw += Math.max(-12 * dt, Math.min(12 * dt, off(Math.atan2(f.target.x - f.x, f.target.z - f.z) - f.yaw)));
      if (f.move && b.anim.act?.blow) { const d = f.team === 'hero' ? room(f, (f.move.step || 0) * b.anim.drive) : (f.move.step || 0) * b.anim.drive; f.x += Math.sin(f.yaw) * d; f.z += Math.cos(f.yaw) * d; s = 0; }
      { const gx = Math.sin(f.moveYaw) * f.speed - f.vx, gz = Math.cos(f.moveYaw) * f.speed - f.vz, g = Math.hypot(gx, gz), m = (f.acc || 1e9) * dt, q = g > m ? m / g : 1; f.vx += gx * q; f.vz += gz * q; if (f.acc) { s = Math.hypot(f.vx, f.vz); if (f.face) f.yaw += Math.max(-14 * dt, Math.min(14 * dt, Math.atan2(Math.sin(f.moveYaw - f.yaw), Math.cos(f.moveYaw - f.yaw)))); } } f.x += (f.vx + f.kx) * dt; f.z += (f.vz + f.kz) * dt; b.anim.loco(s, f.acc && s > 0.05 ? Math.atan2(f.vx, f.vz) : f.moveYaw); if (f.turn) f.yaw += f.turn * dt;
      b.x = f.x; b.z = f.z; b.yaw = f.yaw;
    }
    b.update(dt);
    if (f.strike) for (const c of f.strike.step(fighters.filter((o) => o !== f && (o.team !== f.team || f.all)))) applyHit(f, c.target, c, f.move, WEAPONS[f.weapon] || null, f.mods || {});
  }
  phys.step(dt); debug.step(fighters, dt);
}

// ---- cameras
const cams = { game: new THREE.PerspectiveCamera(16, 1, 1, 80), side: new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 60), front: new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 60), top: new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 60) };
const HEAD = { game: null, side: [1, 0.12, 0], front: [0, 0.15, 1], back: [0, 0.2, -1], top: [0, 1, 0.001], q: [0.7, 0.4, 0.7] };
function aim(name, x, y, z, w, h, ppm) {
  if (name === 'game') { const c = cams.game, vh = h / ppm, d = vh / 2 / Math.tan((8 * Math.PI) / 180), a = (42 * Math.PI) / 180; c.aspect = w / h; c.near = Math.max(0.5, d - 30); c.far = d + 40; c.position.set(x, y + Math.sin(a) * d, z + Math.cos(a) * d); c.lookAt(x, y, z); c.updateProjectionMatrix(); c.updateMatrixWorld(); return c; }
  const c = cams.side, k = HEAD[name] || HEAD.side; c.left = -w / 2 / ppm; c.right = w / 2 / ppm; c.top = h / 2 / ppm; c.bottom = -h / 2 / ppm; c.near = 0.1; c.far = 60; c.updateProjectionMatrix();
  c.position.set(x + k[0] * 20, y + k[1] * 20, z + k[2] * 20); c.lookAt(x, y, z); c.updateMatrixWorld(); return c;
}
function draw(cam, x, y, w, h) { renderer.setViewport(x, y, w, h); renderer.setScissor(x, y, w, h); renderer.setScissorTest(true); renderer.render(scene, cam); }

const T = window.T = {
  THREE, assets, scene, renderer, fighters: () => fighters, log, feel, debug, step(dt = DT) { const n = Math.max(1, Math.round(dt / DT)); for (let i = 0; i < n; i++) step(); T.render(); return T.state(); },
  play: (name, i = 0, o) => blow(fighters[i], name, o), state: () => fighters.map((f) => ({ type: f.type, hp: +f.hp.toFixed(2), light: +f.light.toFixed(2), alive: f.alive, phase: f.phase, missing: f.body.missing, x: +f.x.toFixed(2), z: +f.z.toFixed(2) })),
  cut(i, seg, power = 1, dx = 1, dz = 0) { const f = fighters[i], b = f.body, c = b.capsules.find((k) => k.seg === seg); b.sever(seg, { x: c.ax, y: c.ay, z: c.az }, { x: dx, y: 0, z: dz }, power); if (seg === 5 || seg === 6) f.weapon = null; if (seg >= 7) { b.anim.stop(); f.phase = 'free'; } },
  end(i, power = 1, dx = 1, dz = 0) { const f = fighters[i], b = f.body; f.alive = false; b.die({ x: dx, y: 0, z: dz }, power, { x: f.x, y: 1.1, z: f.z }); },
  clear() { for (const f of fighters) f.body.dispose(); fighters = []; log.length = 0; time = 0; debug.clear(); phys.clear(); },
  async scene(o = {}) {
    T.clear(); const h = await make(o.hero || 'hero', 0, 0, o.yaw ?? 0, o.weapon === undefined ? 'epee' : o.weapon); h.speed = o.heroSpeed || 0;
    for (const e of o.enemies || (o.enemy === null ? [] : [{}])) { const f = await make(e.type || o.enemy || 'frais', e.x ?? 0, e.z ?? o.dist ?? 1.5, e.yaw ?? o.eYaw ?? Math.PI, e.weapon ?? (ENEMIES[e.type || o.enemy]?.weapons?.[0] || null)); f.speed = e.speed || 0; f.moveYaw = e.moveYaw ?? f.yaw; if (e.hp) f.hp = e.hp; if (e.clip) f.body.anim.pose(e.clip, { loop: true }); }
    for (let i = 0; i < (o.warm ?? 40); i++) { step(); for (const f of fighters) if (f.speed && !o.keep) { /* walkers start where they are told */ } } return T.state();
  },
  // The main tool: { move, who, n, dt, views, ppm, w, h, follow, before(fn string), script: [[time, fn]] }
  async strip(o = {}) {
    if (!o.keep) await T.scene(o); const views = o.views || ['game', 'side'], n = o.n || 10, dt = o.dt || 0.04, w = o.w || 150, h = o.h || 190, cols = o.cols || n, ppm = o.ppm || 70, band = Math.ceil(n / cols);
    renderer.setPixelRatio(1); renderer.setSize(cols * w, views.length * h * band); renderer.setScissorTest(false); renderer.clear();
    const script = (o.script || []).slice(), run = (t) => { while (script.length && script[0][0] <= t + 1e-6) (0, eval)('(T)=>{' + script.shift()[1] + '}')(T); };
    if (o.move) { const f = fighters[o.who || 0]; if (Array.isArray(o.move)) { f.queue = o.move.slice(1); blow(f, o.move[0], o); } else blow(f, o.move, o); }
    let t = 0; const tick = () => { feel.scale(DT); step(); t += DT; run(t); }; run(0); for (let i = 0; i < Math.round((o.t0 || 0) / DT); i++) tick();
    const H = renderer.domElement.height; debug.path = o.path ?? true;
    for (let i = 0; i < n; i++) {
      const f = fighters[o.follow ?? 0], cx = o.at ? o.at[0] : f.body.pos[0], cz = o.at ? o.at[2] : f.body.pos[2] + (o.ahead ?? 0.5), cy = o.at ? o.at[1] : o.cy ?? 0.95;
      views.forEach((v, r) => draw(aim(v, cx, cy, cz, w, h, ppm), (i % cols) * w, H - (Math.floor(i / cols) * views.length + r + 1) * h, w, h)); debug.flush();
      const k = Math.round(dt / DT); for (let s = 0; s < k; s++) tick();
    }
    return log.slice(-14);
  },
  render() { const f = fighters[0]; if (!f) return; const w = innerWidth, h = innerHeight; if (canvas.width !== w || canvas.height !== h) renderer.setSize(w, h); draw(aim('game', f.body.pos[0], 0.9, f.body.pos[2], w, h, w / 8.4 * (q.get('zoom') || 1.6)), 0, 0, w, h); },
};

weapons = await loadWeapons(WE); weapons.material = plainRigid(weapons.map); weapons.plain = plainRigid(null);
await T.scene({ enemy: q.get('enemy') || 'frais', weapon: q.get('weapon') || 'epee', dist: +(q.get('dist') || 1.5) });
T.render(); window.READY = true;

if (!q.get('still')) {
  const bar = document.getElementById('b'), text = document.getElementById('t'), add = (n, f) => { const b = document.createElement('button'); b.textContent = n; b.onclick = f; bar.append(b); };
  let weapon = 'epee', enemy = 'frais'; const again = () => T.scene({ weapon, enemy, dist: 1.5 });
  for (const w of Object.keys(WEAPONS)) add(w, () => { weapon = w; again(); }); for (const e of Object.keys(ENEMIES)) add(e, () => { enemy = e; again(); });
  for (const m of Object.keys(MOVES)) add(m, () => blow(fighters[0], m)); add('capsules', () => (debug.on = !debug.on)); add('again', again);
  let last = performance.now(), acc = 0; const loop = (now) => { const real = Math.min(0.05, (now - last) / 1000); last = now; acc += real * feel.scale(real); while (acc >= DT) { step(); acc -= DT; } T.render(); text.textContent = log.slice(-8).join('\n'); requestAnimationFrame(loop); }; requestAnimationFrame(loop);
}
