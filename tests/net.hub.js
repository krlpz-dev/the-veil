import { Worker } from 'node:worker_threads';
// Several phones in the same room, each in its own thread: their clocks go on together, their words travel for real.
export async function phones(n, o = {}) {
  const all = await Promise.all(Array.from({ length: n }, async (_, seat) => {
    const w = new Worker(new URL('./net.worker.js', import.meta.url), { workerData: { seat, ...o, ...(o.each?.[seat] || {}) } }); let wait = null, fail = null; w.on('error', (e) => { fail = e; wait?.no(e); });
    const next = () => new Promise((ok, no) => { if (fail) no(fail); wait = { ok, no }; }); w.on('message', (m) => { const q = wait; wait = null; q?.ok(m); }); await next();
    return { seat, w, async step(k) { const p = next(); w.postMessage({ k: 'step', n: k }); await p; }, async do(code) { const p = next(); w.postMessage({ k: 'do', code }); const m = await p; if (m.error) throw new Error(m.error); return m.r; } };
  }));
  const code = 'test' + Math.random().toString(36).slice(2, 10), rest = (ms) => new Promise((r) => setTimeout(r, ms));
  return {
    all, code, rest,
    // Real time is what the words need, so nobody goes faster than `pace` times the clock.
    async run(s, { pace = 2.5, until = null, every = 6 } = {}) { let t = 0; while (t < s) { const at = performance.now(); await Promise.all(all.map((p) => p.step(every))); t += every / 60; if (until && await until()) return t; const left = (every / 60 / pace) * 1000 - (performance.now() - at); await rest(Math.max(0, left)); } return t; },
    async gather() { await all[0].do(`await T.party.open('${code}')`); for (const p of all.slice(1)) { await p.do(`await T.party.join('${code}')`); for (let i = 0; i < 60 && await p.do('return T.party.me') < 0; i++) await rest(50); } },
    async close() { for (const p of all) await p.do('T.party.close()'); await rest(120); await Promise.all(all.map((p) => p.w.terminate())); },
  };
}
