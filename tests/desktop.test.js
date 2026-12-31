// The desktop version: how the picture is laid on the glass, how many of them a second, and that a blow stays the same blow whatever the glass.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bus } from '../src/core/bus.js';
import { HINT_KEYS } from '../src/game/meta.js';
import { Beat, Pace } from '../src/gfx/pace.js';
import { LEVELS, QUALITIES, sizes } from '../src/pc/screen.js';
import { field, makeGame } from './harness.js';

const glass = (w, h, dpr = 1) => ({ w, h, dpr });
test('every point of the glass is painted, and a dot keeps its size for the eye', () => {
  for (const [g, w, h, dot] of [[glass(1280, 800), 1280, 800, 1], [glass(1920, 1080), 1920, 1080, 2], [glass(2560, 1440), 2560, 1440, 2], [glass(1512, 982, 2), 3024, 1964, 3], [glass(3840, 2160), 3840, 2160, 3], [glass(3440, 1440), 3440, 1440, 2]]) {
    const s = sizes(g, LEVELS[0]); assert.deepEqual([s.w, s.h, s.dot], [w, h, dot]); assert.deepEqual(s.out, [w, h]);
    for (const l of LEVELS) { const o = sizes(g, l), d = o.dot / o.h * 1000; assert.deepEqual(o.out, [w, h]); assert.ok(d > 0.8 && d < 3.2, `${w}x${h} at ${l.share}: a dot of ${d.toFixed(2)} thousandths`); }
  }
  assert.equal(sizes(glass(1512, 982, 2), QUALITIES.fine).w, 3024, 'a fine glass has nothing to gain'); assert.equal(sizes(glass(1920, 1080), QUALITIES.fine).w, 2880); const big = sizes(glass(7680, 4320), LEVELS[0]); assert.ok(big.w * big.h <= 12.1e6);
});
test('as many pictures as the glass, or sixty when he asks for sixty', () => {
  const shown = (hz, most) => { const b = new Beat(most); let n = 0; for (let i = 0; i < hz * 3; i++) if (b.due(1000 + (i * 1000) / hz) && i >= hz) n++; return n / 2; };
  for (const hz of [60, 75, 120, 144, 165, 240]) { const all = hz === 240 ? 120 : hz; assert.ok(Math.abs(shown(hz) - all) <= 1, `${hz}: ${shown(hz)}`); const s = shown(hz, 60); assert.ok(hz < 78 ? Math.abs(s - hz) <= 1 : Math.abs(s - 60) <= 1.5, `${hz}: ${s}`); }
});
// A machine that needs `cost` milliseconds for a full picture, on a glass of `hz`: where it settles after a minute.
function settles(hz, cost, fixed = 0) {
  const p = new Pace(0); p.period = 1000 / hz; let t = 0; while (t < 60000) { const l = LEVELS[p.level], need = fixed + cost * l.share ** 2, ms = Math.max(1, Math.ceil(need / p.period - 1e-6)) * p.period; p.tick(ms); t += ms; } return p.level;
}
test('paint is given up for a fast glass, but only so much, and never for nothing', () => {
  assert.equal(settles(60, 10), 0); assert.equal(settles(120, 6), 0); assert.ok([1, 2].includes(settles(120, 10)));
  assert.ok(LEVELS[settles(120, 15.5)].chase, 'sixty pictures a second hold without losing more than that'); assert.ok(settles(60, 30) >= 2);
  assert.equal(settles(120, 0.5, 12), 0, 'the brake is elsewhere: it gets its paint back');
});

const known = { v: 1, runs: 3, deaths: 2, hints: Object.fromEntries(HINT_KEYS.map((k) => [k, true])) };
// One sword blow on somebody who stands there, seen `hz` times a second. How long until it lands, what it does, how long time is held, where he ends.
function blow(hz, dz, hp, weapon = 'epee') {
  const g = makeGame({ meta: known, real: { generateZone: field(20) } }), dt = 1 / hz; g.run.prepare({ seed: 5, step: 3, kind: 'silence', weapon }); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true;
  const { hero, director, kit } = g.ctx; hero.auto = null; hero.place(0, 0, 0); for (let i = 0; i < 42; i++) g.frame(1 / 60);
  const e = director.add({ type: 'frais', x: hero.x, z: hero.z + dz, yaw: Math.PI, group: 1, trigger: 'near', weapon: null }); e.brain.step = () => {}; e.suspect = () => false; e.hp = e.maxHp = hp;
  let t = 0, at = null, dmg = 0, crit = false, held = 0; const off = bus.on('hit', (q) => { if (q.attacker === hero) { at ??= t; dmg += q.result.dmg; crit ||= !!q.result.crit; } });
  const from = g.ctx.time; hero.command({ type: 'strike' }); for (; t < 1.6; t += dt) { g.frame(dt); if (kit.feel.k < 0.999 || kit.feel.left > 0) held += dt; } off();
  return { at, dmg, crit, dead: !e.alive, held, lost: t - (g.ctx.time - from), z: hero.z };
}
test('a blow is the same at 60 and at 120 pictures a second, and nobody could tell at 144 and 180', () => {
  const at = [[1.6, 50, 'epee'], [1.9, 1, 'epee'], [1.3, 50, 'epee'], [1.2, 50, 'dague'], [1.3, 1, 'hache']], all = (hz) => at.map((a) => blow(hz, ...a)), mean = (l, f) => l.reduce((n, o) => n + f(o), 0) / l.length, was = all(60);
  assert.ok(was.filter((o) => o.at > 0).length === at.length);
  all(120).forEach((o, i) => { const w = was[i], says = `${at[i]}: ${JSON.stringify([w, o])}`; assert.deepEqual([o.dmg, o.crit, o.dead], [w.dmg, w.crit, w.dead], says); assert.ok(Math.abs((o.at || 0) - (w.at || 0)) < 0.0085 && Math.abs(o.held - w.held) < 0.018 && Math.abs(o.lost - w.lost) < 0.01 && Math.abs(o.z - w.z) < 0.02, says); });
  for (const hz of [144, 180]) { const now = all(hz); now.forEach((o, i) => { const w = was[i], says = `${hz}, ${at[i]}: ${JSON.stringify([w, o])}`; assert.deepEqual([o.crit, o.dead], [w.crit, w.dead], says); assert.ok(Math.abs((o.at || 0) - (w.at || 0)) < 0.018 && Math.abs(o.held - w.held) < 0.035 && Math.abs(o.lost - w.lost) < 0.03 && Math.abs(o.z - w.z) < 0.03, says); }); assert.ok(Math.abs(mean(now, (o) => o.dmg) / mean(was, (o) => o.dmg) - 1) < 0.15); }
});
