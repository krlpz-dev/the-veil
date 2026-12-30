import { BufferAttribute, BufferGeometry } from 'three';
import { J, JOINTS, NJ, PARENT, POSE, fk, makeSkeleton } from './skeleton.js';
import { rigidInv, qrot } from './flat.js';
import { ClipSet } from './clips.js';
import { seats } from './seat.js';
import { ARMS } from './arms.js';

// Somebody one has been, and what is left of him. His eyes give back the light, as theirs do.
const EYES = { bone: 'Head', l: [0.0298, 0.1305, 0.1056], r: [-0.0307, 0.1285, 0.1077] };
// asset: him, dressed as he was. far: the void has looked back at him.
export const risen = (asset, far = false) => { const a = Object.create(asset); a.eyes = EYES; return far ? grown(a, 'far') : a; };
// What a body is when something has been done to it. how: 'near' or 'far' for somebody one has been, otherwise one of SHAPES.
// chars: every body there is, for those who do not move like themselves any more.
export const shaped = (asset, how, chars = {}) => (how === 'near' || how === 'far' ? risen(asset, how === 'far') : grown(asset, how, chars[SHAPES[how].moves]));

// Those the void has taken hold of. Each one is still the same person, in the same clothes, and there is too much of him: it has pulled on him from the inside.
// Every bone is longer by its own share, the flesh and the cloth follow, and he goes on moving as he always did: his clips are played by what he has become.
//   size   of all of him. long: each bone along itself. wide: the same across. thin: across, for the bones that have become much longer and are not in `wide`
//   moves  whose movements he has now. What this one never does, he does as he used to
//   fits   his iron was made for him: it is as large as he is
//   flesh  what comes out of him, when it is not what came out of him before
//   kg     what he weighs now, when it is not what he weighed
const both = (o) => Object.fromEntries(Object.entries(o).flatMap(([k, v]) => (/^(Arm|ForeArm|Hand|UpLeg|Leg|Foot|Shoulder)$/.test(k) ? [['Left' + k, v], ['Right' + k, v]] : [[k, v]])));
export const SHAPES = {
  // Somebody one has been.
  far: { size: 1.1, thin: 0.94, long: both({ Spine02: 1.12, Spine01: 1.12, Spine: 1.12, neck: 1.55, Head: 1.04, Arm: 1.4, ForeArm: 1.46, Hand: 1.26, UpLeg: 1.27, Leg: 1.27, Foot: 1.05 }) },
  // A man of the village who would not let go of what he had found. It went in by the hand that held it, and that side has grown more than the other. His head has stayed as it was.
  geant: {
    size: 1.4, thin: 1, kg: 260, moves: 'abomination',
    long: { ...both({ Spine02: 1.08, Spine01: 1.1, Spine: 1.12, neck: 0.8, Head: 0.74, UpLeg: 1.04, Leg: 1.04 }), LeftArm: 1.3, LeftForeArm: 1.38, LeftHand: 1.34, RightArm: 1.1, RightForeArm: 1.12, RightHand: 1.1 },
    wide: { ...both({ Spine02: 1.12, Spine01: 1.2, Spine: 1.24, neck: 1.1, Head: 0.76, UpLeg: 1.12, Leg: 1.1 }), LeftShoulder: 1.3, LeftArm: 1.5, LeftForeArm: 1.62, LeftHand: 1.5, RightArm: 1.12, RightForeArm: 1.1, RightHand: 1.12 },
  },
  // The same thing, to a whole rank of them.
  colosse: {
    size: 2.05, thin: 1, kg: 900, moves: 'abomination',
    long: { ...both({ Spine02: 1.1, Spine01: 1.12, Spine: 1.14, neck: 0.7, Head: 0.5, UpLeg: 1.06, Leg: 1.02 }), LeftArm: 1.2, LeftForeArm: 1.24, LeftHand: 1.1, RightArm: 1.34, RightForeArm: 1.42, RightHand: 1.2 },
    wide: { ...both({ Spine02: 1.16, Spine01: 1.18, Spine: 1.12, neck: 1, Head: 0.52, UpLeg: 1.05, Leg: 0.98 }), RightShoulder: 1.25, RightArm: 1.36, RightForeArm: 1.4, RightHand: 1.2, LeftArm: 1.08, LeftForeArm: 1.02 },
  },
  // The arms have been pulled until the fingers touched the ground.
  longues: {
    size: 1.12, thin: 0.84, kg: 84, moves: 'frais',
    long: both({ Spine02: 1.08, Spine01: 1.12, Spine: 1.14, neck: 1.35, Arm: 1.72, ForeArm: 1.96, Hand: 2.05, UpLeg: 1.24, Leg: 1.24 }),
    wide: both({ Spine02: 0.86, Spine01: 0.88, Spine: 0.94, neck: 0.9, Head: 0.96, Arm: 0.86, ForeArm: 0.8, Hand: 0.92, UpLeg: 0.84, Leg: 0.8 }),
  },
  // All of him has been pulled, the legs as much as the arms, and there was not enough flesh for it.
  decharne: {
    size: 1.42, thin: 0.78, kg: 150, moves: 'abomination', skull: 0.86,
    long: both({ Spine02: 1.02, Spine01: 1.06, Spine: 1.1, neck: 0.9, Head: 0.86, Arm: 1.5, ForeArm: 1.62, Hand: 1.6, UpLeg: 1.42, Leg: 1.46 }),
    wide: both({ Spine02: 0.94, Spine01: 0.86, Spine: 0.84, neck: 0.8, Head: 0.84, Arm: 0.78, ForeArm: 0.7, Hand: 0.84, UpLeg: 0.74, Leg: 0.68 }),
  },
  // Everything has gone into the mouth: the neck, the brow, what he had in the legs.
  gueule: {
    size: 1.16, thin: 1, kg: 130, moves: 'frais',
    long: both({ Spine02: 1, Spine01: 0.98, Spine: 0.96, neck: 0.55, Head: 1.12, Arm: 1.16, ForeArm: 1.18, Hand: 1.16, UpLeg: 0.84, Leg: 0.84 }),
    wide: both({ Spine02: 1.22, Spine01: 1.34, Spine: 1.42, neck: 1.7, Head: 1.28, Shoulder: 1.2, Arm: 1.34, ForeArm: 1.3, Hand: 1.24, UpLeg: 1.28, Leg: 1.24 }),
  },
  // He had a fine armour. It has not come off, and it has not grown with him.
  maudit: {
    size: 1.22, thin: 0.96, kg: 190,
    long: { ...both({ Spine02: 1.06, Spine01: 1.08, Spine: 1.1, neck: 1.3, UpLeg: 1.14, Leg: 1.14 }), LeftArm: 1.16, LeftForeArm: 1.2, LeftHand: 1.16, RightArm: 1.3, RightForeArm: 1.42, RightHand: 1.12 },
    wide: { ...both({ Spine: 1.08, neck: 1.02, Head: 0.98 }), RightShoulder: 1.2, RightArm: 1.34, RightForeArm: 1.3, RightHand: 1.16 },
  },
  // A man of war who died standing guard. Nothing has taken hold of him: he was tall, he was broad, and he is still in his armour.
  chevalier: {
    size: 1.2, thin: 1, kg: 170, moves: 'noble', fits: true, flesh: 'black', skull: 0.55,
    long: both({ Spine02: 1.03, Spine01: 1.03, Spine: 1.02, neck: 0.86, UpLeg: 1.04, Leg: 1.04 }),
    wide: both({ Spine02: 1.14, Spine01: 1.12, Spine: 1.06, neck: 1.05, Shoulder: 1.1, Arm: 1.1, ForeArm: 1.08, Hand: 1.08, UpLeg: 1.06, Leg: 1.04 }),
  },
  // What keeps the scholar. Nobody knows who she was. She is on all fours because there is no room for her anywhere: src/anim/prowl.js.
  gardienne: {
    size: 2.7, thin: 0.8, kg: 900, moves: 'abomination', flesh: 'black', hang: 'mane', fits: true,
    long: both({ Spine02: 1.02, Spine01: 1.06, Spine: 1.1, neck: 1.15, Head: 0.82, Arm: 1.42, ForeArm: 1.56, Hand: 1.5, UpLeg: 1.16, Leg: 1.2 }),
    wide: both({ Spine02: 0.8, Spine01: 0.86, Spine: 0.92, neck: 0.72, Head: 0.78, Shoulder: 0.95, Arm: 0.74, ForeArm: 0.66, Hand: 1.05, UpLeg: 0.8, Leg: 0.66 }),
  },
};
// A woman. She is as tall as the others and walks like them, so that whatever they do, sit on or climb is hers as well: only her shoulders are closer to each other, and what is round the bones is hers (MOULD).
SHAPES.femme = {
  size: 1, thin: 1, same: true, fits: true, mould: true, kg: 58,
  long: both({ Shoulder: 0.75 }), wide: both({ Spine: 0.93, neck: 0.8, Head: 0.93, Shoulder: 0.86, Arm: 0.8, ForeArm: 0.8, Hand: 0.86, UpLeg: 0.96, Leg: 0.88, Foot: 0.9 }),
};
const V = new Float32Array(6), P = new Float32Array(POSE), X = new Float32Array(NJ * 3), R = new Float32Array(NJ * 4), frames = new Map(Object.keys(SHAPES).map((k) => [k, new WeakMap()]));
// What the void has pulled on has the arms it gave him: `long` is counted from the model as it was made, not from what his arms are now (arms.js).
for (const o of Object.values(SHAPES)) { o.along = JOINTS.map((n, j) => (o.size * (o.long[n] || 1)) / (o.same ? 1 : ARMS[j])); o.across = JOINTS.map((n) => o.size * (o.wide?.[n] ?? (o.long[n] > 1.2 ? o.thin : 1))); }

