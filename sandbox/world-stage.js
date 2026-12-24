// One place in the real Stage, with a stand-in for the hero and for the dead, to judge density, framing and scale.
import { CapsuleGeometry, SphereGeometry, Mesh, DataTexture, RGBAFormat, Group } from 'three';
import { Stage } from '../src/gfx/stage.js';
import { planRun, generateZone } from '../src/world/generate.js';
import { makeWorld, moveCircle } from '../src/world/collide.js';
import { LANDS } from '../src/data/biomes.js';

const flat = (r, g, b) => { const t = new DataTexture(new Uint8Array([r, g, b, 255]), 1, 1, RGBAFormat); t.needsUpdate = true; return t; };

export async function start(o, Q, nodeOf) {
  const canvas = document.getElementById('stage'); canvas.style.display = 'block';
  const stage = new Stage(canvas, { adaptive: false, width: +(Q.get('w') || 540), debug: Q.has('debug') });
  const fit = () => stage.resize(innerWidth, innerHeight, devicePixelRatio); addEventListener('resize', fit); fit();
  await stage.load(Q.get('assets') || '../assets/');
  await Promise.all(LANDS.map((b) => stage.prepare(b)));
  const mats = { hero: stage.rigidMaterial({ map: flat(34, 38, 58) }), dead: stage.rigidMaterial({ map: flat(120, 104, 92) }), old: stage.rigidMaterial({ map: flat(34, 32, 32) }) };
  const person = (m, h = 1.8) => { const g = new Group(), a = new Mesh(new CapsuleGeometry(0.22, 1.05, 4, 10), m), b = new Mesh(new SphereGeometry(0.15, 10, 8), m); a.position.y = 0.76; b.position.y = 1.62; g.add(a, b); g.scale.setScalar(h / 1.8); return g; };
  const hero = { x: 0, z: 0, yaw: Math.PI, mesh: person(mats.hero) }; stage.scene.add(hero.mesh); stage.addCaster?.(hero.mesh);
  let zone = null, world = null, dead = [], time = 0, auto = 0;
  const width0 = stage.cam.width;
  const T = {
    stage, get zone() { return zone; }, get world() { return world; },
    show(p = {}) {
      Object.assign(o, p); if (!('scene' in p)) delete o.scene;
      const node = o.run ? planRun(o.seed, { depth: o.depth, runs: 2 }).steps.flat()[o.run - 1] : nodeOf(o);
      zone = generateZone(node, {}); world = makeWorld(zone); stage.build(zone);
      for (const d of dead) { stage.scene.remove(d); stage.removeCaster?.(d); } dead = [];
      if (!o.empty) for (const s of zone.spawns) { const m = person(s.type === 'ancien' || s.type === 'noble' ? mats.old : mats.dead, { abomination: 2.7, noble: 2 }[s.type] || 1.75); m.position.set(s.x, 0, s.z); m.rotation.y = s.yaw; if (s.pose === 'lie') { m.rotation.set(Math.PI / 2, 0, s.yaw); m.position.y = 0.2; } stage.scene.add(m); stage.addCaster?.(m); dead.push(m); }
      stage.cam.width = width0; stage.cam.offset.set(0, 0, -0.7); stage.resize(innerWidth, innerHeight, devicePixelRatio); T.pos(zone.entry.x, zone.entry.z); T.day(o.day || 0);
      return `${zone.biome}/${zone.kind} ${zone.scene} seed ${o.seed}: ${zone.props.length} props, ${zone.spawns.length} foes`;
    },
    pos(x, z) { hero.x = x; hero.z = z; hero.mesh.position.set(x, 0, z); stage.gaze.follow(hero, true); T.look(); stage.cam.cut?.(); T.step(0.03); T.step(0.03); T.step(0.03); return [x, z]; },
    // stands at the fraction u of the way (k: which way)
    at(u, k = 0) { const l = zone.lanes[k] || zone.lanes[0], e = zone.exits[k]?.z ?? l[l.length - 1][1], z = zone.entry.z + (e - zone.entry.z) * u; let b = l[0]; for (const q of l) if (Math.abs(q[1] - z) < Math.abs(b[1] - z)) b = q; return T.pos(b[0], b[1]); },
    // the view of the game (frameIn in src/game/game.js): on the hero, not too far out of the place, still when the place is short. &up= &down= try other limits
    look() { const b = zone.bounds, cl = (v, a, q) => Math.max(a, Math.min(q, v)), u = +(Q.get('up') || 9), w = +(Q.get('down') || 9); stage.cam.target.set(cl(hero.x, b.minX + 3.4, b.maxX - 3.4), 0, b.maxZ - b.minZ > u + w ? cl(hero.z, b.minZ + u, b.maxZ - w) : (b.minZ + b.maxZ) / 2); },
    // everything at once
    whole(w) { const b = zone.bounds, c = stage.cam; c.width = w || Math.max(b.maxX - b.minX + 0.4, ((b.maxZ - b.minZ) * 0.669 + 1.5) * (innerWidth / innerHeight)); c.offset.set(0, 0, 0); stage.resize(innerWidth, innerHeight, devicePixelRatio); c.target.set(0, 0, (b.minZ + b.maxZ) / 2 - 0.5); c.cut?.(); stage.hide = false; T.step(0.03); T.step(0.03); return 0; },
    day(k) { o.day = k; const B = stage.moodOf(zone.biome); stage.mood = k ? { ...B, sky: B.sky.map((v) => v * (1 + 5 * k) + 0.18 * k), under: B.under.map((v) => v + 0.12 * k), moon: B.moon.map((v) => v + 0.5 * k), mist: B.mist * (1 - k) } : B; stage.fresh = true; return 0; },
    step(dt = 1 / 60) { time += dt; stage.render(dt, time); return stage.count; },
    walk(dx, dz, dt) { const m = moveCircle(hero.x, hero.z, 0.32, dx * dt, dz * dt, world); hero.x = m.x; hero.z = m.z; if (dx || dz) hero.yaw = Math.atan2(dx, dz); hero.mesh.position.set(hero.x, 0, hero.z); hero.mesh.rotation.y = hero.yaw; T.look(); },
  };
  window.T = T; console.log(T.show({}));
  if (!Q.has('still')) {
    const keys = new Set(); addEventListener('keydown', (e) => { keys.add(e.key.toLowerCase()); if (e.key === 'n') { o.seed++; console.log(T.show({})); } if (e.key === 'v') { auto ^= 1; auto ? T.whole() : T.show({}); } }); addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
    let last = performance.now(); const loop = (now) => { const dt = Math.min(0.05, (now - last) / 1000); last = now; const k = (a, b) => (keys.has(a) || keys.has(b) ? 1 : 0), x = k('d', 'arrowright') - k('q', 'arrowleft') - k('a', 'a'), z = k('s', 'arrowdown') - k('z', 'arrowup') - k('w', 'w'); if ((x || z) && !auto) { const l = Math.hypot(x, z); T.walk((x / l) * 4.6, (z / l) * 4.6, dt); } T.step(dt); requestAnimationFrame(loop); }; requestAnimationFrame(loop);
  }
  window.READY = true;
}
