// The door of the world: planRun(seed, meta) gives the places of a run, generateZone(node, meta) builds one of them.
// Pure and deterministic: the same node always gives the same place.
import { twists } from '../data/twisted.js';
import { hash } from '../core/rng.js';
import { foret } from './foret.js';
import { village } from './village.js';
import { falaises } from './falaises.js';
import { crypte } from './crypte.js';
import { cavernes } from './cavernes.js';
import { greve } from './greve.js';
import { camp } from './camp.js';
import { domaine } from './domaine.js';
import { ville } from './ville.js';
import { forges } from './forges.js';
import { abbaye } from './abbaye.js';
import { ruines } from './ruines.js';
import { cour } from './cour.js';
import { trader } from './trader.js';
import { settles } from './donjon.js';
import { KINDS, SKINS } from '../data/dungeons.js';
import { garrison } from './garrison.js';
import { caches, casket } from './caches.js';

export { planRun, nextNode, findNode, ripe, STEPS } from './plan.js';

const BUILD = { foret, village, falaises, crypte, cavernes, greve, camp, domaine, ville, forges, abbaye, ruines, cour };
const STEP = { foret: { solitude: 1, meute: 2, embuscade: 2 }, village: { solitude: 3, meute: 4, embuscade: 4 }, falaises: { solitude: 3, meute: 4, embuscade: 4 }, crypte: { solitude: 4, meute: 5, embuscade: 5, feu: 6, page: 6 }, cavernes: { solitude: 4, meute: 5, embuscade: 5, feu: 6, page: 6 }, greve: { solitude: 3, meute: 4, embuscade: 4 }, camp: { solitude: 5, meute: 5, embuscade: 6, feu: 6, page: 6 }, domaine: { solitude: 6, meute: 6, embuscade: 7, feu: 7, page: 7 }, ville: { solitude: 3, meute: 4, embuscade: 4 }, forges: { solitude: 4, meute: 5, embuscade: 5, feu: 6, page: 6 }, abbaye: { solitude: 5, meute: 5, embuscade: 6, feu: 6, page: 6 }, ruines: { solitude: 4, meute: 5, embuscade: 5, feu: 6, page: 6 }, cour: { feu: 8, boss: 9 } };

// node: { biome, kind, seed } is enough; step, depth, scene, budget, exits, precedent, trader, meet come from planRun.
export function generateZone(node, meta = {}) {
  const biome = BUILD[node.biome] ? node.biome : 'foret', kind = node.kind || 'solitude';
  const n = { depth: 0, step: STEP[biome][kind] ?? 3, exits: undefined, ...node, biome, kind, seed: (node.seed ?? hash(1, 2)) >>> 0 };
  if (!n.exits) n.exits = kind === 'boss' ? [] : [{ side: 'only', next: 'solitude', to: null }];
  if (SKINS[n.scene] === biome && !n.dungeon) Object.assign(n, { rare: 'donjon', deep: 1, dungeon: { skin: n.scene, size: 'petit', floors: 1, vault: false } });      // somebody only wants to look at it
  if (n.rare || !KINDS.includes(kind)) n.wide = n.below = undefined;            // a rare place, or a fire, is what it is, whatever it stands in for
  const d = BUILD[biome](n, meta);
  settles(d); if (n.trader) trader(d);
  if (!d.quiet) { garrison(d); twists(d.spawns, d.node.climb || 0, d.node.seed); if (!d.marks.donjon && !d.marks.belfry) caches(d); casket(d); }       // quiet: somebody lives there. Nobody else comes, and nothing lies about
  return d.finish();
}
