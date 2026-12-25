// Every scene, and the names of those that suit a kind of place.
import { clamp } from '../core/mathx.js';
import { FRAME, LANE } from './draft.js';
import { SCENES as F } from './scenes.foret.js';
import { SCENES as V } from './scenes.village.js';
import { SCENES as B } from './scenes.falaises.js';
import { SCENES as T } from './scenes.crypte.js';
import { SCENES as K } from './scenes.cavernes.js';
import { SCENES as G } from './scenes.greve.js';
import { SCENES as M } from './scenes.camp.js';
import { SCENES as D } from './scenes.domaine.js';
import { SCENES as W } from './scenes.ville.js';
import { SCENES as O } from './scenes.forges.js';
import { SCENES as A } from './scenes.abbaye.js';
import { SCENES as R } from './scenes.ruines.js';
import { SCENES as C } from './scenes.cour.js';

export const SCENES = { foret: F, village: V, falaises: B, crypte: T, cavernes: K, greve: G, camp: M, domaine: D, ville: W, forges: O, abbaye: A, ruines: R, cour: C };
// at: the heart of a scene made of many things, in radiuses of the clearing, and how far it spreads in metres. The whole of it slides towards the way.
export function play(d, scene, C, splat) {
  if (scene.at) { // where the way bends into it, the scene goes up or down the clearing until it has its room
    const [u, v, w] = scene.at, need = w * 0.55 + LANE; let best = null, most = -1e9;
    for (const q of [0, 0.22, -0.22, 0.45, -0.4, 0.7]) { const z = C.z + C.r * (v + q), x0 = C.x + C.side * C.r * u, x = x0 + clamp(d.beside(x0, z, Math.max(FRAME - w, 2.3)) - x0, -2.6, 2.6), m = Math.min(need, d.toLane(x, z)) * 3 - Math.abs(q) * 0.8 - Math.max(0, Math.abs(x) + w - d.W / 2) * 2; if (m > most) { most = m; best = [x - x0, z - C.z - C.r * v]; } }
    C = { ...C, x: C.x + best[0], z: C.z + best[1] };
  }
  d.playing = true; scene.run(d, C, splat); d.playing = false;
}
// What a scene is about, whatever the place: two that say the same thing never come in the same run.
export const ideaOf = (biome, name) => SCENES[biome][name]?.idea || biome + name;
const ONE = /\b(front|aile|yard|chapel)\b/; // these plans have one way out only
export const sceneNames = (biome, kind, exits = 1) => Object.keys(SCENES[biome]).filter((k) => SCENES[biome][k].kinds.includes(kind) && (exits < 2 || !ONE.test(SCENES[biome][k].form)));
