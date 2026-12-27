import { J, JOINTS, SEG_JOINT, makeSkeleton } from './skeleton.js';
import { qirot } from './flat.js';
import { ClipSet } from './clips.js';
import { gestures, handmade } from './made.js';
import GEAR from '../data/gear.json' with { type: 'json' };
import FINE from '../data/harness.json' with { type: 'json' };

// Closed right hand: the blade leaves the fist on the thumb side, tilted 25 degrees towards the fingers. Used until chars.json says better.
const GRIP = { R: { pos: [-0.03, 0.09, 0], quat: [0.536, 0, 0, 0.844] }, L: { pos: [0.03, 0.09, 0], quat: [0.536, 0, 0, 0.844] } };

const jsons = new Map();
const json = (url) => { if (!jsons.has(url)) jsons.set(url, fetch(url).then((r) => (r.ok ? r.json() : null)).catch(() => null)); return jsons.get(url); };

// Everything one kind of body needs: skeleton, movements, hit volumes, mesh and textures. Shared by all bodies of that kind.
// body(id): where to find another one, for those who have no flesh of their own.
export async function loadChar(base, id, body = (k) => loadChar(base, k)) {
  const own = (await json(`${base}chars.json`))?.[id];
  if (own?.of) { const [of, aj, bin] = await Promise.all([body(own.of), json(`${base}${id}.anim.json`), fetch(`${base}${id}.anim.bin`).then((r) => r.arrayBuffer())]); return slowly(lent(of, id, own, aj, bin)); }
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const [gltf, info, aj, ab] = await Promise.all([
    new GLTFLoader().loadAsync(`${base}${id}.glb`), json(`${base}chars.json`), json(`${base}${id}.anim.json`),
    fetch(`${base}${id}.anim.bin`).then((r) => (r.ok ? r.arrayBuffer() : null)),
  ]);
  let mesh = null; gltf.scene.traverse((o) => { if (o.isSkinnedMesh && !mesh) mesh = o; });
  const pos = [], quat = [], bones = mesh.skeleton.bones;
  for (const n of JOINTS) { const b = bones.find((k) => k.name === n) || gltf.scene.getObjectByName(n); pos.push(b.position.x, b.position.y, b.position.z); quat.push(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w); }
  const m = mesh.material;
  await breath();
  return slowly(asset_(id, pos, quat, info?.[id], aj, ab, {
    geometry: mesh.geometry, order: Int8Array.from(bones, (b) => J[b.name]), ibm: Float32Array.from(mesh.skeleton.boneInverses.flatMap((k) => k.elements)),
    maps: { map: m.map, normalMap: m.normalMap, ormMap: m.roughnessMap || m.metalnessMap || m.aoMap },
  }));
}

// While somebody plays: the gestures that are made here are made one after the other, and the picture moves in between.
const breath = () => new Promise((ok) => setTimeout(ok));
async function slowly(asset) { for (const make of gestures(asset)) { await breath(); make(asset.clips, asset); } return asset; }

export function makeAsset(...a) { const asset = asset_(...a); handmade(asset); return asset; }
function asset_(id, localPos, localQuat, info, animJson, animBin, mesh = null) {
  const skel = makeSkeleton(localPos, localQuat), i = info || {}, capsules = (i.capsules || guess(skel)).map((c) => ({ ...c, joint: J[c.bone] }));
  const asset = {
    id, skel, names: JOINTS, clips: new ClipSet(skel, animJson, animBin, capsules), height: i.height || skel.bindPos[J.head_end * 3 + 1], flesh: i.flesh || 'red', eyes: i.eyes || null, stow: animJson?.stow || null,
    capsules,
    grip: { R: i.grip?.R || GRIP.R, L: i.grip?.L || GRIP.L }, fists: fists(skel, mesh?.geometry || mesh?.skin, mesh?.order, i.height || 1.8),
    geometry: mesh?.geometry || null, maps: mesh?.maps || {}, order: mesh?.order || Int8Array.from(JOINTS, (_, k) => k), ibm: mesh?.ibm || skel.ibm, pieces: new Map(),
  };
  return asset;
}
// The body of somebody else, with movements of its own: `of` in chars.json. The wardrobe can dress it.
function borrow(...a) { const asset = lent(...a); handmade(asset); return asset; }
function lent(of, id, info, animJson, animBin) {
  return Object.assign(Object.create(of), { id, clips: new ClipSet(of.skel, animJson, animBin, of.capsules), eyes: info.eyes || null, stow: null, hang: null, pieces: new Map() });
}

