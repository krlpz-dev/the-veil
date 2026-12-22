// Falls, loose things and cloth on their own. ?still=1: driven from outside through window.T
// ?base=URL/ of the characters, &char=frais, &scene=front, &view=game|side|front
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { phys, weaponShape } from '../src/physics/phys.js';
import { Cape, Strip } from '../src/physics/cloth.js';
import { bus } from '../src/core/bus.js';
import { loadChar } from '../src/anim/assets.js';
import { Body } from '../src/actors/body.js';
import { makeRng } from '../src/core/rng.js';

const Q = new URLSearchParams(location.search), BASE = Q.get('base') || '../assets/chars/';
const HEIGHT = { hero: 1.8, frais: 1.74, frais_f: 1.68, ancien: 1.82, abomination: 2.7, noble: 2 }, MASS = { abomination: 300, ancien: 38, noble: 95, frais_f: 58 };
const canvas = document.getElementById('c'), labels = document.getElementById('labels');
const gl = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
gl.shadowMap.enabled = true; gl.setPixelRatio(1); gl.autoClear = false;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x20242b);
scene.add(new THREE.HemisphereLight(0xb8c6d8, 0x55504a, 1.6));
const sun = new THREE.DirectionalLight(0xfff2e0, 2.6); sun.position.set(3, 7, 4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 0.5, far: 20 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02; scene.add(sun, sun.target);
const world = new THREE.Group(), actors = new THREE.Group(); scene.add(world, actors);
const cam = new THREE.PerspectiveCamera(16, 1, 1, 200);

// ---------- characters
const loader = new GLTFLoader(), store = {};
const NAMES = 'Hips Spine02 Spine01 Spine neck Head head_end headfront LeftShoulder LeftArm LeftForeArm LeftHand RightShoulder RightArm RightForeArm RightHand LeftUpLeg LeftLeg LeftFoot LeftToeBase RightUpLeg RightLeg RightFoot RightToeBase'.split(' ');
async function load(id) {
  if (store[id]) return store[id];
  const g = await loader.loadAsync(BASE + id + '.glb'); g.scene.updateMatrixWorld(true);
  let mesh; g.scene.traverse((o) => { if (o.isSkinnedMesh) mesh = o; });
  const bones = NAMES.map((n) => mesh.skeleton.bones.find((b) => b.name === n)), pos = new Float32Array(72), quat = new Float32Array(96), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  bones.forEach((b, i) => { b.matrixWorld.decompose(p, q, s); p.toArray(pos, i * 3); q.normalize().toArray(quat, i * 4); });
  const parents = bones.map((b) => bones.indexOf(b.parent));
  const map = mesh.material.map, norm = mesh.material.normalMap, scale = s.x;
  const mat = new THREE.MeshStandardMaterial({ map, normalMap: norm, roughness: 0.85, metalness: 0 });
  let caps = null; try { const j = await (await fetch(BASE + 'chars.json')).json(); caps = j[id] && j[id].capsules; } catch { /* raw models have none */ }
  return (store[id] = { id, mesh, mat, rest: { names: NAMES, parents, pos, quat }, scale, caps, segs: segments(mesh) });
}
// Which segment each vertex belongs to, by its strongest bone, for the raw models that are not cut yet.
const SEG = { Hips: 0, Spine02: 1, Spine01: 1, Spine: 1, neck: 2, Head: 2, head_end: 2, headfront: 2, LeftShoulder: 1, LeftArm: 3, LeftForeArm: 4, LeftHand: 4, RightShoulder: 1, RightArm: 5, RightForeArm: 6, RightHand: 6, LeftUpLeg: 7, LeftLeg: 8, LeftFoot: 8, LeftToeBase: 8, RightUpLeg: 9, RightLeg: 10, RightFoot: 10, RightToeBase: 10 };
function segments(mesh) {
  const g = mesh.geometry, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, own = g.attributes._seg, n = si.count, out = new Uint8Array(n), B = mesh.skeleton.bones;
  for (let i = 0; i < n; i++) { if (own) { out[i] = own.getX(i); continue; } let b = 0; for (let k = 1; k < 4; k++) if (sw.getComponent(i, k) > sw.getComponent(i, b)) b = k; out[i] = SEG[B[si.getComponent(i, b)].name] ?? 0; }
  return out;
}
const meat = new THREE.MeshStandardMaterial({ color: 0x8a1f1a, roughness: 0.5, side: THREE.DoubleSide });
class Doll {
  constructor(a) {
    this.a = a; const bones = NAMES.map((n) => { const b = new THREE.Bone(); b.name = n; b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false; return b; });
    const src = a.mesh.skeleton, order = src.bones.map((b) => bones[NAMES.indexOf(b.name)]);
    this.bones = bones; this.geo = a.mesh.geometry.clone();
    this.mesh = new THREE.SkinnedMesh(this.geo, a.mat); this.mesh.bind(new THREE.Skeleton(order, src.boneInverses), a.mesh.bindMatrix); this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.keep(4095); actors.add(this.mesh); this.pos = a.rest.pos.slice(); this.quat = a.rest.quat.slice(); this.show();
  }
  keep(mask) { // only the segments of the mask stay, with their stumps
    const ix = this.a.mesh.geometry.index, skin = [], raw = [], s = this.a.segs, cap = this.a.mesh.geometry.attributes._cap;
    for (let i = 0; i < ix.count; i += 3) { const A = ix.getX(i), B = ix.getX(i + 1), C = ix.getX(i + 2); if (!((mask >> s[A]) & (mask >> s[B]) & (mask >> s[C]) & 1)) continue; const c = cap ? cap.getX(A) : 0; if (!c) skin.push(A, B, C); else if (!((mask >> (c - 1)) & 1)) raw.push(A, B, C); }
    this.geo.setIndex([...skin, ...raw]); this.geo.clearGroups(); this.geo.addGroup(0, skin.length, 0); this.geo.addGroup(skin.length, raw.length, 1); this.mesh.material = [this.a.mat, meat];
  }
  show() { const v = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3().setScalar(this.a.scale); this.bones.forEach((b, i) => b.matrixWorld.compose(v.fromArray(this.pos, i * 3), q.fromArray(this.quat, i * 4), s)); }
}

// ---------- poses made by hand: rotations in the axes of the body at rest, from parent to child
const qm = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] + a[1] * b[3] + a[2] * b[0] - a[0] * b[2], a[3] * b[2] + a[2] * b[3] + a[0] * b[1] - a[1] * b[0], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const qr = (q, v) => { const t = [2 * (q[1] * v[2] - q[2] * v[1]), 2 * (q[2] * v[0] - q[0] * v[2]), 2 * (q[0] * v[1] - q[1] * v[0])]; return [v[0] + q[3] * t[0] + q[1] * t[2] - q[2] * t[1], v[1] + q[3] * t[1] + q[2] * t[0] - q[0] * t[2], v[2] + q[3] * t[2] + q[0] * t[1] - q[1] * t[0]]; };
const E = (x = 0, y = 0, z = 0) => { const h = Math.PI / 360, a = [Math.sin(x * h), 0, 0, Math.cos(x * h)], b = [0, Math.sin(y * h), 0, Math.cos(y * h)], c = [0, 0, Math.sin(z * h), Math.cos(z * h)]; return qm(b, qm(a, c)); };
const sin = Math.sin, PI2 = Math.PI * 2;
export const POSES = {
  stand: () => ({ LeftArm: E(-6, 0, -26), RightArm: E(4, 0, 26), LeftForeArm: E(-16, 0, 0), RightForeArm: E(-22, 0, 0), LeftUpLeg: E(-10, 0, 1), LeftLeg: E(10), RightUpLeg: E(3), RightLeg: E(6), Spine02: E(5), Spine: E(6), Head: E(6) }),
  walk: (t, f = 1.6) => { const a = t * f * PI2, s = sin(a), c = Math.cos(a); return { y: -0.015 - 0.015 * Math.cos(2 * a), LeftUpLeg: E(-6 - 24 * s), LeftLeg: E(10 + 34 * Math.max(0, c)), LeftFoot: E(-4 + 10 * s), RightUpLeg: E(-6 + 24 * s), RightLeg: E(10 + 34 * Math.max(0, -c)), RightFoot: E(-4 - 10 * s), LeftArm: E(18 * s, 0, -26), RightArm: E(-18 * s, 0, 26), LeftForeArm: E(-22), RightForeArm: E(-22), Spine02: E(6, 5 * s), Spine: E(6, 6 * s), Head: E(4, -8 * s) }; },
  run: (t, f = 2.5) => { const a = t * f * PI2, s = sin(a), c = Math.cos(a); return { y: 0.02 * Math.cos(2 * a) - 0.05, LeftUpLeg: E(-16 - 44 * s), LeftLeg: E(24 + 62 * Math.max(0, c)), LeftFoot: E(12 * s), RightUpLeg: E(-16 + 44 * s), RightLeg: E(24 + 62 * Math.max(0, -c)), RightFoot: E(-12 * s), LeftArm: E(40 * s, 0, -24), RightArm: E(-40 * s, 0, 24), LeftForeArm: E(-66), RightForeArm: E(-66), Hips: E(8), Spine02: E(8, 8 * s), Spine: E(6, 10 * s), Head: E(-10, -14 * s) }; },
  claw: (t) => { const k = Math.min(1, t / 0.4); return { y: -0.05, LeftArm: E(-70 * k, 10, -10), RightArm: E(-88 * k, -10, 10), LeftForeArm: E(-40), RightForeArm: E(-48), LeftUpLeg: E(-26), LeftLeg: E(22), RightUpLeg: E(14), RightLeg: E(18), Hips: E(6), Spine02: E(10), Spine: E(10, 12), Head: E(-12) }; },
};
export function pose(rest, D, out, x = 0, z = 0, yaw = 0, H = 1) {
  const W = []; const p = rest.pos;
  NAMES.forEach((n, i) => {
    const P = rest.parents[i], r = D[n] || [0, 0, 0, 1];
    if (P < 0) { const y = E(0, (yaw * 180) / Math.PI); W[i] = qm(y, r); const v = qr(y, [p[0], 0, p[2]]); out.pos.set([x + v[0], p[1] + (D.y || 0) * H, z + v[2]], 0); }
    else { W[i] = qm(W[P], r); const v = qr(W[P], [p[i * 3] - p[P * 3], p[i * 3 + 1] - p[P * 3 + 1], p[i * 3 + 2] - p[P * 3 + 2]]); out.pos.set([out.pos[P * 3] + v[0], out.pos[P * 3 + 1] + v[1], out.pos[P * 3 + 2] + v[2]], i * 3); }
    out.quat.set(qm(W[i], [...rest.quat.slice(i * 4, i * 4 + 4)]), i * 4);
  });
}

