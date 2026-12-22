import { Stage } from '../gfx/stage.js';
import { Input } from '../core/input.js';
import { feel } from '../combat/feel.js';
import { Strike } from '../combat/strike.js';
import { applyHit } from '../combat/apply.js';
import { phys } from '../physics/phys.js';
import { Body } from '../actors/body.js';
import { Director } from './director.js';
import { planRun, nextNode, generateZone } from '../world/generate.js';
import { makeWorld, moveCircle, lineOfSight, floorAt } from '../world/collide.js';
import { Flow } from '../world/flow.js';
import * as meta from './meta.js';
import { Loader } from './loader.js';

// Every real part of the game, in one bag. Tests put silent ones in the same places.
export const parts = { feel, phys, meta, Strike, applyHit, Director, planRun, nextNode, generateZone, makeWorld, moveCircle, lineOfSight, floorAt, Flow, blade: (body) => (body && body.blade && body.blade.on ? body.blade : null) };

export async function makeKit({ canvas, ui, audio, quality = 540, adaptive = true }) {
  const stage = new Stage(canvas, { width: quality, adaptive }), loader = new Loader(stage, audio), input = new Input(canvas);
  return {
    ...parts, stage, ui, audio, input, loader, assets: loader,
    need: (build, extra) => loader.need(build, extra), ahead: (step) => loader.ahead(step),
    // A body in the scene, with its own copy of the material: each one bleeds by itself.
    newBody(id, assets, st, { tint = null } = {}) {
      const asset = assets.chars[id]; if (!asset) throw new Error('missing body: ' + id);
      const body = new Body(asset, (a) => st.charMaterial({ ...a.maps, flesh: a.flesh }), assets.weapons);
      if (tint && body.u?.uTint) body.u.uTint.value.set(1.5, 1.62, 1.72);     // the former body is paler than you
      st.scene.add(body.group); st.addCaster(body.group);
      const dispose = body.dispose.bind(body);
      body.dispose = () => { st.removeCaster(body.group); dispose(); body.material?.dispose?.(); };
      return body;
    },
  };
}
