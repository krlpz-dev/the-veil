// The same fights with the real bodies of COMBAT (skeletons, clips, blades), still without pictures. Node only.
import fs from 'node:fs';
import { readChar } from '../../src/anim/assets.js';
import { risen } from '../../src/anim/grow.js';
import { Body } from '../../src/actors/body.js';
import { Strike } from '../../src/combat/strike.js';
import { applyHit } from '../../src/combat/apply.js';
import { moveCircle, lineOfSight, floorAt } from '../../src/world/collide.js';

const dirs = [process.env.CHARS || new URL('../../public/assets/chars/', import.meta.url).pathname, process.env.CHARS2 || ''].filter(Boolean);
const cache = new Map();
const read = (dir) => (n) => fs.readFileSync(dir + '/' + n);
export function asset(id) {
  if (cache.has(id)) return cache.get(id);
  let a = null;
  for (const d of dirs) { try { a = readChar(id, read(d)); break; } catch (e) { void e; } }
  if (!a) throw new Error('no character ' + id + ' in ' + dirs);
  cache.set(id, a); return a;
}
const weapons = { defs: null, meshes: {} };
export const REAL = { Strike, applyHit, moveCircle, lineOfSight, floorAt };
export const realBody = (id, w, { back = null } = {}) => { const a = asset(id), b = new Body(back ? risen(a, back === 'far') : a, null, weapons); b.equip(w); return b; };
