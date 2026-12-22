#!/usr/bin/env node
// node sandbox/ai/reach.mjs [type]     does each blow really touch somebody who stands still, from where, how hard, and when after the flare?
import { Sim, yard } from './sim.js';
import { REAL, realBody } from './real.mjs';
import { bus } from '../../src/core/bus.js';
import { ENEMIES } from '../../src/data/enemies.js';
const only = process.argv[2] || '', DT = 1 / 120;
const LOOK = [0.7, 1, 1.3, 1.6, 1.9, 2.2, 2.5, 2.8, 3.1, 3.4, 3.8, 4.3, 5, 6];
for (const type of Object.keys(ENEMIES)) {
  if (only && only !== type) continue;
  for (const weapon of ENEMIES[type].weapons || (type === 'precedent' ? ['epee', 'dague', 'lance', 'hache'] : [undefined])) {
    const probe = new Sim({ seed: 1, level: null, kit: REAL, makeBody: realBody });
    probe.enter(yard('solitude', [{ type, x: 0, z: 0, yaw: 0, trigger: 'hunt', weapon }])); const names = Object.keys(probe.ctx.enemies[0].blows); probe.dispose();
    console.log(type, weapon || '');
    for (const name of names) {
      if ((name === 'ankle' || name === 'ram' || name === 'claw') && type !== 'frais') continue;
      const cells = [];
      for (const d of LOOK) {
        const s = new Sim({ seed: 1, level: null, kit: REAL, makeBody: realBody });
        s.enter(yard('solitude', [{ type, x: 0, z: 0, yaw: 0, trigger: 'hunt', weapon }]));
        const e = s.ctx.enemies[0], h = s.hero; h.place(0, d, Math.PI);
        for (let i = 0; i < 40; i++) { s.director.time += DT; e.sense(DT); e.body.update(DT); }
        let got = null, tHit = 0, flare = -1; const off = bus.on('hurt', (x) => { if (!got) got = { t: s.t, bite: x.bite, edge: x.contact.edge, k: x.contact.t }; });
        e.brain.step = e.brain.after = () => {}; const base = e.blows[name].step, end = e.brain.habit?.end; e.attack(name, { free: true, k: 1 / s.director.tempo, ...(end ? { step: Math.min(base, Math.max(base * 0.15, d - end)) } : null) });
        while (s.t < 4 && (e.blow || s.t < 0.05)) { s.step(DT); if (e.blow?.locked && flare < 0) flare = s.t; if (e.phase === 'hit' && !tHit) tHit = s.t; }
        off(); s.dispose();
        cells.push(got ? `${got.bite.toFixed(2)}${got.edge[0]}+${(got.t - flare).toFixed(2)}` : '   .   ');
      }
      console.log('  ', name.padEnd(9), LOOK.map((d, i) => (cells[i].trim() === '.' ? '      .    ' : (d.toFixed(1) + ' ' + cells[i]).padEnd(15))).join(' '));
    }
  }
}
