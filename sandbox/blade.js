// Where the steel goes: the path of the point of the blade, as the player sees it, over the blow itself. Nothing here is used by the game.
// T.sheet({ weapon, clip, yaw, rolls, amps }): one cell per roll (or per amp), the instant of the crossing, the path of the tip and the line that was asked for (dashed).
// T.film({ weapon, clip, roll, amp, yaw, n, dt }): the same blow, instant after instant; raw: 'parry' plays a movement as it is, main: 'frais' somebody else. ?still=1: nothing moves by itself.
import * as THREE from 'three';
import { loadChar, loadWeapons } from '../src/anim/assets.js';
import { Body } from '../src/actors/body.js';
import { Strike } from '../src/combat/strike.js';
import { applyHit } from '../src/combat/apply.js';
import { phys } from '../src/physics/phys.js';
import { feel } from '../src/combat/feel.js';
import { WEAPONS, MOVES } from '../src/data/weapons.js';
import { ENEMIES } from '../src/data/enemies.js';
import { plainMaterial, plainRigid } from './plain.js';

const q = new URLSearchParams(location.search), DT = 1 / 120, CH = '../assets/chars/', WE = '../assets/weapons/', PITCH = (42 * Math.PI) / 180, S = Math.sin(PITCH), C = Math.cos(PITCH);
const canvas = document.getElementById('c'), over = document.getElementById('o'), g = over.getContext('2d'), renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true }); renderer.setClearColor(0x3a3d42);
const scene = new THREE.Scene(); scene.add(new THREE.GridHelper(40, 40, 0x6b6f66, 0x4b4f4c));
const DIST = { epee: 2, dague: 1.5, lance: 2.5, hache: 1.9, or: 2 }, GAP = { sword: 0.42, dagger: 0.16, spear: 0.7, axe: 0.34 }, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const cam = new THREE.PerspectiveCamera(16, 1, 1, 90), side = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 80), v = new THREE.Vector3(), assets = {}; let weapons = null, all = [];

