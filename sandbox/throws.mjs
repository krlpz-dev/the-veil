// How far a blow sends somebody, in node: what dies, what stays alive, what comes off.
//   node sandbox/throws.mjs [weapons=epee,dague,...] [foes=frais,...] [tries=6]     TRUE=1: every blow is a true one   LIGHT=1: plain blows
import { makeGame, field } from '../tests/harness.js';
import { bus } from '../src/core/bus.js';
import { HINT_KEYS } from '../src/game/meta.js';

const [, , arms = 'epee,dague,lance,hache,epee_longue', foes = 'frais,frais_f,ancien', tries = 6] = process.argv, DT = 1 / 60;
let hits = []; bus.on('hit', (e) => { if (!e.result.corpse) hits.push(e.result); });
const g = makeGame({ meta: { v: 1, runs: 3, deaths: 2, hints: Object.fromEntries(HINT_KEYS.map((q) => [q, true])) }, real: { generateZone: field(20) } }), all = [];
for (const w of arms.split(',')) for (const f of foes.split(',')) {
  const dead = [], left = []; let crit = 0, n = 0, contacts = 0;
  for (let i = 0; i < +tries; i++) {
    hits = []; g.run.prepare({ seed: 5 + i, step: 3, kind: 'silence', weapon: w }); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true; g.god = true; const h = g.ctx.hero, s = g.ctx.input.sim; h.auto = null; h.place(0, 0, Math.PI);
    if (process.env.TRUE) { const R = g.ctx.relics, m = R.constructor.prototype.modsFor; R.modsFor = function (...a) { return { ...m.apply(this, a), forceTrue: true }; }; }
    const cls = h.weaponDef.class, e = g.ctx.director.add({ type: f, x: 0.1 * (i % 3 - 1), z: -({ dagger: 1.5, spear: 2.6, axe: 1.9, sword: 2.1 }[cls] || 1.9), yaw: 0, group: 1, trigger: 'sight' }); e.stun?.(3, 'stagger'); e.hold = 3;
    const run = async (t) => { for (let k = 0; k < t / DT; k++) { g.frame(DT); if (k % 4 === 0) await null; } };
    await run(0.3); if (!process.env.LIGHT) { s.load(); await run(1); }
    const x = e.x, z = e.z; s.line(...[[0, 1], [0.9, 0.3], [-0.9, 0.3]][i % 3], h.weaponDef.class === 'axe' ? 150 : 130, 0); await run(2.6);
    const r = e.body.rag, d = Math.hypot((r ? r.x : e.x) - x, (r ? r.z : e.z) - z); if (!hits.length) continue; n++; contacts += hits.length; if (hits.some((q) => q.crit)) crit++; (e.alive ? left : dead).push(d); all.push(d);
  }
  const m = (l) => (l.length ? `${(l.reduce((a, b) => a + b) / l.length).toFixed(1)} max ${Math.max(...l).toFixed(1)}` : '-'); console.log(`  ${w.padEnd(14)} ${f.padEnd(10)} hit ${n}/${tries} true ${crit} contacts ${(contacts / Math.max(1, n)).toFixed(1)}   dead ${m(dead).padEnd(14)} alive ${m(left)}`);
}
all.sort((a, b) => a - b); console.log(`metres: middle ${all[all.length >> 1]?.toFixed(2)}, nine in ten under ${all[Math.floor(all.length * 0.9)]?.toFixed(2)}, longest ${all.at(-1)?.toFixed(2)}`); process.exit(0);
