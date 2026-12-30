import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Sphere, Vector3 } from 'three';
import { bus } from '../src/core/bus.js';
import { makeRng } from '../src/core/rng.js';
import { WEAPONS, MOVES, nearer, shorter } from '../src/data/weapons.js';
import { ENEMIES, LEFT } from '../src/data/enemies.js';
import { wrapPi } from '../src/core/mathx.js';
import { BLADES, readChar } from '../src/anim/assets.js';
import { J, SEG, SUBTREE, isLimb } from '../src/anim/skeleton.js';
import { Body } from '../src/actors/body.js';
import { Strike } from '../src/combat/strike.js';
import { resolve } from '../src/combat/resolve.js';
import { applyHit } from '../src/combat/apply.js';
import { makeFeel } from '../src/combat/feel.js';
import { phys } from '../src/physics/phys.js';

const DT = 1 / 120, CHARS = new URL('../public/assets/chars/', import.meta.url), KNOWN = new Map();
const have = (id) => fs.existsSync(new URL(`${id}.anim.json`, CHARS)) && fs.existsSync(new URL(`${id}.glb`, CHARS));
const asset = (id) => { if (!KNOWN.has(id)) KNOWN.set(id, readChar(id, (n) => fs.readFileSync(new URL(n, CHARS)))); return KNOWN.get(id); };
const DEAD = ['frais', 'frais_f', 'ancien', 'abomination', 'noble'].filter(have);
const steel = (() => { try { return JSON.parse(fs.readFileSync(new URL('../weapons/weapons.json', CHARS))); } catch { return {}; } })();
const arms = { defs: Object.fromEntries(Object.keys(BLADES).map((k) => [k, { ...BLADES[k], ...steel[k] }])), meshes: {} };

// ---------------------------------------------------------------- a small yard: fighters without a mind
class Yard {
  constructor() { this.all = []; this.t = 0; phys.clear(); }
  add(type, { x = 0, z = 0, yaw = 0, weapon = null, hp } = {}) {
    const def = ENEMIES[type], body = new Body(asset(def?.char || type), null, arms); if (weapon) body.equip(weapon);
    const f = { type, team: type === 'hero' ? 'hero' : 'dead', body, x, z, yaw, vx: 0, vz: 0, speed: 0, go: null, radius: def?.radius || 0.32, hp: hp ?? def?.hp ?? 1, light: 1, alive: true, phase: 'free', iframe: false, wounds: { total: 0, seg: {} }, weapon, mods: {}, strike: null, log: [],
      onHit(r, c) { this.log.push([r, c]); }, onFall(px, pz, y) { this.x = px; this.z = pz; this.yaw = y; } };
    body.owner = f; body.x = x; body.z = z; body.yaw = yaw; this.all.push(f); return f;
  }
  blow(f, name, o = {}) {
    if (f.type === 'hero') { f.target = null; let bd = 3.6; for (const e of this.all) { const d = Math.hypot(e.x - f.x, e.z - f.z); if (e !== f && e.alive && d < bd) { bd = d; f.target = e; } } }
    const own = ENEMIES[f.type]?.blows?.[name], m = (f.move = { ...(own ? { clip: name, ...own } : MOVES[name] || LEFT[name]), ...o }); if (f.body.asset.arms && m.step > 0 && o.step === undefined) m.step = nearer(m.step, WEAPONS[f.weapon] ? shorter(WEAPONS[f.weapon], m.clip || name) : undefined); f.phase = 'wind'; f.strike = null; f.did = [];   // as in the game: long arms, a shorter step
    f.body.anim.play(m.clip || name, { wind: m.wind, hit: m.hit, end: m.end, hold: o.hold, mirror: o.mirror, onPhase: (p) => { f.phase = p === 'end' ? 'free' : p; f.strike = p === 'hit' ? new Strike(f.body, m, WEAPONS[f.weapon] || null) : null; } }); return m;
  }
  step(dt = DT) {
    this.t += dt;
    for (const f of this.all) {
      const b = f.body;
      if (f.alive) {
        if (f.phase === 'wind' && f.target) f.yaw += Math.max(-12 * dt, Math.min(12 * dt, wrapPi(Math.atan2(f.target.x - f.x, f.target.z - f.z) - f.yaw)));
        const go = f.go ?? f.yaw, d = f.phase !== 'free' && f.move ? this.room(f, (f.move.step || 0) * b.anim.drive) : 0; f.vx = Math.sin(go) * f.speed + (Math.sin(f.yaw) * d) / dt; f.vz = Math.cos(go) * f.speed + (Math.cos(f.yaw) * d) / dt;
        f.x += f.vx * dt; f.z += f.vz * dt; b.anim.loco(f.phase === 'free' ? f.speed : 0, go); b.x = f.x; b.z = f.z; b.yaw = f.yaw;
      }
      b.update(dt);
      if (f.strike && f.phase === 'hit') for (const c of f.strike.step(this.all.filter((o) => o !== f && o.team !== f.team))) { const r = applyHit(f, c.target, c, f.move, WEAPONS[f.weapon] || null, f.mods); f.did.push([c, r]); }
    }
    phys.step(dt);
  }
  room(f, d) { if (f.type !== 'hero') return d; for (const e of this.all) if (e !== f && e.alive) { const g = (e.x - f.x) * Math.sin(f.yaw) + (e.z - f.z) * Math.cos(f.yaw); if (g > 0) d = Math.min(d, Math.max(0, g - e.radius - f.radius - Math.min(WEAPONS[f.weapon]?.gap ?? 0.34, 0.34))); } return d; }
  run(s, each, dt = DT) { for (let i = 0; i < s / dt; i++) { this.step(dt); if (each && each(i * dt) === false) return; } }
  end() { for (const f of this.all) f.body.dispose(); phys.clear(); }
}
const whole = (b) => { for (const a of [b.pos, b.quat]) for (let i = 0; i < a.length; i++) if (!(Math.abs(a[i]) < 1e4)) return false; return true; };
// One blow of the hero on a dummy in front of him: what was done.
function duel(weapon, move, dist, o = {}) { const y = new Yard(), h = y.add('hero', { weapon }), e = y.add(o.type || 'frais', { z: dist, yaw: o.yaw ?? Math.PI, hp: o.hp ?? 50, weapon: o.steel }); Object.assign(h.mods, o.mods); if (o.at !== undefined) { y.step(); e.body.anim.time = e.body.breath = o.at; } y.run(0.3); y.blow(h, move, { hold: false, ...o.move }); y.run(1.3); const did = h.did; y.end(); return { did, h, e }; }

