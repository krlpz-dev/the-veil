import { BufferAttribute, BufferGeometry, DataTexture, LinearFilter, Mesh, RGBAFormat, SRGBColorSpace } from 'three';
import { J } from './skeleton.js';
import { qarc, qimul, qirot, qmul, qnlerp, qnorm, qrot } from './flat.js';
import { frame } from './limb.js';
import { clamp, lerp, smooth } from '../core/mathx.js';
import { makeRng } from '../core/rng.js';
import { twin } from './flesh.js';

// Where a weapon sleeps: a place on the body, leather round a blade, a loop round a haft. The hand brings it there and fetches it along its own line.
// Until the clip says the point has found the mouth, the weapon belongs to the hand; from there it belongs to the leather, and slides.
// tell('in' | 'home' | 'out'): what can be heard.
const P = new Float32Array(9), Q = new Float32Array(12), JOIN = 0.07, SNAP = 0.1, SWING = 95, HOLD = 6.5, FAR = 0.13;
// A tool nobody made leather for sleeps where something like it does, and is put there with the same gesture. case: the leather was made for more than what is left of it.
const LIKE = { serpe: ['dague', { loop: 0.1 }], gourdin: ['hache', { loop: 0.2, out: 0.26 }], troncon: ['epee', { case: [0.09, 0.86] }], fourche: ['lance'], beche: ['lance', { loop: 0.1, tie: [-0.62, 0.4] }], faux: ['lance', { loop: 0.1, tie: [-0.64, 0.5] }],
  epee_rouillee: ['epee', { case: [0.09, 0.86] }], hachette: ['hache', { loop: 0.2, out: 0.26 }],
  courte: ['epee'], espadon: ['or'], fauchon: ['epee'], estoc: ['epee'], obsidienne: ['epee'], masse: ['hache', { loop: 0.2, out: 0.26 }], marteau: ['hache'], pic: ['hache', { loop: 0.2, out: 0.26 }], barbue: ['hache'], couperet: ['hache'],
  epieu: ['lance'], hallebarde: ['lance', { loop: 0.1, tie: [-0.62, 0.4] }], vouge: ['lance', { loop: 0.1, tie: [-0.62, 0.4] }], aiguillon: ['lance'], stylet: ['dague'], coutelas: ['dague'], echarde: ['dague'], dame: ['dague'], levee: ['epee'],
  longue: ['epee'], serment: ['epee'], flamberge: ['or', { loop: 0.2 }], bourreau: ['epee'], bardiche: ['hache', { loop: 0.2 }], etoile: ['hache', { loop: 0.2 }], crochue: ['hache', { loop: 0.12 }], pertuisane: ['lance'], givre: ['or', { loop: 0.16 }],
  pieu: ['lance'], gaffe: ['lance'], baton: ['lance'], procession: ['lance'], cavaliere: ['lance'], noyes: ['lance'], corbin: ['lance'], guisarme: ['lance', { loop: 0.1, tie: [-0.62, 0.4] }], couteau: ['dague'], misericorde: ['dague'], gauche: ['dague'], ivoire: ['dague'], guivre: ['dague'], tranchoir: ['dague', { loop: 0.1 }], tombes: ['dague', { loop: 0.1 }],
  massue: ['hache', { loop: 0.2, out: 0.26 }], maillet: ['hache', { loop: 0.2, out: 0.26 }], danoise: ['hache', { loop: 0.2 }], gravee: ['hache', { loop: 0.2, out: 0.26 }], mailloche: ['hache', { loop: 0.2 }], hiver: ['hache'], fondeur: ['hache', { loop: 0.2 }],
  scie: ['hache', { loop: 0.12 }], capitaine: ['epee'], chasse: ['epee'],
  tisonnier: ['epee'], batarde: ['epee'], messer: ['epee'], lansquenet: ['epee'], rapiere: ['epee', { out: 0.6 }], fournaises: ['epee'], veuve: ['epee'], siege: ['or', { loop: 0.2 }],
  supplice: ['hache', { loop: 0.2 }], masse_apprenti: ['hache', { loop: 0.2 }], inachevee: ['epee'], besogne: ['epee'], patience: ['epee'], dette: ['epee'], depart: ['epee'], langue: ['or', { loop: 0.2 }], relevee: ['epee'], silence: ['dague'], sans_repos: ['epee'], mere: ['or', { loop: 0.2 }], verglas: ['epee'], juge: ['epee'], heure: ['epee'], alene: ['epee'], fendu: ['dague', { loop: 0.1 }] };
