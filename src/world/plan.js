// The descent: fourteen places in nine chapters, always the same bones, never the same flesh.
// step is the chapter (1..9): what the memory, the loot, the music and the last page know. place is the ordinal of a place in the run.
import { makeRng, hash } from '../core/rng.js';
import { ideaOf, sceneNames, SCENES } from './scenes.js';
import { campNames } from './camps.js';
import { defaultBudget } from './garrison.js';

export const STEPS = 9;

// Returns { seed, depth, steps: [[node], [node, node], ...], start }: one entry for each place, steps[i] = the places one may choose there.
// A node knows its exits: { side, next: kind, to: node id }.
export function planRun(seed, meta = {}) {
  const r = makeRng(hash(seed, 9137)), depth = Math.max(0, meta.depth | 0), first = !(meta.runs > 1 || meta.deaths > 0 || meta.victories > 0), green = !(meta.victories > 0 || meta.deaths > 2);
  const pair = (list) => r.shuffle(list).slice(0, 2), crowd = () => pair(['meute', 'embuscade']);
  // It breathes: one or two, a crowd, a rest; one alone and deadly, silence; a crowd in the ruins, a rest, the worst of them; the castle is empty, then it is not.
  // [chapter, biome, kinds one may choose, weight of the place]
  const shape = [
    [1, 'foret', ['solitude']],
    [2, 'foret', first ? ['meute'] : crowd()],
    [3, 'foret', first || r.chance(0.7) ? r.shuffle(['feu', r.pick(['page', 'silence'])]) : r.shuffle(['page', 'silence'])],
    [3, 'foret', ['solitude'], 'alone'],
    [4, 'ruines', ['silence']],
    [4, 'ruines', ['solitude']],
    [5, 'ruines', crowd()],
    [6, 'ruines', pair(['feu', 'page'])],
    [7, 'ruines', ['solitude']],
    [8, 'cour', ['silence']],
    [8, 'cour', ['solitude'], 'guard'],
    [8, 'cour', crowd()],
    [8, 'cour', ['feu']],
    [9, 'cour', ['boss']],
  ];
  const used = new Set(), told = new Set(), t = makeRng(hash(seed, 411)), count = {}, steps = shape.map(([step, biome, kinds, mark], i) => { const at = (count[step] = (count[step] || 0) + 1); return kinds.map((kind, k) => {
    const node = { id: `${step}${at > 1 ? '.' + at : ''}${kinds.length > 1 ? 'ab'[k] : ''}`, step, place: i + 1, biome, kind, scene: null, seed: hash(seed, i + 1, k, 31), depth, first: first && i === 0, exits: [] };
    if (mark) node[mark] = true; node.budget = defaultBudget(node) * (green && i === 1 ? 0.8 : 1);            // one body less in the second place, for the first three lives
    if (kind === 'feu') { const c = campNames(biome), l = c.filter((q) => !told.has(q)); node.camp = t.pick(l.length ? l : c); told.add(node.camp); } // who sat at that fire: never the same story twice in a run
    return node;
  }); });
  steps.forEach((opts, i) => { const next = steps[i + 1]; for (const n of opts) n.exits = next ? next.map((q, k) => ({ side: next.length > 1 ? (k ? 'right' : 'left') : 'only', next: q.kind, to: q.id })) : []; });
  // A scene never comes twice in a run, nor another that says the same thing: the places with the least choice are served first. The very first one shows nobody but the dead.
  const wish = steps.flat().map((n, i) => ({ n, i, names: sceneNames(n.biome, n.kind, n.exits.length).filter((q) => n.place > 1 || !SCENES[n.biome][q].people) })).sort((a, b) => a.names.length - b.names.length || a.i - b.i);
  for (const { n, names } of wish) { const left = names.filter((q) => !used.has(ideaOf(n.biome, q))); n.scene = r.pick(left.length ? left : names); used.add(ideaOf(n.biome, n.scene)); }
  // The white lady shows herself in the silent places, the former body waits where it fell: in the last place of its chapter, and nobody disturbs the end of the way.
  for (const n of steps.flat()) if (n.kind === 'silence') n.lady = r.chance(0.7);
  const last = meta.last; if (last) { const s = last.step === 9 ? 8 : last.step, i = steps.findLastIndex((o) => o[0].step === s); for (const n of steps[i] || []) n.precedent = { weapon: last.weapon, relics: last.relics || [] }; }
  return { seed, depth, steps, start: steps[0][0] };
}
export const findNode = (plan, id) => plan.steps.flat().find((n) => n.id === id) || null;
// The node behind an exit of a built place (or of a node).
export const nextNode = (plan, exit) => (exit?.to ? findNode(plan, exit.to) : null);
