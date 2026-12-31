// His arms, and how men and women walk and run with nothing in their hands.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { readChar } from '../src/anim/assets.js';
import { ARMS } from '../src/anim/arms.js';
import { grown } from '../src/anim/grow.js';
import { Dummy } from '../src/anim/dummy.js';
import { Animator } from '../src/anim/animator.js';
import { HIGH, SLACK, TILT } from '../src/anim/borne.js';
import { Body } from '../src/actors/body.js';
import { qexp, qrot } from '../src/anim/flat.js';
import { J } from '../src/anim/skeleton.js';
import { ARM, WEAPONS, borneOf, nearer } from '../src/data/weapons.js';

const C = new URL('../public/assets/chars/', import.meta.url), hero = readChar('hero', (n) => fs.readFileSync(new URL(n, C))), at = (p, n) => p.slice(J[n] * 3, J[n] * 3 + 3), far = (p, a, b) => Math.hypot(...at(p, a).map((v, i) => v - at(p, b)[i]));

test('his arms are those of a man, and hers follow', () => {
  const { was, now } = hero.arms; for (const k of ['Left', 'Right']) { assert.ok(Math.abs(far(now.bindPos, k + 'Arm', k + 'ForeArm') / far(was.bindPos, k + 'Arm', k + 'ForeArm') - ARMS[J[k + 'Arm']]) < 0.01); assert.ok(far(now.bindPos, k + 'ForeArm', k + 'Hand') > 0.27); }
  const her = grown(hero, 'femme'); assert.ok(her.arms); assert.ok(far(her.skel.bindPos, 'LeftForeArm', 'LeftHand') > 0.24); assert.equal(grown(hero, 'femme').shape, 'femme');
});

test('a longer arm, a shorter step: a blow goes as far as it did', () => { assert.equal(nearer(0.9), 0.9 - ARM); assert.equal(nearer(0.03), 0.03); assert.ok(nearer(0.1) > 0); });

test('men and women do not walk alike, and nobody slides', () => {
  const uses = (her, kit) => { const a = new Animator(hero.clips); a.her = her; a.kit = kit; a.carry(false, false); return [a.use.walk, a.use.run]; };
  assert.deepEqual(uses(false, 'sword'), ['stroll', 'jog_free']); assert.deepEqual(uses(true, 'sword'), ['stroll_her', 'jog_free_her']); assert.deepEqual(uses(false, 'spear'), ['stroll_spear', 'jog_free_spear']); assert.deepEqual(uses(true, 'spear'), ['stroll_spear_her', 'jog_free_spear_her']);
  for (const n of ['stroll', 'stroll_her', 'jog_free', 'jog_free_her', 'stroll_spear', 'stroll_spear_her', 'jog_free_spear', 'jog_free_spear_her', ...['', '_dagger', '_axe', '_spear'].flatMap((k) => [`walk${k}`, `walk${k}_her`, `jog${k}`, `jog${k}_her`])]) {
    const c = hero.clips.get(n), d = new Dummy(hero); let worst = 0; assert.ok(/jog/.test(n) ? c.speed > 2.7 && c.speed < 3.1 : c.speed > 1.5 && c.speed < 1.8, `${n}: ${c.speed}`);
    for (const [k, toe] of [['Left', 'LeftToeBase'], ['Right', 'RightToeBase']]) { const [a, b] = c.def.feet[k], n0 = c.def.frames; let z0 = null; for (let f = a + 2; f <= b - 2; f++) { d.from(c, (f % n0) / c.fps); const z = d.pos[J[toe] * 3 + 2] + (c.speed * (f - a)) / c.fps; z0 ??= z; worst = Math.max(worst, Math.abs(z - z0)); } }
    assert.ok(worst < 0.05, `${n} slides by ${(worst * 100).toFixed(1)} cm`);
  }
});

test('with his weapon out he walks and runs the same way, and both hands stay on what they hold', () => {
  const uses = (her, kit) => { const a = new Animator(hero.clips); a.her = her; a.kit = kit; a.carry(true, false); return [a.use.walk, a.use.run]; };
  assert.deepEqual(uses(false, 'sword'), ['walk', 'jog']); assert.deepEqual(uses(true, 'axe'), ['walk_axe_her', 'jog_axe_her']);
  assert.deepEqual(['dague', 'courte', 'epee', 'hachette', 'longue', 'espadon', 'hache', 'lance'].map((w) => borneOf(WEAPONS[w])), ['low', 'low', 'low', 'low', 'high', 'high', 'high', null]);
  const d = new Dummy(hero), gap = (n, t) => { d.from(hero.clips.get(n), t); return Math.hypot(...[0, 1, 2].map((k) => d.pos[J.LeftHand * 3 + k] - d.pos[J.RightHand * 3 + k])); };
  for (const k of ['', '_axe', '_spear']) { const g = gap(`idle${k}`, 0); for (const n of [`walk${k}`, `walk${k}_her`, `jog${k}`, `jog${k}_her`]) for (let t = 0; t < hero.clips.get(n).dur; t += 0.05) assert.ok(Math.abs(gap(n, t) - g) < 0.06, `${n}: ${gap(n, t).toFixed(2)} for ${g.toFixed(2)}`); }
});