async function make(type, x, z, yaw, weapon) {
  const def = ENEMIES[type], id = def?.char || type, a = (assets[id] ||= await loadChar(CH, id)), body = new Body(a, () => plainMaterial(a.maps, a.flesh), weapons); scene.add(body.group); if (weapon) body.equip(weapon);
  const f = { type, team: type === 'hero' ? 'hero' : 'dead', body, x, z, yaw, vx: 0, vz: 0, radius: def?.radius || 0.32, hp: 99, light: 1, alive: true, phase: 'free', wounds: { total: 0, seg: {} }, weapon, strike: null, did: [], onHit() {}, onFall() {} }; body.owner = f; body.x = x; body.z = z; body.yaw = yaw; body.breath = body.anim.time = 0.3; all.push(f); return f;
}
function step() { feel.now += DT;
  const h = all[0];
  for (const f of all) {
    const b = f.body;
    if (f.phase === 'wind' && f.target) f.yaw += Math.max(-12 * DT, Math.min(12 * DT, wrap(Math.atan2(f.target.x - f.x, f.target.z - f.z) - f.yaw)));
    if (f.move && f.phase !== 'free' && b.anim.act?.blow) { let d = (f.go ?? f.move.step ?? 0) * b.anim.drive; const e = f.target; if (e && f === h) d = Math.min(d, Math.max(0, Math.hypot(e.x - f.x, e.z - f.z) - e.radius - f.radius - (GAP[WEAPONS[f.weapon]?.class] ?? 0.4))); f.x += Math.sin(f.yaw) * d; f.z += Math.cos(f.yaw) * d; }
    b.anim.loco(0, f.yaw); b.x = f.x; b.z = f.z; b.yaw = f.yaw; b.update(DT);
    if (f.strike && f.phase === 'hit') for (const c of f.strike.step(all.filter((o) => o !== f))) { applyHit(f, c.target, c, f.move, WEAPONS[f.weapon] || null, {}); f.did.push(c); }
  }
  phys.step(DT);
}
function blow(f, clip, o = {}) {
  const m = (f.move = { ...(ENEMIES[f.type]?.blows?.[clip] || MOVES[clip] || MOVES.light1), ...o.move }); f.phase = 'wind'; f.strike = null; f.did = []; f.go = o.step; f.target = f === all[0] ? all[1] : all[0];
  f.body.anim.play(clip, { wind: m.wind, hit: m.hit, end: m.end, hold: o.hold, roll: o.roll, amp: o.amp, step: o.step, onPhase: (p) => { f.phase = p === 'end' ? 'free' : p; f.strike = p === 'hit' ? new Strike(f.body, m, WEAPONS[f.weapon] || null) : null; if (p === 'end' && f.next?.length) { const n = f.next.shift(); blow(f, n.clip || clip, { ...o, ...n }); } } });
  if (o.hold) f.free = o.hold;
}
async function begin(o) {
  for (const f of all) f.body.dispose(); all = []; phys.clear(); const w = o.weapon || 'epee', yaw = o.yaw ?? Math.PI, d = o.dist ?? DIST[w] ?? 2;
  await make(o.main || 'hero', 0, 0, yaw, o.main ? (ENEMIES[o.main]?.weapons?.[0] || null) : w); if (o.type !== null) await make(o.type || 'frais', Math.sin(yaw) * d, Math.cos(yaw) * d, yaw + Math.PI, ENEMIES[o.type]?.weapons?.[0] || null); for (let i = 0; i < 36; i++) step(); return all[0];
}
// Looks at (x, y, z) from where the player is, or from the side of the hero.
function view(kind, x, y, z, w, h, ppm, yaw) {
  if (kind === 'side' || kind === 'front') { const a = kind === 'side' ? yaw - Math.PI / 2 : yaw; side.left = -w / 2 / ppm; side.right = w / 2 / ppm; side.top = h / 2 / ppm; side.bottom = -h / 2 / ppm; side.position.set(x + Math.sin(a) * 30, y + 2, z + Math.cos(a) * 30); side.lookAt(x, y, z); side.updateProjectionMatrix(); side.updateMatrixWorld(); return side; }
  const vh = h / ppm, d = vh / 2 / Math.tan((8 * Math.PI) / 180); cam.aspect = w / h; cam.near = Math.max(0.5, d - 30); cam.far = d + 40; cam.position.set(x, y + S * d, z + C * d); cam.lookAt(x, y, z); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); return cam;
}
function draw(c, x, y, w, h) { const H = renderer.domElement.height; renderer.setViewport(x, H - y - h, w, h); renderer.setScissor(x, H - y - h, w, h); renderer.setScissorTest(true); renderer.render(scene, c); }
function px(c, p, x, y, w, h) { v.set(p[0], p[1], p[2]).project(c); return [x + ((v.x + 1) / 2) * w, y + ((1 - v.y) / 2) * h]; }
function size(w, h) { renderer.setPixelRatio(1); renderer.setSize(w, h); renderer.setScissorTest(false); renderer.clear(); over.width = w; over.height = h; g.clearRect(0, 0, w, h); g.font = '11px system-ui'; }
const INK = { wind: 'rgba(170,180,190,.55)', hit: '#ffb060', recover: 'rgba(120,150,170,.55)' };
function trace(c, path, x, y, w, h) { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); for (let i = 1; i < path.length; i++) { const a = px(c, path[i - 1], x, y, w, h), b = px(c, path[i], x, y, w, h); g.strokeStyle = INK[path[i][3]] || 'transparent'; g.lineWidth = path[i][3] === 'hit' ? 3 : 1; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); } g.restore(); }
const side1 = (clip) => (clip === 'light2' || clip === 'slash2' ? -1 : 1);
// The direction this roll should have on the screen, for this facing.
function line(clip, roll, yaw) { const w = side1(clip), r = roll * w + (clip === 'rise' ? 1.35 : 0); return [w * Math.cos(r) * Math.cos(yaw), w * (C * Math.sin(r) + S * Math.cos(r) * Math.sin(yaw))]; }

