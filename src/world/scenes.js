// Every scene, and the names of those that suit a kind of place.
import { clamp } from '../core/mathx.js';
import { SCENES as F } from './scenes.foret.js';
import { SCENES as R } from './scenes.ruines.js';
import { SCENES as C } from './scenes.cour.js';

export const SCENES = { foret: F, ruines: R, cour: C };
// at: the heart of a scene made of many things, in radiuses of the clearing, and how far it spreads in metres. The whole of it slides towards the way.
export function play(d, scene, C, splat) {
  if (scene.at) { const [u, v, w] = scene.at, x = C.x + C.side * C.r * u; C = { ...C, x: C.x + clamp(d.beside(x, C.z + C.r * v, 4.05 - w) - x, -1.9, 1.9) }; }
  d.playing = true; scene.run(d, C, splat); d.playing = false;
}
export const sceneNames = (biome, kind) => Object.keys(SCENES[biome]).filter((k) => SCENES[biome][k].kinds.includes(kind));
