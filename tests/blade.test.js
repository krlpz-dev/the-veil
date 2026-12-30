// The blade that a finger draws: the plane of the cut, how much of himself he puts in it, the blow that rises, the parry and what it does to the dead.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { WEAPONS, MOVES, nearer, shorter } from '../src/data/weapons.js';
import { ENEMIES } from '../src/data/enemies.js';
import { wrapPi } from '../src/core/mathx.js';
import { BLADES, readChar } from '../src/anim/assets.js';
import { J, NJ, JOINTS, SEG } from '../src/anim/skeleton.js';
import { Body } from '../src/actors/body.js';
import { Strike } from '../src/combat/strike.js';
import { applyHit } from '../src/combat/apply.js';
import { phys } from '../src/physics/phys.js';

const DT = 1 / 120, CHARS = new URL('../public/assets/chars/', import.meta.url), KNOWN = new Map(), ARMS = Object.keys(BLADES).filter((k) => WEAPONS[k]);
const asset = (id) => { if (!KNOWN.has(id)) KNOWN.set(id, readChar(id, (n) => fs.readFileSync(new URL(n, CHARS)))); return KNOWN.get(id); };
const steel = JSON.parse(fs.readFileSync(new URL('../weapons/weapons.json', CHARS))), arms = { defs: Object.fromEntries(Object.keys(BLADES).map((k) => [k, { ...BLADES[k], ...steel[k] }])), meshes: {} };
const FAR = { epee: 1.9, dague: 1.5, dame: 1.5, serment: 2, levee: 2, lance: 2.3, hache: 1.9, or: 1.9, fourche: 2.2, serpe: 1.5, gourdin: 1.75, troncon: 1.4, beche: 2, faux: 2, epee_rouillee: 1.9, hachette: 1.6,
  courte: 1.6, espadon: 2.1, fauchon: 1.7, estoc: 2, masse: 1.7, marteau: 1.75, pic: 1.6, barbue: 1.75, epieu: 2.2, hallebarde: 2, vouge: 2.2, stylet: 1.45, coutelas: 1.5, obsidienne: 1.9, echarde: 1.5, aiguillon: 2.3, couperet: 1.8, longue: 2, flamberge: 2.1, bourreau: 1.95, bardiche: 1.95, etoile: 1.75, crochue: 1.7, pertuisane: 2.25, givre: 2,
  supplice: 1.95, masse_apprenti: 1.9, besogne: 1.95, patience: 1.95, dette: 1.95, depart: 1.95, inachevee: 1.95, langue: 2, relevee: 1.95, silence: 1.55, sans_repos: 1.85, mere: 2.15, verglas: 1.9, juge: 1.95, heure: 1.95, alene: 2.05, fendu: 1.45,
  pieu: 2.1, massue: 1.6, tisonnier: 1.75, maillet: 1.7, gaffe: 2.3, baton: 2.1, procession: 2.3, cavaliere: 2.4, noyes: 2.35, corbin: 2.2, tranchoir: 1.5, guisarme: 2.2, veuve: 2, couteau: 1.45, misericorde: 1.5, gauche: 1.5, ivoire: 1.5, lansquenet: 1.65, batarde: 1.95, messer: 1.8, guivre: 1.45, scie: 1.6, capitaine: 1.95, chasse: 1.75, tombes: 1.5, rapiere: 1.9, siege: 2.15, fournaises: 2, danoise: 2, gravee: 1.75, mailloche: 1.9, hiver: 1.85, fondeur: 1.85 }, TIMES = { wind: 0.19, hit: 0.12, end: 0.34 };
const PITCH = (42 * Math.PI) / 180, UP = Math.cos(PITCH), IN = Math.sin(PITCH); // the camera of the game: up the glass is a bit of up and a bit of far

