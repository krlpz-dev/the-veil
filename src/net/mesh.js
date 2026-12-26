// Three phones, and no way between two of them: not on the same network, one of them behind a wall that lets nobody in. As long as somebody can reach them both, he carries what they say to each other, and nobody notices.
// It goes round a link (link.js) and looks like one. on.join and on.leave: somebody can be reached, or not any more, whichever way it goes.
//   ~   every second, and when something changes: whom I can touch (near), who of them has been heard a moment ago (well), and how far I have heard you (got)
//   >   for somebody else: carry it to him (to)        <   from somebody else (from)
// Words are counted, and said again until they have been heard: a way can break in the middle of a sentence, and the sentence goes on along the other one, in order and once.
//   _: [n, from, who]   its number, the oldest one that is still kept, and which link has counted it: a phone that opens the same door again counts from one
const EVERY = 1000, STALE = 3500, AGAIN = 1500, KEPT = 3000, CARRIED = 7;         // ms: between two signs of life; without one, a way is not worth anything; before a word is said again. words; the first byte of a picture that is for somebody else (a packet begins with 1: strings.js)
const nop = () => {}, text = new TextEncoder(), back = new TextDecoder();
const wrap = (dir, id, b) => { const w = text.encode(id), o = new Uint8Array(3 + w.length + b.length); o[0] = CARRIED; o[1] = dir; o[2] = w.length; o.set(w, 3); o.set(b, 3 + w.length); return o; };

export function mesh(raw) {
  const on = { join: nop, leave: nop, say: nop, show: nop, trouble: nop }, all = new Map(), who = Math.random().toString(36).slice(2, 10), now = () => performance.now(); let shut = false, said = '';
  const peer = (id) => { let p = all.get(id); if (!p) all.set(id, (p = { id, direct: false, heard: 0, near: new Set(), well: new Set(), here: false, out: [], n: 0, got: 0, who: null, way: null })); return p; };
  const well = (p) => p.direct && now() - p.heard < STALE, through = (p) => { let r = null; for (const q of all.values()) if (q !== p && q.near.has(p.id) && well(q)) { if (q.well.has(p.id)) return q; r ||= q; } return r; };
  // Whom it has to be given to, for him to have it. Null: nobody.
  const way = (p) => (well(p) ? p : through(p) || (p.direct ? p : null));
  // A neighbour who sleeps for a moment still knows him: he is not gone for that.
  const reached = (p) => { if (p.direct) return true; for (const q of all.values()) if (q !== p && q.direct && q.near.has(p.id)) return true; return false; };

  const gives = (p, w, q = way(p)) => { if (q === p) raw.say(w, p.id); else if (q) raw.say({ k: '>', to: p.id, m: w }, q.id); };
  const repeats = (p) => { const t = now(), from = p.out[0]?.n; for (const o of p.out) { o.t = t; gives(p, { ...o.m, _: [o.n, from, who] }); } };
  const says = (p, m) => { if (!p.here) return; const o = { n: ++p.n, m, t: now() }; p.out.push(o); if (p.out.length > KEPT) p.out.shift(); if (!turns(p)) gives(p, { ...m, _: [o.n, p.out[0].n, who] }); };
  // He is reached another way than a moment ago: whatever may have been lost on the old one goes along this one.
  const turns = (p) => { const q = way(p)?.id || null; if (q === p.way) return false; p.way = q; if (!q || !p.out.length) return false; repeats(p); return true; };
  const ways = () => { const l = [...all.values()].filter((p) => p.direct); return { near: l.map((p) => p.id), well: l.filter(well).map((p) => p.id) }; };
  const signs = () => { const w = ways(), { near } = w; said = JSON.stringify(w); for (const p of all.values()) if (p.here) gives(p, { k: '~', near: near.filter((id) => id !== p.id), well: w.well, got: p.got, who: p.who }); };

  function looks() {
    if (shut) return; let news = false; for (const p of [...all.values()]) { const r = reached(p); if (r === p.here) continue; news = true; p.here = r; if (r) { p.way = way(p)?.id || null; on.join(p.id); } else { p.out = []; p.way = null; on.leave(p.id); } if (shut) return; }
    for (const p of all.values()) if (p.here) turns(p); if (news || said !== JSON.stringify(ways())) signs();
  }
  function hears(p, w) {
    if (!w._) { on.say(w, p.id); return; } const { _: [n, from, s], ...m } = w; if (s !== p.who) { p.who = s; p.got = 0; } if (from > p.got + 1) p.got = from - 1; if (n !== p.got + 1) return; p.got = n; on.say(m, p.id);
  }
  function takes(p, w) {
    if (w.k !== '~') { hears(p, w); return; } p.near = new Set(w.near.filter((id) => id !== raw.id)); p.well = new Set(w.well); for (const id of p.near) peer(id); if (w.who === who) while (p.out.length && p.out[0].n <= w.got) p.out.shift(); if (p.out.length && now() - p.out[0].t > AGAIN) repeats(p); looks();
  }
  // Somebody has carried something for him: he is there, and this is who can reach him.
  const from = (id, by) => { const p = peer(id); if (!p.direct && !by.near.has(id)) { by.near.add(id); looks(); } return p; };

  raw.on.join = (id) => { if (shut) return; const p = peer(id); p.direct = true; p.heard = now(); looks(); };
  raw.on.leave = (id) => { if (shut) return; const p = peer(id); p.direct = false; p.near = new Set(); looks(); };
  raw.on.say = (w, id) => { if (shut) return; const p = peer(id); p.heard = now(); if (w.k === '>') { if (all.get(w.to)?.direct) raw.say({ k: '<', from: id, m: w.m }, w.to); } else if (w.k === '<') takes(from(w.from, p), w.m); else takes(p, w); };
  raw.on.show = (b, id) => {
    if (shut) return; const p = peer(id); p.heard = now(); if (b[0] !== CARRIED) { on.show(b, id); return; } const end = 3 + b[2], other = back.decode(b.subarray(3, end)), rest = b.subarray(end);
    if (b[1] === 0) { if (all.get(other)?.direct) raw.show(wrap(1, id, rest), other); } else on.show(rest, from(other, p).id);
  };
  // No way between two of them is only told to whoever reaches nobody.
  raw.on.trouble = (k) => { if (k !== 'path' || ![...all.values()].some((p) => p.here)) on.trouble(k); };
  const timer = setInterval(() => { looks(); signs(); }, EVERY); timer.unref?.();

  return {
    id: raw.id, raw, on, reaches: (id) => !!all.get(id)?.here, carried: (id) => { const p = all.get(id); return !!p?.here && way(p) !== p; },
    say(m, to) { if (to) { const p = all.get(to); if (p) says(p, m); } else for (const p of [...all.values()]) says(p, m); },
    show(b, to) { for (const p of to ? [all.get(to)] : all.values()) { if (!p?.here) continue; const q = way(p); if (q === p) raw.show(b, p.id); else if (q) raw.show(wrap(0, p.id, b), q.id); } },
    close() { shut = true; clearInterval(timer); return raw.close(); },
  };
}