const T = window.T = {
  all: () => all, step(dt = DT) { for (let i = 0, n = Math.max(1, Math.round(dt / DT)); i < n; i++) step(); T.render(); }, render() { const h = all[0]; if (!h) return; const W = innerWidth, H = innerHeight; if (canvas.width !== W || canvas.height !== H) size(W, H); draw(view('game', h.x, 0.9, h.z - 0.6, W, H, (W / 8.4) * 1.6), 0, 0, W, H); },
  begin, blow: (clip, o) => blow(all[0], clip, o),
  async sheet(o = {}) {
    const list = o.amps ? o.amps.map((amp) => ({ amp, roll: o.roll || 0 })) : (o.rolls || [-1.05, -0.7, -0.35, 0, 0.35, 0.7, 1.05]).map((roll) => ({ roll, amp: o.amp })), clips = [].concat(o.clip || ['light1', 'light2']), yaws = [].concat(o.yaw ?? Math.PI), w = o.w || 170, h = o.h || 215, ppm = o.ppm || 65, out = []; size(list.length * w, clips.length * yaws.length * h); let r = 0;
    for (const clip of clips) for (const yaw of yaws) {
      for (let i = 0; i < list.length; i++) {
        const f = await begin({ ...o, yaw }), e = all[1], path = [], x = i * w, y = r * h, at = [Math.sin(yaw) * 0.95, 1, Math.cos(yaw) * 0.95]; let c = null, a0 = null, shot = false; blow(f, clip, { ...o, ...list[i] });
        for (let n = 0; n < 200 && f.phase !== 'free'; n++) {
          step(); const b = f.body.blade; path.push([b.bx, b.by, b.bz, f.phase]); const az = wrap(Math.atan2(b.bx - f.x, b.bz - f.z) - f.yaw);
          if (!shot && ((f.phase === 'hit' && a0 !== null && a0 * az <= 0) || f.phase === 'recover')) { shot = true; c = view('game', ...at, w, h, ppm, yaw).clone(); draw(c, x, y, w, h); } if (f.phase === 'hit') a0 = az;
        }
        const d = line(clip, list[i].roll, yaw), k = e ? e.body.capsules.find((q) => q.seg === 1) : null, m = px(c, k ? [e.x, 1.2, e.z] : [Math.sin(yaw) * 1.6, 1.2, Math.cos(yaw) * 1.6], x, y, w, h); trace(c, path, x, y, w, h);
        if (clip !== 'heavy' && clip !== 'chop') { g.setLineDash([3, 4]); g.strokeStyle = '#6fe0ff'; g.lineWidth = 1; g.beginPath(); g.moveTo(m[0] - d[0] * 78, m[1] + d[1] * 78); g.lineTo(m[0] + d[0] * 78, m[1] - d[1] * 78); g.stroke(); g.setLineDash([]); g.fillStyle = '#6fe0ff'; g.fillRect(m[0] + d[0] * 78 - 2.5, m[1] - d[1] * 78 - 2.5, 5, 5); }
        g.fillStyle = '#cfc6ae'; g.fillText(`${o.weapon || 'epee'} ${clip} r ${list[i].roll} a ${list[i].amp ?? 0.5} ${f.did.length ? 'seg ' + f.did[0].seg + ' t ' + f.did[0].t.toFixed(2) : 'air'}`, x + 4, y + 12); out.push(f.did.length);
      } r++;
    } return out.join(' ');
  },
  // o.next: [{ clip, roll, amp }] the blows that follow. views: 'game' | 'side' | 'front'
  async film(o = {}) {
    const f = await begin(o), views = o.views || ['game', 'side'], n = o.n || 12, dt = o.dt || 0.045, w = o.w || 130, h = o.h || 190, ppm = o.ppm || 80, cols = o.cols || n, band = Math.ceil(n / cols), yaw = f.yaw, path = []; size(cols * w, views.length * h * band); if (o.next) f.next = o.next.slice(); if (o.raw) f.body.anim.play(o.raw, { dur: o.dur }); else blow(f, o.clip || 'light1', o); if (o.who) blow(all[o.who], o.act, {}); for (let i = 0; i < Math.round((o.t0 || 0) / DT); i++) step();
    for (let i = 0; i < n; i++) {
      views.forEach((k, r) => { const c = view(k, o.at ? o.at[0] : f.x + Math.sin(yaw) * (o.ahead ?? 0.5), o.cy ?? 1, o.at ? o.at[1] : f.z + Math.cos(yaw) * (o.ahead ?? 0.5), w, h, ppm, yaw), x = (i % cols) * w, y = (Math.floor(i / cols) * views.length + r) * h; draw(c, x, y, w, h); trace(c, path.slice(-10), x, y, w, h); g.fillStyle = '#cfc6ae'; if (!r) g.fillText(`${(i * dt + (o.t0 || 0)).toFixed(2)} ${f.phase}`, x + 3, y + 11); });
      for (let s = 0; s < Math.round(dt / DT); s++) { if (o.recoil && i * dt + s * DT >= o.recoil) { f.body.anim.recoil(0.6); o.recoil = 0; } if (f.free && i * dt > f.free) { f.free = 0; f.body.anim.release(); if (o.then) Object.assign(f.body.anim.act, o.then); } step(); const b = f.body.blade; path.push([b.bx, b.by, b.bz, f.phase]); }
    } return f.did.map((c) => `${c.seg}@${c.t.toFixed(2)}`).join(' ');
  },
};
weapons = await loadWeapons(WE); weapons.material = plainRigid(weapons.map); weapons.plain = plainRigid(null); await begin({ weapon: q.get('weapon') || 'epee', yaw: +(q.get('yaw') || Math.PI) }); T.render(); window.READY = true;

if (!q.get('still')) {
  const bar = document.getElementById('b'), add = (n, f) => { const b = document.createElement('button'); b.textContent = n; b.onclick = f; bar.append(b); }; let weapon = 'epee', run = true;
  for (const w in WEAPONS) add(w, () => { weapon = w; begin({ weapon }); }); for (const r of [-1.05, -0.5, 0, 0.5, 1.05]) for (const c of ['light1', 'light2']) add(`${c === 'light1' ? '<' : '>'} ${r}`, () => blow(all[0], c, { roll: r })); add('sheet', () => { run = false; T.sheet({ weapon }); });
  let last = performance.now(), acc = 0; const loop = (now) => { acc += Math.min(0.05, (now - last) / 1000); last = now; if (run) { while (acc >= DT) { step(); acc -= DT; } T.render(); } requestAnimationFrame(loop); }; requestAnimationFrame(loop);
}