// ---------- stage
const log = []; for (const n of ['land', 'slide', 'sleep', 'fall']) bus.on(n, (e) => log.push({ n, t: +phys.time.toFixed(2), what: e.what, v: +e.speed.toFixed(1) }));
let things = [], timers = [], now = 0, rng = makeRng(5);
const stone = new THREE.MeshStandardMaterial({ color: 0x5c6470, roughness: 1 }), steel = new THREE.MeshStandardMaterial({ color: 0xc9d2da, roughness: 0.4, metalness: 0.4 });
function grid(floor) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#4a4f55'; x.fillRect(0, 0, 256, 256); x.fillStyle = '#51575d'; x.fillRect(0, 0, 128, 128); x.fillRect(128, 128, 128, 128);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 1); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter;
  const g = floor ? new THREE.ShapeGeometry(new THREE.Shape(floor.map(([a, b]) => new THREE.Vector2(a, -b)))) : new THREE.PlaneGeometry(40, 40);
  const u = g.attributes.position; g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(Array.from({ length: u.count }, (_, i) => [u.getX(i) / 2, u.getY(i) / 2]).flat()), 2));
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: t, roughness: 1 })); m.rotation.x = -Math.PI / 2; m.receiveShadow = true; world.add(m);
  if (floor) { const s = new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape(floor.map(([a, b]) => new THREE.Vector2(a, -b))), { depth: 3, bevelEnabled: false }), new THREE.MeshStandardMaterial({ color: 0x31353b })); s.rotation.x = -Math.PI / 2; s.position.y = -3.005; world.add(s); }
}
function reset({ solids = [], floor = null } = {}) {
  world.clear(); actors.clear(); things = []; timers = []; now = 0; log.length = 0; rng = makeRng(+(Q.get('seed') || 5)); phys.time = 0;
  const inside = (x, z) => { let c = false; for (let i = 0, j = floor.length - 1; i < floor.length; j = i++) { const [a, b] = floor[i], [d, e] = floor[j]; if (b > z !== e > z && x < ((d - a) * (z - b)) / (e - b) + a) c = !c; } return c; };
  phys.setWorld({ solids, floorAt: floor ? (x, z) => (inside(x, z) ? 0 : -Infinity) : () => 0, abyss: !!floor });
  grid(floor);
  for (const s of solids) {
    let m; if (s.type === 'circle') { m = new THREE.Mesh(new THREE.CylinderGeometry(s.r, s.r, s.h, 24), stone); m.position.set(s.x, s.h / 2, s.z); }
    else { const L = Math.hypot(s.x2 - s.x1, s.z2 - s.z1); m = new THREE.Mesh(new THREE.BoxGeometry(L, s.h, s.r * 2), stone); m.position.set((s.x1 + s.x2) / 2, s.h / 2, (s.z1 + s.z2) / 2); m.rotation.y = -Math.atan2(s.z2 - s.z1, s.x2 - s.x1); }
    m.castShadow = m.receiveShadow = true; world.add(m);
  }
}
const ALL = (1 << 12) - 1;
// A living body with a pose that depends on time, then dead.
function actor(a, { x = 0, z = 0, yaw = 0, pose: name = 'stand', speed = 0, dieAt = 0.0, phase = 0, missing = 0, hit = null, tone, power = 1, dir = [0, 0, -1], mass, H = HEIGHT[a.id] / 1.8 } = {}) {
  const d = new Doll(a), old = { pos: d.pos.slice(), quat: d.quat.slice() }, me = { d, rag: null };
  if (missing) d.keep(ALL & ~missing);
  const put = (t, out) => { const s = speed * t; pose(a.rest, POSES[name](t + phase), out, x + Math.sin(yaw) * s, z + Math.cos(yaw) * s, yaw, H); };
  me.step = (dt) => {
    if (me.rag) { me.rag.read(d.pos, d.quat); d.mesh.visible = !me.rag.gone; return; }
    put(now, d); if (now < dieAt) return;
    put(now - 1 / 120, old);
    me.rag = phys.addRagdoll({ rest: a.rest, pos: d.pos, quat: d.quat, prevPos: old.pos, prevQuat: old.quat, dt: 1 / 120, missing, mass: mass ?? MASS[a.id] ?? 70, tone, capsules: a.caps, mat: a.id === 'ancien' ? 'bone' : 'flesh', ref: me });
    if (hit) { const c = Math.cos(yaw), s = Math.sin(yaw), px = d.pos[0], pz = d.pos[2], [hx, hy, hz] = hit; me.rag.impulse(px + hx * c + hz * s, hy * H * 1, pz - hx * s + hz * c, dir[0], dir[1], dir[2], power); }
  };
  me.step(0); things.push(me); return me;
}
function piece(o, make) { const p = phys.addPiece(o), g = make(); actors.add(g); things.push({ p, step() { g.position.fromArray(p.pos); g.quaternion.fromArray(p.quat); g.visible = !p.gone; } }); return p; }
const balls = (o, col = 0x9a5a4a) => () => { const g = new THREE.Group(); for (const s of o.spheres) { const m = new THREE.Mesh(new THREE.SphereGeometry(s[3], 16, 10), new THREE.MeshStandardMaterial({ color: col, roughness: 0.8 })); m.position.set(s[0], s[1], s[2]); m.castShadow = true; g.add(m); } return g; };
const sword = () => { const g = new THREE.Group(), box = (w, h, d, y, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.y = y; b.castShadow = true; g.add(b); }; box(0.05, 0.8, 0.012, 0.52, steel); box(0.2, 0.028, 0.03, 0.1, stone); box(0.028, 0.2, 0.028, 0, stone); box(0.045, 0.045, 0.045, -0.1, stone); return g; };

