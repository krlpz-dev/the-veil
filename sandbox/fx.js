// Every effect in the real picture: a place, the hero and his blade, two of the dead, one button per effect.
// ?zone=foret|ruines|cour  ?weapon=epee  ?life=1  ?dark=0..1  ?still=1: nothing moves by itself, window.T drives it.
import { Vector3 } from 'three';
import { Stage } from '../src/gfx/stage.js';
import { loadChar, loadWeapons } from '../src/anim/assets.js';
import { Body } from '../src/actors/body.js';
import { phys } from '../src/physics/phys.js';
import { makeWorld } from '../src/world/collide.js';
import { MOVES } from '../src/data/weapons.js';
import { ZONES } from './gfx_zones.js';

const Q = new URLSearchParams(location.search), STILL = Q.has('still'), BASE = Q.get('assets') || '../assets/', DT = 1 / 120;
if (STILL) document.body.classList.add('still');
const stage = new Stage(document.getElementById('c'), { width: +(Q.get('q') || 540), adaptive: !STILL, debug: true }), fx = stage.fx;
const fit = () => stage.resize(innerWidth, innerHeight, Math.min(devicePixelRatio, 3));
addEventListener('resize', fit); fit();

const V = (x, y, z) => new Vector3(x, y, z), A = V(0, 0, 0), B = V(0, 0, 0), assets = {}, people = [];
let weapons, time = 0, acc = 0;
async function person(id, x, z, yaw, weapon) {
  const a = assets[id] || (assets[id] = await loadChar(BASE + 'chars/', id).catch(() => loadChar(BASE + 'chars/', 'frais'))), body = new Body(a, (k) => stage.charMaterial({ ...k.maps, flesh: k.flesh }), weapons);
  stage.scene.add(body.group); stage.addCaster(body.group); if (weapon) body.equip(weapon);
  const p = { id, body, x, z, yaw, speed: 0, moveYaw: yaw, eyes: id === 'hero' ? 0 : 0.8, phase: 'free' };
  body.owner = p; body.x = x; body.z = z; body.yaw = yaw; people.push(p); return p;
}
// One blow of the hero, with the trail the game gives it.
function strike(p, name = 'light1') {
  const m = MOVES[name]; p.move = m;
  p.body.anim.play(m.clip, { wind: m.wind, hit: m.hit, end: m.end, onPhase: (f) => { p.phase = f === 'end' ? 'free' : f; p.since = 0; } }); p.phase = 'wind'; p.since = 0;
}
function step(dt, real = dt) {
  time += dt; acc += dt;
  while (acc > DT * 0.5) {
    acc -= DT;
    for (const p of people) {
      const b = p.body; if (b.dead) { b.update(DT); continue; }
      let s = p.speed; if (p.move && b.anim.act?.blow) { const d = (p.move.step || 0) * b.anim.drive; p.x += Math.sin(p.yaw) * d; p.z += Math.cos(p.yaw) * d; s = 0; }
      p.x += Math.sin(p.moveYaw) * s * DT; p.z += Math.cos(p.moveYaw) * s * DT; b.anim.loco(s, p.moveYaw); b.x = p.x; b.z = p.z; b.yaw = p.yaw; p.since += DT; b.update(DT);
    }
    phys.step(DT);
  }
  T.tick?.(dt, time);
  for (const p of people) {
    const b = p.body;
    if (p.id === 'hero') {
      const k = p.phase === 'hit' ? 0.9 : p.phase === 'wind' && p.since > p.move.wind - 0.05 ? 0.5 : p.phase === 'recover' && p.since < 0.06 ? 0.45 : 0;
      if (b.blade.on && (k > 0 || p.cutting)) { fx.trail('hero', A.set(b.blade.ax, b.blade.ay, b.blade.az), B.set(b.blade.bx, b.blade.by, b.blade.bz), k); p.cutting = k > 0; }
    } else if (!b.dead && b.eye(A, 'l') && b.eye(B, 'r')) fx.eyes(p, A, B, p.eyes, Math.min(1, Math.max(0, Math.cos(p.yaw + (b.lookYaw || 0)) * 0.5 + 0.65)));
  }
  const h = T.hero; stage.hero = h; stage.cam.target.set(h.x, 0, h.z);
  stage.render(dt, time, real);
}