// ---------------------------------------------------------------- the rules alone
const hit = (o = {}) => ({ seg: 1, t: 0.5, along: 0.3, speed: 17, level: 1, waist: false, edge: 'blade', weapon: false, ...o });
const ctx = (id, o = {}) => ({ move: MOVES.light1, weapon: WEAPONS[id], mods: {}, hp: 99, back: 0, closing: 0, again: 0, reply: false, seg: 0, energy: 1, flesh: 'red', missing: 0, ...o });

test('each weapon has one way to be lethal, and its limit is exact', () => {
  const e = 1e-9, near = [ // weapon, just enough, not quite
    ['epee', [{ t: 0.72 }, {}], [{ t: 0.72 - e }, {}]], ['epee', [{ t: 1 }, {}], [{ t: 0 }, { back: 3, closing: 5, again: 3, reply: true }]],
    ['dague', [{}, { back: 1.95 }], [{ t: 1 }, { back: 1.95 - e }]], ['lance', [{}, { closing: 1.2 }], [{ t: 1 }, { closing: 1.2 - e }]],
    ['hache', [{}, { again: 1 }], [{ t: 1 }, { again: 0 }]], ['or', [{}, { reply: true }], [{ t: 1 }, { reply: false }]],
    ['fourche', [{}, { pinned: 0.5 }], [{}, { pinned: 0.5 + 1e-6 }]], ['fourche', [{}, { low: true, pinned: 9 }], [{ t: 1 }, { pinned: 9, back: 3 }]], ['serpe', [{}, { back: 1 }], [{ t: 1 }, { back: 1 - e }]], ['troncon', [{ t: 0.45 }, {}], [{ t: 0.45 + e }, {}]],
    ['beche', [{}, { low: true }], [{ t: 1 }, { low: false, back: 3 }]], ['faux', [{}, { row: 1 }], [{ t: 1 }, { row: 0 }]], ['epee_rouillee', [{ t: 0.72 }, {}], [{ t: 0.72 - e }, {}]], ['hachette', [{}, { again: 1 }], [{ t: 1 }, { again: 0 }]],
  ];
  for (const [id, yes, no] of near) {
    const a = resolve(hit(yes[0]), ctx(id, yes[1])), b = resolve(hit(no[0]), ctx(id, no[1]));
    assert.equal(a.crit, true, id); assert.equal(a.truth, WEAPONS[id].truth.type); assert.equal(b.crit, false, id); assert.equal(b.truth, null);
    assert.ok(a.dmg > b.dmg * 2, `${id}: ${a.dmg} against ${b.dmg}`);
  }
});

test('what was not made for it: tines and wood take nothing off, a club bursts what it lands on, a mowing sweep goes on', () => {
  const on = (id, seg, clip, o = {}, h = {}) => resolve(hit({ seg, ...h }), ctx(id, { hp: 0.4, move: { ...MOVES[clip], clip, heavy: clip === 'heavy' }, ...o }));
  for (const seg of [SEG.head, SEG.armL, SEG.shinR]) for (const [id, clip] of [['fourche', 'thrust'], ['gourdin', 'chop'], ['beche', 'light1']]) assert.equal(on(id, seg, clip, { mods: { forceTrue: true }, seg: 3 }).sever, -1, `${id} takes ${seg} off`);
  assert.equal(on('beche', SEG.armL, 'chop', { mods: { forceTrue: true } }).sever, SEG.armL, 'the edge of the spade does'); const head = on('gourdin', SEG.head, 'chop'); assert.ok(head.truth === 'head' && head.burst && head.kill); assert.ok(!on('epee', SEG.head, 'light1', {}, { t: 0.9 }).burst);
  const first = on('faux', SEG.torso, 'light1', { hp: 9 }), wood = on('faux', SEG.torso, 'light1', { hp: 9 }, { edge: 'haft' }), sword = on('epee', SEG.torso, 'light1', { hp: 9 }); assert.ok(first.through && wood.through && first.cost < 0.15 && sword.cost > 0.3 && !sword.through); assert.ok(!on('faux', SEG.torso, 'heavy', { hp: 9 }).through, 'not when it is brought down');
});