// Somebody alive who runs, stops, turns and dodges along a list of [until, speed, yaw, pose].
function walker(a, plan, { cape = null, strips = [], dieAt = 1e9, hit = null, dir = [0, 0, 1], power = 1 } = {}) {
  const d = new Doll(a), H = HEIGHT[a.id] / 1.8, me = { d, rag: null }, old = { pos: d.pos.slice(), quat: d.quat.slice() }; let x = 0, z = 0, yaw = plan[0][2], v = 0, D = null, cyc = 0;
  const wool = new THREE.MeshStandardMaterial({ color: 0x3a4157, roughness: 1 }), add = (c) => { const m = new THREE.Mesh(c.geometry, wool); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; actors.add(m); return c; };
  const c = cape && add(new Cape({ joints: a.rest, ...cape })), S = strips.map((o) => add(new Strip({ joints: a.rest, ...o })));
  me.step = (dt) => {
    if (me.rag) me.rag.read(d.pos, d.quat);
    else {
      const k = plan.find((p) => now < p[0]) || plan[plan.length - 1], [, sp, ya, name, fast] = k; v += (sp - v) * (1 - Math.exp(-dt / (fast ? 0.012 : 0.06)));
      let g = ((ya - yaw + Math.PI) % PI2 + PI2) % PI2 - Math.PI; yaw += Math.max(-14 * dt, Math.min(14 * dt, g)); const w = k[5] ?? yaw; x += Math.sin(w) * v * dt; z += Math.cos(w) * v * dt; cyc += dt;
      const T = POSES[name](cyc), q = {}; for (const n of [...NAMES, 'y']) { if (n === 'y') { q.y = (D?.y ?? T.y ?? 0) + ((T.y || 0) - (D?.y ?? T.y ?? 0)) * Math.min(1, dt * 14); continue; } const A = D?.[n] || T[n] || [0, 0, 0, 1], B = T[n] || [0, 0, 0, 1], e = D ? Math.min(1, dt * 14) : 1, sg = A[0] * B[0] + A[1] * B[1] + A[2] * B[2] + A[3] * B[3] < 0 ? -1 : 1, m = A.map((u, i) => u + (B[i] * sg - u) * e), l = Math.hypot(...m); q[n] = m.map((u) => u / l); } D = q;
      old.pos.set(d.pos); old.quat.set(d.quat); pose(a.rest, D, d, x, z, yaw, H);
      if (now >= dieAt) { me.rag = phys.addRagdoll({ rest: a.rest, pos: d.pos, quat: d.quat, prevPos: old.pos, prevQuat: old.quat, dt, mass: MASS[a.id] ?? 70, capsules: a.caps }); if (hit) me.rag.impulse(d.pos[0] + hit[0], hit[1], d.pos[2] + hit[2], ...dir, power); }
    }
    if (c) c.step(dt, d.pos, d.quat, null, { x: 0.25, y: 0, z: 0.1 }); for (const s of S) s.step(dt, d.pos, d.quat, { x: 0.2, y: 0, z: 0 });
  };
  me.cape = c; me.step(1 / 120); things.push(me); return me;
}
const L = -Math.PI / 2, Rt = Math.PI / 2;
const SCENES = {
  cape: (a) => { reset(); walker(a, [[0.4, 0, Rt, 'stand'], [1.5, 4.6, Rt, 'run'], [2.3, 0, Rt, 'stand'], [2.9, 0, L, 'stand'], [3.15, 11, L, 'run', 1], [9, 0, L, 'stand']], { cape: {} }); },
  capeup: (a) => { reset(); walker(a, [[0.4, 0, Math.PI, 'stand'], [1.5, 4.6, Math.PI, 'run'], [2.3, 0, Math.PI, 'stand'], [2.9, 0, 0.01, 'stand'], [3.9, 4.6, 0.01, 'run'], [9, 0, 0.01, 'stand']], { cape: {} }); },
  capeturn: (a) => { reset(); walker(a, [[0.3, 0, 0, 'stand'], [0.8, 0, 3, 'stand'], [1.3, 0, 0, 'stand'], [1.8, 0, 3, 'stand'], [2.6, 0, 1.5, 'claw'], [9, 0, 1.5, 'stand']], { cape: {} }); },
  capedie: (a) => { reset(); walker(a, [[0.6, 4.6, Rt, 'run'], [9, 0, Rt, 'run']], { cape: {}, dieAt: 0.6, hit: [0.1, 1.3, 0], dir: [-1, 0, 0.3], power: 1 }); },
  ribbon: (a) => { reset(); walker(a, [[0.4, 0, Rt, 'stand'], [1.5, 4.6, Rt, 'run'], [2.3, 0, Rt, 'stand'], [9, 0, L, 'stand']], { strips: [{ joint: 'Head', at: [0, 0.16, -0.1], dir: [0, 0.1, -1], points: 5, length: 0.42, width: 0.05 }, { joint: 'Hips', at: [0.13, 0.02, 0.1], dir: [0.1, -1, 0.1], points: 4, length: 0.4, width: 0.045, air: 3 }] }); },
  front: (a) => { reset(); actor(a, { hit: [0.05, 1.3, 0.12], pose: 'walk', speed: 1, phase: 0.12, dieAt: 0.1 }); },
  back: (a) => { reset(); actor(a, { hit: [-0.06, 1.25, -0.12], dir: [0, 0, 1], pose: 'stand', dieAt: 0.1 }); },
  side: (a) => { reset(); actor(a, { hit: [0.2, 1.3, 0], dir: [-1, 0, -0.2], pose: 'claw', dieAt: 0.1, power: 1 }); },
  heavy: (a) => { reset(); actor(a, { hit: [0.12, 1.2, 0.12], dir: [-0.5, -0.1, -0.85], pose: 'claw', dieAt: 0.1, power: 2 }); },
  thrown: (a) => { reset(); actor(a, { hit: [0.0, 1.0, 0.12], dir: [0.2, 0.1, -1], pose: 'stand', dieAt: 0.1, power: 3.5 }); },
  legs: (a) => { reset(); actor(a, { hit: [0.12, 0.5, 0.05], dir: [-1, 0, 0], pose: 'walk', speed: 0.8, dieAt: 0.1, power: 1 }); },
  none: (a) => { reset(); actor(a, { pose: 'stand', dieAt: 0.1 }); },
  run: (a) => { reset(); actor(a, { hit: [0.03, 1.35, 0.12], dir: [0, 0, -1], pose: 'run', speed: 4.3, z: -1.2, phase: 0.05, dieAt: 0.1, power: 0.8 }); },
  trip: (a) => { reset(); actor(a, { pose: 'run', speed: 4.6, z: -1.2, dieAt: 0.1 }); },
  head: (a) => { reset(); actor(a, { missing: 1 << 2, tone: 0.1, hit: [0.0, 1.45, 0], dir: [-1, 0, 0], power: 0.25, pose: 'stand', dieAt: 0.1 }); },
  headrun: (a) => { reset(); actor(a, { missing: 1 << 2, tone: 0.1, hit: [0.0, 1.45, 0], dir: [-1, 0, 0], power: 0.25, pose: 'run', speed: 4, z: -1, dieAt: 0.1 }); },
  oneleg: (a) => { reset(); actor(a, { missing: (1 << 7) | (1 << 8), hit: [0.1, 0.8, 0], dir: [-1, 0, -0.2], power: 0.5, pose: 'walk', speed: 0.8, dieAt: 0.1 }); },
  half: (a) => { reset(); const lo = (1 << 0) | (1 << 7) | (1 << 8) | (1 << 9) | (1 << 10); actor(a, { missing: lo, hit: [0.0, 1.3, 0.1], dir: [-1, 0.1, -0.3], power: 0.8, pose: 'stand', dieAt: 0.1 }); actor(a, { missing: ALL & ~lo, tone: 0.5, pose: 'stand', dieAt: 0.1 }); },
  limbs: (a) => { reset(); for (const [m, h, d] of [[[3, 4], [0.25, 1.3, 0], [1, 0.6, 0.3]], [[9, 10], [-0.1, 0.8, 0], [-0.6, 0.3, 0.6]], [[2], [0, 1.55, 0], [-0.4, 0.5, 0.9]]]) { const k = m.reduce((s, b) => s | (1 << b), 0); actor(a, { missing: ALL & ~k, hit: h, dir: d, power: 0.3, pose: 'claw', dieAt: 0.1 }); } },
  wall: (a) => { reset({ solids: [{ type: 'seg', x1: -2, z1: -0.95, x2: 2, z2: -0.95, r: 0.25, h: 2.4 }] }); actor(a, { hit: [0.02, 1.25, 0.12], pose: 'claw', dieAt: 0.1, power: 1.5 }); },
  low: (a) => { reset({ solids: [{ type: 'seg', x1: -2, z1: -0.7, x2: 2, z2: -0.7, r: 0.22, h: 0.8 }] }); actor(a, { hit: [0.02, 1.35, 0.12], pose: 'claw', dieAt: 0.1, power: 2 }); },
  tree: (a) => { reset({ solids: [{ type: 'circle', x: 0.15, z: -0.8, r: 0.4, h: 3 }] }); actor(a, { hit: [0.02, 1.3, 0.12], pose: 'walk', dieAt: 0.1, power: 1.6 }); },
  edge: (a) => { reset({ floor: [[-2.5, -0.55], [2.5, -0.75], [2.5, 3], [-2.5, 3]] }); actor(a, { hit: [0.02, 1.25, 0.12], pose: 'walk', dieAt: 0.1, power: 1.7 }); },
  rim: (a) => { reset({ floor: [[-2.5, -0.95], [2.5, -1.1], [2.5, 3], [-2.5, 3]] }); actor(a, { hit: [0.02, 1.25, 0.12], pose: 'walk', dieAt: 0.1, power: 1 }); },
  twelve: (a) => { reset(); for (let i = 0; i < 12; i++) { const an = rng.range(0, PI2), r = rng.range(0.3, 1.5), x = Math.cos(an) * r, z = Math.sin(an) * r; const yaw = rng.range(-3, 3), e = rng.range(0, PI2); actor(a, { x, z, yaw, pose: rng.pick(['walk', 'claw', 'run', 'stand']), speed: 0.6, phase: rng.range(0, 1), dieAt: 0.1 + i * 0.06, hit: [rng.range(-0.15, 0.15), rng.range(0.9, 1.45), 0.1], dir: [Math.sin(e), 0, Math.cos(e)], power: rng.range(0.6, 1.8) }); } },
  pieces: () => {
    reset(); const S = weaponShape('epee', { length: 1.02, blade: [0.12, 0.92] }), H = { spheres: [[0, 0.12, 0, 0.095], [0, 0.04, 0.05, 0.062], [0, 0, -0.01, 0.05]], mass: 5, what: 'head' };
    piece({ ...S, pos: [-0.6, 1.1, 0], quat: [0.1, 0.05, 0.6, 0.78], vel: [0.4, 1.2, 0.5], ang: [3, 2, 6] }, sword);
    piece({ ...H, pos: [0.3, 1.5, 0], vel: [0.9, 2, 0.9], ang: [5, 1, -4] }, balls(H));
    const L = { spheres: [[0, 0, 0, 0.05], [0, 0.23, 0, 0.045], [0, 0.44, 0.08, 0.035], [0, 0.58, 0.11, 0.028]], mass: 4 }; piece({ ...L, pos: [0, 1.4, 0.2], quat: [0, 0, 1, 0], vel: [-0.9, 1, 0.8], ang: [1, 1, -5] }, balls(L));
    const X = weaponShape('hache', { length: 1.05, blade: [0.6, 0.82] }); piece({ ...X, pos: [0.9, 1.1, -0.4], quat: [0.5, 0.2, 0.2, 0.8], vel: [0.2, 0.8, -0.5], ang: [-4, 2, 3] }, balls(X, 0x8a95a0));
  },
};

