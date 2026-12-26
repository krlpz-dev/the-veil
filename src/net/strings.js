import { J, NJ, PARENT } from '../anim/skeleton.js';
import { qcopy, qnlerp, qrot } from '../anim/flat.js';
import { clamp, lerp, wrapPi } from '../core/mathx.js';

// A body that somebody else moves: the bones as he has seen them, a tenth of a second ago. Nothing is guessed: what was a blow there is the same blow here.
// Bytes, in order: a head (kind, seat, place, time), then the bodies one after the other.
export const HEAD = 8, SIZE = 111, DELAY = 0.12;
const SENT = Array.from({ length: NJ }, (_, i) => i).filter((i) => i !== J.head_end && i !== J.headfront), KEPT = 10;       // these two go where the head goes
const HALF = Math.SQRT1_2, FINE = 1023, P = new Float32Array(3);
export const PHASES = ['free', 'wind', 'hit', 'recover', 'stagger', 'down', 'dodge', 'parry'];
export const F = { guard: 8, ward: 16, low: 32, open: 64, aware: 128, asleep: 256, lying: 512, away: 1024, waking: 2048, dead: 4096, safe: 8192, busy: 16384, hidden: 32768 };

// The three smallest parts of a quaternion, ten bits each, and which one is missing.
function squeeze(q, i) {
  let k = 0; for (let j = 1; j < 4; j++) if (Math.abs(q[i + j]) > Math.abs(q[i + k])) k = j;
  const s = q[i + k] < 0 ? -1 : 1; let v = k, n = 2; for (let j = 0; j < 4; j++) if (j !== k) { v |= Math.round(clamp((q[i + j] * s * HALF * 2 + 1) / 2) * FINE) << n; n += 10; } return v >>> 0;
}
function swell(v, q, i) {
  const k = v & 3; let n = 2, s = 0; for (let j = 0; j < 4; j++) if (j !== k) { const x = ((((v >>> n) & FINE) / FINE) * 2 - 1) * HALF; q[i + j] = x; s += x * x; n += 10; } q[i + k] = Math.sqrt(Math.max(0, 1 - s));
}

export class Packet {
  constructor(most = 24) { this.bytes = new Uint8Array(HEAD + SIZE * most); this.view = new DataView(this.bytes.buffer); this.at = 0; }
  begin(seat, epoch, ms) { const v = this.view; v.setUint8(0, 1); v.setUint8(1, seat); v.setUint16(2, epoch); v.setUint32(4, ms >>> 0); this.at = HEAD; }
  get room() { return this.at + SIZE <= this.bytes.length; }
  // o: { id, turn, x, z, yaw, flags, hp, eyes }. hp is never told as less than it is: whoever has lost some of it has been struck
  add(o, body) {
    const v = this.view, x = Math.round(o.x * 200) / 200, z = Math.round(o.z * 200) / 200, p = body.pos, near = (d) => Math.round(clamp(d, -8, 8) * 4000); let a = this.at;
    v.setUint16(a, o.id); v.setUint16(a + 2, o.turn); v.setInt16(a + 4, Math.round(x * 200)); v.setInt16(a + 6, Math.round(z * 200)); v.setInt16(a + 8, Math.round(wrapPi(o.yaw) * 10000)); v.setUint16(a + 10, o.flags);
    v.setUint16(a + 12, Math.ceil(clamp(o.hp, 0, 262) * 250 - 1e-4)); v.setUint8(a + 14, Math.round(clamp(o.eyes, 0, 2.5) * 100)); v.setUint16(a + 15, body.missing); v.setInt16(a + 17, near(p[0] - x)); v.setInt16(a + 19, near(p[1])); v.setInt16(a + 21, near(p[2] - z)); a += 23;
    for (const i of SENT) { v.setUint32(a, squeeze(body.quat, i * 4)); a += 4; } this.at = a;
  }
  done() { return this.bytes.slice(0, this.at); }
}
export const headOf = (b) => { const v = new DataView(b.buffer, b.byteOffset, b.byteLength); return { kind: v.getUint8(0), seat: v.getUint8(1), epoch: v.getUint16(2), ms: v.getUint32(4), n: Math.floor((b.byteLength - HEAD) / SIZE), v }; };
export const idAt = (h, i) => h.v.getUint16(HEAD + i * SIZE), turnAt = (h, i) => h.v.getUint16(HEAD + i * SIZE + 2);

