#!/usr/bin/env node
// node sandbox/ai/run.mjs duels 400     every enemy against the three bots
// REAL=1 with the real skeletons and blades (CHARS2=folder of stand-in characters)
import { duel, descend, Sim, yard, trunks } from './sim.js';
import { makeRng } from '../../src/core/rng.js';
const [what = 'duels', n0 = '200', only = '', weapon = 'epee', lv = ''] = process.argv.slice(2), N = +n0;
const B = process.env.REAL ? await import('./real.mjs').then((m) => ({ kit: m.REAL, makeBody: m.realBody })) : {}, S0 = +(process.env.SEED || 0), LEVELS = lv ? lv.split(',') : ['beginner', 'decent', 'expert'];
const avg = (a, f) => a.reduce((s, x) => s + f(x), 0) / Math.max(1, a.length), pct = (v) => (v * 100).toFixed(0).padStart(4) + '%';
const med = (a) => { const b = a.slice().sort((x, y) => x - y); return b.length ? b[b.length >> 1] : 0; };
if (what === 'duels') {
  console.log('enemy        player     win   time(med)  wounds  light lost  perfect  blows seen  true kills  top cause');
  for (const type of ['frais', 'frais_f', 'gueux', 'ancien', 'abomination', 'precedent', 'noble']) {
    if (only && only !== type && only !== '-') continue;
    for (const level of LEVELS) {
      const R = []; for (let i = 0; i < N; i++) R.push(duel(type, { seed: 1000 + S0 + i, level, weapon, max: 120, ...B }));
      const by = {}; for (const r of R) for (const k in r.by) by[k] = (by[k] || 0) + r.by[k];
      const top = Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => k.split(':')[1] + ' ' + (v / N).toFixed(2)).join(', ');
      console.log(type.padEnd(12), level.padEnd(9), pct(avg(R, (r) => r.r === 'win')), med(R.map((r) => r.t)).toFixed(1).padStart(8), (R.filter((r) => r.r === 'time').length ? '(' + R.filter((r) => r.r === 'time').length + ' endless)' : '').padEnd(3), avg(R, (r) => r.hurts).toFixed(2).padStart(6), avg(R, (r) => r.lost).toFixed(2).padStart(9), avg(R, (r) => r.perfect).toFixed(2).padStart(9), avg(R, (r) => r.starts).toFixed(1).padStart(9), avg(R, (r) => r.true).toFixed(2).padStart(10), '  ', top);
    }
  }
}
if (what === 'pack') {
  for (const level of LEVELS) {
    const R = [];
    for (let i = 0; i < N; i++) {
      const rng = makeRng(5000 + S0 + i), k = 8 + (i % 3), sp = Array.from({ length: k }, (_, j) => ({ type: j % 3 === 2 ? 'frais_f' : 'frais', x: rng.range(-5, 5), z: rng.range(-9, 3), yaw: rng.range(-3, 3), group: 1, trigger: j > 7 ? 'near' : 'sight' }));
      const s = new Sim({ seed: 9000 + S0 + i, level, weapon, ...B }); s.enter(yard('meute', sp, { solids: trunks(rng, 6), step: 4 }));
      const r = s.fight(150); R.push({ r, t: s.t, ...s.log }); s.dispose();
    }
    console.log('meute', level.padEnd(9), 'win', pct(avg(R, (r) => r.r === 'win')), 't', med(R.map((r) => r.t)).toFixed(0), 'kills', avg(R, (r) => r.kills).toFixed(1), 'wounds', avg(R, (r) => r.hurts).toFixed(2));
  }
}

if (what === 'runs') {
  for (const level of only && only !== '-' ? only.split(',') : LEVELS) {
    const R = []; for (let i = 0; i < N; i++) R.push(descend({ seed: 300 + S0 + i, level, weapon, ...B }));
    const at = Array(11).fill(0); for (const r of R) at[r.r === 'won' ? 10 : r.step]++;
    console.log(level.padEnd(9), 'won', pct(avg(R, (r) => r.r === 'won')), ' stuck', R.filter((r) => r.r === 'time').length, ' life', med(R.map((r) => r.t)).toFixed(0) + ' s', ' dies in place', at.slice(1, 10).map((v, i) => `${i + 1}:${((v / N) * 100).toFixed(0)}%`).join(' '), ' wounds', avg(R, (r) => r.hurts).toFixed(1), ' kills', avg(R, (r) => r.kills).toFixed(1));
    const K = {}; for (const r of R) for (const p of r.places) { const q = (K[p.step + ' ' + p.kind] ||= { n: 0, d: 0, t: 0, h: 0, l: 0 }); q.n++; q.d += p.res === 'dead'; q.t += p.t; q.h += p.hurts; q.l += p.light[0] - p.light[1]; }
    for (const k of Object.keys(K).sort()) { const q = K[k]; console.log('   ', k.padEnd(14), String(q.n).padStart(4), 'entered,', pct(q.d / q.n), 'die there,', (q.t / q.n).toFixed(0).padStart(3), 's, wounds', (q.h / q.n).toFixed(2)); }
  }
}