// The real body with its real clips, killed at a random instant (same numbers as in my node tests).
const kits = {};
async function killed(id, seed, o = {}) {
  const a = await load(id), A = (kits[id] ||= await loadChar(BASE, id)); reset({ solids: o.solids || [] }); phys.seq = seed;
  const R = makeRng(seed + 1), b = new Body(A), sp = o.speed ?? R.pick([0, 0, 1.2, 4]), e = o.dir ?? R.range(-Math.PI, Math.PI), power = o.power ?? R.range(0.5, 2.6), dt = 1 / 120; let z = 0;
  for (let i = 0, n = 30 + R.int(0, 60); i < n; i++) { z += sp * dt; b.x = 0; b.z = z; b.yaw = 0; b.anim.loco(sp, 0); b.update(dt); }
  const c = b.capsules[R.pick([0, 1, 2, 1, 1])] || b.capsules[1], dir = { x: Math.sin(e), y: R.range(-0.3, 0.1), z: Math.cos(e) }, d = new Doll(a);
  for (const seg of o.off || []) { // cut off by the last blow, as the game does it
    const p0 = b.pos.slice(), q0 = b.quat.slice(), had = b.missing, l = b.sever(seg, null, dir, power); if (!l) continue; const g = new Doll(a), f = l.frame, back = [-f.quat[0], -f.quat[1], -f.quat[2], f.quat[3]], own = !!l.piece.rag; g.keep(b.missing & ~had);
    things.push({ d: g, step() { l.piece.read?.(); for (let i = 0; i < 24; i++) { if (own) { g.pos.set(l.piece.pos); g.quat.set(l.piece.quat); break; } const v = qr(back, [0, 1, 2].map((k) => p0[i * 3 + k] - f.pos[k])), w = qr(l.piece.quat, v); g.pos.set([0, 1, 2].map((k) => w[k] + l.piece.pos[k]), i * 3); g.quat.set(qm(l.piece.quat, qm(back, Array.from(q0.slice(i * 4, i * 4 + 4)))), i * 4); } } });
  }
  d.keep(~b.missing & 4095); b.die(dir, power * (o.off ? 0.5 : 1), { x: (c.ax + c.bx) / 2, y: (c.ay + c.by) / 2, z: (c.az + c.bz) / 2 });
  d.pos = b.pos; d.quat = b.quat; things.push({ d, body: b, step(h) { b.update(h); } }); return { b, z, text: `v${sp} ${((e * 180) / Math.PI).toFixed(0)}° p${power.toFixed(1)}` };
}