// The same one, stretched: a skin, a skeleton, movements and hit volumes of his own.
export function grown(asset, how, other = null) {
  const f = frame(asset, how, other), g = skin(asset, f.skel, how); return Object.assign(Object.create(asset), f, { geometry: g, pieces: g ? (g.userData.pieces ||= new Map()) : new Map() });
}

// Everything but the skin, made once: whatever he has on, the bones are the same.
function frame(asset, how, other) {
  const { size: SIZE, long: LONG, along, across, kg } = SHAPES[how], made = frames.get(how), known = made.get(asset.clips); if (known) return known; const old = asset.skel;
  const offs = Float32Array.from(old.pos); for (let i = 1; i < NJ; i++) for (let c = 0; c < 3; c++) offs[i * 3 + c] *= along[PARENT[i]];
  const toe = J.LeftToeBase * 3 + 1; offs[0] *= SIZE; offs[2] *= SIZE; let skel = makeSkeleton(offs, old.quat); offs[1] += old.bindPos[toe] * SIZE - skel.bindPos[toe]; skel = makeSkeleton(offs, old.quat);
  const { order } = asset, n = order.length, ibm = new Float32Array(n * 16); for (let k = 0; k < n; k++) rigidInv(ibm, k * 16, skel.bindPos, order[k] * 3, skel.bindQuat, order[k] * 4);
  const own = (j, p) => [p[0] * across[j], p[1] * along[j], p[2] * across[j]], hand = (side) => J[side === 'R' ? 'RightHand' : 'LeftHand'], sides = (f) => ({ R: f('R'), L: f('L') }), leg = LONG.LeftUpLeg * SIZE, top = J.head_end * 3 + 1;
  const out = {
    skel, ibm, height: asset.height * (skel.bindPos[top] / old.bindPos[top]), rest: null, void: true, arms: SHAPES[how].same ? asset.arms : null, shape: how, girth: SHAPES[how].fits ? across : null, ...(SHAPES[how].flesh && { flesh: SHAPES[how].flesh }), ...(kg && { kg }), ...(SHAPES[how].hang && { hang: SHAPES[how].hang }),
    capsules: asset.capsules.map((c) => ({ ...c, a: own(c.joint, c.a), b: own(c.joint, c.b), r: c.r * across[c.joint] })),
    grip: sides((s) => ({ ...asset.grip[s], pos: own(hand(s), asset.grip[s].pos) })), fists: sides((s) => { const f = asset.fists[s], [x, y, z] = own(hand(s), [f.x, f.y, f.z]); return { x, y, z, r: f.r * across[hand(s)] }; }),
    eyes: asset.eyes && { ...asset.eyes, l: own(J[asset.eyes.bone], asset.eyes.l), r: own(J[asset.eyes.bone], asset.eyes.r) },
    stow: asset.stow && Object.fromEntries(Object.entries(asset.stow).map(([id, w]) => [id, { ...w, p: w.p.map((v) => v * SIZE) }])),
  };
  // How much higher than his legs alone would say the hips have to be, for his soles to touch what they touched.
  const sole = (s, k, up, clips = asset.clips) => { clips.get('idle').sample(0, P); P[0] *= k; P[1] = P[1] * k + up; P[2] *= k; fk(s, P, X, R); return Math.min(X[J.LeftToeBase * 3 + 1], X[J.RightToeBase * 3 + 1]); };
  if (SHAPES[how].same) { made.set(asset.clips, Object.assign(out, { clips: asset.clips, height: asset.height, rest: undefined, void: false })); return out; }          // his movements are hers, as they are
  out.clips = new Strides(asset.clips, skel, leg, sole(old, 1, 0) * SIZE - sole(skel, leg, 0));
  if (other) { const s = other.skel, k = skel.bindPos[1] / s.bindPos[1]; out.clips.first = new Strides(other.clips, skel, k, sole(s, 1, 0, other.clips) * k - sole(skel, k, 0, other.clips)); } if (how === 'far') seats(out.clips, Object.assign(Object.create(asset), out)); made.set(asset.clips, out); return out;
}

