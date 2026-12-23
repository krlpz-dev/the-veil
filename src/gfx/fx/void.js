// The void does not destroy: it takes away. A body or a limb turns to flat black from the edges inwards, then is no more.
// target: a Body, a mesh or a material whose uniforms have uVoid (0..1).
export class Voids {
  constructor() { this.list = []; }
  take(target, { dur = 0.9, onDone } = {}) {
    const m = target.uniforms ? target : target.material ?? target.mesh?.material, u = m?.uniforms?.uVoid; if (!u) { onDone?.(); return null; }
    const v = { u, t: 0, dur, onDone, from: u.value }; this.list.push(v); return v;
  }
  update(dt) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const v = this.list[i]; v.t += dt; const k = Math.min(1, v.t / v.dur);
      v.u.value = Math.max(v.from, k < 0.35 ? 0.5 * Math.pow(k / 0.35, 0.6) : 0.5 + 0.5 * Math.pow((k - 0.35) / 0.65, 1.5));   // black at once, if it was not already, then eaten slowly
      if (k >= 1) { this.list.splice(i, 1); v.onDone?.(); }
    }
  }
  clear() { this.list.length = 0; }
}