class Yard {
  constructor() { this.all = []; phys.clear(); }
  add(type, { x = 0, z = 0, yaw = 0, weapon = null, hp = 99 } = {}) {
    const def = ENEMIES[type], body = new Body(asset(def?.char || type), null, arms); if (weapon) body.equip(weapon); if (weapon && type === 'hero') body.anim.carry(true, false);
    const f = { type, team: type === 'hero' ? 'hero' : 'dead', body, x, z, yaw, vx: 0, vz: 0, radius: def?.radius || 0.32, hp, light: 1, alive: true, phase: 'free', iframe: false, wounds: { total: 0, seg: {} }, weapon, mods: {}, strike: null, did: [], onHit() {}, onFall(px, pz, y) { this.x = px; this.z = pz; this.yaw = y; } };
    body.owner = f; body.x = x; body.z = z; body.yaw = yaw; this.all.push(f); return f;
  }
  // through: the steel passes, nobody is struck, nothing bites
  blow(f, clip, o = {}) {
    f.target = this.all.find((e) => e !== f && e.alive) || null; const m = (f.move = { ...(MOVES[clip] || MOVES.light1), clip, ...TIMES, ...o.move }); if (f.body.asset.arms && m.step > 0 && o.move?.step === undefined) m.step = nearer(m.step, shorter(WEAPONS[f.weapon], m.clip, o.amp)); f.phase = 'wind'; f.strike = null;
    const p = { wind: m.wind, hit: m.hit, end: m.end, blend: o.blend, hold: o.hold, onPhase: (s) => { f.phase = s === 'end' ? 'free' : s; f.strike = s === 'hit' && !o.through ? new Strike(f.body, m, WEAPONS[f.weapon]) : null; } }; for (const k of ['roll', 'amp', 'step']) if (o[k] !== undefined) p[k] = o[k];
    return f.body.anim.play(clip, p);
  }
  step() {
    for (const f of this.all) {
      const b = f.body;
      if (f.alive) {
        if (f.phase === 'wind' && f.target) f.yaw += Math.max(-12 * DT, Math.min(12 * DT, wrapPi(Math.atan2(f.target.x - f.x, f.target.z - f.z) - f.yaw)));
        let d = f.phase !== 'free' && f.move ? (f.move.step || 0) * b.anim.drive : 0; if (d && f.type === 'hero') for (const e of this.all) if (e !== f && e.alive) d = Math.min(d, Math.max(0, (e.x - f.x) * Math.sin(f.yaw) + (e.z - f.z) * Math.cos(f.yaw) - e.radius - f.radius - 0.34));
        f.x += Math.sin(f.yaw) * d; f.z += Math.cos(f.yaw) * d; b.anim.loco(0, f.yaw); b.x = f.x; b.z = f.z; b.yaw = f.yaw;
      }
      b.update(DT); if (f.strike && f.phase === 'hit') for (const c of f.strike.step(this.all.filter((o) => o !== f && o.team !== f.team))) { applyHit(f, c.target, c, f.move, WEAPONS[f.weapon] || null, f.mods); f.did.push(c); }
    }
    phys.step(DT);
  }
  run(s, each) { for (let i = 0; i < Math.round(s / DT); i++) { this.step(); if (each && each(i * DT) === false) return; } }
  end() { for (const f of this.all) f.body.dispose(); phys.clear(); }
}
const pair = (weapon, o = {}) => { const y = new Yard(), h = y.add('hero', { weapon, yaw: o.yaw || 0 }), d = o.dist ?? FAR[weapon], e = o.alone ? null : y.add(o.type || 'frais', { x: Math.sin(o.yaw || 0) * d, z: Math.cos(o.yaw || 0) * d, yaw: (o.yaw || 0) + Math.PI }); y.run(0.3); return { y, h, e }; };
const local = (h, x, z) => { const c = Math.cos(h.yaw), s = Math.sin(h.yaw), dx = x - h.x, dz = z - h.z; return [dx * c - dz * s, dx * s + dz * c]; };
// Joints seen from the feet of the body: the fastest, and the greatest change of speed in one step.
function joints(f) { const n = NJ * 3, p = new Float32Array(n), v = new Float32Array(n), r = { speed: 0, jump: 0, who: '', at: '' }; let k = 0; return Object.assign(r, { see(t) { const b = f.body; for (let j = 0; j < NJ; j++) { let s = 0, u = 0; for (let c = 0; c < 3; c++) { const i = j * 3 + c, q = b.pos[i] - (c === 0 ? f.x : c === 2 ? f.z : 0), w = (q - p[i]) / DT; if (k > 0) s += w * w; if (k > 1) u += (w - v[i]) ** 2; v[i] = w; p[i] = q; } s = Math.sqrt(s); u = Math.sqrt(u); if (s > r.speed) { r.speed = s; r.who = `${JOINTS[j]} ${t.toFixed(3)}`; } if (u > r.jump) { r.jump = u; r.at = `${JOINTS[j]} ${t.toFixed(3)}`; } } k++; } }); }
// One cut through somebody who stands there: which way the point goes on the glass when it is on him, how high, how low the steel comes, how wide the arc is.
function cut(weapon, clip, o = {}) {
  const { y, h, e } = pair(weapon, o), r = { ang: null, y: 0, up: 0, low: 9, wide: 0, did: 0, joints: joints(h) }; let a0 = null, lo = 9, hi = -9; y.blow(h, clip, { through: true, ...o });
  y.run(1, (t) => {
    const b = h.body.blade; r.joints.see(t); r.low = Math.min(r.low, b.by); if (h.phase !== 'hit') return; const D = Math.hypot(e.x - h.x, e.z - h.z), [gx, gz] = local(h, b.ax, b.az), [tx, tz] = local(h, b.bx, b.bz), rg = Math.hypot(gx, gz), rt = Math.hypot(tx, tz), u = Math.abs(rt - rg) > 0.05 ? Math.min(1, Math.max(0, (D - rg) / (rt - rg))) : 0.5, az = Math.atan2(gx + (tx - gx) * u, gz + (tz - gz) * u), at = Math.atan2(tx, tz); lo = Math.min(lo, at); hi = Math.max(hi, at); r.wide = hi - lo;
    if (r.ang === null && a0 !== null && a0 * az <= 0 && Math.abs(a0 - az) < 1) { const vx = b.bx - b.qx, vy = b.by - b.qy, vz = b.bz - b.qz; r.ang = Math.atan2(vy * UP - vz * IN, vx); r.y = b.ay + (b.by - b.ay) * u; r.up = vy / DT; } a0 = az;
  }); y.end(); return r;
}
const asked = (clip, roll, yaw) => { const w = clip === 'light2' ? -1 : 1, r = w * roll + (clip === 'rise' ? 1.35 : 0); return Math.atan2(w * (UP * Math.sin(r) + IN * Math.cos(r) * Math.sin(yaw)), w * Math.cos(r) * Math.cos(yaw)); };
const deg = (a) => Math.round((a * 180) / Math.PI);

