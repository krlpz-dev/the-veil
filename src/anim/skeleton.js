import { qmul, qnorm, qrot, rigidInv } from './flat.js';

// The 24 joints every body shares, parents always before children. All flat arrays of the game use this order.
export const JOINTS = [
  'Hips', 'Spine02', 'Spine01', 'Spine', 'neck', 'Head', 'head_end', 'headfront',
  'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand',
  'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase', 'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase',
];
export const NJ = 24;
export const PARENT = new Int8Array([-1, 0, 1, 2, 3, 4, 5, 5, 3, 8, 9, 10, 3, 12, 13, 14, 0, 16, 17, 18, 0, 20, 21, 22]);
export const J = Object.fromEntries(JOINTS.map((n, i) => [n, i]));
// Same joint on the other side of the body.
export const MIRROR = new Int8Array(JOINTS.map((n) => J[n.startsWith('Left') ? n.replace('Left', 'Right') : n.startsWith('Right') ? n.replace('Right', 'Left') : n]));

// Segments: what a blade can take away.
export const SEG = { pelvis: 0, torso: 1, head: 2, armL: 3, foreL: 4, armR: 5, foreR: 6, thighL: 7, shinL: 8, thighR: 9, shinR: 10, extra: 11 };
export const NSEG = 12;
export const SEG_PARENT = new Int8Array([-1, 0, 1, 1, 3, 1, 5, 0, 7, 0, 9, 0]);
export const SEG_CHILD = new Int8Array([-1, -1, -1, 4, -1, 6, -1, 8, -1, 10, -1, -1]);
export const SEG_JOINT = new Int8Array([J.Hips, J.Spine02, J.neck, J.LeftArm, J.LeftForeArm, J.RightArm, J.RightForeArm, J.LeftUpLeg, J.LeftLeg, J.RightUpLeg, J.RightLeg, J.Hips]);
export const JOINT_SEG = new Int8Array([0, 1, 1, 1, 2, 2, 2, 2, 1, 3, 4, 4, 1, 5, 6, 6, 7, 8, 8, 8, 9, 10, 10, 10]);
export const ALL_SEGS = (1 << NSEG) - 1;
// A segment and everything that hangs from it.
export const SUBTREE = new Uint16Array(NSEG);
for (let s = 0; s < NSEG; s++) for (let k = s; k >= 0; k = SEG_PARENT[k]) SUBTREE[k] |= 1 << s;
SUBTREE[0] = 1 | (1 << 7) | (1 << 8) | (1 << 9) | (1 << 10) | (1 << 11); // the waist: "without the pelvis" means the upper half goes on alone
export const isLimb = (s) => s >= 3 && s <= 10;
export const isArm = (s) => s >= 3 && s <= 6;
export const isLeg = (s) => s >= 7 && s <= 10;

// Joint groups used as layer masks.
const bits = (...n) => n.reduce((m, k) => m | (1 << J[k]), 0);
export const LEGS = bits('LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase', 'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase');
export const LOWER = LEGS | bits('Hips');
export const ARM_L = bits('LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand');
export const ARM_R = bits('RightShoulder', 'RightArm', 'RightForeArm', 'RightHand');
export const HEAD = bits('neck', 'Head', 'head_end', 'headfront');
export const ALL = (1 << NJ) - 1;

// Pose layout: hips position (3) then 24 local quaternions.
export const POSE = 3 + NJ * 4;

// Rest pose of one character: local offsets and rotations, world bind transforms, inverse bind matrices.
export function makeSkeleton(localPos, localQuat) {
  const s = { pos: new Float32Array(localPos), quat: new Float32Array(localQuat), bindPos: new Float32Array(NJ * 3), bindQuat: new Float32Array(NJ * 4), ibm: new Float32Array(NJ * 16), rest: new Float32Array(POSE) };
  for (let i = 0; i < NJ; i++) qnorm(s.quat, i * 4);
  s.rest.set(s.pos.subarray(0, 3), 0); s.rest.set(s.quat, 3);
  fk(s, s.rest, s.bindPos, s.bindQuat);
  for (let i = 0; i < NJ; i++) rigidInv(s.ibm, i * 16, s.bindPos, i * 3, s.bindQuat, i * 4);
  s.leg = dist(s.pos, J.LeftLeg) + dist(s.pos, J.LeftFoot);
  s.hipsY = s.bindPos[1];
  return s;
}
const dist = (p, j) => Math.hypot(p[j * 3], p[j * 3 + 1], p[j * 3 + 2]);

// Local pose to model-space transforms (no root).
export function fk(skel, pose, outPos, outQuat) {
  outPos[0] = pose[0]; outPos[1] = pose[1]; outPos[2] = pose[2];
  outQuat[0] = pose[3]; outQuat[1] = pose[4]; outQuat[2] = pose[5]; outQuat[3] = pose[6];
  const off = skel.pos;
  for (let i = 1; i < NJ; i++) {
    const p = PARENT[i], i3 = i * 3, i4 = i * 4, p3 = p * 3, p4 = p * 4;
    qrot(outPos, i3, outQuat, p4, off[i3], off[i3 + 1], off[i3 + 2]);
    outPos[i3] += outPos[p3]; outPos[i3 + 1] += outPos[p3 + 1]; outPos[i3 + 2] += outPos[p3 + 2];
    qmul(outQuat, i4, outQuat, p4, pose, 3 + i4);
  }
}

// Recomputes joints first..last after one of them was changed by hand (their parents are up to date).
export function fkRange(skel, pose, outPos, outQuat, first, last) {
  const off = skel.pos;
  for (let i = first; i <= last; i++) {
    const p = PARENT[i], i3 = i * 3, i4 = i * 4, p3 = p * 3, p4 = p * 4;
    qrot(outPos, i3, outQuat, p4, off[i3], off[i3 + 1], off[i3 + 2]);
    outPos[i3] += outPos[p3]; outPos[i3 + 1] += outPos[p3 + 1]; outPos[i3 + 2] += outPos[p3 + 2];
    qmul(outQuat, i4, outQuat, p4, pose, 3 + i4);
  }
}
