import { BufferAttribute, BufferGeometry } from 'three';
import { J, JOINTS, NJ, PARENT, POSE, fk, makeSkeleton } from './skeleton.js';
import { rigidInv, qrot } from './flat.js';
import { ClipSet } from './clips.js';
import { seats } from './seat.js';
import { ARMS } from './arms.js';
import { burdens } from './burden.js';
import { arms, twins } from './twins.js';
import { grafts } from './graft.js';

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
//   swell  how what is round this bone has come out of itself (swells, below): the height of the lumps, metres, how much of what he was is lost in it (0..1), then how thick it is now, metres from the bone, from where the bone begins to where it ends
//   makes  the movements that only he has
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
  // One arm has gone on growing when the rest had stopped. He is thin everywhere else: it has taken from there what it needed.
  masse: {
    size: 1.14, thin: 1, kg: 120, makes: burdens, rips: 0.84, rot: ['Right', 0.62, 0.36],
    long: { ...both({ Spine02: 1.04, Spine01: 1.06, Spine: 1.08, neck: 1.15, Head: 0.98, UpLeg: 1.02, Leg: 1.02 }), LeftArm: 1.02, LeftForeArm: 1, LeftHand: 0.96, RightShoulder: 1.15, RightArm: 1.5, RightForeArm: 1.72, RightHand: 1.5 },
    wide: { ...both({ Spine02: 0.9, Spine01: 0.94, Spine: 1.04, neck: 0.9, Head: 0.96, UpLeg: 0.94, Leg: 0.9 }), LeftShoulder: 0.9, LeftArm: 0.72, LeftForeArm: 0.68, LeftHand: 0.86, RightShoulder: 1.4, RightArm: 1.5, RightForeArm: 1.6, RightHand: 1.9 },
    swell: { RightShoulder: [0.015, 0.25, 0.1, 0.12], RightArm: [0.035, 0.75, 0.115, 0.125, 0.11], RightForeArm: [0.055, 0.85, 0.11, 0.155, 0.19, 0.19], RightHand: [0.045, 0.6, 0.19, 0.2, 0.15, 0.08] },
  },
  // There were two of them, and there is room for one. The other comes out of his shoulder, where he had an arm, and it is he who asks for help.
  jumeaux: {
    size: 1.12, thin: 1, kg: 150, makes: twins, rips: 0.84, rot: ['Right', 0.35, 0.3],
    long: { ...both({ Spine02: 1.04, Spine01: 1.06, Spine: 1.08, neck: 1, Head: 0.96, UpLeg: 1, Leg: 1 }), LeftShoulder: 0.9, LeftArm: 1, LeftForeArm: 1, LeftHand: 1, RightArm: 1.16, RightForeArm: 1.3, RightHand: 1.3 },
    wide: { ...both({ Spine02: 1.04, Spine01: 1.12, Spine: 1.2, neck: 1.1, Head: 0.96, UpLeg: 1.04, Leg: 1 }), LeftShoulder: 1.3, LeftArm: 2.2, LeftForeArm: 2.2, LeftHand: 1.8, RightShoulder: 1.1, RightArm: 1.1, RightForeArm: 1.15, RightHand: 1.25 },
    swell: { LeftShoulder: [0.05, 0, 0.1, 0.12], Spine: [0.03, 0, 0.1, 0.1] },
    grafts: [{ part: 'bust', on: 'Left', size: 0.9, turn: 0, lift: 0.03 }],
  },
  // Arms that are not his, and his legs have gone into them. One of his own has become so long that he leans on it: he goes on three, bent over it.
  multiple: {                                                    // five arms, and no two of the same size: the long one he walks on, his other one, a huge one over his left shoulder, a child's at his side, and a thin one behind the right
    size: 1.5, thin: 1, kg: 190, makes: arms, rips: 0.84, rot: ['Right', 0.5, 0.3],
    long: { ...both({ Spine02: 1.06, Spine01: 1.12, Spine: 1.16, neck: 0.95, Head: 0.84, UpLeg: 0.55, Leg: 0.52, Foot: 0.84 }), RightShoulder: 1.1, RightArm: 1.68, RightForeArm: 1.95, RightHand: 1.45, LeftArm: 1.05, LeftForeArm: 1.15, LeftHand: 1.05 },
    wide: { ...both({ Spine02: 0.9, Spine01: 1.06, Spine: 1.22, neck: 1.15, Head: 0.84, Shoulder: 1.25, UpLeg: 0.8, Leg: 0.74, Foot: 0.84 }), RightArm: 1.25, RightForeArm: 1.32, RightHand: 1.45, LeftArm: 0.92, LeftForeArm: 0.9, LeftHand: 1 },
    swell: { ...both({ Shoulder: [0.04, 0, 0.1, 0.12], Spine: [0.05, 0, 0.1, 0.1] }), RightArm: [0.03, 0, 0.1, 0.1] },
    grafts: [
      { part: 'arm', on: 'Left', fan: [{ to: [0.4, 0.34, 0.14], palm: [-0.2, 0.9, 0.5], elbow: [0.9, 0.1, -0.6], size: 1.7, by: [-0.07, 0.05, -0.08] }, { to: [0.3, -0.2, -0.16], palm: [0.3, -0.3, -0.8], elbow: [0.7, 0.5, -0.4], size: 0.78, by: [-0.06, -0.12, -0.09] }] },
      { part: 'arm', on: 'Right', fan: [{ to: [0.34, 0.2, -0.24], palm: [0.3, 0.3, -0.8], elbow: [0.7, 0.5, -0.4], size: 1.2, by: [-0.1, -0.06, -0.12] }] },
    ],
  },
  // ---- those who have only begun (data/twisted.js). own: `long` is counted from what they are, they walk and strike as the others do
  bossu: {
    size: 1, thin: 1, own: true, rot: ['Right', 0.3, 0.2], long: both({ neck: 0.8 }), wide: { RightShoulder: 1.25, RightArm: 1.2 },
    swell: { Spine: [0.1, 0, 0.1, 0.1], Spine01: [0.06, 0, 0.1, 0.1], RightShoulder: [0.08, 0.2, 0.12, 0.14], RightArm: [0.03, 0, 0.1, 0.1], neck: [0.03, 0, 0.1, 0.1] },
  },
  cou: { size: 1, thin: 1, own: true, long: both({ neck: 2.5, Head: 1.06 }), wide: both({ neck: 0.72, Head: 0.9 }), swell: { neck: [0.018, 0, 0.1, 0.1] } },
  bras: {
    size: 1, thin: 1, own: true, rot: ['Right', 0.55, 0.22], long: { RightArm: 1.3, RightForeArm: 1.65, RightHand: 1.7 }, wide: { RightArm: 1, RightForeArm: 1.2, RightHand: 1.5 },
    swell: { RightForeArm: [0.03, 0, 0.1, 0.1], RightHand: [0.02, 0, 0.1, 0.1] },
  },
  jambe: {
    size: 1, thin: 1, own: true, long: {}, wide: { LeftUpLeg: 1.25, LeftLeg: 1.5, LeftFoot: 1.35 }, swell: { LeftUpLeg: [0.05, 0.3, 0.11, 0.13, 0.14], LeftLeg: [0.06, 0.6, 0.14, 0.15, 0.12], LeftFoot: [0.03, 0, 0.1, 0.1] },
  },
  crane: { size: 1, thin: 1, own: true, long: { neck: 0.75, Head: 1.4 }, wide: { Head: 1.5, neck: 1.25 }, swell: { Head: [0.016, 0, 0.1, 0.1], neck: [0.03, 0, 0.1, 0.1] } },
  tiers: {
    size: 1, thin: 1, own: true, long: {}, wide: { Spine: 1.08 }, swell: { Spine: [0.03, 0, 0.1, 0.1] },
    grafts: [{ part: 'arm', on: 'Right', fan: [{ to: [0.3, 0.3, 0.14], palm: [-0.2, 0.9, 0.5], elbow: [0.9, 0.1, -0.6], size: 1.05, by: [-0.07, 0.03, -0.1] }] }, { part: 'arm', on: 'Left', fan: [{ to: [0.34, -0.1, -0.26], palm: [0.3, -0.3, -0.8], elbow: [0.7, 0.5, -0.4], size: 0.85, by: [-0.1, -0.12, -0.1] }] }],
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
for (const o of Object.values(SHAPES)) { o.along = JOINTS.map((n, j) => (o.size * (o.long[n] || 1)) / (o.same || o.own ? 1 : ARMS[j])); o.across = JOINTS.map((n) => o.size * (o.wide?.[n] ?? (o.long[n] > 1.2 ? o.thin : 1))); }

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
  const own = (j, p) => [p[0] * across[j], p[1] * along[j], p[2] * across[j]], hand = (side) => J[side === 'R' ? 'RightHand' : 'LeftHand'], sides = (f) => ({ R: f('R'), L: f('L') }), leg = (LONG.LeftUpLeg ?? 1) * SIZE, top = J.head_end * 3 + 1;
  const out = {
    skel, ibm, height: asset.height * (skel.bindPos[top] / old.bindPos[top]), rest: null, void: true, arms: SHAPES[how].same ? asset.arms : null, shape: how, girth: SHAPES[how].fits ? across : null, ...(SHAPES[how].flesh && { flesh: SHAPES[how].flesh }), ...(kg && { kg }), ...(SHAPES[how].rot && { rot: SHAPES[how].rot }), ...(SHAPES[how].hang && { hang: SHAPES[how].hang }),
    capsules: asset.capsules.map((c) => ({ ...c, a: own(c.joint, c.a), b: own(c.joint, c.b), r: c.r * across[c.joint] })),
    grip: sides((s) => ({ ...asset.grip[s], pos: own(hand(s), asset.grip[s].pos) })), fists: sides((s) => { const f = asset.fists[s], [x, y, z] = own(hand(s), [f.x, f.y, f.z]); return { x, y, z, r: f.r * across[hand(s)] }; }),
    eyes: asset.eyes && { ...asset.eyes, l: own(J[asset.eyes.bone], asset.eyes.l), r: own(J[asset.eyes.bone], asset.eyes.r) },
    stow: asset.stow && Object.fromEntries(Object.entries(asset.stow).map(([id, w]) => [id, { ...w, p: w.p.map((v) => v * SIZE) }])),
  };
  // How much higher than his legs alone would say the hips have to be, for his soles to touch what they touched.
  const sole = (s, k, up, clips = asset.clips) => { clips.get('idle').sample(0, P); P[0] *= k; P[1] = P[1] * k + up; P[2] *= k; fk(s, P, X, R); return Math.min(X[J.LeftToeBase * 3 + 1], X[J.RightToeBase * 3 + 1]); };
  if (SHAPES[how].same) { made.set(asset.clips, Object.assign(out, { clips: asset.clips, height: asset.height, rest: undefined, void: false })); return out; }          // his movements are hers, as they are
  out.clips = new Strides(asset.clips, skel, leg, sole(old, 1, 0) * SIZE - sole(skel, leg, 0));
  if (other) { const s = other.skel, k = skel.bindPos[1] / s.bindPos[1]; out.clips.first = new Strides(other.clips, skel, k, sole(s, 1, 0, other.clips) * k - sole(skel, k, 0, other.clips)); } if (how === 'far') seats(out.clips, Object.assign(Object.create(asset), out)); SHAPES[how].makes?.(out.clips, Object.assign(Object.create(asset), out)); made.set(asset.clips, out); return out;
}