// The same asset without pictures, for tests and bots in node. read(name) returns a Buffer.
export function readChar(id, read) {
  const own = JSON.parse(read('chars.json').toString())[id]; if (own?.of) return borrow(readChar(own.of, read), id, own, JSON.parse(read(`${id}.anim.json`).toString()), read(`${id}.anim.bin`));
  const glb = read(`${id}.glb`), n = glb.readUInt32LE(12), g = JSON.parse(glb.subarray(20, 20 + n).toString()), pos = [], quat = [];
  for (const name of JOINTS) { const o = g.nodes.find((k) => k.name === name); pos.push(...(o.translation || [0, 0, 0])); quat.push(...(o.rotation || [0, 0, 0, 1])); }
  const at = g.meshes[0].primitives[0].attributes, bin = glb.subarray(28 + n), a = (k) => attribute(g, bin, at[k]), skin = { position: a('POSITION'), skinIndex: a('JOINTS_0'), skinWeight: a('WEIGHTS_0') };
  return makeAsset(id, pos, quat, own, JSON.parse(read(`${id}.anim.json`).toString()), read(`${id}.anim.bin`), { skin: { attributes: skin }, order: Int8Array.from(g.skins[0].joints, (k) => J[g.nodes[k].name]) });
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
  fourche: { length: 1.95, blade: [0.86, 1.165], radius: 0.045, second: [0, -0.42, 0], edge: 'both', y: [-0.78, 1.165] },
  serpe: { length: 0.51, blade: [0.12, 0.405], radius: 0.045, second: null, edge: 'x+', x: 0.012 },
  gourdin: { length: 0.92, blade: [0.46, 0.755], radius: 0.062, second: [0, -0.11, 0], edge: 'both', y: [-0.15, 0.765] },
  faux: { length: 1.68, blade: [0.86, 0.9], radius: 0.04, second: [0, -0.44, 0], edge: 'x+', y: [-0.74, 0.955], x: 0.04, line: [0.029, 0.9, 0.465, 0.856] },      // line: a blade that leaves the haft sideways, x and y of its two ends
  troncon: { length: 0.58, blade: [0.09, 0.435], radius: 0.024, second: null, edge: 'both' },
  beche: { length: 1.65, blade: [0.68, 0.945], radius: 0.06, second: [0, -0.4, 0], edge: 'both', y: [-0.71, 0.955] },
  planche: { length: 1.32, blade: [0.36, 0.93], radius: 0.075, second: [0, -0.27, 0], edge: 'both', y: [-0.4, 0.955] },
  porte: { length: 1.25, blade: [0.28, 0.85], radius: 0.105, second: [0, -0.25, 0], edge: 'both', y: [-0.38, 0.875] },
  banc: { length: 1.33, blade: [0.34, 0.92], radius: 0.085, second: [0, -0.28, 0], edge: 'both', y: [-0.42, 0.925] },
  pince: { length: 0.56, blade: [0.29, 0.42], radius: 0.045, second: null, edge: 'both', y: [-0.13, 0.425] },
  burin: { length: 0.28, blade: [0.13, 0.183], radius: 0.03, second: null, edge: 'both', y: [-0.092, 0.183] },
  courte: { length: 0.68, blade: [0.075, 0.58], radius: 0.022, second: null, edge: 'both', y: [-0.095, 0.585] },
  espadon: { length: 1.46, blade: [0.2, 1.165], radius: 0.025, second: [0, -0.17, 0], edge: 'both', y: [-0.29, 1.17] },
  fauchon: { length: 0.78, blade: [0.09, 0.67], radius: 0.028, second: null, edge: 'x+', y: [-0.09, 0.69], x: 0.018 },
  estoc: { length: 1.24, blade: [0.1, 1.045], radius: 0.02, second: [0, -0.11, 0], edge: 'both', y: [-0.19, 1.05] },
  masse: { length: 0.9, blade: [0.52, 0.7], radius: 0.045, second: [0, -0.1, 0], edge: 'both', y: [-0.165, 0.735] },
  marteau: { length: 1.08, blade: [0.62, 0.755], radius: 0.045, second: [0, -0.18, 0], edge: 'both', y: [-0.276, 0.82], x: 0.06 },
  pic: { length: 0.78, blade: [0.44, 0.575], radius: 0.04, second: [0, -0.12, 0], edge: 'x+', y: [-0.196, 0.59], x: 0.12 },
  barbue: { length: 1.07, blade: [0.51, 0.74], radius: 0.035, second: [0, -0.17, 0], edge: 'x+', y: [-0.276, 0.76], x: 0.155 },
  epieu: { length: 1.94, blade: [0.9, 1.235], radius: 0.04, second: [0, -0.42, 0], edge: 'both', y: [-0.706, 1.24] },
  hallebarde: { length: 2.0, blade: [0.76, 0.945], radius: 0.04, second: [0, -0.44, 0], edge: 'x+', y: [-0.786, 1.22], x: 0.165 },
  vouge: { length: 2.0, blade: [0.8, 1.24], radius: 0.035, second: [0, -0.42, 0], edge: 'x+', y: [-0.746, 1.26], x: 0.025 },
  stylet: { length: 0.45, blade: [0.065, 0.34], radius: 0.018, second: null, edge: 'both', y: [-0.082, 0.37] },
  coutelas: { length: 0.48, blade: [0.075, 0.34], radius: 0.02, second: null, edge: 'x+', y: [-0.08, 0.4], x: 0.008 },
  obsidienne: { length: 1.08, blade: [0.09, 0.93], radius: 0.023, second: [0, -0.085, 0], edge: 'both', y: [-0.146, 0.94] },
  echarde: { length: 0.47, blade: [0.07, 0.34], radius: 0.018, second: null, edge: 'both', y: [-0.092, 0.4] },
  aiguillon: { length: 2.04, blade: [0.86, 1.265], radius: 0.04, second: [0, -0.44, 0], edge: 'both', y: [-0.766, 1.27] },
  couperet: { length: 1.09, blade: [0.55, 0.79], radius: 0.04, second: [0, -0.17, 0], edge: 'x+', y: [-0.276, 0.79], x: 0.185 },
  longue: { length: 1.42, blade: [0.11, 1.125], radius: 0.025, second: [0, -0.15, 0], edge: 'both', y: [-0.292, 1.13] },
  flamberge: { length: 1.55, blade: [0.28, 1.23], radius: 0.028, second: [0, -0.19, 0], edge: 'both', y: [-0.332, 1.24] },
  bourreau: { length: 1.26, blade: [0.1, 0.985], radius: 0.036, second: [0, -0.15, 0], edge: 'both', y: [-0.264, 0.995] },
  bardiche: { length: 1.5, blade: [0.4, 1.03], radius: 0.04, second: [0, -0.2, 0], edge: 'x+', y: [-0.406, 1.08], x: 0.165 },
  etoile: { length: 1.08, blade: [0.57, 0.76], radius: 0.075, second: [0, -0.19, 0], edge: 'both', y: [-0.306, 0.785] },
  crochue: { length: 0.96, blade: [0.1, 0.74], radius: 0.035, second: null, edge: 'both', y: [-0.11, 0.8], x: -0.03 },
  pertuisane: { length: 2.08, blade: [0.88, 1.32], radius: 0.045, second: [0, -0.44, 0], edge: 'both', y: [-0.746, 1.33] },
  givre: { length: 1.44, blade: [0.1, 1.13], radius: 0.032, second: [0, -0.15, 0], edge: 'both', y: [-0.286, 1.14] },
  dame: { length: 0.48, blade: [0.07, 0.34], radius: 0.02, second: null, edge: 'both', y: [-0.1, 0.373], from: 'longue' },      // from: that one, made short (SHAPED below)
  serment: { length: 1.42, blade: [0.11, 1.125], radius: 0.025, second: [0, -0.15, 0], edge: 'both', y: [-0.292, 1.13], from: 'longue', whole: true },      // the same smith
  levee: { length: 1.42, blade: [0.1, 1.125], radius: 0.027, second: [0, -0.15, 0], edge: 'both', y: [-0.292, 1.13], from: 'longue' },
  veille: { length: 3.5, blade: [0.3, 2.6], radius: 0.05, second: null, edge: 'both', y: [-0.72, 2.62], from: 'longue' },      // the one she leans on
  doree: { length: 0.48, blade: [0.08, 0.365], radius: 0.018, second: null, edge: 'both' },
  // the thirty of tools/weapons_hundred.py
  pieu: { length: 1.64, blade: [0.82, 1.13], radius: 0.03, second: [0, -0.42, 0], edge: 'both', y: [-0.54, 1.14] },
  massue: { length: 0.83, blade: [0.42, 0.65], radius: 0.055, second: [0, -0.1, 0], edge: 'both', y: [-0.195, 0.671] },
  tisonnier: { length: 1.06, blade: [0.16, 0.92], radius: 0.022, second: [0, -0.05, 0], edge: 'both', y: [-0.133, 0.93] },
  maillet: { length: 0.87, blade: [0.54, 0.655], radius: 0.06, second: [0, -0.12, 0], edge: 'both', y: [-0.176, 0.673] },
  gaffe: { length: 1.87, blade: [0.88, 1.14], radius: 0.035, second: [0, -0.42, 0], edge: 'both', y: [-0.726, 1.15] },
  baton: { length: 1.77, blade: [0.62, 0.94], radius: 0.03, second: [0, -0.36, 0], edge: 'both', y: [-0.82, 0.945] },
  procession: { length: 2.1, blade: [0.94, 1.32], radius: 0.035, second: [0, -0.44, 0], edge: 'both', y: [-0.766, 1.33] },
  cavaliere: { length: 2.1, blade: [0.98, 1.3], radius: 0.03, second: [0, -0.4, 0], edge: 'both', y: [-0.72, 1.37] },
  noyes: { length: 2.05, blade: [0.9, 1.3], radius: 0.035, second: [0, -0.44, 0], edge: 'both', y: [-0.746, 1.31] },
  corbin: { length: 1.78, blade: [0.76, 1.0], radius: 0.045, second: [0, -0.38, 0], edge: 'both', y: [-0.666, 1.12], x: 0.03 },
  tranchoir: { length: 0.51, blade: [0.17, 0.41], radius: 0.03, second: null, edge: 'x+', y: [-0.07, 0.43], x: 0.075 },
  guisarme: { length: 1.99, blade: [0.82, 1.1], radius: 0.04, second: [0, -0.42, 0], edge: 'x+', y: [-0.746, 1.25], x: 0.035 },
  veuve: { length: 1.37, blade: [0.1, 1.15], radius: 0.02, second: [0, -0.11, 0], edge: 'both', y: [-0.215, 1.16] },
  couteau: { length: 0.4, blade: [0.07, 0.335], radius: 0.018, second: null, edge: 'x+', y: [-0.06, 0.335], x: 0.012 },
  misericorde: { length: 0.45, blade: [0.065, 0.337], radius: 0.018, second: null, edge: 'both', y: [-0.063, 0.385] },
  gauche: { length: 0.55, blade: [0.08, 0.44], radius: 0.018, second: null, edge: 'both', y: [-0.092, 0.46] },
  ivoire: { length: 0.46, blade: [0.075, 0.337], radius: 0.018, second: null, edge: 'both', y: [-0.089, 0.37] },
  lansquenet: { length: 0.8, blade: [0.09, 0.69], radius: 0.028, second: null, edge: 'both', y: [-0.098, 0.7] },
  batarde: { length: 1.24, blade: [0.1, 1.01], radius: 0.024, second: [0, -0.11, 0], edge: 'both', y: [-0.221, 1.02] },
  messer: { length: 1.06, blade: [0.09, 0.87], radius: 0.028, second: [0, -0.1, 0], edge: 'x+', y: [-0.161, 0.9], x: 0.008 },
  scie: { length: 0.75, blade: [0.13, 0.64], radius: 0.03, second: null, edge: 'x+', y: [-0.075, 0.66], x: 0.02 },
  capitaine: { length: 1.27, blade: [0.11, 1.04], radius: 0.03, second: [0, -0.11, 0], edge: 'both', y: [-0.228, 1.05] },
  chasse: { length: 0.91, blade: [0.09, 0.79], radius: 0.022, second: null, edge: 'both', y: [-0.11, 0.8] },
  guivre: { length: 0.52, blade: [0.075, 0.42], radius: 0.022, second: null, edge: 'both', y: [-0.084, 0.43], x: -0.02 },
  tombes: { length: 0.5, blade: [0.1, 0.345], radius: 0.035, second: null, edge: 'x+', y: [-0.079, 0.293], x: 0.03 },
  rapiere: { length: 1.12, blade: [0.09, 1.01], radius: 0.02, second: null, edge: 'both', y: [-0.107, 1.02] },
  siege: { length: 1.56, blade: [0.12, 1.21], radius: 0.042, second: [0, -0.19, 0], edge: 'both', y: [-0.337, 1.22] },
  fournaises: { length: 1.42, blade: [0.11, 1.12], radius: 0.03, second: [0, -0.15, 0], edge: 'both', y: [-0.285, 1.13] },
  danoise: { length: 1.45, blade: [0.74, 0.965], radius: 0.035, second: [0, -0.24, 0], edge: 'x+', y: [-0.42, 0.975], x: 0.185 },
  gravee: { length: 1.02, blade: [0.56, 0.745], radius: 0.035, second: [0, -0.14, 0], edge: 'x+', y: [-0.246, 0.765], x: 0.135 },
  mailloche: { length: 1.15, blade: [0.64, 0.775], radius: 0.065, second: [0, -0.2, 0], edge: 'both', y: [-0.306, 0.822] },
  hiver: { length: 1.09, blade: [0.53, 0.765], radius: 0.04, second: [0, -0.17, 0], edge: 'x+', y: [-0.276, 0.78], x: 0.17 },
  fondeur: { length: 1.06, blade: [0.625, 0.755], radius: 0.06, second: [0, -0.18, 0], edge: 'both', y: [-0.286, 0.765], x: 0.05 },
  // what was forged again, and what came with it: src/data/forged.js
  supplice: { length: 1.42, blade: [0.6, 0.9], radius: 0.045, second: [0, -0.24, 0], edge: 'x+', y: [-0.426, 1.01], x: 0.26 },
  masse_apprenti: { length: 1.31, blade: [0.64, 0.925], radius: 0.09, second: [0, -0.24, 0], edge: 'both', y: [-0.366, 0.945] },
  inachevee: { length: 1.19, blade: [0.1, 0.98], radius: 0.028, second: [0, -0.1, 0], edge: 'both', y: [-0.202, 0.99] },
  besogne: { length: 1.19, blade: [0.1, 0.98], radius: 0.028, second: [0, -0.1, 0], edge: 'both', y: [-0.202, 0.99], from: 'inachevee', whole: true },
  patience: { length: 1.19, blade: [0.1, 0.98], radius: 0.028, second: [0, -0.1, 0], edge: 'both', y: [-0.202, 0.99], from: 'inachevee', whole: true },
  dette: { length: 1.19, blade: [0.1, 0.98], radius: 0.028, second: [0, -0.1, 0], edge: 'both', y: [-0.202, 0.99], from: 'inachevee', whole: true },
  depart: { length: 1.19, blade: [0.1, 0.98], radius: 0.028, second: [0, -0.1, 0], edge: 'both', y: [-0.202, 0.99], from: 'inachevee', whole: true },
  langue: { length: 1.39, blade: [0.11, 1.11], radius: 0.03, second: [0, -0.14, 0], edge: 'both', y: [-0.265, 1.12] },
  relevee: { length: 1.25, blade: [0.11, 1.01], radius: 0.032, second: [0, -0.12, 0], edge: 'both', y: [-0.231, 1.02] },
  silence: { length: 0.64, blade: [0.08, 0.55], radius: 0.034, second: null, edge: 'both', y: [-0.078, 0.56] },
  sans_repos: { length: 1.0, blade: [0.09, 0.88], radius: 0.024, second: null, edge: 'x+', y: [-0.104, 0.9], x: 0.0 },
  mere: { length: 1.61, blade: [0.12, 1.25], radius: 0.05, second: [0, -0.2, 0], edge: 'both', y: [-0.352, 1.26] },
  verglas: { length: 1.03, blade: [0.1, 0.89], radius: 0.026, second: null, edge: 'both', y: [-0.133, 0.9] },
  juge: { length: 1.25, blade: [0.11, 0.995], radius: 0.042, second: [0, -0.13, 0], edge: 'both', y: [-0.25, 1.0] },
  heure: { length: 1.22, blade: [0.1, 1.0], radius: 0.026, second: [0, -0.1, 0], edge: 'both', y: [-0.212, 1.01] },
  alene: { length: 1.43, blade: [0.1, 1.19], radius: 0.022, second: [0, -0.13, 0], edge: null, y: [-0.23, 1.2] },
  fendu: { length: 0.54, blade: [0.08, 0.337], radius: 0.036, second: null, edge: 'both', y: [-0.11, 0.43] },
};

