import { BufferGeometry, Euler, Float32BufferAttribute, Mesh, MeshBasicMaterial, Quaternion } from 'three';
import { RISEN } from '../anim/beside.js';
import { J, SEG } from '../anim/skeleton.js';
import { clamp, lerp, segSeg, smooth } from '../core/mathx.js';
import { Someone } from './someone.js';

// Malthaus. He sits at the end of the way, behind what keeps him, under a black hood, and he writes on black paper. He does not lift his head for anybody, and nothing reaches him.
// The day nothing keeps him any more his hand stops in the middle of a line. He gets up, and it is the last thing one sees.
export const LOOK = { hair: null, beard: 'beard_long', top: 'blackcoat', legs: 'boots', cape: 'blackhood', dyes: { beard: [2.6, 2.6, 2.7], hair: [2.6, 2.6, 2.7], skin: [0.74, 0.74, 0.78], feet: [0.14, 0.14, 0.16] } };
const PAPER = [0.0045, 0.0042, 0.005], EDGE = [0.075, 0.06, 0.042], QUILL = [0.62, 0.58, 0.5], BOOK = { y: 0.6, z: 0.43, wide: 0.36, deep: 0.25, tilt: 0.3 };       // metres, from under him: the middle of the book on his knees
const WAITS = 75, SLACK = 0.16, HIT = {};                                                  // seconds he has to go up to him; metres: a sleeve is wide
const SEEN = 6.5, LAID = new Quaternion().setFromEuler(new Euler(1.5, 0, -1.15));                                  // the pen, across the pages

const mesh = (list, material) => {
  const pos = [], col = []; for (const [a, b, c, d, by] of list) { pos.push(...a, ...b, ...c, ...a, ...c, ...d); for (let i = 0; i < 6; i++) col.push(...by); }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('color', new Float32BufferAttribute(col, 3)); g.setAttribute('uv', new Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2)); g.computeVertexNormals(); return new Mesh(g, material);
};
// Two black pages that rise from the fold and give no light back, and the edge of those under them.
function book(material) {
  const { wide: w, deep: h } = BOOK, l = []; for (const s of [-1, 1]) {
    const p = (x, y, z) => [s * x, y, z], face = (a, b, c, d, by) => l.push(s > 0 ? [a, b, c, d, by] : [d, c, b, a, by]);
    face(p(0, 0.012, h), p(w * 0.5, 0.035, h), p(w * 0.5, 0.035, -h), p(0, 0.012, -h), PAPER); face(p(w * 0.5, 0.035, h), p(w, 0.02, h), p(w, 0.02, -h), p(w * 0.5, 0.035, -h), PAPER);
    face(p(0, -0.02, h), p(w, -0.02, h), p(w, 0.02, h), p(0, 0.012, h), EDGE); face(p(w, -0.02, h), p(w, -0.02, -h), p(w, 0.02, -h), p(w, 0.02, h), EDGE);
  }
  return mesh(l, material);
}
const quill = (material) => mesh([[[-0.004, 0, 0], [0.004, 0, 0], [0.026, 0.19, 0], [-0.014, 0.15, 0], QUILL], [[-0.014, 0.15, 0], [0.026, 0.19, 0], [0.012, 0.31, 0], [0, 0.28, 0], QUILL], [[0.004, 0, 0], [-0.004, 0, 0], [-0.014, 0.15, 0], [0.026, 0.19, 0], QUILL], [[0.026, 0.19, 0], [-0.014, 0.15, 0], [0, 0.28, 0], [0.012, 0.31, 0], QUILL]], material);

