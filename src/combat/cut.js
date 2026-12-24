import { Sphere, Vector3 } from 'three';
import { J, NSEG, SEG, SEG_JOINT, SEG_PARENT, SUBTREE, isLeg } from '../anim/skeleton.js';
import { qirot } from '../anim/flat.js';
import { FlatSkeleton, FrozenSkeleton, pieceGeometry, skinned, twin } from '../anim/flesh.js';
import { clamp } from '../core/mathx.js';
import { phys } from '../physics/phys.js';
import { limbShape } from '../physics/piece.js';

// Taking a body apart. What is cut keeps its shape, its speed and its weight; what is left feels the difference.
export const MASS = { hero: 72, gueux: 66, frais: 64, frais_f: 54, ancien: 34, abomination: 300, noble: 88 };
const WEIGHT = [30, 26, 5.5, 3.2, 1.7, 3.2, 1.7, 8.5, 4.2, 8.5, 4.2, 2]; // kilos of each segment of a 70 kg body
const V = new Float32Array(3), bit = (s) => 1 << s;

// The lower half falls like a body, not like a log.
class Legs {
  constructor(body, gone) { this.pos = body.pos.slice(); this.quat = body.quat.slice(); this.rag = body.limp(~gone & 0xfff); }
  get asleep() { return this.rag.asleep; } get gone() { return this.rag.gone; }
  read() { this.rag.read(this.pos, this.quat); }
  impulse(...a) { this.rag.impulse(...a); }
  remove() { this.rag.remove(); }
}

// Separates a segment and all that hangs from it. seg 1 is the waist: the upper half stays, the legs are the piece.
// dir: which way the blade goes (unit). erased: nothing falls, the piece hangs where it was (the void takes it).
// Returns the loose piece { piece, mesh, seg }, or null when there was nothing left to cut.
export function cut(body, seg, dir, power, erased) {
  const { asset, pos, quat, prevPos } = body, gone = (seg === SEG.torso ? SUBTREE[0] : SUBTREE[seg]) & ~body.missing & 0xfff;
  if (!gone || seg === SEG.pelvis || seg === SEG.extra) return null;
  const dx = dir?.x || 0, dy = dir?.y || 0, dz = dir?.z || 0, head = seg === SEG.head, half = seg === SEG.torso, scale = body.scale;
  if (gone & bit(SEG.foreR) && body.weapon) { if (erased) body.grown = false; body.drop(dx * 1.3, 0.9, dz * 1.3); }           // the void takes the arm, not the iron that was in it

  const joint = SEG_JOINT[half ? 0 : seg], j3 = joint * 3, frame = { pos: pos.slice(j3, j3 + 3), quat: quat.slice(joint * 4, joint * 4 + 4) };
  let piece = null;
  if (erased) piece = { pos: frame.pos, quat: frame.quat, asleep: true, gone: false, impulse() {}, remove() { this.gone = true; } };
  else if (half) piece = new Legs(body, gone);
  else {
    const caps = [], local = (x, y, z) => { qirot(V, 0, frame.quat, 0, x - frame.pos[0], y - frame.pos[1], z - frame.pos[2]); return [V[0], V[1], V[2]]; };
    for (const c of body.capsules) if (gone & bit(c.seg) && !c.board) caps.push({ a: local(c.ax, c.ay, c.az), b: local(c.bx, c.by, c.bz), r: c.r });
    let kg = 0; for (let s = 0; s < NSEG; s++) if (gone & bit(s)) kg += WEIGHT[s];
    // it leaves with the speed it had and a part of what the blade had: meat is heavy, it does not fly
    const k = 0.55 / Math.max(body.dt, 1e-4), cap = (v, m) => clamp(v, -m, m), p = Math.min(power, 2.4), f = head ? 0.9 + 0.55 * p : 0.8 + 0.6 * p, rise = (head ? 0.6 + 0.25 * p : 0.25 + 0.2 * p) * (1 - clamp(-dy) * 0.8);
    const vel = [cap((pos[j3] - prevPos[j3]) * k, 3) + dx * f, cap((pos[j3 + 1] - prevPos[j3 + 1]) * k, 1.2) + cap(dy, 0.7) * f * 0.8 + rise, cap((pos[j3 + 2] - prevPos[j3 + 2]) * k, 3) + dz * f];
    const s = head ? 5 : 3.2, ang = [dz * s + 0.6, (head ? 2.2 : 1.6) * (dx * dz > 0 ? 1 : -1), -dx * s], mat = asset.flesh === 'black' ? 'bone' : 'flesh';
    piece = phys.addPiece({ ...limbShape(caps, { mass: (kg * (asset.kg || MASS[asset.id] || 70)) / 70, mat, what: head ? 'head' : 'limb' }), pos: frame.pos, quat: frame.quat, vel, ang, ref: body.owner || body });
  }

  const l = { piece, mesh: null, bones: null, seg, mask: gone, frame, rest: false };
  if (body.mesh) {
    l.bones = piece instanceof Legs ? new FlatSkeleton(asset, piece.pos, piece.quat) : new FrozenSkeleton(asset, pos, quat, frame, body.bones.gone); const m = body.make ? body.make(asset) : twin(body.material), u = m.uniforms;
    if (u?.uSegOn) for (let i = 0; i < NSEG; i++) u.uSegOn.value[i] = gone & bit(i) ? 1 : 0;
    if (u?.uGore) for (let i = 0; i < NSEG; i++) u.uGore.value[i] = Math.max(body.gore[i], 0.35);
    if (u?.uTint && body.u?.uTint) { if (u.uTint.value?.copy) u.uTint.value.copy(body.u.uTint.value); else u.uTint.value = body.u.uTint.value; }
    if (u?.uBurn && body.u?.uBurn) u.uBurn.value = body.u.uBurn.value;
    if (u?.uVoid && body.dusk) u.uVoid.value = body.dusk;
    l.mesh = skinned(pieceGeometry(asset, gone), m, l.bones, new Sphere(new Vector3().fromArray(frame.pos), 0.7 * scale), 'piece'); body.group.add(l.mesh);
  }
  if ((body.stuck?.length || body.grown) && !erased) body.goes(l);
  body.loose.push(l); body.missing |= gone; body.applyMask();
  const up = half ? SEG.torso : SEG_PARENT[seg]; if (up >= 0) body.gore[up] = clamp(body.gore[up] + 0.45);
  return l;
}

