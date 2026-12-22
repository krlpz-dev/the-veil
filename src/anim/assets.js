import { J, JOINTS, SEG_JOINT, makeSkeleton } from './skeleton.js';
import { qirot } from './flat.js';
import { ClipSet } from './clips.js';
import { handmade } from './made.js';

// Closed right hand: the blade leaves the fist on the thumb side, tilted 25 degrees towards the fingers. Used until chars.json says better.
const GRIP = { R: { pos: [-0.03, 0.09, 0], quat: [0.536, 0, 0, 0.844] }, L: { pos: [0.03, 0.09, 0], quat: [0.536, 0, 0, 0.844] } };

const jsons = new Map();
const json = (url) => { if (!jsons.has(url)) jsons.set(url, fetch(url).then((r) => (r.ok ? r.json() : null)).catch(() => null)); return jsons.get(url); };

// Everything one kind of body needs: skeleton, movements, hit volumes, mesh and textures. Shared by all bodies of that kind.
export async function loadChar(base, id) {
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const [gltf, info, aj, ab] = await Promise.all([
    new GLTFLoader().loadAsync(`${base}${id}.glb`), json(`${base}chars.json`), json(`${base}${id}.anim.json`),
    fetch(`${base}${id}.anim.bin`).then((r) => (r.ok ? r.arrayBuffer() : null)),
  ]);
  let mesh = null; gltf.scene.traverse((o) => { if (o.isSkinnedMesh && !mesh) mesh = o; });
  const pos = [], quat = [], bones = mesh.skeleton.bones;
  for (const n of JOINTS) { const b = bones.find((k) => k.name === n) || gltf.scene.getObjectByName(n); pos.push(b.position.x, b.position.y, b.position.z); quat.push(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w); }
  const m = mesh.material;
  return makeAsset(id, pos, quat, info?.[id], aj, ab, {
    geometry: mesh.geometry, order: Int8Array.from(bones, (b) => J[b.name]), ibm: Float32Array.from(mesh.skeleton.boneInverses.flatMap((k) => k.elements)),
    maps: { map: m.map, normalMap: m.normalMap, ormMap: m.roughnessMap || m.metalnessMap || m.aoMap },
  });
}

export function makeAsset(id, localPos, localQuat, info, animJson, animBin, mesh = null) {
  const skel = makeSkeleton(localPos, localQuat), i = info || {}, capsules = (i.capsules || guess(skel)).map((c) => ({ ...c, joint: J[c.bone] }));
  const asset = {
    id, skel, names: JOINTS, clips: new ClipSet(skel, animJson, animBin, capsules), height: i.height || skel.bindPos[J.head_end * 3 + 1], flesh: i.flesh || 'red', eyes: i.eyes || null, stow: animJson?.stow || null,
    capsules,
    grip: { R: i.grip?.R || GRIP.R, L: i.grip?.L || GRIP.L }, fists: fists(skel, mesh?.geometry || mesh?.skin, mesh?.order, i.height || 1.8),
    geometry: mesh?.geometry || null, maps: mesh?.maps || {}, order: mesh?.order || Int8Array.from(JOINTS, (_, k) => k), ibm: mesh?.ibm || skel.ibm, pieces: new Map(),
  };
  handmade(asset); return asset;
}

// The same asset without pictures, for tests and bots in node. read(name) returns a Buffer.
export function readChar(id, read) {
  const glb = read(`${id}.glb`), n = glb.readUInt32LE(12), g = JSON.parse(glb.subarray(20, 20 + n).toString()), pos = [], quat = [];
  for (const name of JOINTS) { const o = g.nodes.find((k) => k.name === name); pos.push(...(o.translation || [0, 0, 0])); quat.push(...(o.rotation || [0, 0, 0, 1])); }
  let info = null; try { info = JSON.parse(read('chars.json').toString())[id]; } catch { /* nominal values */ }
  const at = g.meshes[0].primitives[0].attributes, bin = glb.subarray(28 + n), a = (k) => attribute(g, bin, at[k]), skin = { position: a('POSITION'), skinIndex: a('JOINTS_0'), skinWeight: a('WEIGHTS_0') };
  return makeAsset(id, pos, quat, info, JSON.parse(read(`${id}.anim.json`).toString()), read(`${id}.anim.bin`), { skin: { attributes: skin }, order: Int8Array.from(g.skins[0].joints, (k) => J[g.nodes[k].name]) });
}
// One accessor of a .glb, with the four getters of a BufferAttribute.
function attribute(g, bin, i) {
  const a = g.accessors[i], v = g.bufferViews[a.bufferView], [size, get, one] = { 5121: [1, 'getUint8', 255], 5123: [2, 'getUint16', 65535], 5126: [4, 'getFloat32', 1] }[a.componentType], c = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type];
  const d = new DataView(bin.buffer, bin.byteOffset + (v.byteOffset || 0) + (a.byteOffset || 0)), st = v.byteStride || size * c, k = a.normalized ? 1 / one : 1, at = (j) => (n) => d[get](n * st + j * size, true) * k;
  return { count: a.count, getX: at(0), getY: at(1), getZ: at(2), getW: at(3) };
}

