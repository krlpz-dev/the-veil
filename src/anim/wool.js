import { DataTexture, Mesh, RepeatWrapping, RGBAFormat, SRGBColorSpace, LinearFilter, LinearMipmapLinearFilter } from 'three';
import { Cape } from '../physics/cloth.js';
import { makeRng } from '../core/rng.js';
import { J, SEG } from './skeleton.js';
import { qrot } from './flat.js';
import { smooth } from '../core/mathx.js';
import { twin } from './flesh.js';
import { hangMane } from './mane.js';

// The capes of those who still have one. PHYS makes the wool move; here it is cut, dyed and hung on a body.
const CUT = {
  hero: { cloth: { cols: 7, rows: 12, width: 1.06, length: 1.36, torn: 0.1, seed: 7 }, dye: [146, 157, 156], worn: [84, 78, 68], streaks: 0.24 },      // cut from the same cloth as the hood, down to the ankles; the hem has seen the mud
  cloak: { cloth: { cols: 7, rows: 11, width: 1.0, length: 1.24, back: 0.135, drop: 0.09, torn: 0.22, seed: 11 }, dye: [92, 78, 62], worn: [70, 60, 48], streaks: 0.4, under: 0.12 },      // it comes out from under the short one
  sheet: { cloth: { cols: 7, rows: 12, width: 1.12, length: 1.3, back: 0.135, drop: 0.08, torn: 0.03, seed: 5 }, dye: [150, 150, 156], worn: [112, 110, 110], streaks: 0.16, under: 0.12 },      // what covered a mirror: fine, whole, and it touches the ground
  voile: { cloth: { cols: 7, rows: 13, width: 1.3, length: 1.42, torn: 0.3, seed: 21 }, dye: [190, 190, 200], worn: [120, 118, 118], streaks: 0.5, sheer: 0.72 },      // so thin that one sees his legs through it
  pelt: { cloth: { cols: 7, rows: 10, width: 0.92, length: 0.98, back: 0.15, drop: 0.09, torn: 0.34, seed: 13 }, dye: [128, 116, 104], worn: [84, 72, 62], streaks: 1.1, under: 0.12 },
  plumes: { cloth: { cols: 7, rows: 11, width: 1.08, length: 1.2, back: 0.15, drop: 0.09, torn: 0.42, seed: 17 }, dye: [150, 154, 168], worn: [96, 98, 108], streaks: 0.9, under: 0.12 },
  // Two that are worn on the head, and cover the skull before they fall.
  crepe: { cloth: { cols: 13, rows: 20, width: 2.1, length: 1.62, torn: 0.02, seed: 29, pleats: 0.55, crown: { rows: 5, at: [0, 0.115, 0.0], r: [0.112, 0.15, 0.142], open: 0.95, brow: 0.95, low: 0.12, back: -0.1 } }, dye: [62, 62, 70], worn: [104, 104, 116], streaks: 0.12, sheer: 0.56 },      // black crepe, from the brow to the ground, and one sees through it
  guimpe: { cloth: { cols: 11, rows: 15, width: 1.2, length: 0.86, torn: 0.02, seed: 31, pleats: 0.8, crown: { rows: 5, at: [0, 0.115, -0.01], r: [0.138, 0.182, 0.172], open: 0.95, brow: 0.95, low: 0.1, back: -0.1 } }, dye: [44, 43, 46], worn: [60, 56, 52], streaks: 0.16 },
  noble: { cloth: { cols: 7, rows: 10, width: 1.12, length: 1.3, torn: 0.2, seed: 3 }, dye: [42, 15, 16], worn: [96, 62, 40] },
};
const dyed = new Map();

// Thick weave, darker folds, a hem eaten by mud and thorns.
function wool(id, { dye, worn, streaks = 1 }) {
  if (dyed.has(id)) return dyed.get(id);
  const N = 128, d = new Uint8Array(N * N * 4), rng = makeRng(id.length * 97 + 5), row = new Float32Array(N), col = new Float32Array(N); let a = 0, b = 0;
  for (let i = 0; i < N; i++) { a = a * 0.8 + (rng.next() - 0.5) * 0.5; b = b * 0.86 + (rng.next() - 0.5) * 0.6; row[i] = a; col[i] = b; }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = (y * N + x) * 4, v = y / N, weave = ((x + y) % 4 < 2 ? 1.08 : 0.94) * (y % 2 ? 1.03 : 0.97), hem = Math.max(0, 1 - v / 0.24) ** 1.5, edge = Math.max(0, 1 - Math.min(x, N - 1 - x) / 5) * 0.5; // v = 0: the hem
    const k = weave * (0.95 + (0.5 * row[y] + 0.7 * col[x]) * streaks + (rng.next() - 0.5) * 0.24), w = Math.min(1, (hem * 0.75 + edge) * (0.55 + 0.9 * rng.next()));
    for (let c = 0; c < 3; c++) d[i + c] = Math.max(0, Math.min(255, (dye[c] * (1 - w) + worn[c] * w) * k)); d[i + 3] = 255;
  }
  const t = new DataTexture(d, N, N, RGBAFormat); t.colorSpace = SRGBColorSpace; t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  dyed.set(id, t); return t;
}

// The relief and the grain of the model belong to what it was painted for: wool has none of its own, the folds are in the net.
const plain = {}, flat = (k, ...c) => (plain[k] ||= Object.assign(new DataTexture(new Uint8Array([...c, 255]), 1, 1, RGBAFormat), { needsUpdate: true }));