// The skin: each point goes with its bones, a little or a lot further from where they begin. Once for each set of clothes.
function skin(asset, skel, how) {
  const g = asset.geometry, { order, ibm } = asset, { along, across, skull = 1, mould, swell, rips } = SHAPES[how]; if (!g) return null; const done = (g.userData.long ||= {}); if (done[how]) return done[how];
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
  const nor = mould ? moulds(out, g.attributes.normal, idx, w, order) : swell ? swells(out, g.attributes.normal, idx, w, order, skel, swell) : null, o = new BufferGeometry(); for (const k in g.attributes) o.setAttribute(k, k === 'position' ? new BufferAttribute(out, 3) : k === 'normal' && nor ? nor : g.attributes[k]); o.setIndex(rips ? torn(g, idx, w, order, rips) : g.index); o.userData.of = g; if (SHAPES[how].grafts) grafts(o, asset, skel, SHAPES[how].grafts); return (done[how] = o);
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

// The long shirt of the flayed (chars/frais), torn off under the hips: his legs are whole beneath it. In the pose it was made in, metres: what is too far from either thigh to be flesh, as high as `rips` and as unevenly as cloth gives way.
const BELOW = new Set([J.Hips, J.LeftUpLeg, J.RightUpLeg, J.LeftLeg, J.RightLeg]);
function torn(g, idx, w, order, high) {
  const p = g.attributes.position, of = g.index.array, out = [], cloth = new Uint8Array(p.count);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), edge = high + 0.05 * Math.sin(19 * x + 2 * z + 1) + 0.035 * Math.sin(47 * x - 23 * z); if (y < 0.52 || y > edge || w.getX(i) <= 0 || !BELOW.has(order[idx.getX(i)])) continue;
    cloth[i] = (y < 0.66 ? 2 : 1) * (Math.hypot((Math.abs(x) - 0.085 - 0.012 * Math.min(1, Math.max(0, (0.95 - y) / 0.45))) / 0.083, z / 0.095) > 1);
  }
  for (let k = 0; k < of.length; k += 3) if (cloth[of[k]] + cloth[of[k + 1]] + cloth[of[k + 2]] < 2) out.push(of[k], of[k + 1], of[k + 2]);
  return out;
}

