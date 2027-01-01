import { BufferAttribute } from 'three';
import { J, NJ, SEG } from './skeleton.js';
import { rigidMul } from './flat.js';
import { Dummy } from './dummy.js';

// Somebody else has grown into him (SHAPES with `grafts`, grow.js). What is added is cut in the body he is himself made of, posed, and set on a bone he already has: it moves, is struck, falls and comes off as that bone does.
//   { part: 'bust', on: 'Left', size, turn, lift }   a whole man from the waist up, where his left arm was: the waist at the shoulder, the chest along the arm, the head where the wrist is
//   { part: 'arm', on: 'Left' | 'Right', fan: [{ to, palm, elbow, size, by }, ...] }      arms more, round one of his own: where the hand is from the shoulder, where its thumb and the elbow go, how big, and how far from his own shoulder it begins. Written for the left side
const BUST = new Set(['Spine02', 'Spine01', 'Spine', 'neck', 'Head', 'head_end', 'headfront', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand'].map((n) => J[n]));
const G4 = ['getX', 'getY', 'getZ', 'getW'], soft = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
const at = (pos, j) => [pos[j * 3], pos[j * 3 + 1], pos[j * 3 + 2]], D = Math.PI / 180;

// The same skin, as it is when its bones are held so.
function posed(asset, d) {
  const g = asset.geometry, { order, ibm } = asset, p = g.attributes.position, m = g.attributes.normal, idx = g.attributes.skinIndex, w = g.attributes.skinWeight, n = p.count, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), main = new Uint8Array(n), M = new Float32Array(order.length * 16);
  for (let k = 0; k < order.length; k++) rigidMul(M, k * 16, d.pos, order[k] * 3, d.quat, order[k] * 4, ibm, k * 16);
  for (let i = 0; i < n; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = m.getX(i), b = m.getY(i), c = m.getZ(i); let best = 0, all = 0;
    for (const get of G4) { const s = w[get](i); if (s <= 0) continue; const k = idx[get](i), o = k * 16; all += s; if (s > best) { best = s; main[i] = order[k]; } for (let r = 0; r < 3; r++) { pos[i * 3 + r] += s * (M[o + r] * x + M[o + 4 + r] * y + M[o + 8 + r] * z + M[o + 12 + r]); nor[i * 3 + r] += s * (M[o + r] * a + M[o + 4 + r] * b + M[o + 8 + r] * c); } }
    for (let r = 0; r < 3; r++) pos[i * 3 + r] /= all || 1;
  }
  return { pos, nor, main };
}

// A man who asks. His arms are already stretched out to you, and his head is up.
function begs(asset) {
  const d = new Dummy(asset), s = d.s; d.from(asset.clips.get('idle'), 0); d.back(6, 0, 0).turn('neck', -8, 0, 0).turn('Head', -6, 0, 6); const y = d.pos[J.LeftArm * 3 + 1] / s;
  d.hold('L', [0.17, y - 0.02, 0.5], [0.2, 0.9, 0.4], [0.7, -0.7, 0.1]); d.hold('R', [-0.3, y - 0.2, 0.36], [-0.3, 0.8, 0.5], [-0.8, -0.6, 0.1]); return d;
}

// `o` is his own skin once it has been pulled on (grow.js). Gives back nothing: it is added to it.
export function grafts(o, asset, skel, list) {
  const g = asset.geometry, A = o.attributes, seg = g.attributes._seg, cap = g.attributes._cap, src = g.index.array, bone = (n) => asset.order.indexOf(J[n]), add = { position: [], normal: [], uv: [], skinIndex: [], skinWeight: [], _seg: [], _cap: [] }; let index = [...o.index.array], n = A.position.count;
  const point = (i, p, m, ids, ws, s) => { add.position.push(...p); add.normal.push(...unit(m), 0); add.uv.push(A.uv.getX(i), A.uv.getY(i)); add.skinIndex.push(...ids); add.skinWeight.push(...ws); add._seg.push(s); add._cap.push(0); return n++; };
  for (const q of list) {
    const B = skel.bindPos, [arm, fore, hand] = ['Arm', 'ForeArm', 'Hand'].map((k) => q.on + k), a = at(B, J[arm]), b = at(B, J[fore]), c = at(B, J[hand]), L1 = Math.hypot(...sub(b, a)), L2 = Math.hypot(...sub(c, b)), I = [arm, fore, hand].map(bone), side = q.on === 'Left' ? SEG.armL : SEG.armR;
    if (q.part === 'bust') {
      index = index.filter((_, k) => { const s = Math.round(seg.getX(o.index.array[k - (k % 3)])); return s !== side && s !== side + 1; });
      const d = begs(asset), { pos, nor, main } = posed(asset, d), waist = at(d.pos, J.Spine02), up = unit(sub(at(d.pos, J.neck), waist)), front = unit(sub([0, 0, 1], up.map((v) => v * up[2]))), left = cross(up, front);
      const y = unit(sub(b, a)), t = q.turn * D, z0 = unit(sub([0, 0, 1], y.map((v) => v * y[2]))), x0 = cross(y, z0), z = z0.map((v, i) => v * Math.cos(t) + x0[i] * Math.sin(t)), x = cross(y, z), made = new Map();
      const put = (i) => {
        if (made.has(i)) return made.get(i); const r = sub([pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], waist), m = [nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]]; let u = [dot(r, left), dot(r, up), dot(r, front)]; const v = [dot(m, left), dot(m, up), dot(m, front)];
        if (!BUST.has(main[i]) || u[1] < -0.02 && Math.abs(u[0]) < 0.24) u = [u[0] * 0.35, -0.14, u[2] * 0.35];                   // below the waist there is nothing: it closes, inside him
        const h = u[1] * q.size + q.lift, p = [0, 1, 2].map((k) => a[k] + (x[k] * u[0] + z[k] * u[2]) * q.size + y[k] * h), w1 = soft(L1 - 0.1, L1 + 0.1, h), w2 = soft(L1 + L2 - 0.08, L1 + L2 + 0.06, h);
        const k = point(i, p, [0, 1, 2].map((e) => x[e] * v[0] + y[e] * v[1] + z[e] * v[2]), [...I, 0], [1 - w1, w1 * (1 - w2), w1 * w2, 0], side); made.set(i, k); return k;
      };
      for (let k = 0; k < src.length; k += 3) { const T = [src[k], src[k + 1], src[k + 2]]; if (Math.round(cap?.getX(T[0]) || 0) || !T.some((i) => BUST.has(main[i]))) continue; index.push(...T.map(put)); }
    } else {
      const d = new Dummy(asset), m = q.on === 'Left' ? 1 : -1;
      for (const { to, palm, elbow, size, by } of q.fan) {
        d.p.set([0, 0, 0], 0); for (let j = 0; j < NJ; j++) for (let e = 0; e < 4; e++) d.p[3 + j * 4 + e] = asset.skel.quat[j * 4 + e]; d.fk(); const o = at(d.pos, J[arm]), f = (v) => [v[0] * m, v[1], v[2]];
        d.hold(m > 0 ? 'L' : 'R', f(to).map((v, i) => (o[i] + v) / d.s), f(palm), f(elbow)); const { pos, nor, main } = posed(asset, d), from = at(d.pos, J[arm]), V = new Float32Array(3), [dx, dy, dz] = by;
        const own = new Set([J[arm], J[fore], J[hand]]), made = new Map(), far = L1 + L2;
        const put = (i) => {
          if (made.has(i)) return made.get(i); let r = sub([pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], from); if (!own.has(main[i])) r = r.map((v) => v * 0.4); V.set(r.map((v) => v * size));
          const p = [a[0] + V[0] + dx * m, a[1] + V[1] + dy, a[2] + V[2] + dz], k1 = 0.45 * soft(0.45 * far, far, Math.hypot(...V));
          const k = point(i, p, [nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]], [I[0], I[1], 0, 0], [1 - k1, k1, 0, 0], side); made.set(i, k); return k;
        };
        for (let k = 0; k < src.length; k += 3) { const T = [src[k], src[k + 1], src[k + 2]]; if (Math.round(cap?.getX(T[0]) || 0) || !T.some((i) => own.has(main[i]))) continue; index.push(...T.map(put)); }
      }
    }
  }
  // the same kinds of numbers as his own
  for (const k in A) {
    const of = A[k], size = of.itemSize, have = of.count * size, out = new of.array.constructor(n * size), max = of.normalized ? { Int8Array: 127, Uint8Array: 255, Int16Array: 32767, Uint16Array: 65535 }[of.array.constructor.name] : 1, more = add[k], wide = k === 'normal' ? 4 : k === 'skinIndex' || k === 'skinWeight' ? 4 : size;
    for (let i = 0; i < of.count; i++) for (let c = 0; c < size; c++) out[i * size + c] = Math.round(of[G4[c]](i) * max * (of.normalized ? 1 : 1e6)) / (of.normalized ? 1 : 1e6);
    if (more) for (let i = 0; i < n - of.count; i++) for (let c = 0; c < size; c++) out[have + i * size + c] = of.normalized ? Math.round(more[i * wide + c] * max) : more[i * wide + c];
    o.setAttribute(k, new BufferAttribute(out, size, of.normalized));
  }
  o.setIndex(index);
}
