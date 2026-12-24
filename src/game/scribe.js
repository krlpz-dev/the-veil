import { BufferGeometry, Float32BufferAttribute, Mesh, MeshBasicMaterial } from 'three';
import { J } from '../anim/skeleton.js';
import { Someone } from './someone.js';

// Malthaus. He sits at the end of the way, behind what keeps him, under a black hood, and he writes on black paper. He does not lift his head for anybody, and nothing reaches him.
// The day the Eye opens in front of him his hand stops, in the middle of a line.
export const LOOK = { hair: null, beard: 'beard_long', top: 'blackcoat', legs: 'boots', cape: 'blackhood', dyes: { beard: [2.6, 2.6, 2.7], hair: [2.6, 2.6, 2.7], skin: [0.74, 0.74, 0.78], feet: [0.14, 0.14, 0.16] } };
const PAPER = [0.0045, 0.0042, 0.005], EDGE = [0.075, 0.06, 0.042], QUILL = [0.62, 0.58, 0.5], BOOK = { y: 0.6, z: 0.43, wide: 0.36, deep: 0.25, tilt: 0.3 };       // metres, from under him: the middle of the book on his knees
const SEEN = 6.5;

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
  after() { const p = this.body?.pos, h = J.RightHand * 3, n = this.pen; if (!p || !n) return; const { yaw } = this.body, s = Math.sin(yaw), c = Math.cos(yaw); n.position.set(p[h] + s * 0.07 + c * 0.03, p[h + 1] - 0.03, p[h + 2] + c * 0.07 - s * 0.03); }
  lives() { const { hero, bus } = this.me.ctx; if (!this.met && hero.alive && Math.hypot(hero.x - this.body.x, hero.z - this.body.z) < SEEN) { this.met = true; bus.emit('deed', { of: 'met', id: 'malthaus' }); } }
  dispose() { for (const m of [this.book, this.pen]) if (m) { m.removeFromParent(); m.geometry.dispose(); } this.paper?.dispose?.(); this.book = this.pen = null; super.dispose(); }
}

export class Scribe {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.him = null; }
  dispose() { this.him?.dispose(); this.him = null; }
  enter(build) { this.dispose(); const at = build.marks?.scribe; if (at) this.him = new Writer({ ctx: this.ctx, run: this.run, build, at: { x: at.x, z: at.z, yaw: 0 } }); }
  // Nothing is left between the Eye and him.
  stops() { this.him?.holds('writes_kept', 0.35); }
  update(dt) { if (dt > 0) this.him?.update(dt); }
}