test('without roll and amp a blow is what it was: no plane, no exaggeration, no other start', () => {
  const { y, h } = pair('epee'); y.blow(h, 'light1', { through: true }); const { anim, aim, feet } = h.body; assert.equal(anim.act.drawn, false);
  y.run(0.6, () => { assert.equal(aim.rot[0], 0); assert.equal(aim.lean[0], 0); assert.equal(aim.sink[0], 0); assert.equal(aim.haul[0], 0); assert.equal(anim.amp[0], 0.5); assert.equal(feet.soft, 0); }); y.end();
});

test('the point follows the line that was asked, with every weapon, and passes on the body', () => {
  const bad = []; for (const w of ARMS) for (const clip of ['light1', 'light2']) for (const roll of [-1.05, -0.55, 0, 0.55, 1.05]) {
    const r = cut(w, clip, { roll, amp: 0.5, yaw: Math.PI }), off = r.ang === null ? 9 : Math.abs(wrapPi(r.ang - asked(clip, roll, Math.PI))), n = `${w} ${clip} ${roll}: ${r.ang === null ? 'no crossing' : deg(r.ang)} for ${deg(asked(clip, roll, Math.PI))}, y ${r.y.toFixed(2)}, low ${r.low.toFixed(2)}`;
    if (off > 0.45 || r.y < 0.35 || r.y > 1.62 || r.low < -0.02) bad.push(n);
  } assert.deepEqual(bad, []);
});

test('whatever the line, somebody who stands at the usual distance is struck', () => {
  const bad = []; for (const w of ARMS) for (const clip of ['light1', 'light2']) for (const roll of [-1.05, -0.5, 0.5, 1.05]) for (const amp of [0.2, 0.9]) { const { y, h } = pair(w, { dist: FAR[w] - 0.1 }); y.blow(h, clip, { roll, amp }); y.run(0.9); if (!h.did.length) bad.push(`${w} ${clip} ${roll} ${amp}`); y.end(); } assert.deepEqual(bad, []);
});

test('a wrist, an arm, the whole back: the arc opens with amp', () => {
  for (const w of ARMS) for (const clip of ['light1', 'light2']) { const [a, b, c] = [0, 0.5, 1].map((amp) => cut(w, clip, { roll: 0.3, amp })); assert.ok(a.wide < b.wide - 0.1 && b.wide < c.wide - 0.1, `${w} ${clip}: ${[a, b, c].map((r) => r.wide.toFixed(2))}`); for (const r of [a, b, c]) assert.ok(r.ang !== null && r.y > 0.35 && r.y < 1.62, `${w} ${clip} passes at ${r.y}`); }
});