export const likeOf = (id) => LIKE[id]?.[0] || id;
const stowOf = (asset, id) => { const s = asset.stow?.[likeOf(id)] || null; return s && LIKE[id] ? { ...s, ...LIKE[id][1] } : s; };
const ease = (u) => { u = clamp(u); return u * u * u * (u * (6 * u - 15) + 10); };

export class Sheath {
  constructor(body) {
    this.b = body; this.at = null; this.mesh = null; this.tell = null;
    this.state = 'hand';                  // hand, in (being put away), home, out (being fetched), snap (torn out by a blow)
    this.k = 0; this.slide = 0;           // 1: the weapon belongs to its place; metres it stands out of it
    this.t = 0; this.k0 = 0; this.s0 = 0; this.c = 0; this.name = ''; this.haste = SNAP;
    this.p = new Float32Array(3); this.q = new Float32Array(4); this.tip = new Float32Array(9); this.swung = false; this.len = 0.8; this.ends = new Float32Array(6);   // tip: where it is, its speed, where it should be
  }
  get away() { return this.k > 0.5; }     // the hands are free
  get awake() { return this.state === 'hand' || this.state === 'out' || this.state === 'snap'; }

  // Another weapon: its leather comes with it.
  fit(id, d = this.b.def, at = id ? stowOf(this.b.asset, id) : null) {
    this.strip(); const b = this.b; this.at = (id && at) || null; this.state = 'hand'; this.k = this.slide = 0; this.swung = false; if (!this.at || !d) { this.at = null; return; }
    this.len = (at.case || d.blade)[1];
    const m = b.weapons?.material, model = b.material && m ? (typeof m === 'function' ? m(id) : m) : null; if (!model) return;
    const own = twin(model); if (own.uniforms?.map) { own.uniforms.map = { value: hide() }; own.uniforms.normalMap = { value: flat(128, 128, 255) }; own.uniforms.ormMap = { value: flat(255, 190, 0) }; }
    this.mesh = new Mesh(leather(id, d, this.at), own); this.mesh.matrixAutoUpdate = false; this.mesh.frustumCulled = false; this.mesh.name = 'sheath'; b.group.add(this.mesh);
  }
  strip() { if (this.mesh) { this.b.group.remove(this.mesh); this.mesh.material.dispose(); this.mesh = null; } }

  // ---- what is asked
  begin(state, name) { this.state = state; this.name = name; this.c = 0; }
  sleep() { if (this.at) { this.state = 'home'; this.k = 1; this.slide = 0; } }
  // No time for a gesture: the weapon goes straight to the hand that is already rising, in `time` seconds.
  snap(time = SNAP) { if (this.state === 'hand' || this.state === 'snap') return; if (this.k < 0.02) { this.state = 'hand'; this.k = this.slide = 0; return; } if (this.k > 0.5) this.tell?.('out', time); this.haste = time; this.state = 'snap'; this.t = 0; this.k0 = this.k; this.s0 = this.slide; }

  step(dt) {
    const w = this.at; if (!w || this.state === 'hand') return; const act = this.b.anim.act, on = act && act.name === this.name, m = on ? act.clip.def.marks : null;
    if (this.state === 'in') {
      if (!on) { if (this.k > 0.5 && this.slide < w.out * 0.5 && !act) this.sleep(); else this.snap(); return; }        // disturbed: whatever is nearer, and the hand if it is for a blow
      const c = act.c, was = this.c; this.c = c; this.k = smooth((c - m.in) / JOIN); this.slide = w.out * (1 - ease((c - m.in) / (m.home - m.in))); if (was < m.in && c >= m.in) this.tell?.('in', m.home - m.in); if (c >= m.home) { this.sleep(); this.tell?.('home', 0); }
    } else if (this.state === 'out') {
      if (!on) { this.snap(); return; }
      const c = act.c, was = this.c; this.c = c; this.k = 1 - smooth((c - m.free + JOIN * 0.5) / JOIN); this.slide = w.out * ease((c - m.grab) / (m.free - m.grab)); if (was < m.grab && c >= m.grab) this.tell?.('out', m.free - m.grab); if (this.k <= 0) { this.state = 'hand'; this.slide = 0; }
    } else if (this.state === 'snap') { this.t += dt; const u = this.t / this.haste; this.k = this.k0 * (1 - smooth(u)); this.slide = lerp(this.s0, w.out * 0.8, clamp(u * 1.6)); if (u >= 1) { this.state = 'hand'; this.k = this.slide = 0; } }
  }

