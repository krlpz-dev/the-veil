import { BufferAttribute, BufferGeometry } from 'three';
import { J, JOINTS, NJ, PARENT, POSE, fk, makeSkeleton } from './skeleton.js';
import { rigidInv, qrot } from './flat.js';
import { ClipSet } from './clips.js';
import { seats } from './seat.js';

// Somebody one has been, and what is left of him. His eyes give back the light, as theirs do.
const EYES = { bone: 'Head', l: [0.0298, 0.1305, 0.1056], r: [-0.0307, 0.1285, 0.1077] };
// asset: him, dressed as he was. far: the void has looked back at him.
export const risen = (asset, far = false) => { const a = Object.create(asset); a.eyes = EYES; return far ? grown(a) : a; };

// Those the void has looked back at. It is still the same man, in the same clothes, and there is too much of him: it has pulled on him from the inside.
// Every bone is longer by its own share, the flesh and the cloth follow, and he goes on moving as he always did: his clips are played by what he has become.
const SIZE = 1.1, THIN = 0.94;                                                 // of all of him; of his limbs across, against what they became along
const LONG = {
  Spine02: 1.12, Spine01: 1.12, Spine: 1.12, neck: 1.55, Head: 1.04,
  LeftArm: 1.4, LeftForeArm: 1.46, LeftHand: 1.26, RightArm: 1.4, RightForeArm: 1.46, RightHand: 1.26,
  LeftUpLeg: 1.27, LeftLeg: 1.27, RightUpLeg: 1.27, RightLeg: 1.27, LeftFoot: 1.05, RightFoot: 1.05,
};
const along = JOINTS.map((n) => SIZE * (LONG[n] || 1)), across = JOINTS.map((n) => SIZE * (LONG[n] > 1.2 ? THIN : 1));
const V = new Float32Array(6), P = new Float32Array(POSE), X = new Float32Array(NJ * 3), R = new Float32Array(NJ * 4), frames = new WeakMap();

// The same man, stretched: a skin, a skeleton, movements and hit volumes of his own.
export function grown(asset) {
  const f = frame(asset), g = skin(asset, f.skel); return Object.assign(Object.create(asset), f, { geometry: g, pieces: g ? (g.userData.pieces ||= new Map()) : new Map() });
}

// Everything but the skin, made once: whatever he has on, the bones are the same.
function frame(asset) {
  const old = asset.skel, known = frames.get(old); if (known) return known;
  const offs = Float32Array.from(old.pos); for (let i = 1; i < NJ; i++) for (let c = 0; c < 3; c++) offs[i * 3 + c] *= along[PARENT[i]];
  const toe = J.LeftToeBase * 3 + 1; offs[0] *= SIZE; offs[2] *= SIZE; let skel = makeSkeleton(offs, old.quat); offs[1] += old.bindPos[toe] * SIZE - skel.bindPos[toe]; skel = makeSkeleton(offs, old.quat);
  const { order } = asset, n = order.length, ibm = new Float32Array(n * 16); for (let k = 0; k < n; k++) rigidInv(ibm, k * 16, skel.bindPos, order[k] * 3, skel.bindQuat, order[k] * 4);
  const own = (j, p) => [p[0] * across[j], p[1] * along[j], p[2] * across[j]], hand = (side) => J[side === 'R' ? 'RightHand' : 'LeftHand'], both = (f) => ({ R: f('R'), L: f('L') }), leg = LONG.LeftUpLeg * SIZE, top = J.head_end * 3 + 1;
  const out = {
    skel, ibm, height: asset.height * (skel.bindPos[top] / old.bindPos[top]), rest: null, void: true,
    capsules: asset.capsules.map((c) => ({ ...c, a: own(c.joint, c.a), b: own(c.joint, c.b), r: c.r * across[c.joint] })),
    grip: both((s) => ({ ...asset.grip[s], pos: own(hand(s), asset.grip[s].pos) })), fists: both((s) => { const f = asset.fists[s], [x, y, z] = own(hand(s), [f.x, f.y, f.z]); return { x, y, z, r: f.r * across[hand(s)] }; }),
    eyes: asset.eyes && { ...asset.eyes, l: own(J[asset.eyes.bone], asset.eyes.l), r: own(J[asset.eyes.bone], asset.eyes.r) },
    stow: asset.stow && Object.fromEntries(Object.entries(asset.stow).map(([id, w]) => [id, { ...w, p: w.p.map((v) => v * SIZE) }])),
  };
  // How much higher than his legs alone would say the hips have to be, for his soles to touch what they touched.
  const sole = (s, k, up) => { asset.clips.get('idle').sample(0, P); P[0] *= k; P[1] = P[1] * k + up; P[2] *= k; fk(s, P, X, R); return Math.min(X[J.LeftToeBase * 3 + 1], X[J.RightToeBase * 3 + 1]); };
  out.clips = new Strides(asset.clips, skel, leg, sole(old, 1, 0) * SIZE - sole(skel, leg, 0)); seats(out.clips, Object.assign(Object.create(asset), out)); frames.set(old, out); return out;
}

