// How the hero carries himself: his weapon when nobody is there, his first step.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeGame } from './harness.js';
import { HINT_KEYS } from '../src/game/meta.js';
import { WEAPONS } from '../src/data/weapons.js';
import { J } from '../src/anim/skeleton.js';
import { Body } from '../src/actors/body.js';

const DT = 1 / 60, known = { v: 1, runs: 3, deaths: 2, hints: Object.fromEntries(HINT_KEYS.map((k) => [k, true])) };
const run = (g, s, each) => { for (let t = 0; t < s - 1e-6; t += DT) { if (each?.(t) === false) return t; g.frame(DT); } return s; };
const field = (node) => ({ seed: 1, biome: 'foret', kind: node.kind, scene: 'field', bounds: { minX: -40, maxX: 40, minZ: -40, maxZ: 40 }, floor: { polys: [[[-40, -40], [40, -40], [40, 40], [-40, 40]]], abyss: false }, splat: { w: 1, h: 1, data: new Uint8Array(4) }, props: [], decals: [], walls: [], arches: [], lights: [], solids: [], entry: { x: 0, z: 0, yaw: 0 }, exits: [], spawns: [], marks: {} });
// A bare field, the hero in the middle of it, facing +Z.
function alone(weapon, real = {}) {
  const g = makeGame({ meta: known, real: { generateZone: field, ...real } }); g.run.prepare({ seed: 5, step: 3, kind: 'silence', weapon }); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true; g.run.hunt.left = Infinity;      // nobody is sent after him here
  const h = g.ctx.hero; h.auto = null; h.place(0, 0, 0); run(g, 0.7); return g;
}
const come = (g, d) => { const h = g.ctx.hero; g.ctx.director.add({ type: 'frais', x: h.x, z: h.z + d, yaw: Math.PI, group: 7, trigger: 'sight', weapon: null }); const e = g.ctx.enemies.at(-1); e.notice(); return e; };
const tip = (h) => { const b = h.body.blade; return [b.bx - h.x, b.by, b.bz - h.z]; }, apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const NAMES = Object.keys(WEAPONS), is = (w, ...c) => c.includes(WEAPONS[w].class), WORN = NAMES.filter((w) => !is(w, 'spear')), LONG = NAMES.filter((w) => is(w, 'spear')), ONE = ['scie', 'chasse', 'dague', 'dame', 'hache', 'serpe', 'gourdin', 'troncon', 'hachette', 'courte', 'fauchon', 'masse', 'pic', 'stylet', 'coutelas', 'echarde', 'crochue', 'massue', 'couteau', 'misericorde', 'gauche', 'ivoire', 'guivre', 'tombes', 'tranchoir', 'maillet', 'lansquenet', 'rapiere', 'silence', 'sans_repos', 'verglas', 'fendu'];      // worn on him, never put away, held in one hand

test('a life begins with the weapon asleep; three seconds after the last blow it goes back there', () => {
  for (const w of WORN) {
    const g = alone(w), h = g.ctx.hero, s = h.body.sheath; assert.ok(s.at, w + ' has a place on him'); assert.equal(s.state, 'home', w); assert.ok(!h.armed);
    h.command({ type: 'strike' }); run(g, 1.6); assert.equal(s.state, 'hand', w + ': it stays out after a blow'); assert.ok(h.armed);
    const t = run(g, 6, () => s.state !== 'home'); assert.ok(t > 1.2 && t < 4.2, `${w}: put away after ${t.toFixed(2)} s more`); assert.ok(s.away && s.slide === 0);
    run(g, 0.6); assert.equal(h.body.anim.use.idle, 'rest', w); g.dispose();
  }
});