test('the cut that rises comes from low and goes up through the body', () => {
  assert.ok(asset('hero').clips.has('rise')); for (const w of ARMS) { const r = cut(w, 'rise', { roll: 0, amp: 0.6, yaw: Math.PI }); assert.ok(r.ang !== null && r.up > 5, `${w}: ${r.up}`); assert.ok(Math.abs(wrapPi(r.ang - asked('rise', 0, Math.PI))) < (w === 'faux' ? 0.6 : 0.5), `${w}: ${deg(r.ang)} for ${deg(asked('rise', 0, Math.PI))}`); assert.ok(r.low > -0.02, `${w} digs ${r.low}`); const { y, h } = pair(w); y.blow(h, 'rise', { roll: 0, amp: 0.6 }); y.run(0.9); assert.ok(h.did.length, `${w} touches nobody`); y.end(); }
});

test('the blows that fall do fall, straight or across', () => {
  for (const w of ARMS) for (const clip of ['heavy', 'chop']) { if (!asset('hero').clips.has(clip)) continue; for (const roll of [-0.5, 0, 0.5]) { const { y, h } = pair(w, { dist: FAR[w] - 0.2 }); let top = 0, end = 9; y.blow(h, clip, { roll, amp: 0.7, move: { wind: 0.34, hit: 0.14, end: 0.5 } }); y.run(1.2, () => { if (h.phase === 'hit') { top = Math.max(top, h.body.blade.by); end = h.body.blade.by; } }); assert.ok(top - end > 0.7, `${w} ${clip} ${roll}: from ${top.toFixed(2)} to ${end.toFixed(2)}`); assert.ok(h.did.length, `${w} ${clip} ${roll} touches nobody`); y.end(); } }
});

test('blow after blow, and a finger that changes its mind: no joint is ever thrown', () => {
  for (const w of ARMS) for (const list of [[['light1', 0, 0.5], ['light2', 0, 0.5], ['light1', 0, 0.5]], [['light1', -0.9, 0.8], ['light2', 0.9, 0.3], ['light1', -0.9, 0.8]], [['light1', 0.9, 0.5], ['light2', 0.9, 0.5], ['heavy', 0.4, 0.8]]]) {
    const { y, h } = pair(w), s = joints(h); let i = 0; const next = () => { const [c, roll, amp] = list[i++]; y.blow(h, c, { roll, amp, blend: 0.07, through: true, move: c === 'heavy' ? { wind: 0.34 } : {} }); }; next();
    y.run(1.7, (t) => { const a = h.body.anim.act; if (a && h.phase === 'wind' && a.t > 0.08 && a.t < 0.15) { a.roll += 0.02; a.amp = Math.min(1, a.amp + 0.02); } if (a && h.phase === 'recover' && i < list.length && a.t > a.wind + a.hit + 0.1) next(); s.see(t); });
    assert.ok(s.speed < 28, `${w} ${list.map((l) => l[0])}: ${s.speed.toFixed(1)} m/s ${s.who}`); assert.ok(s.jump < 21, `${w} ${list.map((l) => l[0])}: ${s.jump.toFixed(1)} m/s in one step ${s.at}`); y.end();
  }
});

test('a hand never leaves the haft while the iron flies', () => {
  for (const roll of [-1.05, -0.5, 0, 0.5, 1.05]) { const { y, h } = pair('lance'), b = h.body, g = b.asset.grip.L.pos; let worst = 0, n = 0; y.blow(h, 'light1', { roll, amp: 0.5, through: true }); y.run(0.6, (t) => { const a = b.anim.act; if (h.phase !== 'hit' || !b.left.both || a.t > a.wind + a.hit * 0.7) return; const o = J.LeftHand, w = b.haft, dx = w.bx - w.ax, dy = w.by - w.ay, dz = w.bz - w.az, l = Math.hypot(dx, dy, dz), px = b.pos[o * 3] - w.ax, py = b.pos[o * 3 + 1] - w.ay, pz = b.pos[o * 3 + 2] - w.az, k = (px * dx + py * dy + pz * dz) / l; worst = Math.max(worst, Math.sqrt(Math.max(0, px * px + py * py + pz * pz - k * k))); n++; }); assert.ok(!n || worst < Math.hypot(...g) + 0.17, `roll ${roll}: ${worst.toFixed(2)} m from the wood`); y.end(); }
});

