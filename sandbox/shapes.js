// A movement of somebody the Void has pulled on (src/anim/grow.js), drawn as one picture of grey bodies: shapes and weight are judged here, not light. Used from the page of the game, once one of them is there:
// book: one of them on black, lit from the side, to be engraved for his page (tools/book.py).
//   (await import('/sandbox/shapes.js')).sheet(GAME.ctx.enemies[0].body.asset, 'heave', { n: 12, cols: 6, view: [1, 0.15, 0.3] })
import * as THREE from 'three';
import { FlatSkeleton, skinned } from '../src/anim/flesh.js';
import { NJ, POSE, fk } from '../src/anim/skeleton.js';
import { Sphere, Vector3 } from 'three';

export function sheet(asset, name, { n = 12, cols = 6, view = [1, 0.15, 0.25], w = 260, h = 260, ppm = 95, from = 0, to = null, at = null, map = null, book = false } = {}) {
  const canvas = document.createElement('canvas'), r = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true }), scene = new THREE.Scene(), sun = new THREE.DirectionalLight(0xffffff, 3), p = new Float32Array(NJ * 3), q = new Float32Array(NJ * 4), pose = new Float32Array(POSE);
  const bones = new FlatSkeleton(asset, p, q), g = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'skinIndex', 'skinWeight', 'uv']) g.setAttribute(k, asset.geometry.attributes[k]); g.setIndex(asset.geometry.index);
  scene.background = new THREE.Color(0x31343a); sun.position.set(-3, 6, 4); scene.add(sun, new THREE.HemisphereLight(0xcfd8e8, 0x3a3630, 1.4), ...(book ? [] : [new THREE.GridHelper(8, 16, 0x767a70, 0x4b4f4c)])); if (book) { scene.background.set(0x000000); sun.position.set(-5, 5, 1.6); sun.intensity = 9; scene.children.find((o) => o.isHemisphereLight).intensity = 0.35; } scene.add(skinned(g, new THREE[book ? 'MeshStandardMaterial' : 'MeshLambertMaterial']({ ...(map?.map ? { ...map, normalScale: new THREE.Vector2(1.5, 1.5), roughness: 0.7 } : map?.image ? { map } : { color: 0xb8aca0 }), side: THREE.DoubleSide }), bones, new Sphere(new Vector3(0, 1, 0), 99), 'x'));
  const c = new THREE.OrthographicCamera(-w / 2 / ppm, w / 2 / ppm, h / 2 / ppm, -h / 2 / ppm, 0.1, 60), rows = Math.ceil(n / cols), clip = asset.clips.get(name), end = to ?? clip.dur; r.setSize(w * cols, h * rows); r.setScissorTest(true); c.position.set(view[0] * 20, 1.15 + view[1] * 20, view[2] * 20); c.lookAt(0, 1.15, 0);
  for (let i = 0; i < n; i++) { clip.sample(at ? at[i] : from + ((end - from) * i) / (clip.loop ? n : n - 1), pose); fk(asset.skel, pose, p, q); bones.dirty = true; const x = (i % cols) * w, y = (rows - 1 - Math.floor(i / cols)) * h; r.setViewport(x, y, w, h); r.setScissor(x, y, w, h); r.render(scene, c); }
  const url = canvas.toDataURL('image/png'); r.dispose(); return url;
}