test('a spear has no scabbard: it stays in his hand, at ease', () => {
  for (const w of LONG) {
    const g = alone(w), h = g.ctx.hero; assert.equal(h.body.sheath.at, null, w); assert.ok(!h.armed); assert.equal(h.body.anim.use.walk, 'stroll_spear');
    g.ctx.input.sim.stick(0, 1); let low = 9; run(g, 2.5, () => { const b = h.body.blade; low = Math.min(low, Math.min(b.ay, b.by)); }); assert.ok(h.body.sheath.state === 'hand' && low > -0.05, `the shaft of ${w} does not go into the ground: ${low.toFixed(2)}`);
    come(g, 6); run(g, 0.5); assert.equal(h.body.anim.use.idle, 'idle_spear'); g.dispose();
  }
});

test('somebody comes: the weapon is out before he is there', () => {
  for (const w of WORN) {
    const g = alone(w), h = g.ctx.hero, e = come(g, 11); g.god = true; let out = 0;
    run(g, 8, () => { if (!out && h.body.sheath.state === 'hand') out = Math.hypot(e.x - h.x, e.z - h.z); return e.phase === 'free'; }); assert.ok(out > 5, `${w}: out when he is at ${out.toFixed(1)} m`);
    assert.equal(h.body.anim.use.idle, { sword: 'idle', dagger: 'idle_dagger', axe: 'idle_axe' }[WEAPONS[w].class]); g.dispose();
  }
});

test('a blow does not wait for the leather: it leaves at the same time and goes the same way', () => {
  for (const w of WORN) {
    const see = (asleep) => {
      const g = alone(w), h = g.ctx.hero; if (!asleep) { h.command({ type: 'strike' }); run(g, 2.4); h.side = 0; } assert.equal(h.body.sheath.state, asleep ? 'home' : 'hand');
      h.command({ type: 'strike' }); let n = 0; const way = []; run(g, 1.2, () => { if (h.phase === 'hit') { way.push(tip(h)); assert.equal(h.body.sheath.state, 'hand', w); } else if (!way.length) n++; }); g.dispose(); return { n, way };
    };
    const a = see(true), b = see(false); assert.equal(a.n, b.n, `${w}: ${a.n} pictures before the cut instead of ${b.n}`); assert.ok(Math.abs(a.way.length - b.way.length) <= 1 && a.way.length > 3, w);
    let far = 0; for (let i = 0; i < Math.min(a.way.length, b.way.length); i++) far = Math.max(far, apart(a.way[i], b.way[i])); assert.ok(far < 0.14, `${w}: the tip passes ${far.toFixed(2)} m from its way`);
  }
});

test('disturbed in the middle of the gesture, the weapon ends in the hand or in the leather, never between', () => {
  for (const w of WORN) for (let k = 0; k < 14; k++) {
    const g = alone(w), h = g.ctx.hero, s = h.body.sheath; h.command({ type: 'strike' }); run(g, 5, () => s.state !== 'in' ); run(g, k * 0.08);
    const what = k % 3; if (what === 0) h.command({ type: 'strike' }); else if (what === 1) h.command({ type: 'parry' }); else come(g, 6);
    let last = null, jump = 0; run(g, 1.4, () => { const b = h.body.blade, p = [b.ax, b.ay, b.az]; if (last) jump = Math.max(jump, apart(p, last)); last = p; });
    assert.equal(s.state, 'hand', `${w}, ${k}: ${s.state}`); assert.ok(s.k === 0 && h.armed); assert.ok(jump < 0.75, `${w}, ${k}: the grip jumps ${jump.toFixed(2)} m in one picture`); g.dispose();
  }
});