// Flesh that has not grown evenly. What is round a bone goes away from it, here a little and there a lot, and the cloth goes with it: how far depends on the place and on nothing else, so that nothing opens between two pieces.
const KNOTS = [[15, 7, 3, 0.3], [-6, 17, 10, 1.7], [10, -12, 17, 4.1], [27, 16, -23, 2.6]];
const knot = (x, y, z) => { let v = 0; for (const [a, b, c, p] of KNOTS) v += Math.sin(a * x + b * y + c * z + p); return Math.max(-0.35, v * 0.42); };
function swells(pos, normal, idx, w, order, skel, swell) {
  const n = pos.length / 3, out = new Int8Array(n * 4), G = ['getX', 'getY', 'getZ', 'getW'], amp = JOINTS.map((j) => swell[j] || null), B = skel.bindPos, o = [0, 0, 0], e = [0, 0, 0], on = [], E = 0.005;
  const long = [], axis = JOINTS.map((_, j) => { const c = PARENT.indexOf(j), a = c > 0 ? j : PARENT[j], b = c > 0 ? c : j; if (a < 0) return [0, 1, 0]; const v = [0, 1, 2].map((q) => B[b * 3 + q] - B[a * 3 + q]), l = Math.hypot(...v) || 1; long[j] = c > 0 ? l : l * 0.5; return v.map((q) => q / l); });
  const push = (x, y, z, r) => {
    r[0] = r[1] = r[2] = 0; const k = knot(x, y, z); for (const [j, s] of on) { const a = axis[j], dx = x - B[j * 3], dy = y - B[j * 3 + 1], dz = z - B[j * 3 + 2], t = dx * a[0] + dy * a[1] + dz * a[2], u = dx - a[0] * t, v = dy - a[1] * t, q = dz - a[2] * t, l = Math.max(Math.hypot(u, v, q), 0.02), [high, lost, ...wide] = amp[j], i = Math.min(Math.max(t / long[j], 0), 0.9999) * (wide.length - 1), g = i - (i | 0), m = (s * ((wide[i | 0] + (wide[(i | 0) + 1] - wide[i | 0]) * g * g * (3 - 2 * g) - l) * lost + high * k)) / l; r[0] += u * m; r[1] += v * m; r[2] += q * m; } return r;
  };
  for (let i = 0; i < n; i++) {
    on.length = 0; let all = 0; for (const g of G) { const s = w[g](i), j = order[idx[g](i)]; all += s; if (s > 0 && amp[j]) on.push([j, s]); } for (const q of on) q[1] /= all || 1;
    const N = [normal.getX(i), normal.getY(i), normal.getZ(i)]; if (on.length) {
      const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], M = [0, 0, 0]; push(x, y, z, o);
      for (let c = 0; c < 3; c++) { push(x + (c === 0) * E, y + (c === 1) * E, z + (c === 2) * E, e); M[c] = N[c] - ((e[0] - o[0]) * N[0] + (e[1] - o[1]) * N[1] + (e[2] - o[2]) * N[2]) / E; }
      const l = Math.hypot(...M) || 1; for (let c = 0; c < 3; c++) { N[c] = M[c] / l; pos[i * 3 + c] += o[c]; }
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