test('every weapon, blow, segment, speed and place of the blade gives something sane', () => {
  let n = 0;
  for (const id in WEAPONS) for (const name in MOVES) for (let seg = 0; seg < 12; seg++) for (const t of [0, 0.35, 0.7199, 0.72, 1]) for (const speed of [0, 6, 17, 40]) for (const edge of ['blade', 'haft']) for (const energy of [1, 0.4, 0.15]) for (const back of [0, 1.9, 2.5]) {
    const c = ctx(id, { move: MOVES[name], back, energy }), r = resolve(hit({ seg, t, speed, edge }), c); n++;
    assert.ok(Number.isFinite(r.dmg) && r.dmg >= 0 && r.dmg < 12, `${id} ${name} ${seg}: ${r.dmg}`); assert.ok(r.stop >= 0 && r.stop <= 0.16); assert.ok(r.power >= 0.3 && r.power <= 2.6); assert.ok(r.cost > 0 || r.dmg === 0);
    if (edge === 'haft') { assert.equal(r.crit, false); assert.equal(r.sever, -1); assert.equal(r.kind, 'blunt'); }
    if (r.sever >= 0) assert.ok(r.through && (isLimb(r.sever) || r.sever === SEG.head), 'what is cut lets the blade go on');
    if (r.crit && isLimb(seg) && energy === 1 && WEAPONS[id].dull !== true) assert.ok(r.sever === seg || r.sever === seg + 1, 'a true blow takes the limb');
    const slow = resolve(hit({ seg, t, speed: 0, edge }), c); assert.ok(r.dmg >= slow.dmg - 1e-9, 'faster is never weaker');
  }
  assert.ok(n > 30000);
});

test('limbs: true, heavy or twice; heads: with life; waists: only for a heavy true level death', () => {
  const s = (c, x) => resolve(hit(c), ctx('epee', x)).sever;
  assert.equal(s({ seg: SEG.armL }), -1); assert.equal(s({ seg: SEG.armL }, { seg: 1 }), SEG.armL); assert.equal(s({ seg: SEG.armL, t: 0.9 }), SEG.armL); assert.equal(s({ seg: SEG.armL }, { move: MOVES.heavy }), SEG.armL);
  assert.equal(s({ seg: SEG.armL, t: 0.9, along: 0.9 }), SEG.foreL, 'near the elbow, the forearm goes'); assert.equal(s({ seg: SEG.armL, t: 0.9, along: 0.9 }, { missing: 1 << SEG.foreL }), SEG.armL);
  assert.equal(s({ seg: SEG.head }), -1); assert.equal(s({ seg: SEG.head }, { hp: 0.5 }), SEG.head); assert.equal(s({ seg: SEG.head, t: 0.8 }), SEG.head);
  assert.equal(s({ seg: 1, t: 0.9, waist: true }, { hp: 0.5, move: MOVES.heavy }), SEG.torso); assert.equal(s({ seg: 1, t: 0.9, waist: true, level: 0.2 }, { hp: 0.5, move: MOVES.heavy }), -1); assert.equal(s({ seg: 1, t: 0.9, waist: true }, { hp: 0.5 }), -1);
  assert.equal(resolve(hit({ seg: SEG.head }), ctx('epee')).dmg / resolve(hit(), ctx('epee')).dmg, 2, 'heads count double');
});

test('relics are plain numbers; the hero loses light, nothing else', () => {
  assert.equal(resolve(hit(), ctx('epee', { mods: { forceTrue: true } })).truth, 'force'); assert.equal(resolve(hit({ t: 0.9 }), ctx('epee', { mods: { void: true } })).void, true); assert.equal(resolve(hit(), ctx('epee', { mods: { void: true } })).void, false);
  assert.ok(Math.abs(resolve(hit(), ctx('epee', { mods: { dmg: 2 } })).dmg - 2 * resolve(hit(), ctx('epee')).dmg) < 1e-12);
  const claw = { hero: true, light: 1, weapon: null, move: { bite: 0.34 } }, r = resolve(hit({ edge: 'fist' }), ctx('epee', claw)); assert.ok(Math.abs(r.bite - 0.34) < 1e-9); assert.equal(r.dmg, 0); assert.equal(r.sever, -1);
  assert.equal(resolve(hit({ edge: 'fist' }), ctx('epee', { ...claw, mods: { bite: 0 } })).bite, 0); assert.equal(resolve(hit({ edge: 'fist' }), ctx('epee', { ...claw, light: 0.3 })).kill, true);
  assert.equal(resolve(hit({ weapon: true, seg: -1 }), ctx('epee')).kind, 'clash');
});

// ---------------------------------------------------------------- the sweep, against geometry
const thin = (x, z, r, x0 = x, z0 = z) => ({ alive: true, phase: 'free', x, z, body: { sphere: new Sphere(new Vector3(x, 1, z), 1), weapon: null, capsules: [{ seg: 1, joint: 0, on: true, r, ax: x, ay: 0.4, az: z, bx: x, by: 1.6, bz: z, px: x0, py: 0.4, pz: z0, qx: x0, qy: 1.6, qz: z0 }] } });
function blade(d) { const b = { weapon: 'x', dt: DT, haft: { on: false }, blade: { on: true, r: d.radius }, fists: { R: {}, L: {} }, capsules: [] }, e = b.blade; b.turn = (a, first) => { const s = Math.sin(a), c = Math.cos(a), [g, t] = d.blade; if (!first) { e.px = e.ax; e.py = e.ay; e.pz = e.az; e.qx = e.bx; e.qy = e.by; e.qz = e.bz; } e.ax = s * g; e.az = c * g; e.bx = s * t; e.bz = c * t; e.ay = e.by = 1; if (first) { e.px = e.ax; e.py = 1; e.pz = e.az; e.qx = e.bx; e.qy = 1; e.qz = e.bz; } }; return b; }