test('no wrist is broken, on his guard or running; beside him the point is low and clear of the ground, on his shoulder it is behind him', () => {
  const d = new Dummy(hero), g = hero.grip.R, v = new Float32Array(9), look = (n, t) => {
    d.from(hero.clips.get(n), t); const h = at(d.pos, 'RightHand'), e = at(d.pos, 'RightForeArm'), s = at(d.pos, 'RightArm'), u = h.map((x, k) => x - e[k]); qrot(v, 0, d.quat, J.RightHand * 4, 0, 1, 0); qrot(v, 3, g.quat, 0, 0, 1, 0); qrot(v, 6, d.quat, J.RightHand * 4, v[3], v[4], v[5]);
    return { wrist: (Math.acos(Math.min(1, (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / Math.hypot(...u))) * 180) / Math.PI, to: [v[6], v[7], v[8]], h, s };
  };
  for (const n of ['idle', 'walk', 'walk_her', 'idle_dagger', 'walk_dagger', 'idle_axe', 'walk_axe', 'jog_low', 'jog_low_her', 'jog_high', 'jog_high_her', 'jog_fur', 'jog_fur_her', 'jog_dome', 'jog_dome_her']) for (let t = 0; t < hero.clips.get(n).dur; t += 0.04) {
    const q = look(n, t); assert.ok(q.wrist < 40, `${n}: ${q.wrist.toFixed(0)}`);
    if (/low/.test(n)) assert.ok(q.to[1] < -0.2 && q.h[1] + q.to[1] * 0.95 > 0 && q.h[1] < q.s[1] - 0.42, `${n} ${t.toFixed(2)}: ${q.h[1].toFixed(2)} ${q.to[1].toFixed(2)}`);
    if (/high|fur|dome/.test(n)) {                                      // it is not clenched: it turns in his fist, and lies on his shoulder, neither in it nor above it
      const f = new Float32Array(12), y = HIGH[n.split('_')[1]]; qexp(f, 0, SLACK, 0, 0); qrot(f, 4, f, 0, v[3], v[4], v[5]); qrot(f, 8, d.quat, J.RightHand * 4, f[4], f[5], f[6]); qrot(f, 0, d.quat, J.RightHand * 4, ...g.pos);
      const c = [0.015, y, -0.02], a = TILT, to = [0.1, Math.sin(a), -Math.cos(a)], off = (p, u) => { const k = p.reduce((m, x, i) => m + x * u[i], 0) / Math.hypot(...u) ** 2; return Math.hypot(...p.map((x, i) => x - k * u[i])); };
      const p = q.h.map((x, k) => x + f[k] - q.s[k]), u = [...f.slice(8, 11)]; assert.ok(u[2] < -0.45 && u[1] > 0.1 && Math.abs(off(p, u) - off(c, to)) < 0.012, `${n} ${t.toFixed(2)}: ${off(p, u).toFixed(3)} for ${off(c, to).toFixed(3)}, ${u}`);
    }
  }
});

test('a blow takes the steel from his shoulder: it is firm in his fist before the arc begins; under a veil it never goes there', () => {
  const anim = new Animator(hero.clips), b = { asset: { hang: null }, stuck: [], anim, slack: 0, slackAt: 0, slackOf: null, dt: 1 / 60 }, lays = () => Body.prototype.lays.call(b, anim);
  anim.kit = 'sword'; anim.borne = 'high'; anim.carry(true, false); anim.wRun = anim.wMove = 1; for (let i = 0; i < 60; i++) lays(); assert.ok(b.slack > 0.99);
  const a = anim.play('light1', { wind: 0.19, hit: 0.1, end: 0.3 }); let was = 1; for (; a.t < a.top; a.t += 1 / 60) { lays(); assert.ok(b.slack <= was && was - b.slack < 0.3, `${a.t.toFixed(2)}: ${was.toFixed(2)} ${b.slack.toFixed(2)}`); was = b.slack; } lays(); assert.equal(b.slack, 0);
  anim.act = null; b.stuck = [{ name: 'dame_shoulder_r' }, { name: 'shoulder_r' }]; lays(); assert.equal(anim.bears, 'dome'); b.asset.hang = 'guimpe'; lays(); assert.equal(anim.bears, 'low');
});