test('those who crawl are struck too, by a line of any angle', () => {
  const bad = []; for (const w of ARMS) for (const [clip, roll] of [['light1', -0.5], ['light1', 0.4], ['light2', 0.4], ['heavy', 0.3]]) { const { y, h, e } = pair(w, { dist: 1.6 }); e.body.sever(SEG.thighL); y.run(1.6); h.x = e.x; h.z = e.z - (FAR[w] - 0.35); y.run(0.3); y.blow(h, clip, { roll, amp: 0.6 }); let low = 9; y.run(0.9, () => { low = Math.min(low, h.body.blade.by); }); if (!h.did.length) bad.push(`${w} ${clip} ${roll} misses`); if (low < -0.03) bad.push(`${w} ${clip} ${roll} digs ${low.toFixed(2)}`); y.end(); } assert.deepEqual(bad, []);
});

test('parry: across the body in 0.07 s, held, then either the answer or nothing', () => {
  for (const w of ARMS) {
    const { y, h } = pair(w), b = h.body, s = joints(h); assert.ok(b.anim.clips.has('parry')); b.anim.play('parry', {}); const mid = () => { const k = b.blade, [x, z] = local(h, (k.ax + k.bx) / 2, (k.az + k.bz) / 2); return [x, (k.ay + k.by) / 2, z]; }; let there = null, moved = 0;
    y.run(0.26, (t) => { s.see(t); if (t > 0.074 && !there) there = mid(); else if (there) moved = Math.max(moved, Math.hypot(...mid().map((v, i) => v - there[i]))); });
    assert.ok(there[2] > 0.15 && there[1] > 0.95 && there[1] < 1.75, `${w} is at ${there.map((v) => v.toFixed(2))}`); assert.ok(moved < 0.12, `${w} moves ${moved.toFixed(2)} m while it holds`); const k = b.blade; assert.ok(Math.abs(local(h, k.bx, k.bz)[0] - local(h, k.ax, k.az)[0]) > 0.35 * (h.body.def.blade[1] - h.body.def.blade[0]), `${w} is not across the body`);
    b.anim.recoil(0.6); assert.equal(b.anim.act.name, 'answer'); y.run(0.12, (t) => s.see(t)); y.blow(h, 'light1', { roll: 0.3, amp: 0.6, through: true }); y.run(0.7, (t) => s.see(t)); assert.equal(h.phase, 'free'); assert.ok(s.speed < 30, `${w}: ${s.speed.toFixed(1)} m/s ${s.who}`); y.end();
    const z = pair(w); let over = false; z.h.body.anim.play('parry', { onPhase: (p) => { over = p === 'end'; } }); z.y.run(1.1); assert.ok(over); assert.equal(z.h.body.anim.act, null); z.y.end();
  }
});

test('after a parry his left hand comes down in front of him, never behind his back', () => {
  const bad = []; for (const w of ARMS) for (const met of [false, true]) {
    const { y, h } = pair(w), b = h.body, c = J.Spine * 3, o = J.LeftHand * 3; y.run(0.5); b.anim.play('parry', {}); y.run(0.12); if (met) b.anim.recoil(0.6); let far = 0;
    y.run(1.3, () => { const [x, z] = local(h, b.pos[o], b.pos[o + 2]), [u, v] = local(h, b.pos[c], b.pos[c + 2]); if (Math.abs(x - u) < 0.26 && b.pos[o + 1] < b.pos[c + 1] + 0.2) far = Math.max(far, v - z); }); if (far > 0.08) bad.push(`${w}${met ? ', met' : ''}: ${far.toFixed(2)} m`); y.end();
  } assert.deepEqual(bad, []);
});

test('parried: every one of the dead is thrown open, long enough to be read', () => {
  for (const type of ['frais', 'frais_f', 'ancien', 'noble', 'abomination']) {
    const y = new Yard(), f = y.add(type), b = f.body, s = joints(f); y.run(0.4); assert.ok(b.anim.clips.has('parried'), type); b.anim.play('parried', { dur: 0.9 }); let open = 0, back = 9;
    y.run(0.9, (t) => { s.see(t); const c = J.Spine, r = local(f, b.pos[J.RightHand * 3], b.pos[J.RightHand * 3 + 2]), l = local(f, b.pos[J.LeftHand * 3], b.pos[J.LeftHand * 3 + 2]), m = local(f, b.pos[c * 3], b.pos[c * 3 + 2]); if (t > 0.15 && t < 0.6 && Math.hypot(r[0] - l[0], r[1] - l[1]) > 0.55 * b.scale) open++; if (t > 0.1 && t < 0.5) back = Math.min(back, r[1] - m[1]); });
    assert.ok(open > 40, `${type}: arms open for ${open} steps`); assert.ok(back < 0.05, `${type}: the striking hand stays in front (${back.toFixed(2)})`); assert.ok(s.jump < 21, `${type}: ${s.jump.toFixed(1)} ${s.at}`); y.end();
  }
});