test('where the blade touches: every weapon, angle and distance, to a few millimetres', () => {
  for (const id in WEAPONS) {
    const d = arms.defs[id], [g, tip] = d.blade, r = 0.05, R = r + d.radius, w = 21 / tip; // 21 m/s at the tip
    for (let k = 0; k < 24; k++) for (let i = 0; i <= 20; i++) {
      const dist = Math.sqrt((g + (tip - g) * (i / 20)) ** 2 + R * R), a = (k / 24) * Math.PI * 2, b = blade(d), target = thin(Math.sin(a) * dist, Math.cos(a) * dist, r), s = new Strike(b, MOVES.light1, WEAPONS[id]);
      let c = null, u = a - 1.3; b.turn(u, true); for (let n = 0; n < 200 && !c; n++) { u += w * DT; b.turn(u); c = s.step([target])[0]; }
      assert.ok(c, `${id} missed at ${dist.toFixed(2)} m, angle ${k}`); assert.ok(Math.abs(c.t - i / 20) * (tip - g) < 0.006, `${id} ${dist.toFixed(3)}: t ${c.t} for ${i / 20}`);
      assert.ok(Math.abs(c.speed - w * Math.sqrt(dist * dist - R * R)) < 0.6, 'speed of the edge at that place'); assert.ok(Math.hypot(c.point.x - target.x, c.point.z - target.z) < r + 0.001, 'the point is on the skin');
    }
  }
});

test('the last quarter of the sword kills: the frontier is where the drawing says, to two millimetres', () => {
  const d = arms.defs.epee, [g, tip] = d.blade, r = 0.05, R = r + d.radius, at = (t) => Math.sqrt((g + (tip - g) * t) ** 2 + R * R);
  const crit = (dist) => { const b = blade(d), s = new Strike(b, MOVES.light1, WEAPONS.epee); let u = -1, c = null; b.turn(u, true); while (!c) { u += 0.2; b.turn(u); c = s.step([thin(0, dist, r)])[0]; } return resolve(c, ctx('epee')).crit; };
  assert.equal(crit(at(0.72) + 0.002), true); assert.equal(crit(at(0.72) - 0.002), false); assert.equal(crit(at(1) - 0.001), true);
});

test('nothing goes through a blade, however thin or fast', () => {
  const d = arms.defs.epee;
  for (const speed of [15, 30, 45]) for (const dt of [1 / 240, 1 / 120, 1 / 60]) for (let k = 0; k < 40; k++) { const b = blade(d); b.dt = dt; const s = new Strike(b, MOVES.light1, WEAPONS.epee); let u = -1.2 - k * 0.013, c = null; b.turn(u, true); for (let n = 0; n < 400 && u < 1.5 && !c; n++) { u += (speed / d.blade[1]) * dt; b.turn(u); c = s.step([thin(0, 0.7, 0.01)])[0]; } assert.ok(c, `${speed} m/s at ${(1 / dt).toFixed(0)} Hz`); }
});

// ---------------------------------------------------------------- real bodies
test('distance decides: near the guard the sword wounds, at its end it kills', () => {
  const near = duel('epee', 'light1', 1.25).did, far = [2.05, 2.1, 2.15, 2.2, 2.25].map((d) => duel('epee', 'light1', d).did).filter((d) => d.length);
  assert.ok(near.length && near.every(([c, r]) => c.edge !== 'blade' || c.t < 0.72 || r.crit) && near[0][1].crit === false, 'too close: a plain wound'); assert.ok(far.length >= 3 && far.every((d) => d[0][1].truth === 'tip'), 'at the right distance: the truth');
  assert.equal(duel('epee', 'light1', 4.2).did.length, 0, 'too far: air');
});

test('all the blows of all the weapons reach somebody, and never at a distance they should not', () => {
  for (const id in WEAPONS) for (const name of new Set([...WEAPONS[id].light, WEAPONS[id].heavy])) {
    const reach = arms.defs[id].blade[1] + 0.95 + MOVES[name].step; let hits = 0;
    for (let d = 1; d <= 3.6; d += 0.4) { const { did } = duel(id, name, d); if (did.length) { hits++; assert.ok(d < reach + 0.55, `${id} ${name} touched at ${d}`); } }
    assert.ok(hits >= 2, `${id} ${name} only touches at ${hits} distances`);
  }
});

test('one sweep, two bodies; an arm, then the ribs behind it: the blade loses what it spends', () => {
  let two = 0; for (const gap of [0.34, 0.42, 0.5]) {
    const y = new Yard(), h = y.add('hero', { weapon: 'epee' }), a = y.add('frais', { x: -gap, z: 2, yaw: Math.PI, hp: 0.4 }), b = y.add('frais', { x: gap, z: 2, yaw: Math.PI, hp: 0.4 }); y.run(0.3); y.blow(h, 'heavy', { clip: 'light1', hold: false }); let last = 1; y.run(1.2, () => { if (h.strike) { assert.ok(h.strike.energy <= last + 1e-9); last = h.strike.energy; } });
    const order = h.did.map(([c]) => c.order); assert.deepEqual(order, order.slice().sort((p, q) => p - q)); if (a.wounds.total && b.wounds.total) { two++; assert.ok(last < 0.75); } y.end();
  }
  assert.ok(two >= 2, `both are touched ${two} times out of 3`);
  const cut = [2, 2.05, 2.1, 2.15, 2.2, 2.25, 2.3].map((d) => duel('epee', 'light1', d).did).find((d) => d.length > 1 && d[0][1].sever >= 0 && d.some(([c]) => c.seg === 1)); assert.ok(cut, 'through the arm into the chest'); const ribs = cut.find(([c]) => c.seg === 1); assert.ok(ribs[1].dmg < resolve({ ...ribs[0] }, ctx('epee')).dmg * 0.8, 'weaker behind the arm');
});