// How long and how thick each hand is, measured on the skin: the end of a capsule in the frame of the hand, and its radius.
function fists(skel, geo, order, height) {
  const s = height / 1.8, out = {}, p = geo?.attributes.position, idx = geo?.attributes.skinIndex, w = geo?.attributes.skinWeight, L = [0, 0, 0], B = skel.bindPos;
  for (const [side, j] of [['R', J.RightHand], ['L', J.LeftHand]]) {
    const f = (out[side] = { x: 0, y: 0.165 * s, z: 0, r: 0.055 * s }), k = order ? order.indexOf(j) : -1; if (!p || !idx || k < 0) continue;
    const P = [[], [], []];
    for (let i = 0; i < p.count; i++) {
      const own = (idx.getX(i) === k ? w.getX(i) : 0) + (idx.getY(i) === k ? w.getY(i) : 0) + (idx.getZ(i) === k ? w.getZ(i) : 0) + (idx.getW(i) === k ? w.getW(i) : 0); if (own < 0.6) continue;
      qirot(L, 0, skel.bindQuat, j * 4, p.getX(i) - B[j * 3], p.getY(i) - B[j * 3 + 1], p.getZ(i) - B[j * 3 + 2]); for (let c = 0; c < 3; c++) P[c].push(L[c]);
    }
    if (P[0].length < 24) continue; for (const a of P) a.sort((u, v) => u - v);
    const q = (a, k) => a[Math.floor((a.length - 1) * k)], x0 = q(P[0], 0.02), x1 = q(P[0], 0.98), z0 = q(P[2], 0.02), z1 = q(P[2], 0.98); f.r = (x1 - x0 + z1 - z0) / 4; f.x = (x0 + x1) / 2; f.z = (z0 + z1) / 2; f.y = Math.max(q(P[1], 0.98) - f.r, 0.02);
  }
  return out;
}

// Rough hit volumes from the skeleton alone.
function guess(skel) {
  const r = [0.16, 0.18, 0.11, 0.06, 0.05, 0.06, 0.05, 0.09, 0.07, 0.09, 0.07], end = [J.Spine02, J.neck, J.head_end, J.LeftForeArm, J.LeftHand, J.RightForeArm, J.RightHand, J.LeftLeg, J.LeftFoot, J.RightLeg, J.RightFoot];
  return r.map((radius, seg) => ({ seg, bone: JOINTS[SEG_JOINT[seg]], a: [0, 0, 0], b: Array.from(skel.pos.subarray(end[seg] * 3, end[seg] * 3 + 3)), r: radius }));
}

// Weapon numbers in their own space (blade towards +Y, origin in the fist). Replaced by weapons.json when it exists.
export const BLADES = {
  epee: { length: 1.02, blade: [0.12, 0.9], radius: 0.022, second: [0, -0.09, 0], edge: 'both' },
  dague: { length: 0.42, blade: [0.07, 0.34], radius: 0.018, second: null, edge: 'both' },
  lance: { length: 2.05, blade: [0.95, 1.25], radius: 0.025, second: [0, -0.45, 0], edge: 'both' },
  hache: { length: 1.05, blade: [0.6, 0.82], radius: 0.05, second: [0, 0.25, 0], edge: 'x+' },
  or: { length: 1.12, blade: [0.13, 1.03], radius: 0.022, second: [0, -0.09, 0], edge: 'both' },
  epee_rouillee: { length: 0.95, blade: [0.12, 0.83], radius: 0.022, second: null, edge: 'both' },
  hachette: { length: 0.62, blade: [0.36, 0.52], radius: 0.04, second: null, edge: 'x+' },
};

// { meshes: {id: geometry}, defs: {id: numbers}, map: texture, material: set by the caller (stage.rigidMaterial({ map })) }
export async function loadWeapons(base) {
  const defs = {}; for (const k in BLADES) defs[k] = { ...BLADES[k] };
  const out = { meshes: {}, defs, map: null, material: null };
  const j = await json(`${base}weapons.json`); if (j) for (const k in j) defs[k] = { ...defs[k], ...j[k] };
  try {
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
    const g = await new GLTFLoader().loadAsync(`${base}weapons.glb`);
    g.scene.updateMatrixWorld(true);
    g.scene.traverse((o) => { if (!o.isMesh) return; const n = o.name in defs ? o.name : o.parent?.name; const geo = o.geometry.clone().applyMatrix4(o.matrixWorld); if (n) out.meshes[n] = geo; out.map ||= o.material.map; });
  } catch { /* plain blades are drawn instead */ }
  return out;
}