const blank = () => ({ t: -1, x: 0, z: 0, yaw: 0, flags: 0, hp: 0, eyes: 0, missing: 0, hips: new Float32Array(3), quat: new Float32Array(NJ * 4) });
export class Strings {
  constructor() { this.list = Array.from({ length: KEPT }, blank); this.n = 0; this.now = blank(); this.up = [false, false]; this.last = -9; }
  // One more moment of it. t: when it was, on his clock.
  push(h, i, t) {
    if (this.n && t <= this.newest.t) return; const v = h.v, a = HEAD + i * SIZE, s = this.list[this.n++ % KEPT]; s.t = t; s.x = v.getInt16(a + 4) / 200; s.z = v.getInt16(a + 6) / 200; s.yaw = v.getInt16(a + 8) / 10000; s.flags = v.getUint16(a + 10); s.hp = v.getUint16(a + 12) / 250; s.eyes = v.getUint8(a + 14) / 100; s.missing = v.getUint16(a + 15);
    s.hips[0] = s.x + v.getInt16(a + 17) / 4000; s.hips[1] = v.getInt16(a + 19) / 4000; s.hips[2] = s.z + v.getInt16(a + 21) / 4000; let b = a + 23; for (const j of SENT) { swell(v.getUint32(b), s.quat, j * 4); b += 4; }
    qcopy(s.quat, J.head_end * 4, s.quat, J.Head * 4); qcopy(s.quat, J.headfront * 4, s.quat, J.Head * 4);
  }
  get newest() { return this.list[(this.n - 1) % KEPT]; }
  // What it was at that moment. Null when nothing has been heard of it yet.
  at(t) {
    if (!this.n) return null; const L = this.list, m = Math.min(this.n, KEPT), o = this.now; let a = null, b = null;
    for (let k = 1; k <= m; k++) { const s = L[(this.n - k) % KEPT]; if (s.t <= t) { a = s; break; } b = s; }
    a ||= b; b ||= a; const k = b.t > a.t ? clamp((t - a.t) / (b.t - a.t)) : 0, far = Math.abs(b.x - a.x) + Math.abs(b.z - a.z) > 3, q = far ? 1 : k;
    o.t = t; o.x = lerp(a.x, b.x, q); o.z = lerp(a.z, b.z, q); o.yaw = wrapPi(a.yaw + wrapPi(b.yaw - a.yaw) * q); o.flags = a.flags; o.hp = b.hp; o.eyes = lerp(a.eyes, b.eyes, k); o.missing = a.missing;
    for (let i = 0; i < 3; i++) o.hips[i] = lerp(a.hips[i], b.hips[i], q); for (let i = 0; i < NJ; i++) qnlerp(o.quat, i * 4, a.quat, i * 4, b.quat, i * 4, q); return o;
  }
  // Called by the body instead of its own muscles.
  pull(body) {
    const o = this.now, { pos, quat, skel } = body, off = skel.pos, r = body.root; if (o.t < 0) return; pos.set(o.hips); quat.set(o.quat); r.x = body.x; r.y = body.y; r.z = body.z; r.yaw = body.yaw;
    for (let i = 1; i < NJ; i++) { const i3 = i * 3, p3 = PARENT[i] * 3; qrot(P, 0, quat, PARENT[i] * 4, off[i3], off[i3 + 1], off[i3 + 2]); for (let k = 0; k < 3; k++) pos[i3 + k] = pos[p3 + k] + P[k]; }
    if (!body.ready) return; const v = Math.hypot(body.vx, body.vz); for (let s = 0; s < 2; s++) { const y = pos[(s ? J.RightToeBase : J.LeftToeBase) * 3 + 1] / body.scale; if (y > 0.085) this.up[s] = true; else if (this.up[s] && y < 0.05) { this.up[s] = false; if (v > 0.3) body.onStep?.(s, v); } }
  }
}