test('a dodge is told once, costs nothing, and the same blow cannot come back', () => {
  const y = new Yard(), e = y.add('frais', { yaw: 0 }), h = y.add('hero', { z: 1.2, yaw: Math.PI }); let told = 0; const off = bus.on('dodge', (d) => { assert.equal(d.perfect, true); assert.equal(d.hero, h); assert.equal(d.attacker, e); told++; });
  y.run(0.3); h.iframe = true; y.blow(e, 'claw1'); y.run(1.2, () => { if (told && e.phase === 'hit') h.iframe = false; }); off(); assert.equal(told, 1); assert.equal(h.light, 1); assert.equal(h.wounds.total, 0);
  e.z = h.z - 1.2; e.x = h.x; e.yaw = 0; y.run(0.5); y.blow(e, 'claw1'); y.run(1.2); assert.ok(h.light < 1 && h.light > 0.5, 'and the next one bites'); y.end();
});

test('two places touched in the same instant: one dodge, one wound', () => {
  const y = new Yard(), h = y.add('hero', { z: 1.2, yaw: Math.PI }), e = y.add('frais', {}), at = (seg) => ({ target: h, seg, t: 0.5, along: 0.5, point: new Vector3(0, 1.2, 1), vel: new Vector3(0, 0, 9), speed: 9, edge: 'fist', weapon: false }); y.run(0.1);
  let told = 0; const off = bus.on('dodge', () => told++), m = { ...ENEMIES.frais.blows.claw1, through: true };
  for (const free of [true, false]) { const strike = new Strike(e.body, m); h.iframe = free; h.light = 1; for (const seg of [1, 3]) applyHit(e, h, { ...at(seg), strike }, m); assert.equal(h.light, free ? 1 : 1 - m.bite); }
  off(); assert.equal(told, 1); y.end();
});

test('a point goes straight: whoever thrusts does not nod on the way', () => {
  for (const [who, weapon, move] of [['hero', 'epee', 'light3'], ['hero', 'lance', 'thrust'], ['ancien', 'lance', 'thrust'], ['ancien', 'epee_rouillee', 'thrust'], ['noble', 'or', 'lunge']]) {
    const y = new Yard(), f = y.add(who, { weapon }); y.run(0.3); y.blow(f, move, { hold: false }); let lo = 9, hi = 0; y.run(1.2, () => { if (f.phase === 'hit') { const b = f.body.blade; lo = Math.min(lo, b.by); hi = Math.max(hi, b.by); } });
    assert.ok(hi - lo < 0.22, `${who} ${move}: the point moves by ${(hi - lo).toFixed(2)} m in height`); y.end();
  }
});

// Fastest a joint goes in one step, seen from the feet of its owner (m/s).
const pace = (b, j, x0, z0) => Math.hypot(b.pos[j * 3] - b.x - (b.prevPos[j * 3] - x0), b.pos[j * 3 + 1] - b.prevPos[j * 3 + 1], b.pos[j * 3 + 2] - b.z - (b.prevPos[j * 3 + 2] - z0)) / DT;
test('nobody changes place in one picture: first steps, a target that falls while we load, the king and his sword', () => {
  for (const [who, v] of [['hero', 1.65], ['frais', 3.8]]) { const y = new Yard(), h = y.add(who, who === 'hero' ? { weapon: 'epee' } : {}), b = h.body; y.run(0.6); h.speed = v; let foot = 0, head = 0, x = b.x, z = b.z; y.run(0.5, () => { foot = Math.max(foot, pace(b, J.LeftFoot, x, z), pace(b, J.RightFoot, x, z)); head = Math.max(head, pace(b, J.Head, x, z)); x = b.x; z = b.z; }); y.end(); assert.ok(foot < 16 && head < 4.5, `${who} starts: feet ${foot.toFixed(1)} m/s, head ${head.toFixed(1)}`); }
  { const y = new Yard(), h = y.add('hero', { weapon: 'epee' }), up = y.add('frais', { z: 1.7, yaw: Math.PI, hp: 99 }), low = y.add('frais', { x: 6, yaw: Math.PI, hp: 99 }), b = h.body, c = low.body.capsules.find((k) => k.seg === SEG.thighL); y.run(0.3); low.body.sever(SEG.thighL, { x: c.ax, y: c.ay, z: c.az }, { x: 1, y: 0, z: 0 }, 1); y.run(3);
    low.x = low.body.x = h.x; low.z = low.body.z = 1.7; y.blow(h, 'light3'); let hips = 0, t = 0, x = b.x, z = b.z; y.run(h.move.wind, () => { t += DT; if (t > h.move.wind * 0.6 && b.aim.mark === up.body) b.aim.mark = low.body; hips = Math.max(hips, pace(b, J.Hips, x, z)); x = b.x; z = b.z; }); assert.equal(b.aim.mark, low.body); y.end(); assert.ok(hips < 5, `the back bends: ${hips.toFixed(1)} m/s`); }
  if (have('noble')) { const y = new Yard(), k = y.add('noble', { weapon: 'or' }), b = k.body; y.run(0.3); b.anim.play('rise', {}); y.run(0.4); let arm = 0; y.run(2.2, () => { arm = Math.max(arm, pace(b, J.LeftForeArm, 0, 0), pace(b, J.LeftHand, 0, 0)); }); y.end(); assert.ok(arm < 7, `his left arm: ${arm.toFixed(1)} m/s`); }
  if (have('abomination')) { const head = (type) => { const y = new Yard(), b = y.add(type).body, c = b.capsules.find((k) => k.seg === SEG.torso); y.run(0.5); b.shove(0.5, -0.85, 1.8, SEG.torso, { x: c.ax, y: c.ay + 0.1, z: c.az + 0.15, dy: -0.1 }); let v = 0; y.run(0.3, () => { v = Math.max(v, pace(b, J.Head, 0, 0)); }); y.end(); return v; }; const giant = head('abomination'), man = head('frais'); assert.ok(giant < man * 0.8, `the same blow: the giant ${giant.toFixed(1)} m/s, a man ${man.toFixed(1)}`); }
});