// A hand kept behind the back lifts the wool instead of going through it. Two more volumes, which only exist while an arm is behind.
const ARMS = [[J.LeftForeArm, J.LeftHand, SEG.foreL, 'L'], [J.RightForeArm, J.RightHand, SEG.foreR, 'R']], T = new Float32Array(3);
function under(cape, body) {
  const trunk = cape.body, C = cape.cap, chest = J.Spine * 3;
  cape.body = function (pos, quat, list) {
    trunk.call(this, pos, quat, list); for (let i = 0; i < 3; i++) C[i * 7 + 6] += 0.02;      // belts and pouches stand out of the trunk
    for (const [e, h, seg, side] of ARMS) {
      if (this.nc >= 12) return; const k = this.nc++ * 7, f = body.asset.fists[side]; qrot(T, 0, quat, h * 4, f.x, f.y, f.z);
      for (let c = 0; c < 3; c++) { C[k + c] = pos[e * 3 + c]; C[k + 3 + c] = pos[h * 3 + c] + T[c]; }
      const x = (C[k] + 2 * C[k + 3]) / 3 - pos[chest], y = (C[k + 1] + 2 * C[k + 4]) / 3 - pos[chest + 1], z = (C[k + 2] + 2 * C[k + 5]) / 3 - pos[chest + 2];
      C[k + 6] = body.missing & (1 << seg) ? 0 : (f.r + 0.015) * smooth((x * this.bx + y * this.by + z * this.bz - 0.02) / 0.09);
    }
    for (const s of [body.sheath, body.other]) {
      if (!s?.at?.swing) continue; if (this.nc >= 12) return; const k = this.nc++ * 7;       // a scabbard at the belt lifts the edge of the cape
      qrot(T, 0, s.q, 0, 0, s.len * 0.45, 0); for (let c = 0; c < 3; c++) C[k + c] = s.p[c] + T[c]; qrot(T, 0, s.q, 0, 0, s.len, 0); for (let c = 0; c < 3; c++) C[k + 3 + c] = s.p[c] + T[c]; C[k + 6] = 0.03;
    }
  };
}

// Heavy wool. It feels a start and a stop up to PULL (m/s2): what is more brutal carries it along. And it never flies faster than WHIP (m/s) round the one who wears it:
// a lunge, a roll or a half turn raise it, they do not throw it over the head.
const PULL = 45, WHIP = 4.5;
function carried(cape) {
  const step = cape.step, k = J.Spine * 3, V = new Float64Array(6); let known = false; // V: place and speed of the shoulders at the last step
  cape.step = function (dt, pos, quat, list, wind) {
    let q = 0, dx = 0, dy = 0, dz = 0; const v = this.v, from = this.cols * this.held * 3, x = (pos[k] - V[0]) / dt, y = (pos[k + 1] - V[1]) / dt, z = (pos[k + 2] - V[2]) / dt, sane = known && x * x + y * y + z * z < 900;
    if (sane) { dx = x - V[3]; dy = y - V[4]; dz = z - V[5]; q = Math.max(0, 1 - (PULL * dt) / (Math.hypot(dx, dy, dz) || 1)); }
    if (q > 0) { dx *= q; dy *= q; dz *= q; for (let i = from; i < v.length; i += 3) { v[i] += dx; v[i + 1] += dy; v[i + 2] += dz; } }
    V[0] = pos[k]; V[1] = pos[k + 1]; V[2] = pos[k + 2]; if (sane) { V[3] = x; V[4] = y; V[5] = z; } else V.fill(0, 3); known = true;
    step.call(this, dt, pos, quat, list, wind);
    for (let i = from; i < v.length; i += 3) { const a = v[i] - V[3], b = v[i + 1] - V[4], c = v[i + 2] - V[5], s = a * a + b * b + c * c; if (s > WHIP * WHIP) { const e = WHIP / Math.sqrt(s); v[i] = V[3] + a * e; v[i + 1] = V[4] + b * e; v[i + 2] = V[5] + c * e; } }
  };
}

// model: any rigid material of the stage (its light is shared, its picture is not). Returns { cape, mesh } or null.
export function hangCape(body, model) {
  if (body.asset.hang === 'mane') return model ? hangMane(body, model) : null;
  const id = body.asset.hang === undefined ? body.asset.id : body.asset.hang, cut = CUT[id]; if (!cut || !model) return null;      // hang: what a dressed man has on his shoulders
  const cape = new Cape({ joints: body.asset.names, ...cut.cloth }), m = twin(model), t = wool(id, cut);
  if (m.uniforms?.map) m.uniforms.map = { value: t }; else m.map = t;
  if (m.uniforms?.uShine) m.uniforms.uShine = { value: 0 };
  if (cut.under && m.uniforms?.uTuck) m.uniforms.uTuck = { value: cut.under };
  if (m.uniforms?.normalMap) m.uniforms.normalMap = { value: flat('normal', 128, 128, 255) };
  if (m.uniforms?.ormMap) m.uniforms.ormMap = { value: flat('orm', 255, 235, 0) };
  under(cape, body); carried(cape); cape.lazy = true; cape.sheer = cut.sheer || 0; const mesh = new Mesh(cape.geometry, m); mesh.matrixAutoUpdate = false; mesh.frustumCulled = false; mesh.name = 'cape';
  return { cape, mesh };
}
