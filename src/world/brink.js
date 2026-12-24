import { onFloor } from './collide.js';
import { heightAt, stands } from './relief.js';

// Where the land stops. On the cliffs it goes on a little beyond where one walks (relief.js): nobody falls through what he sees.
// q: the relief of the place, if it has one.
export const land = (q, world, x, z) => onFloor(x, z, world) || (!!q && stands(q, x, z) && heightAt(q, x, z) > -0.3);
// From (x, z), going that way: metres until there is nothing under his feet. Infinity: not before `far`.
export function lip(q, world, x, z, ux, uz, far = 3) { for (let r = 0; r < far; r += 0.05) if (!land(q, world, x + ux * r, z + uz * r)) return r; return Infinity; }