test('steel against steel: two blades that cross meet before they meet anybody; both are thrown back, nobody bleeds', () => {
  for (const z of [2.1, 2.2, 2.3]) {
    const y = new Yard(), h = y.add('hero', { weapon: 'epee' }), e = y.add('precedent', { z, yaw: Math.PI, weapon: 'epee', hp: 50 }); let rang = 0; const off = bus.on('clash', (c) => { rang++; assert.ok(c.point.y > 0.2 && c.point.y < 2.6); assert.ok(Math.abs(c.point.x) < 0.5 && c.point.z > 0.3 && c.point.z < z - 0.3, 'between them'); });
    y.run(0.3); y.blow(h, 'light1', { step: 0.1 }); y.blow(e, 'light1', { step: 0.1 }); y.run(0.5); off(); assert.equal(rang, 1, `the blades meet at ${z} m`); assert.equal(h.phase === 'hit' || e.phase === 'hit', false); assert.equal(h.light, 1); assert.equal(e.wounds.total, 0); y.end();
  }
});

test('a blow goes where the enemy is: whoever crawls can be struck by every blow, and steel never enters the ground', () => {
  for (const id in WEAPONS) for (const name of new Set([...WEAPONS[id].light, WEAPONS[id].heavy])) for (const [d, turn] of id === 'troncon' ? [[0.8, 0.3], [0.95, 0], [1.05, -0.3]] : id === 'courte' ? [[1, 0.3], [1.25, 0], [1.5, -0.3]] : [[1.2, 0.3], [1.6, 0], [1.9, -0.3]]) {      // what is left of the broken sword is for those one can touch
    const y = new Yard(), h = y.add('hero', { weapon: id, z: -5 }), e = y.add('frais', { yaw: Math.PI + turn, hp: 50 }); y.run(0.2); e.body.sever(SEG.shinL, null, { x: 1, y: 0, z: 0 }, 1); y.run(2.2); h.x = e.x; h.z = e.z - d; y.run(0.4); y.blow(h, name, { hold: false }); let low = 9; y.run(1, () => (low = Math.min(low, h.body.blade.by)));
    assert.ok(h.did.length, `${id} ${name} passes above a body that crawls at ${d} m`); assert.ok(low > -0.03, `${id} ${name} digs ${low.toFixed(2)} m`); y.end();
  }
});

test('distance means the same thing for a thrust: far is the point, near is the guard; a step is never made longer', () => {
  const y = new Yard(), h = y.add('hero', { weapon: 'epee' }); y.run(0.3); y.blow(h, 'light3'); y.run(1.2); const free = h.z; y.end(); let last = -1;
  for (const d of [1, 1.4, 2, 2.85]) { const q = duel('epee', 'light3', d); assert.ok(q.did.length); const t = q.did[0][0].t; assert.ok(t >= last - 0.12, `${d} m gives ${t.toFixed(2)}, less than nearer (${last.toFixed(2)})`); last = t; assert.ok(q.h.z <= free + 0.02); if (d < 2.5) assert.equal(q.did[0][1].crit, false); }
  assert.ok(last > 0.72, 'at full stretch, the point');
});

test('the place of the lethal blow is one single zone: no lucky distance before it, no hole in it', () => {
  for (const move of ['light1', 'light2', 'light3', 'heavy']) for (const at of [0.2, 1.1]) { // the same dummy, holding its breath: it sways by five centimetres
    let seen = ''; for (let d = 0.8; d < 3.3; d += 0.05) { const { did } = duel('epee', move, d, { at }); seen += did.some(([, r]) => r.crit) ? 'x' : did.length ? '-' : '.'; }
    assert.match(seen, /^-+x{3,}\.+$/, `${move}: ${seen}`);
  }
});

test('the axe: one blow is one wound, whatever it opens; the next blow of the same axe is the true one', () => {
  const y = new Yard(), h = y.add('hero', { weapon: 'hache' }), e = y.add('frais', { z: 1.5, yaw: Math.PI, hp: 99 }), truths = []; y.run(0.3);
  for (let i = 0; i < 2; i++) { y.blow(h, 'light1', { hold: false }); y.run(1.4); assert.ok(h.did.length > 0); truths.push(h.did.some(([, r]) => r.crit)); }
  assert.deepEqual(truths, [false, true]); assert.equal(e.wounds.by.hache, 2); y.end();
});

test('hands are as long as they are drawn, nobody rolls under the ground, a head is where it is worn', () => {
  for (const id of ['hero', ...DEAD]) { const f = asset(id).fists; for (const s of ['R', 'L']) assert.ok(f[s].y + f[s].r > 0.14 && f[s].r > 0.035 && f[s].r < 0.25, `${id} ${s}`); }
  const y = new Yard(), h = y.add('hero', { weapon: 'epee' }), low = () => Math.min(...h.body.capsules.filter((c) => c.seg < 7).map((c) => Math.min(c.ay, c.by) - c.r)); y.run(0.3);
  for (const n of ['roll', 'dodge']) { h.body.anim.play(n, { dur: 0.46, blend: 0.05 }); y.run(0.9, () => assert.ok(low() > -0.09, `${n} ${low().toFixed(2)}`)); }
  if (DEAD.includes('abomination')) {
    const a = y.add('abomination', { z: 4, yaw: Math.PI }), p = new Vector3(), q = new Vector3(), d = new Vector3(); assert.ok(asset('abomination').fists.R.y + asset('abomination').fists.R.r > 0.42); y.run(0.3); a.body.head(p);
    a.body.sever(SEG.head, p, { x: 1, y: 0, z: 0 }, 1); assert.ok(a.body.stump(SEG.head, q, d)); assert.ok(p.distanceTo(q) < 0.2); y.run(0.2);
  }
  y.end();
});