class Writer extends Someone {
  constructor(me) { super(me, LOOK, null, 'writes_out'); }
  get makes() { return 'writes'; }
  has(b) {
    const m = b.weapons?.small?.material, { scene } = this.me.ctx.stage; if (!m || !scene) return; const s = Math.sin(b.yaw), c = Math.cos(b.yaw);
    this.paper = new MeshBasicMaterial({ vertexColors: true }); this.book = book(this.paper); this.book.position.set(b.x + s * BOOK.z, BOOK.y, b.z + c * BOOK.z); this.book.rotation.set(BOOK.tilt, b.yaw, 0, 'YXZ'); this.book.scale.setScalar(0.8); this.pen = quill(m); this.pen.rotation.set(-0.5, b.yaw, 0.45, 'YXZ'); scene.add(this.book, this.pen);
  }
  // The book is on his knees, then on his hand. The pen is between his fingers, then in the fold.
  after(dt = 0) {
    const b = this.body, p = b?.pos, n = this.pen, o = this.book; if (!p || !n) return; const { yaw } = b, s = Math.sin(yaw), c = Math.cos(yaw), h = J.RightHand * 3, l = J.LeftHand * 3; if (this.since !== undefined) this.since += dt;
    const k = smooth(clamp(((this.since ?? 0) - RISEN.stands) / 1.1)); if (k > 0) { o.position.set(lerp(b.x + s * BOOK.z, p[l] + s * 0.06 - c * 0.02, k), lerp(BOOK.y, p[l + 1] + 0.05, k), lerp(b.z + c * BOOK.z, p[l + 2] + c * 0.06 + s * 0.02, k)); o.rotation.x = lerp(BOOK.tilt, 0.5, k); }
    if (this.since > RISEN.fold) { n.quaternion.copy(o.quaternion).multiply(LAID); n.position.set(-0.11, 0.045, 0.05).applyQuaternion(o.quaternion).add(o.position); } else n.position.set(p[h] + s * 0.07 + c * 0.03, p[h + 1] - 0.03, p[h + 2] + c * 0.07 - s * 0.03);
  }
  rises() { this.since = 0; this.does('writes_up', 0.2); }
  does(name, blend = 0.15) { this.first = name; this.body?.anim.pose(name, { loop: false, blend }); }
  lives() { const { hero, bus } = this.me.ctx; if (!this.met && hero.alive && Math.hypot(hero.x - this.body.x, hero.z - this.body.z) < SEEN) { this.met = true; bus.emit('deed', { of: 'met', id: 'malthaus' }); } }
  dispose() { for (const m of [this.book, this.pen]) if (m) { m.removeFromParent(); m.geometry.dispose(); } this.paper?.dispose?.(); this.book = this.pen = null; super.dispose(); }
}

export class Scribe {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.him = null; }
  dispose() { this.him?.dispose(); this.him = null; }
  enter(build) { this.dispose(); const at = build.marks?.scribe; if (at) this.him = new Writer({ ctx: this.ctx, run: this.run, build, at: { x: at.x, z: at.z, yaw: 0 } }); }
  // Whoever has read the last of the leaves, and has seen how it ends, can stop the hand. By himself: the others would not have read them.
  mayBeStopped() { const { ctx, run } = this; return !!this.him && ctx.meta.victories > 0 && !ctx.net?.busy && run.leaves.has('sort'); }
  // He goes on writing. One can go up to him, and strike. Gives back true when it is done, false when nobody has: then he gets up.
  *waits() { this.open = true; this.cut = false; let left = WAITS; yield (dt) => this.cut || (left -= dt) <= 0; this.open = false; return this.cut; }
  // Is there steel in his arm? step(): every step of the clock.
  step() {
    if (!this.open) return; const { hero } = this.ctx, b = this.him?.body, e = hero.body?.blade; if (!b || hero.phase !== 'hit' || !e?.on) return;
    for (const c of b.capsules) if (segSeg(e.ax, e.ay, e.az, e.bx, e.by, e.bz, c.ax, c.ay, c.az, c.bx, c.by, c.bz, HIT).d2 < (c.r + e.r + SLACK) ** 2) { this.falls(e); return; }
  }
  falls(e) {
    const { stage, feel, audio, ui } = this.ctx, b = this.him.body, h = J.RightHand * 3, p = { x: b.pos[h], y: b.pos[h + 1], z: b.pos[h + 2] }, dx = e.bx - e.qx, dz = e.bz - e.qz, l = Math.hypot(dx, dz) || 1, dir = { x: dx / l, y: -0.4, z: dz / l }; this.open = false; this.cut = true; this.stops();
    feel.stop(0.16); feel.slow(0.25, 0.9); stage.cam.kick?.(dir.x, dir.z, 0.16); audio.play('sever', { gain: 1 }); audio.play('hit_bone', { gain: 0.6, rate: 0.8 }); ui.buzz?.([24, 30, 40]); b.sever(SEG.foreR, p, dir, 0.6); stage.fx.blood(p, { x: dir.x * 3, y: 0.6, z: dir.z * 3 }, 0.5, 'black');
  }
  // Nothing is left between him and whoever has come.
  stops() { this.him?.holds('writes_kept', 0.35); }
  rises() { this.him?.rises(); }
  // His hand goes up and the black comes to it; then it goes to all of those (to), and shuts. The work is what the picture reads (gfx/fx/doom.js).
  calls(to) {
    const { him } = this, m = this.run.ctx.build.marks.scribe, b = him?.body; him?.does('writes_calls'); const w = { id: 'doom', x: m.x, z: m.z + 0.4, to, call: 0, runs: 0, shuts: 0, over: false, hand: { x: m.x, y: 2.2, z: m.z + 0.5 } };
    if (b) { const h = J.RightHand * 3; Object.defineProperties(w.hand, { x: { get: () => b.pos[h] }, y: { get: () => b.pos[h + 1] + 0.3 }, z: { get: () => b.pos[h + 2] } }); } this.ctx.stage.fx.black?.add(w); return w;
  }
  casts() { this.him?.does('writes_casts', 0.05); }
  update(dt) { if (dt > 0) this.him?.update(dt); }
}