function step(dt) { for (let t = dt; t > 1e-6; ) { const h = Math.min(1 / 120, t); t -= h; now += h; phys.step(h); for (const o of things) o.step(h); } }
function aim(view, w, aspect, tx = 0, ty = 0.55, tz = 0) {
  cam.aspect = aspect; const vis = w / aspect, d = vis / 2 / Math.tan((8 * Math.PI) / 180), [p, y] = view === 'side' ? [6, 90] : view === 'front' ? [6, 0] : view === 'close' ? [30, 35] : [42, 0], a = (p * Math.PI) / 180, b = (y * Math.PI) / 180;
  cam.position.set(tx + Math.sin(b) * Math.cos(a) * d, ty + Math.sin(a) * d, tz + Math.cos(b) * Math.cos(a) * d); cam.lookAt(tx, ty, tz); cam.updateProjectionMatrix();
}
function draw(view = Q.get('view') || 'game', w = 5, rect = null, at = [0, 0.5, 0]) {
  for (const o of things) if (o.d) o.d.show();
  const W = innerWidth, H = innerHeight, [x, y, tw, th] = rect || [0, 0, W, H];
  sun.target.position.set(at[0], 0, at[2]); sun.position.set(at[0] + 3, 7, at[2] + 4);
  gl.setViewport(x, H - y - th, tw, th); gl.setScissor(x, H - y - th, tw, th); gl.setScissorTest(true); gl.clear(); aim(view, w, tw / th, ...at); gl.render(scene, cam);
}
const label = (x, y, s) => { const d = document.createElement('div'); d.className = 't'; d.style.left = x + 'px'; d.style.top = y + 'px'; d.textContent = s; labels.appendChild(d); };
const size = () => { gl.setSize(innerWidth, innerHeight); }; addEventListener('resize', size); size();

