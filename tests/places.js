// One place of a country, built as the game builds it, and somebody who stands in it: for the tests of what is only found in one of them (camp, ville, forges, abbaye).
import assert from 'node:assert/strict';
import { generateZone } from '../src/world/generate.js';
import { makeGame } from './harness.js';

const DT = 1 / 60;
const run = (g, s, each) => { for (let t = 0; t < s; t += DT) { if (each?.(t) === false) return t; g.ctx.hero.light = g.ctx.hero.maxLight || 3; g.frame(DT); } return s; };
function there(scene, { kind = 'solitude', seed = 11, step = 5, biome = 'camp', meet, facts = {}, more = {} } = {}) {
  const g = makeGame({ meta: { v: 1, runs: 3, deaths: 2, hints: {} }, real: { generateZone: (n) => generateZone(n.deep ? n : { ...n, scene, kind, meet, place: 6, ...more }) } }), deeds = []; g.run.prepare({ seed, step, kind, biome, weapon: 'epee' }); g.run.rift.clear(); for (const [k, v] of Object.entries(facts)) g.run.quests.facts.set(k, v); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true;
  g.run.state = 'place'; g.run.playing = true; g.run.hunt.left = Infinity; g.ctx.hero.auto = null; g.god = true; g.ctx.bus.on('deed', (d) => deeds.push(d.of)); return { g, h: g.ctx.hero, q: g.run.quests, m: g.ctx.build.marks, deeds };
}
// He comes to the mark that has this name, and gives this answer when he is asked.
function answers({ g, h, q }, part, who, how) {
  const said = [], given = [], meet = g.ctx.ui.meet; g.ctx.ui.meet = (page) => { said.push(page); return { over: () => true, how, chosen: how, close() {}, done: true }; }; const was = part.asks; part.asks = function* (m, of, art, hows) { said.push({ of, art, hows }); this.run.marks.lets?.(m.uid); m.away = false; m.asked = true; return how; };
  g.run.marks.offers = function* (l, p, { kept } = {}) { for (const t of l) { given.push(t.id); if (t.id !== 'none') g.ctx.things.accept(t); kept?.(t); } }; const { marks } = g.run; for (const k of [...marks.list]) if (k.kind !== 'quest') marks.list.splice(marks.list.indexOf(k), 1); const m = marks.list.find((k) => k.kind === 'quest' && k.who === who); assert.ok(m, `nothing to touch: ${who}`); m.done = false;
  h.place(m.x, m.z + 0.35, Math.PI); m.away = true; m.asked = false; run(g, 4, () => !said.length || (g.run.co.size ?? 0) > 0); run(g, 3, () => !given.length); part.asks = was; g.ctx.ui.meet = meet; void q; return { said, given };
}
export { there, run, answers };