// The skin: each point goes with its bones, a little or a lot further from where they begin. Once for each set of clothes.
function skin(asset, skel, how) {
  const g = asset.geometry, { order, ibm } = asset, { along, across, skull = 1, mould } = SHAPES[how]; if (!g) return null; const done = (g.userData.long ||= {}); if (done[how]) return done[how];
  const p = g.attributes.position, idx = g.attributes.skinIndex, w = g.attributes.skinWeight, out = new Float32Array(p.count * 3), I = ['getX', 'getY', 'getZ', 'getW'];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i); let a = 0, b = 0, c = 0, all = 0;
    for (const get of I) {
      const s = w[get](i); if (s <= 0) continue; const k = idx[get](i), j = order[k], m = k * 16, f = j === J.Head ? skull : 1; all += s;      // skull: what is left of his own head, where he wears a bare one over it (data/gear.json)
      qrot(V, 0, skel.bindQuat, j * 4, (ibm[m] * x + ibm[m + 4] * y + ibm[m + 8] * z + ibm[m + 12]) * across[j] * f, (ibm[m + 1] * x + ibm[m + 5] * y + ibm[m + 9] * z + ibm[m + 13]) * along[j] * f, (ibm[m + 2] * x + ibm[m + 6] * y + ibm[m + 10] * z + ibm[m + 14]) * across[j] * f);
      a += (V[0] + skel.bindPos[j * 3]) * s; b += (V[1] + skel.bindPos[j * 3 + 1]) * s; c += (V[2] + skel.bindPos[j * 3 + 2]) * s;
    }
    out[i * 3] = a / all; out[i * 3 + 1] = b / all; out[i * 3 + 2] = c / all;
  }
  const nor = mould ? moulds(out, g.attributes.normal, idx, w, order) : null, o = new BufferGeometry(); for (const k in g.attributes) o.setAttribute(k, k === 'position' ? new BufferAttribute(out, 3) : k === 'normal' && nor ? nor : g.attributes[k]); o.setIndex(g.index); o.userData.of = g; return (done[how] = o);
}