const T = window.T = {
  stage, V, people, step: (dt = 1 / 30, n = 1) => { for (let i = 0; i < n; i++) step(dt); }, strike: (n) => strike(T.hero, n), person, phys,
  // A blow of the hero on the one in front of him, from the left to the right of the screen.
  cut(amount = 1, kind = 'red', dx = 1, dy = -0.1, dz = -0.25, y = 1.2, x = T.foe.x, z = T.foe.z + 0.1) { fx.blood(V(x, y, z), V(dx, dy, dz).multiplyScalar(11), amount, kind, { from: T.hero }); },
  // Leaves only the hero, walks him somewhere.
  alone() { for (const p of people) if (p !== T.hero) { stage.removeCaster(p.body.group); p.body.dispose(); } people.length = 0; people.push(T.hero); },
  put(x, z, yaw = T.hero.yaw) { const h = T.hero; h.x = x; h.z = z; h.yaw = h.moveYaw = yaw; },
  dark(v) { stage.lights.dark = v; },
};
const at = (y) => V(T.foe.x, y, T.foe.z), buttons = {
  blow: () => T.strike('light1'), heavy: () => T.strike('heavy'), scratch: () => T.cut(0.2), wound: () => T.cut(0.55), kill: () => { T.cut(1); fx.gibs(at(1.1), V(1, 0, -0.2), 4); fx.glint(at(1.2)); stage.post.flash(); }, black: () => T.cut(0.8, 'black'), void: () => T.cut(0.8, 'void'),
  spurt: () => fx.spurt((o) => o.copy(at(1.4)), (o) => o.set(0.3, 1, 0.2), 4), souls: () => fx.soul(at(0.4), null, 8), sparks: () => fx.sparks(at(1.2), V(0.6, 0.4, 0.2), 14), wave: () => fx.wave(V(T.hero.x, 0, T.hero.z), 1.8), warn: () => { T.foe.eyes = T.foe.eyes > 1 ? 0.8 : 1.7; if (T.foe.eyes > 1) fx.glint(at(1.3), 1, 'warn'); },
  pool: () => stage.decals.pool(T.hero.x + 0.4, T.hero.z + 0.6, 0.7, 5), hurt: () => { stage.wisp.wound(0.5, V(-1, 0, 0.3)); stage.post.hit(0.6); }, fear: () => { stage.wisp.fear = stage.wisp.fear ? 0 : 1; }, low: () => stage.wisp.set(0.12), full: () => stage.wisp.set(1), white: () => stage.wisp.setWhite((T.white = 1 - (T.white || 0))), die: () => stage.wisp.die(), live: () => stage.wisp.revive(1),
  take: () => fx.void(T.foe.body, { dur: 1.1 }), blink: () => stage.post.lid(1, 0.3).then(() => stage.post.lid(0, 0.35)), dark: () => T.dark(stage.lights.dark > 0.5 ? 0 : 1), eye: () => { if (stage.eye.visible) { stage.eye.close(); T.dark(0); } else { stage.eye.open(T.hero.x, T.hero.z, 9); T.dark(1); } },
};
for (const k in buttons) { const b = document.createElement('button'); b.textContent = k; b.onclick = buttons[k]; document.getElementById('p').append(b); }
// Drag: the hero walks that way.
let from = null; addEventListener('pointerdown', (e) => { if (e.target.tagName !== 'BUTTON') from = [e.clientX, e.clientY]; }); addEventListener('pointerup', () => { from = null; T.hero.speed = 0; });
addEventListener('pointermove', (e) => { if (!from) return; const x = e.clientX - from[0], y = e.clientY - from[1], l = Math.hypot(x, y), h = T.hero; h.speed = l > 12 ? 4.4 : 0; if (l > 12) h.yaw = h.moveYaw = Math.atan2(x, y); });

const zone = Q.get('zone') || 'foret', spot = { foret: [0.1, 0.6], ruines: [0.2, -0.2], cour: [1.4, 0.2] }[zone], build = ZONES[zone]();
const [w] = await Promise.all([loadWeapons(BASE + 'weapons/'), stage.load(BASE), stage.prepare(build.biome)]);
weapons = w; weapons.material = stage.rigidMaterial({ map: w.map });
phys.setWorld(makeWorld(build));
T.hero = await person('hero', spot[0], spot[1], 1.9, Q.get('weapon') || 'epee');
T.foe = await person(zone === 'foret' ? 'frais' : 'ancien', spot[0] + 1.15, spot[1] - 0.45, -1.2); T.other = await person(zone === 'foret' ? 'frais_f' : 'ancien', spot[0] - 1.3, spot[1] - 3.4, 0.35);
stage.cam.target.set(spot[0], 0, spot[1]); stage.build(build); stage.wisp.follow(T.hero, true);
if (Q.has('life')) stage.wisp.revive(+Q.get('life')); if (Q.has('dark')) T.dark(+Q.get('dark'));
for (let i = 0; i < 3; i++) step(1 / 60); window.READY = true;
if (!STILL) { let last = performance.now(); const loop = (now) => { step(Math.min(0.05, (now - last) / 1000)); last = now; requestAnimationFrame(loop); }; requestAnimationFrame(loop); }
