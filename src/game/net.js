// A phone loses its network now and then: a tunnel, a lift, the wifi of the house left behind. Whoever asks for a file of the game gets
// the whole of it, a little later if it must be: a missing file is an answer, silence is not. The night simply lasts longer.
const DEAD = 9000, REST = [400, 800, 1600, 3000, 5000];      // ms without one byte for anybody: the line is dead, ask again. Then how long between two tries
let heard = 0;                                               // when the last byte of any file arrived: a file that only waits for its turn is not lost
const now = () => performance.now();

// Resolves after ms, or as soon as the phone says that the network is back.
function rest(ms) {
  return new Promise((ok) => {
    const end = () => { clearTimeout(id); globalThis.removeEventListener?.('online', end); ok(); }, id = setTimeout(end, ms);
    globalThis.addEventListener?.('online', end);
  });
}

// One try: the answer and every byte of it, or an error. What the phone keeps from yesterday is used only if the server says that it is still true:
// after an update, an old painting must not meet its new description.
async function whole(ask, what, how, dead) {
  const stop = new AbortController(), given = () => stop.abort(); if (how?.signal?.aborted) stop.abort(); how?.signal?.addEventListener('abort', given); const born = now(), id = setInterval(() => { if (now() - Math.max(heard, born) > dead) stop.abort(); }, dead / 8);
  try {
    const r = await ask(what, { cache: 'no-cache', ...how, signal: stop.signal }); heard = now();
    if (!r.ok) { if (r.status >= 500) throw new Error('server ' + r.status); return r; }
    if (!r.body?.getReader) return new Response(await r.blob(), { status: r.status, headers: r.headers });
    const parts = [], from = r.body.getReader();
    for (;;) { const { done, value } = await from.read(); if (done) break; heard = now(); parts.push(value); }
    return new Response(new Blob(parts, { type: r.headers.get('content-type') || '' }), { status: r.status, headers: r.headers });
  } finally { clearInterval(id); how?.signal?.removeEventListener('abort', given); }
}

// The same thing as fetch, for the files of the game only.
export function patient(ask = globalThis.fetch.bind(globalThis), { dead = DEAD, wait = rest, tries = 1e9 } = {}) {
  return async (what, how) => {
    const url = typeof what === 'string' ? what : what.url || String(what);
    if (!/(^|\/)assets\//.test(url) || /^(blob|data):/.test(url)) return ask(what, how);
    for (let n = 1; ; n++) {
      try { return await whole(ask, what, how, dead); } catch (e) { if (n >= tries || how?.signal?.aborted) throw e; }
      await wait(REST[Math.min(n, REST.length) - 1]);
    }
  };
}