test('a head taken from somebody who runs: it falls on one side, the body goes on with its speed', () => {
  const y = new Yard(), h = y.add('hero', { weapon: 'epee' }), e = y.add('frais', { z: 6, yaw: Math.PI, hp: 0.9 }); let sever = null, kill = 0; const o1 = bus.on('sever', (s) => (sever ||= s)), o2 = bus.on('kill', () => kill++);
  y.run(0.3); e.speed = 4.3; y.run(2, () => { if (e.alive && h.phase === 'free' && e.z - h.z < 3.4) y.blow(h, 'light2'); if (e.alive && h.phase === 'hit') { const c = e.body.capsules.find((k) => k.seg === 2); applyHit(h, e, { ...hit({ seg: 2, t: 0.9, speed: 20 }), target: e, point: new Vector3(c.ax, c.ay, c.az), vel: new Vector3(18, 0, -4), strike: null }, h.move, WEAPONS.epee, {}); } assert.ok(whole(e.body)); }); o1(); o2();
  assert.equal(sever?.seg, SEG.head); assert.equal(kill, 1); assert.ok(e.body.missing & 4); const head = e.body.part(2); assert.ok(head && head.piece.pos[1] < 0.35, 'the head is on the ground'); assert.ok(e.body.pos[1] < 0.5, 'and so is the body'); assert.equal(e.body.eye(new Vector3(), 'l'), null); y.end();
});

test('a leg less: it falls with its weight, then comes back crawling, hands that hold do not slide', () => {
  const y = new Yard(), h = y.add('hero', { z: -6 }), e = y.add('frais', { yaw: Math.PI, hp: 50 }); y.run(0.4); e.body.sever(SEG.shinL, null, { x: 1, y: 0, z: 0 }, 1); let low = 0, slide = 0, held = 0; const was = [null, null];
  y.run(6, (t) => {
    assert.ok(whole(e.body)); if (!low && e.body.pos[1] < 0.35) low = t; const c = e.body.crawl; if (!c) return; e.yaw = Math.PI; e.speed = 1.5 * Math.max(0, Math.sin(t * 5.2));
    for (let i = 0; i < 2; i++) { const j = (i ? J.RightHand : J.LeftHand) * 3, p = [e.body.pos[j], e.body.pos[j + 2]]; if (t > 2.2 && c.arm[i].hold && was[i]) { slide += Math.hypot(p[0] - was[i][0], p[1] - was[i][1]); held += DT; } was[i] = c.arm[i].hold ? p : null; }
  });
  assert.ok(low > 0.15 && low < 1.1, `on the ground after ${low.toFixed(2)} s`); assert.ok(e.z < -1.5, `and it advances: ${e.z.toFixed(2)}`); assert.ok(slide / held < 0.12, `hands slide ${(slide / held).toFixed(3)} m/s`); assert.ok(e.body.pos[J.Head * 3 + 1] > 0.15 && e.body.pos[J.Head * 3 + 1] < 0.9);
  h.x = e.x; h.z = e.z - 1.05; h.light = 1; e.speed = 0; y.blow(e, 'ankle'); y.run(1.6); assert.ok(h.light < 1, 'a hand closes on the ankle'); y.end();
});

test('cut in two: the upper half pulls itself a little further, then stops', () => {
  const y = new Yard(), h = y.add('hero', { z: -4 }), e = y.add('frais', { hp: 0.2 }); y.run(0.3); const c = { ...hit({ t: 0.95, waist: true, speed: 20 }), target: e, point: new Vector3(e.x, 1, e.z), vel: new Vector3(20, 0, 0), strike: null };
  const r = applyHit(h, e, c, MOVES.heavy, WEAPONS.epee, {}); assert.equal(r.sever, SEG.torso); assert.equal(r.kill, true); assert.equal(e.body.missing, SUBTREE[0]); y.run(1.4); const x = e.body.pos[0], z = e.body.pos[2]; assert.ok(e.body.crawl); y.run(6); assert.ok(whole(e.body)); assert.ok(Math.hypot(e.body.pos[0] - x, e.body.pos[2] - z) > 0.15); assert.ok(e.body.rag, 'it is over'); y.end();
});

test('the void leaves nothing to fall', () => {
  const y = new Yard(), h = y.add('hero'), e = y.add('frais', { z: 1.5, hp: 0.2 }); y.run(0.2); const n = phys.rigs.length; applyHit(h, e, { ...hit({ t: 0.95 }), target: e, point: new Vector3(0, 1.2, 1.4), vel: new Vector3(20, 0, 0), strike: null }, MOVES.light1, WEAPONS.epee, { void: true }); y.run(0.5);
  assert.equal(e.alive, false); assert.equal(phys.rigs.length, n); assert.equal(e.body.erased, true); y.end();
});

test('time: one stop at a time, never a mush, always back to normal', () => {
  const f = makeFeel(); let lost = 0; for (let i = 0; i < 60; i++) { if (i < 8) f.stop(0.11); lost += (1 - f.scale(1 / 60)) / 60; } assert.ok(lost < 0.3, `eight blows in a row froze ${lost.toFixed(2)} s`); assert.equal(f.scale(1 / 60), 1);
  f.slow(0.3, 0.4); let k = 1; for (let i = 0; i < 12; i++) k = f.scale(1 / 60); assert.ok(k < 0.35); for (let i = 0; i < 60; i++) k = f.scale(1 / 60); assert.equal(k, 1); f.stop(5); let n = 0; while (f.scale(1 / 120) < 0.5) n++; assert.ok(n < 24, 'no stop is longer than it should be');
});

