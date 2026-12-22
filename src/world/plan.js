// The descent: nine steps, always the same bones, never the same flesh.
import { makeRng, hash } from '../core/rng.js';
import { sceneNames } from './scenes.js';
import { campNames } from './camps.js';
import { defaultBudget } from './garrison.js';

export const STEPS = 9;

// Returns { seed, depth, steps: [[node], [node, node], ...], start }. A node knows its exits: { side, next: kind, to: node id }.
export function planRun(seed, meta = {}) {
  const r = makeRng(hash(seed, 9137)), depth = Math.max(0, meta.depth | 0), first = !(meta.runs > 1 || meta.deaths > 0 || meta.victories > 0), green = !(meta.victories > 0 || meta.deaths > 2);
  const pair = (list) => r.shuffle(list).slice(0, 2);
  const shape = [
    [['foret', 'solitude']],
    [['foret', first || r.chance(0.55) ? 'meute' : 'embuscade']],
    pair(first || r.chance(0.7) ? ['feu', r.pick(['page', 'silence'])] : ['page', 'silence']).map((k) => ['foret', k]),
    [['ruines', 'solitude']],
    pair(['meute', 'embuscade']).map((k) => ['ruines', k]),
    pair(['feu', 'page']).map((k) => ['ruines', k]),
    [['ruines', 'solitude']],
    [['cour', 'feu']],
    [['cour', 'boss']],
  ];
  const used = new Set(), told = new Set(), t = makeRng(hash(seed, 411)), steps = shape.map((opts, i) => opts.map(([biome, kind], k) => {
    const names = sceneNames(biome, kind), fresh = names.filter((n) => !used.has(biome + n)), scene = r.pick(fresh.length ? fresh : names); used.add(biome + scene);
    const node = { id: `${i + 1}${opts.length > 1 ? 'ab'[k] : ''}`, step: i + 1, biome, kind, scene, seed: hash(seed, i + 1, k, 31), depth, first: first && i === 0, exits: [] };
    node.budget = defaultBudget(node) * (green && i === 1 ? 0.8 : 1);                                  // one body less in the second place, for the first three lives
    if (kind === 'feu') { const all = campNames(biome), left = all.filter((c) => !told.has(c)); node.camp = t.pick(left.length ? left : all); told.add(node.camp); } // who sat at that fire: never the same story twice in a run
    return node;
  }));
  steps.forEach((opts, i) => { const next = steps[i + 1]; for (const n of opts) n.exits = next ? next.map((q, k) => ({ side: next.length > 1 ? (k ? 'right' : 'left') : 'only', next: q.kind, to: q.id })) : []; });
  // The white lady shows herself once per run at most, the former body waits where it fell.
  const last = meta.last;
  for (const n of steps.flat()) {
    if (n.kind === 'silence') n.lady = r.chance(0.7);
    if (last && last.step === n.step && n.kind !== 'boss' && n.step > 1) n.precedent = { weapon: last.weapon, relics: last.relics || [] };
  }
  if (last && last.step === 1) steps[0][0].precedent = { weapon: last.weapon, relics: last.relics || [] };
  if (last && last.step === 9) steps[7][0].precedent = { weapon: last.weapon, relics: last.relics || [] }; // nobody disturbs the last place: it waits at the gate
  return { seed, depth, steps, start: steps[0][0] };
}
export const findNode = (plan, id) => plan.steps.flat().find((n) => n.id === id) || null;
// The node behind an exit of a built place (or of a node).
export const nextNode = (plan, exit) => (exit?.to ? findNode(plan, exit.to) : null);
