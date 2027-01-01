import { BoxGeometry, BufferAttribute, BufferGeometry, Matrix4, Skeleton, SkinnedMesh } from 'three';
import { rigidInv, rigidMul } from './flat.js';

const ID = new Matrix4();
const none = (n) => new Array(n).fill(null);

// What hangs from a joint that is not there any more is drawn in, down to nothing, where that joint was. m: the matrix of its bone, at o.
const NONE = 0.02;
function shrink(m, o, x, y, z) { for (let i = 0; i < 12; i++) m[o + i] *= NONE; m[o + 12] = x + (m[o + 12] - x) * NONE; m[o + 13] = y + (m[o + 13] - y) * NONE; m[o + 14] = z + (m[o + 14] - z) * NONE; }

// Bone matrices written straight from flat world transforms: no Object3D per bone, nothing to walk. gone: a joint that is not there any more.
export class FlatSkeleton extends Skeleton {
  constructor(asset, pos, quat, gone = -1) { super(none(asset.order.length), none(asset.order.length).map(() => ID)); this.asset = asset; this.pos = pos; this.quat = quat; this.gone = gone; this.dirty = true; this.also = null; }
  // Called by the renderer, once per picture. `also`: what else has to be ready before this body is drawn.
  update() {
    if (!this.dirty) return; this.dirty = false; if (this.also) this.also();
    const { order, ibm } = this.asset, m = this.boneMatrices, P = this.pos, g = this.gone;
    for (let k = 0; k < order.length; k++) { rigidMul(m, k * 16, P, order[k] * 3, this.quat, order[k] * 4, ibm, k * 16); if (order[k] === g) shrink(m, k * 16, P[g * 3], P[g * 3 + 1], P[g * 3 + 2]); }
    if (this.boneTexture) this.boneTexture.needsUpdate = true;
  }
}

// What was cut off keeps the shape it had at that instant and moves as one rigid thing (pos, quat of its frame).
export class FrozenSkeleton extends Skeleton {
  constructor(asset, pos, quat, frame, gone = -1) {
    const n = asset.order.length; super(none(n), none(n).map(() => ID)); this.n = n; this.frame = frame; this.dirty = true;
    const inv = new Float32Array(16), bone = new Float32Array(16), f = (this.f = new Float32Array(n * 16)); rigidInv(inv, 0, frame.pos, 0, frame.quat, 0);
    for (let k = 0; k < n; k++) {
      rigidMul(bone, 0, pos, asset.order[k] * 3, quat, asset.order[k] * 4, asset.ibm, k * 16); if (asset.order[k] === gone) shrink(bone, 0, pos[gone * 3], pos[gone * 3 + 1], pos[gone * 3 + 2]);
      for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) f[k * 16 + c * 4 + r] = inv[r] * bone[c * 4] + inv[4 + r] * bone[c * 4 + 1] + inv[8 + r] * bone[c * 4 + 2] + inv[12 + r] * bone[c * 4 + 3];
    }
  }
  update() {
    if (!this.dirty) return; this.dirty = false;
    for (let k = 0; k < this.n; k++) rigidMul(this.boneMatrices, k * 16, this.frame.pos, 0, this.frame.quat, 0, this.f, k * 16);
    if (this.boneTexture) this.boneTexture.needsUpdate = true;
  }
}

export function skinned(geometry, material, bones, sphere, name) {
  const m = new SkinnedMesh(geometry, material); m.matrixAutoUpdate = false; m.bind(bones, ID); m.boundingSphere = sphere; m.computeBoundingSphere = () => {}; m.name = name;
  return m;
}

// Only the triangles of some segments, with the same vertices: a severed hand must not cost a whole body.
export function pieceGeometry(asset, mask) {
  const known = asset.pieces.get(mask); if (known) return known;
  const g = asset.geometry, seg = g.attributes._seg, cap = g.attributes._cap, idx = g.index, out = [];
  for (let i = 0; i < idx.count; i += 3) {
    const a = idx.getX(i), s = Math.round(seg.getX(a)), c = cap ? Math.round(cap.getX(a)) : 0;
    if (mask & (1 << s) && !(c > 0 && mask & (1 << (c - 1)))) out.push(a, idx.getX(i + 1), idx.getX(i + 2));
  }
  const o = new BufferGeometry(); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]);
  o.setIndex(new BufferAttribute(g.attributes.position.count > 65535 ? new Uint32Array(out) : new Uint16Array(out), 1));
  asset.pieces.set(mask, o); return o;
}

// The same material for somebody else: light, time and fog stay shared, blood and wounds do not.
const OWN = ['uSegOn', 'uGore', 'uFlash', 'uVoid', 'uTint', 'uBurn', 'uAlpha', 'uBlood', 'uArm', 'uArmTo', 'uArmR'];
export function twin(material) {
  const u = material.uniforms; if (!u) return material.clone();
  material.uniforms = {}; const m = material.clone(); material.uniforms = u; m.uniforms = {};
  for (const k in u) { const v = u[k].value; m.uniforms[k] = OWN.includes(k) ? { value: v?.clone ? v.clone() : v?.slice ? v.slice() : v } : u[k]; }
  if (m.uniforms.uBlood) m.uniforms.uBlood.value = 0;
  return m;
}

const boxes = new Map();
export function plainBlade(d) {
  if (!boxes.has(d)) { const g = new BoxGeometry(0.045, d.length, 0.012); g.translate(0, d.blade[1] - d.length / 2, 0); boxes.set(d, g); }
  return boxes.get(d);
}