  // Where the leather is now. It hangs from the belt: it lags behind a start, a stop, a turn.
  follow(dt) {
    const w = this.at; if (!w) return; const { pos, quat } = this.b, j = J[w.on], { p, q, tip: T } = this;
    qrot(p, 0, quat, j * 4, w.p[0], w.p[1], w.p[2]); p[0] += pos[j * 3]; p[1] += pos[j * 3 + 1]; p[2] += pos[j * 3 + 2]; qmul(q, 0, quat, j * 4, w.q, 0);
    if (!w.swing || dt <= 0) return;
    qrot(P, 0, q, 0, 0, this.len, 0); const x = p[0] + P[0], y = p[1] + P[1], z = p[2] + P[2];
    if (!this.swung) { this.swung = true; T.set([x, y, z, 0, 0, 0, x, y, z]); return; }
    const vx = (x - T[6]) / dt, vy = (y - T[7]) / dt, vz = (z - T[8]) / dt; T[6] = x; T[7] = y; T[8] = z; if (vx * vx + vy * vy + vz * vz > 400) { T.set([x, y, z, 0, 0, 0], 0); return; }
    T[3] += ((x - T[0]) * SWING + (vx - T[3]) * HOLD) * dt; T[4] += ((y - T[1]) * SWING + (vy - T[4]) * HOLD) * dt; T[5] += ((z - T[2]) * SWING + (vz - T[5]) * HOLD) * dt; T[0] += T[3] * dt; T[1] += T[4] * dt; T[2] += T[5] * dt;
    let dx = T[0] - x, dy = T[1] - y, dz = T[2] - z; const d = Math.hypot(dx, dy, dz), far = FAR * this.len / 0.9; if (d > far) { const s = far / d; dx *= s; dy *= s; dz *= s; T[0] = x + dx; T[1] = y + dy; T[2] = z + dz; T[3] = vx; T[4] = vy; T[5] = vz; }
    const a = Math.hypot(P[0], P[1], P[2]), X = P[0] + dx, Y = P[1] + dy, Z = P[2] + dz, l = Math.hypot(X, Y, Z); qarc(Q, 0, P[0] / a, P[1] / a, P[2] / a, X / l, Y / l, Z / l); qmul(Q, 4, Q, 0, q, 0); for (let i = 0; i < 4; i++) q[i] = Q[4 + i]; qnorm(q, 0);
  }

  // Worn on the back, over the cape: the two ends of the leather. Null for what hangs from the belt.
  strap() {
    const w = this.at; if (!w || w.swing) return null; const o = this.ends, { p, q } = this, [a, b] = w.tie || [w.loop ? -0.12 : 0.06, this.len];
    qrot(o, 0, q, 0, 0, a, 0); qrot(o, 3, q, 0, 0, b, 0); for (let i = 0; i < 6; i++) o[i] += p[i % 3]; return o;
  }

  // o, r: where the hand holds the weapon. Moved to where it really is.
  place(o, oi, r, ri) {
    const k = this.k; if (this.mesh && this.at?.loop) this.mesh.visible = k > 0.02;      // an empty loop is lost in the folds
    if (k <= 0) return; const { p, q } = this; qrot(P, 0, q, 0, 0, -this.slide, 0);
    for (let i = 0; i < 3; i++) o[oi + i] = lerp(o[oi + i], p[i] + P[i], k); qnlerp(r, ri, r, ri, q, 0, k); qnorm(r, ri);
  }
}

