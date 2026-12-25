// The whole game without a browser: real rules, real bodies, real blades, real corpses. Used by tests/game.test.js.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parts } from '../src/game/kit.js';
import { Game } from '../src/game/game.js';
import { Body } from '../src/actors/body.js';
import { BEASTS, Beast, beastAsset } from '../src/actors/beast.js';
import { BLADES, readChar } from '../src/anim/assets.js';
import { shaped } from '../src/anim/grow.js';
import { Bot, obey } from '../sandbox/bot.js';
import { SilentStage, SilentAudio, SilentUI, QueueInput, memory, reader } from './silent.js';

const HOME = fileURLToPath(new URL('../public/assets/chars/', import.meta.url)), IDS = ['hero', 'frais', 'frais_f', 'gueux', 'ancien', 'abomination', 'noble'];
const complete = (dir, id) => ['.glb', '.anim.json', '.anim.bin'].every((e) => fs.existsSync(dir + id + e) || (id === 'gueux' && e === '.glb'));      // he has the hero's body
let chars = null;
// dirs: where to look for the bodies, first come first served.
export function allChars(dirs = [HOME]) {
  if (chars) return chars;
  chars = {};
  for (const id of IDS) { const dir = dirs.find((d) => complete(d, id)); if (!dir) throw new Error('no body for ' + id); chars[id] = readChar(id, reader(dir)); }
  return chars;
}

export function makeGame({ meta = null, dirs, real = {} } = {}) {
  const store = memory(meta), assets = { chars: { ...allChars(dirs), wolf: beastAsset('wolf'), boar: beastAsset('boar'), dog: beastAsset('dog') }, weapons: { meshes: {}, defs: BLADES } };
  const shape = (id, look, back) => (back ? shaped(assets.chars[id], back, assets.chars) : assets.chars[id]);
  const kit = {
    ...parts, stage: new SilentStage(), audio: new SilentAudio(), ui: new SilentUI(), input: new QueueInput(), assets, shape,
    newBody(id, a, stage, { look = null, back = null } = {}) { const b = new (BEASTS[id] ? Beast : Body)(shape(id, look, back), null, a.weapons); stage.scene.add(b.group); stage.addCaster(b.group); const end = b.dispose.bind(b); b.dispose = () => { stage.removeCaster(b.group); end(); }; return b; },
    meta: { ...parts.meta, loadMeta: () => parts.meta.loadMeta(store), saveMeta: (m) => parts.meta.saveMeta(m, store) }, ...real,
  };
  const game = new Game(kit); game.saved = () => store.json;
  return game;
}

// Plays until `until(game)` or `max` seconds. The screens are given time to answer.
export async function play(game, bot, { max = 600, dt = 1 / 60, until = () => false, each = null } = {}) {
  let t = 0, n = 0; const s = game.ctx.input.sim;
  while (t < max && !until(game)) {
    if (bot) obey(s, bot.think(dt));
    game.frame(dt); each?.(game, t); t += dt;
    if (++n % 4 === 0) await null;
    if (n % 600 === 0) await new Promise((r) => setImmediate(r));
  }
  return t;
}
// A bare field, half as wide as `r`: nothing on it, no way out.
export const field = (r = 20) => (node) => ({
  seed: 1, biome: 'foret', kind: node.kind, scene: 'field', bounds: { minX: -r, maxX: r, minZ: -r, maxZ: r }, floor: { polys: [[[-r, -r], [r, -r], [r, r], [-r, r]]], abyss: false }, splat: { w: 1, h: 1, data: new Uint8Array(4) },
  props: [], decals: [], walls: [], arches: [], lights: [], solids: [], lanes: [], spawns: [], exits: [], marks: {}, entry: { x: 0, z: Math.min(15, r - 5), yaw: Math.PI },
});
export { Bot, parts };

// As if he had been playing with others when he was cut off from them, and nobody was there any more.
export const cut = (g, shelf) => { const { run, ctx } = g, was = [run.shared, ctx.ui.party]; run.shared = { own: true }; ctx.ui.party = { code: 'abcdefghjk', me: 0 }; run.writes(); [run.shared, ctx.ui.party] = was; return { ...shelf.read(), shared: false }; };
