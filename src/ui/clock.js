// The time of the interface: it goes on when the game is stopped, and a test can drive it by hand (manual = true, step(dt)).
export const ease = {
  linear: (t) => t, out: (t) => 1 - (1 - t) ** 3, in: (t) => t ** 3, inout: (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2), smooth: (t) => t * t * (3 - 2 * t),
  back: (t) => 1 + 2.1 * (t - 1) ** 3 + 1.1 * (t - 1) ** 2,
};

export class Clock {
  constructor() { this.list = new Set(); this.manual = false; this.t = 0; this.loop = this.loop.bind(this); this.id = 0; this.busy = false; }
  // fn(dt, age) every picture until it returns false. Returns a function that stops it.
  add(fn) { const e = { fn, age: 0 }; this.list.add(e); this.wake(); return () => this.list.delete(e); }
  // Runs fn(0..1) for `dur` seconds. Resolves at the end, or at once when stopped with .stop().
  run(dur, fn, { delay = 0, by = ease.linear } = {}) {
    let done, stop; const p = new Promise((r) => { done = r; });
    const end = () => { stop(); done(); };
    stop = this.add((dt, age) => { const t = (age - delay) / dur; if (t < 0) return; if (t >= 1) { fn(by(1)); done(); return false; } fn(by(t)); });
    p.stop = end; return p;
  }
  wait(s) { return this.run(Math.max(0.001, s), () => {}); }
  // One loop, whatever is added while it runs.
  wake() { if (!this.manual && !this.id && !this.busy && typeof requestAnimationFrame !== 'undefined') { this.last = performance.now(); this.id = requestAnimationFrame(this.loop); } }
  loop(now) { this.id = 0; if (this.manual) return; const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000)); this.last = now; this.busy = true; this.step(dt); this.busy = false; if (this.list.size) this.id = requestAnimationFrame(this.loop); }
  step(dt) {
    this.t += dt;
    for (const e of [...this.list]) { if (!this.list.has(e)) continue; e.age += dt; let go = false; try { go = e.fn(dt, e.age) !== false; } catch (err) { console.error(err); } if (!go) this.list.delete(e); }
  }
}
