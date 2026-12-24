// He had no tool, so he tore one off: two blows, the wood gives way, and what is left is a stake.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bus } from '../src/core/bus.js';
import { ENEMIES } from '../src/data/enemies.js';
import { HINT_KEYS } from '../src/game/meta.js';
import { generateZone } from '../src/world/generate.js';
import { field, makeGame } from './harness.js';

const DT = 1 / 60, known = { v: 1, runs: 3, deaths: 2, hints: Object.fromEntries(HINT_KEYS.map((k) => [k, true])) };
const run = (g, s, each) => { for (let t = 0; t < s - 1e-6; t += DT) { if (each?.(t) === false) return t; g.frame(DT); } return s; };
const heard = (name, ok = () => true) => { const l = [], off = bus.on(name, (e) => { if (ok(e)) l.push(e); }); return { l, off }; };
function alone(weapon, z = -4) {
  const zone = (node) => { const b = field(26)(node); b.spawns.push({ type: 'planche', x: 0, z, yaw: 0, weapon, pose: 'stand', trigger: 'sight', group: 'plank', nid: 1 }); return b; };
  const g = makeGame({ meta: known, real: { generateZone: zone } }); g.run.prepare({ seed: 5, step: 4, kind: 'solitude', weapon: 'epee' }); g.run.rift.clear(); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true; g.run.state = 'place'; g.run.playing = true; g.run.hunt.left = Infinity;
  const h = g.ctx.hero; h.auto = null; h.place(0, 0, Math.PI); run(g, 0.3); return g;
}

test('the first blow is wide, the second comes from above, the wood breaks, and then he stabs', () => {
  for (const weapon of ENEMIES.planche.weapons) {
    const g = alone(weapon), { hero, enemies } = g.ctx, e = enemies[0], blows = [], breaks = heard('shed', (s) => s.name === 'wood'), long = e.body.blade.r !== undefined && e.body.def.blade[1]; g.god = true;
    const off = bus.on('phase', (p) => { if (p.phase === 'wind' && p.who === e && e.blow.name !== 'push') blows.push([e.blow.name, !!e.split]); }); e.notice(); run(g, 40, () => { hero.light = 1; return !blows.some((b) => b[0] === 'stab'); }); off(); breaks.off();
    assert.deepEqual(blows[0], ['mow', false], weapon); const whole = blows.filter((b) => !b[1]).map((b) => b[0]); assert.ok(whole.length === 2 && whole[1] === 'fell', `${weapon}: ${blows}`); assert.equal(breaks.l.length, 1); assert.equal(blows.at(-1)[0], 'stab');
    assert.ok(e.armed && e.split); assert.deepEqual(e.bare, ['wood']); assert.ok(e.body.def.blade[1] < long - 0.25, 'shorter'); assert.ok(e.weaponDef().class === 'spear'); g.dispose();
  }
});

test('stopped twice it breaks as well; it breaks once; and somebody who comes in later finds it broken', () => {
  const g = alone('planche', -8), e = g.ctx.enemies[0], breaks = heard('shed'); e.brain.parried(g.ctx.hero); assert.ok(!e.split); e.brain.parried(g.ctx.hero); assert.ok(e.split); e.brain.parried(g.ctx.hero); assert.equal(e.sheds('wood'), false); assert.equal(breaks.l.length, 1);
  breaks.off(); g.dispose(); const b = alone('porte', -8), o = b.ctx.enemies[0]; o.brain.bared('wood'); assert.ok(o.split && o.armed); run(b, 1); o.body.drop(); run(b, 1); b.dispose();
});

test('he is in the village and in the ruins, with any of the three, and never in the first place', () => {
  const seen = new Set(); let n = 0, all = 0; for (const biome of ['village', 'ruines', 'foret']) for (let i = 0; i < 24; i++) {
    const b = generateZone({ biome, kind: 'solitude', seed: 977 * i + 13, step: 4, budget: 5 }), l = b.spawns.filter((s) => s.type === 'planche'); if (biome === 'foret') { assert.equal(l.length, 0); continue; } all++; if (l.length) n++; for (const s of l) { seen.add(s.weapon); assert.ok(s.look); }
  }
  assert.ok(n > 2 && n < all * 0.4, `${n} of ${all}`); assert.ok(seen.size > 1);
});