test('a blow asked for at any moment of the gesture leaves, and ends', () => {
  for (const w of WORN) {
    const g = alone(w), h = g.ctx.hero, s = h.body.sheath; let hits = 0, tries = 0; const off = g.ctx.bus.on('phase', (e) => { if (e.who === h && e.phase === 'hit') hits++; });
    for (let late = 0; late < 1.5; late += 0.06) {
      h.command({ type: 'strike' }); run(g, 9, () => h.phase !== 'free' || s.state !== 'in'); assert.equal(s.state, 'in', w); run(g, late); hits = 0; tries++;
      h.command({ type: 'strike' }); run(g, 0.05); const t = run(g, 3, () => h.phase !== 'free'); assert.ok(t < 2.5, `${w}: ${late.toFixed(2)} s into the gesture, the blow never ends (${h.phase})`); assert.equal(hits, 1, `${w}: ${late.toFixed(2)} s into the gesture, it does not leave`);
    }
    assert.ok(tries > 20); off(); g.dispose();
  }
});

test('he dies with his weapon in its leather: it stays there', () => {
  const g = alone('epee'), h = g.ctx.hero; assert.equal(h.body.drop(), null); assert.equal(h.body.weapon, 'epee');
  h.command({ type: 'strike' }); run(g, 1); assert.ok(h.body.drop(), 'and falls when it was in his hand'); g.dispose();
});

test('his first step leaves from where his feet are: he does not go down to take it', () => {
  for (const w of ['epee', 'lance']) for (const armed of [true, false]) for (let i = 0; i < 8; i++) {
    const g = alone(w), h = g.ctx.hero, a = i * Math.PI / 4; if (armed) { h.command({ type: 'strike' }); run(g, 2.2); }
    g.ctx.input.sim.stick(Math.sin(a + h.yaw), -Math.cos(a + h.yaw)); let low = 0, far = 0; const x = h.x, z = h.z; run(g, 1.4, () => { low = Math.max(low, h.body.feet.drop); }); far = Math.hypot(h.x - x, h.z - z);
    assert.ok(low < 0.08, `${w}, ${i * 45} degrees: the hips go down ${(low * 100).toFixed(0)} cm`); assert.ok(far > 1.9, `he has gone ${far.toFixed(2)} m`); g.dispose();
  }
});

test('a quick step: both hands stay on the weapon, his eyes on them, and the foot that holds the ground does not slide', () => {
  for (const w of NAMES) for (const [x, y] of [[1, 0], [-1, 0], [0, -1], [0, 1]]) {
    if (WEAPONS[w].class === 'dagger' && WEAPONS[w].void && y < 0) continue;                    // towards them, with that one, he does not step: tests/slip.test.js
    const g = alone(w), h = g.ctx.hero, e = come(g, 3.6), name = `${w} ${x} ${y}`; e.brain.step = () => {}; e.cancel(); g.god = true; run(g, 1.6); const z = h.z; e.x = h.x; e.z = z + 3.6; run(g, 0.3); assert.ok(h.armed, name);
    const two = h.body.left.w > 0.9, last = [null, null]; assert.equal(two, !ONE.includes(w), name + ': two hands before'); g.ctx.input.sim.flick(x, y); let way = 0, px = h.x, pz = h.z, slide = 0, grip = 1, low = 9, off = 0, air = 0;
    run(g, 1, (t) => {
      way += Math.hypot(h.x - px, h.z - pz); px = h.x; pz = h.z; if (t === 0) return; const F = h.body.feet.f; grip = Math.min(grip, h.body.left.w); low = Math.min(low, h.body.pos[1]); off = Math.max(off, Math.abs(Math.atan2(Math.sin(Math.atan2(e.x - h.x, e.z - h.z) - h.yaw), Math.cos(Math.atan2(e.x - h.x, e.z - h.z) - h.yaw))));
      if (!F[0].down && !F[1].down) air++; F.forEach((f, i) => { const on = f.down && !(f.step > 0); if (on && last[i]) slide = Math.max(slide, Math.hypot(f.x - last[i][0], f.z - last[i][1])); last[i] = on ? [f.x, f.z] : null; });
    });
    assert.ok(way > 1.85 && way < 2.15, `${name}: ${way.toFixed(2)} m`); assert.ok(slide < 0.02, `${name}: a foot slides ${(slide * 100).toFixed(1)} cm in a picture`); if (two) assert.ok(grip > 0.9, `${name}: the left hand lets go (${grip.toFixed(2)})`);
    assert.ok(low > 0.66, `${name}: hips at ${low.toFixed(2)} m`); assert.ok(off < 0.5, `${name}: ${off.toFixed(2)} rad off them`); assert.ok(air > 5, `${name}: ${air} pictures off the ground`); g.dispose();
  }
});

