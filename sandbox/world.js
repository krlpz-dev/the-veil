// The places, seen two ways.
//   ?view=plan (default)  a grid of seeds drawn from above: &biome=foret &kind=solitude &seed=1 &n=12 &cols=6 &two=1 (two exits) &run=1 (the nine places of a run)
//   ?view=stage           one place in the real Stage: window.T.show({biome,kind,seed,also: {...what else the node has}}), T.at(u) stands at the fraction u of the way, T.whole() shows it entire
// ?still=1: no loop, no buttons, window.T drives everything.
import { planRun, generateZone } from '../src/world/generate.js';
import { drawPlan } from './world-plan.js';
import { KINDS, LANDS } from '../src/data/biomes.js';

const Q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id), num = (k, d) => (Q.has(k) ? +Q.get(k) : d);
const o = { view: Q.get('view') || 'plan', biome: Q.get('biome') || 'foret', kind: Q.get('kind') || 'solitude', seed: num('seed', 1), n: num('n', 12), cols: num('cols', 6), two: num('two', 0), run: num('run', 0), depth: num('depth', 0) };
if (Q.has('still')) document.body.classList.add('still');

export function nodeOf({ biome, kind, seed, two, step, depth = 0, scene, camp, next, also }) {
  const exits = kind === 'boss' ? [] : two ? [{ side: 'left', next: next || 'feu' }, { side: 'right', next: 'page' }] : [{ side: 'only', next: next || 'meute' }];
  const n = { biome, kind, seed: seed * 7919 + 13, exits, depth }; if (step) n.step = step; if (scene) n.scene = scene; if (camp) n.camp = camp; return Object.assign(n, also);
}

function grid() {
  const g = $('grid'); g.innerHTML = ''; g.style.gridTemplateColumns = `repeat(${o.cols},1fr)`;
  const nodes = o.run ? planRun(o.seed, { depth: o.depth, runs: 2, deaths: 1 }).steps.flat() : Array.from({ length: o.n }, (_, i) => nodeOf({ ...o, seed: o.seed + i, two: o.two || (o.two === 0 && Q.has('mix') && i % 2) }));
  const w = Math.floor((innerWidth - 8 - (o.cols - 1) * 6) / o.cols);
  for (const node of nodes) {
    const z = generateZone(node, {}), f = document.createElement('figure'), c = document.createElement('canvas'), t = document.createElement('figcaption');
    drawPlan(c, z, w, { view: Q.get('proj') || 'view' }); t.textContent = `${node.id || ''} ${z.biome}/${z.kind} ${z.scene}${z.camp ? ' ' + z.camp : ''} · ${z.props.length}p ${z.spawns.length}e`; f.append(c, t); g.append(f);
  }
  return nodes.length;
}

if (o.view === 'plan') {
  const bar = $('bar'), pick = (list, key) => { const s = document.createElement('select'); list.forEach((v) => s.add(new Option(v, v, false, v === o[key]))); s.onchange = () => { o[key] = s.value; o.run = 0; grid(); }; bar.append(s); };
  pick(LANDS, 'biome'); pick(KINDS, 'kind');
  for (const [label, fn] of [['more seeds', () => { o.seed += o.n; }], ['one / two exits', () => { o.two = o.two ? 0 : 1; }], ['a run', () => { o.run = 1; o.seed++; }]]) { const b = document.createElement('button'); b.textContent = label; b.onclick = () => { fn(); grid(); }; bar.append(b); }
  grid(); window.T = { step() {}, show(p) { Object.assign(o, p); return grid(); } }; window.READY = true;
} else import('./world-stage.js').then((m) => m.start(o, Q, nodeOf));