// A blade seen from its edge is thinner than a dot of the picture, and comes and goes as he walks. z is the thin way of every weapon: no flat of a blade is
// closer than this to its middle. The cutting edges, which are on it, stay where they are.
const FLAT = 0.0085;
export function stout(geo) {
  const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i), a = Math.abs(z); if (a > 3e-4 && a < FLAT) p.setZ(i, Math.sign(z) * FLAT); }
  p.needsUpdate = true; return geo;
}

// A dagger out of a knight's sword: less of its grip, much less of its blade, and a narrower guard. The fist stays where it is.
function short(geo) {
  const g = geo.clone(), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setXYZ(i, p.getX(i) * 0.72, y < 0 ? y * 0.34 : y < 0.11 ? y * 0.68 : 0.075 + (y - 0.11) * 0.292, p.getZ(i)); }
  p.needsUpdate = true; g.computeBoundingSphere(); return g;
}

// The same sword with a straight guard, as wide at the ends of it as in its middle, and a broader blade.
function straight(geo) {
  const g = geo.clone(), p = g.attributes.position, G = [-0.02, 0.2]; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), a = Math.abs(x), wing = a > 0.035 && y > G[0] && y < G[1]; if (wing) p.setXYZ(i, x * 0.86, y - 2.1 * (a - 0.035) ** 1.0 * 0.28, p.getZ(i)); else if (y > 0.12) p.setX(i, x * 1.12); }
  p.needsUpdate = true; g.computeBoundingSphere(); return g;
}
// The same one for a hand three times as large: a grip as long as an arm, a wide straight guard, and a blade that has stayed narrow.
function tall(geo) {
  const g = geo.clone(), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), a = Math.abs(x), wing = a > 0.035 && y > -0.02 && y < 0.2; p.setXYZ(i, x * (wing ? 2.7 : y > 0.11 ? 1.75 : 2.1), y < 0 ? y * 2.45 : y < 0.11 ? y * 2.4 : 0.264 + (y - 0.11) * 2.31, p.getZ(i) * 2.2); }
  p.needsUpdate = true; g.computeBoundingSphere(); return g;
}
const SHAPED = { dame: short, levee: straight, veille: tall };