// ---------- two weapons on one body
// Where the second one sleeps when the first has taken its place: the other hip, the other shoulder. A spear crosses the back, iron up.
// Measured like the places of tools/anims_carry.py, on somebody of 1.8 m who stands straight: x to his left, y up, z in front; way: where the point looks, flat: where its flat side does.
const BESIDE = {
  epee: { on: 'Spine', at: [-0.2, 1.5, -0.25], way: [0.42, -0.905, -0.03], flat: [0, 0, 1] },
  dague: { on: 'Hips', at: [-0.21, 1.02, 0.12], way: [-0.12, -0.9, -0.42], flat: [1, -0.1, 0], swing: true },
  or: { on: 'Spine', at: [0.2, 1.5, -0.285], way: [-0.42, -0.905, -0.03], flat: [0, 0, 1] },
  hache: { on: 'Spine', at: [0.15, 1.36, -0.285], way: [-0.4, -0.915, -0.03], flat: [0, 0, 1], loop: 0.3 },
  lance: { on: 'Spine', at: [0, 1.12, -0.285], way: [0.36, 0.93, 0.02], flat: [0, 0, 1], loop: 0.2, tie: [-0.7, 0.45] },
};
export function beside(asset, used, id) {
  const own = stowOf(asset, id), his = stowOf(asset, used), like = BESIDE[likeOf(id)], w = like && { ...like, ...LIKE[id]?.[1] }; if (!asset.stow) return null; if (own && own.on !== his?.on) return own; if (!w) return null;
  const { bindPos: b, bindQuat: r, hipsY } = asset.skel, k = hipsY / 0.98, j = J[w.on], l = Math.hypot(...w.way), p = new Float32Array(3), q = new Float32Array(4);
  qirot(p, 0, r, j * 4, w.at[0] * k - b[j * 3], w.at[1] * k - b[j * 3 + 1], w.at[2] * k - b[j * 3 + 2]); frame(Q, 0, w.way[0] / l, w.way[1] / l, w.way[2] / l, ...w.flat); qimul(q, 0, r, j * 4, Q, 0); qnorm(q, 0); return { out: own?.out ?? 0.3, ...w, p, q };       // out: metres it slides before the hand has it
}

// ---------- leather, once per weapon
const made = new Map(), plain = new Map();
const flat = (...c) => { const k = c.join(); if (!plain.has(k)) plain.set(k, Object.assign(new DataTexture(new Uint8Array([...c, 255]), 1, 1, RGBAFormat), { needsUpdate: true })); return plain.get(k); };
let skin = null;
// v under 0.25: the iron of the mouth and of the tip. Above: leather, a seam, a darker edge.
function hide() {
  if (skin) return skin; const W = 16, H = 64, d = new Uint8Array(W * H * 4), r = makeRng(41);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4, iron = y < 16, g = (iron ? 0.9 : 0.82) + r.next() * 0.3, seam = !iron && (x === 0 || x === 8) ? 0.55 : 1, c = iron ? [128, 124, 116] : [104, 72, 47]; for (let k = 0; k < 3; k++) d[i + k] = Math.min(255, c[k] * g * seam); d[i + 3] = 255; }
  skin = new DataTexture(d, W, H, RGBAFormat); skin.colorSpace = SRGBColorSpace; skin.magFilter = skin.minFilter = LinearFilter; skin.needsUpdate = true; return skin;
}
// Rings of six points along the blade: [height, half width, half thickness, v].
function leather(id, d, w) {
  const own = `${id} ${w.loop || ''}`; if (made.has(own)) return made.get(own); const [a, end] = w.case || d.blade, b = end + 0.012, k = w.case ? 1 : clamp(d.length / 1.02, 0.62, 1.05);
  const rows = w.loop ? [[w.loop - 0.035, 0.026, 0.026, 0.5], [w.loop + 0.035, 0.026, 0.026, 0.95]] : [
    [a, 0.037 * k, 0.019 * k, 0.02], [a + 0.05 * k, 0.036 * k, 0.018 * k, 0.2], [a + 0.05 * k, 0.032 * k, 0.0155 * k, 0.3], [lerp(a, b, 0.5), 0.028 * k, 0.0135 * k, 0.65], [b - 0.1 * k, 0.022 * k, 0.012 * k, 0.98], [b - 0.1 * k, 0.026 * k, 0.015 * k, 0.2], [b - 0.02 * k, 0.018 * k, 0.012 * k, 0.05], [b, 0.006, 0.005, 0.02]];
  const N = 6, pos = [], uv = [], nor = [], idx = [];
  rows.forEach(([y, x, z, v]) => { for (let i = 0; i <= N; i++) { const t = (i / N) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), l = Math.hypot(c / x, s / z); pos.push(c * x, y, s * z); nor.push(c / x / l, 0, s / z / l); uv.push(i / N, v); } });
  for (let r = 0; r + 1 < rows.length; r++) for (let i = 0; i < N; i++) { const o = r * (N + 1) + i, u = o + N + 1; idx.push(o, u, o + 1, o + 1, u, u + 1); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); g.setIndex(idx); made.set(own, g); return g;
}
