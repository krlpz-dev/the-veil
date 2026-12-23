import { Stage } from '../gfx/stage.js';
import { Input } from '../core/input.js';
import { feel } from '../combat/feel.js';
import { Strike } from '../combat/strike.js';
import { applyHit } from '../combat/apply.js';
import { phys } from '../physics/phys.js';
import { Body } from '../actors/body.js';
import { Director } from './director.js';
import { planRun, nextNode, ripe, generateZone } from '../world/generate.js';
import { makeWorld, moveCircle, lineOfSight, floorAt } from '../world/collide.js';
import { Flow } from '../world/flow.js';
import * as meta from './meta.js';
import { Loader } from './loader.js';

// Every real part of the game, in one bag. Tests put silent ones in the same places.
export const parts = { feel, phys, meta, Strike, applyHit, Director, planRun, nextNode, ripe, generateZone, makeWorld, moveCircle, lineOfSight, floorAt, Flow, blade: (body) => (body && body.blade && body.blade.on ? body.blade : null) };

export async function makeKit({ canvas, ui, audio, quality = 540, adaptive = true, level = 0, pack = false }) {
  const stage = new Stage(canvas, { width: quality, adaptive, level, pack }), loader = new Loader(stage, audio), input = new Input(canvas);
  // A place is asked for twice: to know what it needs, then to walk in it. It is only imagined once.
  const of = new WeakMap(); let spare = null;
  return {
    ...parts, stage, ui, audio, input, loader, assets: loader,
    generateZone(node, m) { const s = spare; spare = null; if (s && s.node === node && s.meta === m) return s.build; const build = generateZone(node, m); of.set(build, { node, meta: m }); return build; },
    need(build, extra) { const o = of.get(build); if (o) spare = { ...o, build }; return loader.need(build, extra); }, ahead: (o) => loader.ahead(o), bodies: (spawns) => loader.bodies(spawns),
    // null when these clothes are here, otherwise a promise.
    clothes: (look) => (loader.wardrobe.ready(look) ? null : loader.wardrobe.need(look)),
    // A body in the scene, with its own copy of the material: each one bleeds by itself.
    // look: what a survivor has on (src/data/wear.js).
    newBody(id, assets, st, { tint = null, look = null } = {}) {
      let asset = assets.chars[id]; if (!asset) throw new Error('missing body: ' + id);
      if (look) asset = assets.wardrobe.dress(asset, look);
      const body = new Body(asset, (a) => st.charMaterial({ ...a.maps, flesh: a.flesh, layers: a.layers, dyes: a.dyes }), assets.weapons);
      if (tint && body.u?.uTint) body.u.uTint.value.set(1.5, 1.62, 1.72);     // the former body is paler than you
      if (id !== 'hero' && body.u?.uRim) body.mesh.userData.foe = body;       // gfx/shadows.js makes it stand out as long as it lives
      st.scene.add(body.group); st.addCaster(body.group);
      const dispose = body.dispose.bind(body);
      body.dispose = () => { st.removeCaster(body.group); dispose(); body.material?.dispose?.(); };
      return body;
    },
  };
}