// { meshes: {id: geometry}, defs: {id: numbers}, maps: {weapons, tools: textures}, sheet: {id: which one}, material: set by the caller, one or a function of the id }
export async function loadWeapons(base) {
  const defs = {}; for (const k in BLADES) defs[k] = { ...BLADES[k] };
  const out = { meshes: {}, defs, maps: {}, sheet: {}, material: null, get map() { return this.maps.weapons || null; } };
  const j = await json(`${base}weapons.json`); if (j) for (const k in j) defs[k] = { ...defs[k], ...j[k] };
  try {
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
    await Promise.all(['weapons', 'tools', 'arms', 'armoury'].map(async (file) => {
      const g = await new GLTFLoader().loadAsync(`${base}${file}.glb`); g.scene.updateMatrixWorld(true);
      g.scene.traverse((o) => { if (!o.isMesh) return; const n = o.name in defs ? o.name : o.parent?.name; const geo = o.geometry.clone().applyMatrix4(o.matrixWorld); if (n) { out.meshes[n] = stout(geo); out.sheet[n] = file; } out.maps[file] ||= o.material.map; });
    }));
    for (const k in defs) { const { from, whole } = defs[k]; if (from && out.meshes[from]) { out.meshes[k] = whole ? out.meshes[from] : SHAPED[k](out.meshes[from]); out.sheet[k] = out.sheet[from]; } }
  } catch { /* plain blades are drawn instead */ }
  return out;
}
// Whether every one of these pieces is here already.
export const forged = (weapons, names) => names.every((n) => weapons?.[FINE[n] ? 'fine' : 'gear']);
// Iron, clean linen and gold, which only some of them have on (tools/gear.py, src/data/gear.json), or, in `fine`, what was made to be looked at (tools/gear_fine.py, src/data/harness.json): { meshes: {name: geometry}, map }.
export async function loadGear(base, file = 'gear') {
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js'), g = await new GLTFLoader().loadAsync(`${base}${file}.glb`), out = { meshes: {}, map: null }; g.scene.updateMatrixWorld(true);
  g.scene.traverse((o) => { if (!o.isMesh) return; out.meshes[o.name] = o.geometry.clone().applyMatrix4(o.matrixWorld); out.map ||= o.material.map; });
  if (file === 'gear') for (const [k, p] of Object.entries(GEAR.pieces)) if (p.from) out.meshes[k] = recast(out.meshes[p.from], p.by); return out;
}
// The same thing in another size, so that it goes over a boot. by: along x, y and z; x below 0: for his other side.
function recast(g, by) {
  const m = g.clone().scale(...by), x = m.index; if (by[0] > 0) return m;
  for (let i = 0; i < x.count; i += 3) { const a = x.getX(i); x.setX(i, x.getX(i + 1)); x.setX(i + 1, a); } return m;
}
