// Scripted moments (a death, a fire, an eye that opens) are written as generators and advanced by the loop itself:
// nothing depends on timers, a run can be thrown away at any instant, and a bot can drive everything step by step.
//   yield 0.4            wait 0.4 s of this clock
//   yield () => bool     wait until true (called with the elapsed time of the clock step)
//   yield promise        wait for a choice of the player, gives its value back
//   yield                wait one step
//   yield* other()       chain
export class Co {
  constructor() { this.list = []; }

  run(gen) {
    const h = { gen, wait: 0, test: null, pending: false, value: undefined, done: false };
    this.list.push(h);
    this.advance(h);
    return h;
  }

  advance(h) {
    while (!h.done) {
      let r;
      const v = h.value; h.value = undefined; h.running = true;
      try { r = h.gen.next(v); } catch (e) { h.done = true; throw e; } finally { h.running = false; }
      if (r.done) { h.done = true; return; }
      const y = r.value;
      if (y === undefined || y === null) { h.wait = 1e-9; return; }
      if (typeof y === 'number') { if (y > 0) { h.wait += y; if (h.wait > 0) return; } continue; }
      if (typeof y === 'function') { h.test = y; return; }
      if (typeof y.then === 'function') {
        h.pending = true;
        y.then((x) => { h.value = x; h.pending = false; h.ready = true; }, (e) => { console.error(e); h.pending = false; h.ready = true; });
        return;
      }
    }
  }

  update(dt) {
    const list = this.list;
    for (let i = 0, n = list.length; i < n; i++) {
      const h = list[i];
      if (h.done || h.pending) continue;
      if (h.ready) { h.ready = false; this.advance(h); continue; }
      if (h.test) { if (h.test(dt)) { h.test = null; h.wait = 0; this.advance(h); } continue; }
      h.wait -= dt;
      if (h.wait <= 0) this.advance(h);          // the remainder is kept: long scripts do not drift
    }
    for (let i = list.length - 1; i >= 0; i--) if (list[i].done) list.splice(i, 1);
  }

  // A script may end every script, itself included: it then runs to its next yield and no further.
  stop(h) { if (h && !h.done) { h.done = true; if (!h.running) h.gen.return?.(); } }
  clear() { for (const h of this.list) this.stop(h); this.list.length = 0; }
  get busy() { return this.list.length > 0; }
}

// Calls fn(0..1) during `dur` seconds of the clock that runs it, always ends on exactly 1.
export function* tween(dur, fn) {
  let t = 0;
  fn(0);
  yield (dt) => { t += dt; fn(Math.min(1, t / dur)); return t >= dur; };
}