// The skin: each point goes with its bones, a little or a lot further from where they begin. Once for each set of clothes.
function skin(asset, skel) {
  const g = asset.geometry, { order, ibm } = asset; if (!g) return null; if (g.userData.long) return g.userData.long;
  const p = g.attributes.position, idx = g.attributes.skinIndex, w = g.attributes.skinWeight, out = new Float32Array(p.count * 3), I = ['getX', 'getY', 'getZ', 'getW'];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i); let a = 0, b = 0, c = 0, all = 0;
    for (const get of I) {
      const s = w[get](i); if (s <= 0) continue; const k = idx[get](i), j = order[k], m = k * 16; all += s;
      qrot(V, 0, skel.bindQuat, j * 4, (ibm[m] * x + ibm[m + 4] * y + ibm[m + 8] * z + ibm[m + 12]) * across[j], (ibm[m + 1] * x + ibm[m + 5] * y + ibm[m + 9] * z + ibm[m + 13]) * along[j], (ibm[m + 2] * x + ibm[m + 6] * y + ibm[m + 10] * z + ibm[m + 14]) * across[j]);
      a += (V[0] + skel.bindPos[j * 3]) * s; b += (V[1] + skel.bindPos[j * 3 + 1]) * s; c += (V[2] + skel.bindPos[j * 3 + 2]) * s;
    }
    out[i * 3] = a / all; out[i * 3 + 1] = b / all; out[i * 3 + 2] = c / all;
  }
  const o = new BufferGeometry(); for (const k in g.attributes) o.setAttribute(k, k === 'position' ? new BufferAttribute(out, 3) : g.attributes[k]); o.setIndex(g.index); o.userData.of = g; return (g.userData.long = o);
}

// His own movements, on longer legs: the hips are higher, each step goes further.
class Strides extends ClipSet {
  constructor(of, skel, k, more) { super(skel, { clips: {} }, new ArrayBuffer(0)); this.of = of; this.k = k; this.more = more; this.longer = new Map(); }
  has(name) { return this.map.has(name) || this.of.has(name); }
  get(name, mirror = false) {
    if (this.map.has(name)) return super.get(name, mirror); const c = this.of.get(name, mirror); let l = this.longer.get(c); if (l) return l;
    const { k, more } = this, m = (a) => a.map((v) => v * k); l = Object.create(c); this.longer.set(c, l);
    return Object.assign(l, { mirrored: null, cross: {}, speed: c.speed * k, travel: c.travel && m(c.travel), ...(c.ahead && { ahead: c.ahead.map(m) }), sample(t, o) { c.sample(t, o); o[0] *= k; o[1] = o[1] * k + more; o[2] *= k; return o; } });
  }
}