test('the other weapon is on him, and never where the first one sleeps', () => {
  for (const a of NAMES) for (const b of NAMES) {
    if (a === b) continue; const g = alone(b), h = g.ctx.hero, T = g.ctx.things, o = () => h.body.other, name = `${a} in his hand, ${b} on him`; assert.equal(o().at, null); T.accept({ kind: 'weapon', id: a }); run(g, 0.5);
    assert.equal(h.body.weapon, a, name); assert.equal(h.body.second, b, name); assert.ok(o().at && o().away, name + ': it has a place'); const p = h.body.pos, chest = J.Spine * 3, d = Math.hypot(o().p[0] - p[chest], o().p[1] - p[chest + 1], o().p[2] - p[chest + 2]); assert.ok(d < 0.8, `${name}: ${d.toFixed(2)} m from his chest`);
    const s = h.body.sheath; if (s.at) assert.ok(apart(o().p, s.p) > 0.25, `${name}: ${apart(o().p, s.p).toFixed(2)} m between the two grips`);
    assert.ok(T.move('rest', 'held')); run(g, 0.2); assert.equal(h.body.weapon, b); assert.equal(h.body.second, a, name + ', then the other way round'); assert.equal(T.drops('rest').id, a); run(g, 0.1); assert.equal(o().at, null, 'left on the ground, it is not on him any more'); g.dispose();
  }
});

test('clothes that are still on their way never leave him without a body: they are put on when they come', async () => {
  const here = new Set(['shirt', 'rags']), asked = [], ready = (l) => ['top', 'legs', 'cape'].every((k) => !l[k] || here.has(l[k])), dress = (a, look) => { assert.ok(ready(look), 'cut out of nothing'); return Object.assign(Object.create(a), { look }); };
  const newBody = (id, a, stage, { look = null } = {}) => { const b = new Body(look ? dress(a.chars[id], look) : a.chars[id], null, a.weapons); b.mesh = {}; b.wear = (asset) => { b.asset = asset; }; stage.scene.add(b.group); const end = b.dispose.bind(b); b.dispose = () => { stage.scene.remove(b.group); end(); }; return b; };
  const g = alone('epee', { newBody }), h = g.ctx.hero, seen = () => { assert.equal(g.ctx.stage.scene.children.size, 1, 'one of him'); assert.ok(g.ctx.stage.scene.children.has(h.body.group)); return h.body.asset.look?.top; };
  g.ctx.assets.wardrobe = { ready, dress, need: (look) => new Promise((ok, no) => { asked.push({ look, ok, no }); }) }; h.look = { ...h.look, top: 'shirt', legs: 'rags', cape: null }; g.spawnHero(); assert.equal(seen(), 'shirt');
  h.wear({ top: 'jerkin' }); assert.equal(seen(), 'shirt'); asked.pop().no(new Error('a tunnel')); await null; await null; g.spawnHero(); assert.equal(seen(), 'shirt', 'what he had'); assert.equal(asked.at(-1).look.top, 'jerkin', 'he asks again'); here.add('jerkin'); asked.pop().ok(); await null; await null; assert.equal(seen(), 'jerkin');
  h.look = { ...h.look, top: 'coat' }; h.body.asset = { ...h.body.asset, look: { ...h.look, top: 'mantle' } }; g.spawnHero(); assert.equal(seen(), undefined, 'nothing he has is here: himself'); here.add('coat'); g.run.arrive(); assert.equal(seen(), 'coat', 'a new place, and he tries again'); g.dispose();
});
