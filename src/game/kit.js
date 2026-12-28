import { Stage } from '../gfx/stage.js';
import { Input } from '../core/input.js';
import { feel } from '../combat/feel.js';
import { Strike } from '../combat/strike.js';
import { applyHit } from '../combat/apply.js';
import { phys } from '../physics/phys.js';
import { Body } from '../actors/body.js';
import { BEASTS, Beast } from '../actors/beast.js';
import { Dog } from '../actors/dog.js';
import { Director } from './director.js';
import { planRun, nextNode, ripe, generateZone } from '../world/generate.js';
import { makeWorld, moveCircle, lineOfSight, floorAt } from '../world/collide.js';
import { Flow } from '../world/flow.js';
import { ironOf } from '../data/wear.js';
import { forged } from '../anim/assets.js';
import * as meta from './meta.js';
import { Loader } from './loader.js';
import { shaped, grown } from '../anim/grow.js';

// Every real part of the game, in one bag. Tests put silent ones in the same places.
export const parts = { feel, phys, meta, Strike, applyHit, Director, planRun, nextNode, ripe, generateZone, makeWorld, moveCircle, lineOfSight, floorAt, Flow, blade: (body) => (body && body.blade && body.blade.on ? body.blade : null) };

export async function makeKit({ canvas, ui, audio, quality = 540, adaptive = true, level = 0, pack = false }) {
  const stage = new Stage(canvas, { width: quality, adaptive, level, pack }), loader = new Loader(stage, audio), input = new Input(canvas, { lefty: () => !!ui?.lefty });
  // A place is asked for twice: to know what it needs, then to walk in it. It is only imagined once.
  const of = new WeakMap(); let spare = null;
  return {
    ...parts, stage, ui, audio, input, loader, assets: loader,
    generateZone(node, m) { const s = spare; spare = null; if (s && s.node === node && s.meta === m) return s.build; const build = generateZone(node, m); of.set(build, { node, meta: m }); return build; },
    need(build, extra) { const o = of.get(build); if (o) spare = { ...o, build }; return loader.need(build, extra); }, ahead: (o) => loader.ahead(o), bodies: (spawns) => loader.bodies(spawns),
    // null when these clothes are here, otherwise a promise.
    clothes: (look) => { const jobs = [!loader.wardrobe.ready(look) && loader.wardrobe.need(look), !forged(loader.weapons, ironOf(look)) && loader.gear(ironOf(look)).catch(() => {})].filter(Boolean); return jobs.length ? Promise.all(jobs) : null; },
    // What such a body is with these things on. look: src/data/wear.js. back: he is somebody one has been, 'near' or 'far', or what the void has made of this one (SHAPES, src/anim/grow.js).
    shape(id, look = null, back = null) {
      let asset = loader.chars[id]; if (!asset) throw new Error('missing body: ' + id); if (look) asset = loader.wardrobe.dress(asset, look); if (look?.her && back !== 'far') asset = grown(asset, 'femme'); return back ? shaped(asset, back, loader.chars) : asset;
    },
    // The dog, in the scene: he can be placed at once, one sees him as soon as his body is here.
    newDog(st) {
      const d = new Dog(), wear = (a) => { if (d.gone) return; d.wear(a, st.charMaterial({ ...a.maps, dim: 2.1, rim: 3.2 })); }, dispose = d.dispose.bind(d); st.scene.add(d.group); st.addCaster(d.group); d.dispose = () => { st.removeCaster(d.group); dispose(); };
      const p = loader.dog(); if (p.here) wear(p.here); else p.then(wear, (e) => console.warn(e)); return d;
    },
    // A body in the scene, with its own copy of the material: each one bleeds by itself.
    newBody(id, assets, st, { look = null, back = null } = {}) {
      const asset = this.shape(id, look, back), body = new (BEASTS[id] ? Beast : Body)(asset, (a) => st.charMaterial({ ...a.maps, flesh: a.flesh, layers: a.layers, dyes: a.dyes }), assets.weapons);
      if (id !== 'hero' && body.u?.uRim) body.mesh.userData.foe = body;       // gfx/shadows.js makes it stand out as long as it lives
      st.scene.add(body.group); st.addCaster(body.group);
      const dispose = body.dispose.bind(body);
      body.dispose = () => { st.removeCaster(body.group); dispose(); body.material?.dispose?.(); };
      return body;
    },
  };
}