// The waist, the hips and the chest, of the flesh and of whatever is over it: every point of the trunk, in the pose she was made in, metres. Gives back how the surface looks now.
const TRUNK = new Set([J.Hips, J.Spine02, J.Spine01, J.Spine, J.LeftShoulder, J.RightShoulder]), THIGH = new Set([J.LeftUpLeg, J.RightUpLeg]), bell = (v, at, w) => Math.exp(-(((v - at) / w) ** 2)), MID = 0.014;
function curve(x, y, z, o) {
  const k = 1 - 0.2 * bell(y, 1.13, 0.1) - 0.06 * bell(y, 1.27, 0.09) + 0.07 * bell(y, 0.93, 0.09), dz = z - MID, front = dz > 0 ? Math.min(1, dz / 0.07) : 0;
  o[0] = x * k; o[1] = y; o[2] = MID + dz * (1 - 0.12 * bell(y, 1.13, 0.09) + (dz < 0 ? 0.1 * bell(y, 0.94, 0.08) : 0)) + 0.034 * front * bell(y, 1.285, 0.062) * (bell(x, 0.078, 0.062) + bell(x, -0.082, 0.062)); return o;
}
function moulds(pos, normal, idx, w, order) {
  const n = pos.length / 3, out = new Int8Array(n * 4), a = [0, 0, 0], b = [0, 0, 0], E = 0.004, G = ['getX', 'getY', 'getZ', 'getW'];
  for (let i = 0; i < n; i++) {
    let on = 0, all = 0; for (const g of G) { const s = w[g](i), j = order[idx[g](i)]; all += s; if (TRUNK.has(j)) on += s; else if (THIGH.has(j)) on += s * Math.min(1, Math.max(0, (pos[i * 3 + 1] - 0.7) / 0.18)); } on /= all || 1;
    const N = [normal.getX(i), normal.getY(i), normal.getZ(i)]; if (on > 0.01) {
      const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2]; curve(x, y, z, a); const d = [a[0] - x, a[1] - y, a[2] - z], M = [];
      for (let c = 0; c < 3; c++) { curve(x + (c === 0) * E, y + (c === 1) * E, z + (c === 2) * E, b); let t = 0; for (let e = 0; e < 3; e++) t += ((b[e] - a[e]) / E - (c === e)) * N[e]; M.push(N[c] - on * t); }
      const l = Math.hypot(...M) || 1; for (let c = 0; c < 3; c++) { N[c] = M[c] / l; pos[i * 3 + c] += d[c] * on; }
    }
    for (let c = 0; c < 3; c++) out[i * 4 + c] = Math.round(Math.max(-1, Math.min(1, N[c])) * 127);
  }
  return new BufferAttribute(out, 4, true);
}

// His own movements, on longer legs: the hips are higher, each step goes further.
class Strides extends ClipSet {
  constructor(of, skel, k, more) { super(skel, { clips: {} }, new ArrayBuffer(0)); this.of = of; this.k = k; this.more = more; this.longer = new Map(); this.first = null; }
  has(name) { return this.map.has(name) || this.of.has(name) || !!this.first?.has(name); }
  get(name, mirror = false) {
    if (this.map.has(name)) return super.get(name, mirror); if (this.first?.has(name)) return this.first.get(name, mirror); const c = this.of.get(name, mirror); let l = this.longer.get(c); if (l) return l;
    const { k, more } = this, m = (a) => a.map((v) => v * k); l = Object.create(c); this.longer.set(c, l);
    return Object.assign(l, { mirrored: null, cross: {}, speed: c.speed * k, travel: c.travel && m(c.travel), ...(c.ahead && { ahead: c.ahead.map(m) }), sample(t, o) { c.sample(t, o); o[0] *= k; o[1] = o[1] * k + more; o[2] *= k; return o; } });
  }
}