test('any step of time gives the same blow', () => {
  for (const z of [1.6, 2.2]) { // near the guard, near the tip
    const end = [1 / 120, 1 / 240, 1 / 500].map((dt) => { const y = new Yard(), h = y.add('hero', { weapon: 'epee' }), e = y.add('frais', { z, yaw: Math.PI, hp: 50 }); y.run(0.3, null, dt); y.blow(h, 'light1'); y.run(1.2, null, dt); const o = [h.z, h.did.length ? h.did[0][0].t : -1, h.did.some(([, r]) => r.crit)]; y.end(); return o; });
    for (const o of end) { assert.ok(Math.abs(o[0] - end[0][0]) < 0.01); assert.ok(o[1] >= 0 && Math.abs(o[1] - end[0][1]) < 0.12, JSON.stringify(end)); assert.equal(o[2], z > 2, JSON.stringify(end)); }
  }
});

test('thirteen bodies: well under two and a half milliseconds', () => {
  const y = new Yard(), h = y.add('hero', { weapon: 'epee' }), rng = makeRng(4); for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.28; const e = y.add(DEAD[i % DEAD.length], { x: Math.sin(a) * 3, z: Math.cos(a) * 3, yaw: a + Math.PI }); e.speed = i % 3 ? 2 : 0; e.go = rng.range(0, 6); }
  y.run(0.5); let t = 0, n = 0; for (let i = 0; i < 1200; i++) { if (h.phase === 'free') y.blow(h, ['light1', 'light2', 'heavy'][i % 3], { hold: false }); const a = performance.now(); y.step(); t += performance.now() - a; n++; } y.end();
  assert.ok(t / n < 2.5, `${(t / n).toFixed(2)} ms`); console.log(`# 13 bodies: ${(t / n).toFixed(3)} ms per step`);
});

test('ten minutes of butchery: no broken number, nothing left behind', () => {
  const y = new Yard(), rng = makeRng(11), h = y.add('hero', { weapon: 'epee' }), types = DEAD.filter((d) => d !== 'abomination'), blades = Object.keys(WEAPONS); let kills = 0, cuts = 0, falls = 0, heap = 0, crawls = 0;
  const count = [bus.on('kill', () => kills++), bus.on('sever', () => cuts++), bus.on('land', () => falls++)], born = (i) => { const a = rng.range(0, 6.28), t = rng.pick(types), e = y.add(t, { x: h.x + Math.sin(a) * 5, z: h.z + Math.cos(a) * 5, yaw: a + Math.PI, weapon: ENEMIES[t].weapons ? rng.pick(ENEMIES[t].weapons) : null }); e.n = i; e.born = y.t; e.blow = Object.keys(ENEMIES[t].blows)[0]; };
  for (let i = 0; i < 4; i++) born(i);
  for (let i = 0; i < 600 * 60; i++) {
    const foes = y.all.slice(1); let near = null, nd = 9;
    for (const e of foes) {
      const dx = h.x - e.x, dz = h.z - e.z, d = Math.hypot(dx, dz); if (e.alive && d < nd) { nd = d; near = e; }
      if (e.alive && e.phase === 'free' && !e.body.tumble) { e.yaw = Math.atan2(dx, dz); e.speed = d > 1.5 ? (e.body.crawl ? 1 : 3) : 0; if (d < 1.7 && rng.chance(0.03)) y.blow(e, e.body.crawl ? 'ankle' : e.blow); } else e.speed = 0;
      if (e.body.crawl) crawls++; if (e.alive && i % 900 === 0 && e === near && !e.body.crawl && e.type !== 'noble') e.body.sever(rng.pick([SEG.shinL, SEG.thighR]), null, { x: 1, y: 0, z: 0 }, 1); if ((!e.alive && (e.dead ||= y.t) && y.t - e.dead > 6) || y.t - e.born > 40) { e.body.dispose(); y.all.splice(y.all.indexOf(e), 1); born(i); }
    }
    if (h.phase === 'free' && near) { h.yaw = Math.atan2(near.x - h.x, near.z - h.z); if (nd < 2.5 && rng.chance(0.2)) { const w = WEAPONS[h.weapon]; y.blow(h, rng.pick([...w.light, w.heavy]), { hold: false }); } } h.light = 1; h.iframe = rng.chance(0.1);
    if (i % 3000 === 2999) h.body.equip((h.weapon = rng.pick(blades))); if (i === 6000) heap = process.memoryUsage().heapUsed;
    y.step(1 / 60); if (i % 20 === 0) for (const f of y.all) assert.ok(whole(f.body), `${f.type} broke at ${(i / 60).toFixed(1)} s`);
    assert.ok(phys.rigs.length < 70);
  }
  for (const off of count) off(); const grown = (process.memoryUsage().heapUsed - heap) / 1e6; y.end(); assert.equal(phys.rigs.length, 0); assert.ok(kills > 25 && cuts > 20 && falls > 40 && crawls > 100, `${kills} dead, ${cuts} cuts, ${falls} falls, ${crawls} crawling steps`); assert.ok(grown < 120, `${grown.toFixed(0)} MB more`);
  console.log(`# ten minutes: ${kills} dead, ${cuts} cuts, heap ${grown.toFixed(0)} MB`);
});