window.T = {
  phys, log, THREE, killed, advance: step, scene: null,
  async start(name = 'front', id = 'frais') { const a = await load(id); SCENES[name](a); this.scene = name; return name; },
  step(dt) { step(dt); draw(); },
  // Many deaths, only how they end (after `t` seconds): is there one that looks silly?
  async gallery({ char = 'frais', n = 24, cols = 8, t = 2.5, w = 2.6, view = 'game', from = 0, power = null, name = null } = {}) {
    const a = await load(char); labels.innerHTML = ''; gl.setScissorTest(false); gl.setClearColor(0x15171c); gl.clear(); const rows = Math.ceil(n / cols), tw = Math.floor(innerWidth / cols), th = Math.floor(innerHeight / rows), out = [];
    for (let i = 0; i < n; i++) {
      reset(); const R = makeRng(100 + from + i), e = R.range(0, PI2), P = name || R.pick(['stand', 'walk', 'run', 'claw']), pw = power ?? R.range(0.6, 2.2), yaw = R.range(-3.1, 3.1);
      const me = actor(a, { yaw, pose: P, speed: P === 'run' ? 4 : P === 'walk' ? 1 : 0, phase: R.range(0, 2), dieAt: 0.02, hit: [R.range(-0.16, 0.16), R.range(0.9, 1.5), 0.1], dir: [Math.sin(e), 0, Math.cos(e)], power: pw });
      step(t); const c = [me.rag.x, 0.2, me.rag.z], x = (i % cols) * tw, y = Math.floor(i / cols) * th; draw(view, w, [x, y, tw - 2, th - 2], c);
      const r = me.rag.rig, d = ((((e - yaw) / Math.PI) * 180 + 540) % 360) - 180, hip = r.p[1], ch = r.p[7]; label(x, y, `${from + i} ${P} ${d.toFixed(0)}° p${pw.toFixed(1)}`); if (hip > 0.27 || ch > 0.36) out.push(`${from + i}: hip ${hip.toFixed(2)} chest ${ch.toFixed(2)}`); if (!r.asleep) out.push(`${from + i} awake`);
    }
    return out.join(' | ');
  },
  // Real deaths. ends: the last picture of each seed. film: one seed, frame by frame.
  async ends({ char = 'frais', seeds = null, from = 0, n = 16, cols = 8, t = 3, w = 2.6, view = 'game', ...o } = {}) {
    labels.innerHTML = ''; gl.setScissorTest(false); gl.setClearColor(0x15171c); gl.clear(); const L = seeds || Array.from({ length: n }, (_, i) => from + i), rows = Math.ceil(L.length / cols), tw = Math.floor(innerWidth / cols), th = Math.floor(innerHeight / rows);
    for (let i = 0; i < L.length; i++) { const k = await killed(char, L[i], o); step(t); const r = k.b.rag.rig, x = (i % cols) * tw, y = Math.floor(i / cols) * th; draw(view, w, [x, y, tw - 2, th - 2], [r.cx, 0.2, r.cz]); label(x, y, `${L[i]} ${k.text}`); }
  },
  async film({ char = 'frais', seed = 0, n = 14, every = 0.08, cols = 7, w = 3, views = ['game', 'side'], y = 0.7, from = 0, ...o } = {}) {
    labels.innerHTML = ''; gl.setScissorTest(false); gl.setClearColor(0x15171c); gl.clear(); const rows = Math.ceil(n / cols), tw = Math.floor(innerWidth / cols), th = Math.floor(innerHeight / (rows * views.length)), k = await killed(char, seed, o); step(from);
    for (let i = 0; i < n; i++) { if (i) step(every); const r = k.b.rag.rig; views.forEach((v, j) => { const x = (i % cols) * tw, Y = (Math.floor(i / cols) * views.length + j) * th; draw(v, w, [x, Y, tw - 2, th - 2], [r.cx, y, r.cz]); if (!j) label(x, Y, `${(from + i * every).toFixed(2)}${i ? '' : ' ' + char + ' ' + seed + ' ' + k.text}`); }); }
    return log.filter((e) => e.n !== 'slide').slice(0, 20).map((e) => `${e.n}@${e.t} ${e.what} ${e.v}`).join(', ');
  },
  // A contact sheet drawn in one go: n frames every `every` seconds, one row per view.
  async sheet({ scene: name = 'front', char = 'frais', n = 12, every = 0.1, cols = 6, w = 3, views = ['game'], at = [0, 0.5, 0], from = 0, follow = false } = {}) {
    await this.start(name, char); labels.innerHTML = ''; gl.setScissorTest(false); gl.setClearColor(0x15171c); gl.clear();
    const rows = Math.ceil(n / cols), tw = Math.floor(innerWidth / cols), th = Math.floor(innerHeight / (rows * views.length));
    step(from);
    for (let i = 0; i < n; i++) {
      if (i) step(every); let c = at; if (follow) { const o = things.find((t) => t.d); if (o) c = [o.d.pos[0], at[1], o.d.pos[2]]; }
      views.forEach((v, k) => { const x = (i % cols) * tw, y = (Math.floor(i / cols) * views.length + k) * th; draw(v, w, [x, y, tw - 2, th - 2], c); if (!k) label(x, y, (from + i * every).toFixed(2)); });
    }
    return log.filter((e) => e.n !== 'slide').slice(0, 24).map((e) => `${e.n}@${e.t} ${e.what} ${e.v}`).join(', ');
  },
};
for (const s of Object.keys(SCENES)) { const b = document.createElement('button'); b.textContent = s; b.onclick = () => T.start(s, Q.get('char') || 'frais'); document.getElementById('bar').appendChild(b); }
if (Q.get('still')) document.getElementById('bar').style.display = 'none';
await T.start(Q.get('scene') || 'front', Q.get('char') || 'frais'); draw();
window.READY = true;
if (!Q.get('still')) { let last = performance.now(); const loop = (t) => { step(Math.min(0.05, (t - last) / 1000) * +(Q.get('slow') || 1)); last = t; draw(); requestAnimationFrame(loop); }; requestAnimationFrame(loop); }