// What the rest of a standing body feels: the stump is thrown the other way, the weight is no longer where it was.
export function shudder(body, seg, dir) {
  const dx = dir?.x || 0, dz = dir?.z || 0, r = body.react, cy = Math.cos(body.yaw), sy = Math.sin(body.yaw), left = seg === SEG.armL || seg === SEG.foreL ? 1 : -1;
  if (seg === SEG.head) { r.kick(J.Spine, dz * 2.5, 0, -dx * 2.5); r.kick(J.LeftArm, sy * 9, 0, cy * 9); r.kick(J.RightArm, -sy * 9, 0, -cy * 9); r.hv[1] -= 0.5; }
  else if (!isLeg(seg) && seg !== SEG.torso) { r.kick(left > 0 ? J.LeftShoulder : J.RightShoulder, sy * -8 * left, -3 * left, cy * -8 * left); r.kick(J.Spine01, sy * 3.2 * left, 2.6 * left, cy * 3.2 * left); r.kick(J.neck, 0, 3 * left, 0); }
  // a lighter shoulder rises, the other one drops
  const w = (s) => (body.missing & bit(s) ? 0 : 1); body.heel = (w(SEG.armL) * 0.65 + w(SEG.foreL) * 0.35 - w(SEG.armR) * 0.65 - w(SEG.foreR) * 0.35) * 0.13;
}

// Where a cut segment used to begin: point and outward direction, for what comes out of it. false when it is still there.
export function stump(body, seg, p, d) {
  if (!(body.missing & bit(seg === SEG.torso ? 0 : seg))) return false;
  const a = SEG_JOINT[seg] * 3, b = (seg === SEG.head ? J.Head : seg === SEG.torso ? J.Hips : SEG_JOINT[seg] + 1) * 3, P = body.pos, c = body.skull; let x = P[b] - P[a], y = P[b + 1] - P[a + 1], z = P[b + 2] - P[a + 2];
  if (seg === SEG.head && c && c.joint !== J.neck && c.joint !== J.Head) { const j = c.joint * 3; body.head(p); x = p.x - P[j]; y = (p.y - P[j + 1]) * 0.3; z = p.z - P[j + 2]; } else p.set(P[a], P[a + 1], P[a + 2]); // some wear it in their ribs
  if (d) { const l = Math.hypot(x, y, z) || 1; d.set(x / l, y / l, z / l); }
  return true;
}
