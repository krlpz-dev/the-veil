import { J, NJ } from '../anim/skeleton.js';
import { clamp } from '../core/mathx.js';

// What stays of him where he was, for as long as it takes to look twice. was: where that is, when he is not there any more.
export function outline(who, was = null, from = was || { x: who.x, z: who.z }, to = who) { const w = { id: 'step', who, from, to: { x: to?.x ?? who.x, z: to?.z ?? who.z }, shape: stands(who, was), t: 0, k: 1, step(dt) { w.t += dt; w.k = 1 - clamp(w.t / 0.5); return w.k > 0; }, end() { w.over = true; } }; return w; }
// The way he stands now, joint by joint: x, y, z of each. from: where he was, when he is not there any more.
export function stands(who, from = null) { const p = who.body?.pos; if (!p || !who.body.ready) return null; const o = Float32Array.from(p.slice(0, NJ * 3)), dx = from ? from.x - o[J.Hips * 3] : 0, dz = from ? from.z - o[J.Hips * 3 + 2] : 0; if (from && Math.hypot(dx, dz) > 0.6) for (let i = 0; i < NJ; i++) { o[i * 3] += dx; o[i * 3 + 2] += dz; } return o; }
