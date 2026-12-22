// What the graphics card holds for us, in bytes, counted where it is asked for: textures with their mip levels, depth, geometry.
// Costs nothing while nothing is created. `?perf=1` shows it, tests read it.
const TEXEL = {
  0x8058: 4, 0x8C43: 4, 0x8051: 4, 0x8C41: 4, 0x1908: 4, 0x1907: 4, 0x8229: 1, 0x1909: 1, 0x1903: 1, 0x822B: 2, 0x8D62: 2, 0x8056: 2, 0x8057: 2, 0x8059: 4,
  0x8814: 16, 0x881A: 8, 0x822D: 2, 0x822E: 4, 0x822F: 4, 0x8230: 8, 0x8C3A: 4, 0x8D70: 16, 0x8D7C: 4, 0x823C: 8,                                              // half and whole floats, integers
  0x81A5: 2, 0x81A6: 4, 0x88F0: 4, 0x8CAC: 4, 0x8CAD: 8,                                                                                                       // depth
  0x9270: 0.5, 0x9272: 1, 0x9274: 0.5, 0x9275: 0.5, 0x9276: 0.5, 0x9277: 0.5, 0x9278: 1, 0x9279: 1,                                                            // ETC2, EAC
};
const BIND = { 0x0DE1: 0x8069, 0x806F: 0x806A, 0x8C1A: 0x8C1D, 0x8513: 0x8514 };

export function watch(gl) {
  if (gl.ledger) return gl.ledger;
  const items = new Map(), book = { items, textures: 0, buffers: 0, peak: 0 };
  const set = (key, kind, bytes, what) => {
    if (!key) return; const old = items.get(key); if (old) book[old.kind] -= old.bytes;
    items.set(key, { kind, bytes, what }); book[kind] += bytes; if (book.textures > book.peak) book.peak = book.textures;
  };
  const drop = (key) => { const o = items.get(key); if (o) { book[o.kind] -= o.bytes; items.delete(key); } };
  const wrap = (name, after) => { const f = gl[name]; if (f) gl[name] = function (...a) { const r = f.apply(gl, a); after(a); return r; }; };
  const level = (w, h, d, f) => ((TEXEL[f] ?? 4) < 1.01 && f >= 0x9270 && f <= 0x9279 ? Math.max(1, Math.ceil(w / 4)) * 4 * Math.max(1, Math.ceil(h / 4)) * 4 : w * h) * d * (TEXEL[f] ?? 4);
  const store = (t, n, f, w, h, d, array) => {
    let b = 0; for (let i = 0; i < n; i++) b += level(Math.max(1, w >> i), Math.max(1, h >> i), array ? d : Math.max(1, d >> i), f);
    set(gl.getParameter(BIND[t] || BIND[0x0DE1]), 'textures', b, `${w}x${h}${d > 1 ? 'x' + d : ''} ${f.toString(16)}${n > 1 ? ' mips' : ''}`);
  };
  wrap('texStorage2D', ([t, n, f, w, h]) => store(t, n, f, w, h, 1, true));
  wrap('texStorage3D', ([t, n, f, w, h, d]) => store(t, n, f, w, h, d, t === 0x8C1A));
  wrap('texImage2D', (a) => {
    const [t, l, f] = a, im = a.length < 9 ? a[5] : null, w = im ? im.width : a[3], h = im ? im.height : a[4]; if (l) return;
    set(gl.getParameter(BIND[t] || (t >= 0x8515 && t <= 0x851A ? 0x8514 : 0x8069)), 'textures', level(w, h, 1, f), `${w}x${h} ${f.toString(16)}`);
  });
  wrap('texImage3D', ([t, l, f, w, h, d]) => { if (!l) set(gl.getParameter(BIND[t]), 'textures', level(w, h, d, f), `${w}x${h}x${d} ${f.toString(16)}`); });
  wrap('renderbufferStorage', ([, f, w, h]) => set(gl.getParameter(0x8CA7), 'textures', level(w, h, 1, f), `${w}x${h} depth`));
  wrap('bufferData', ([t, s]) => { const q = { 0x8892: 0x8894, 0x8893: 0x8895, 0x8A11: 0x8A28, 0x88EB: 0x88ED, 0x88EC: 0x88EF }[t]; if (q) set(gl.getParameter(q), 'buffers', typeof s === 'number' ? s : s?.byteLength || 0, 'buffer'); });
  for (const n of ['deleteTexture', 'deleteRenderbuffer', 'deleteBuffer']) wrap(n, ([k]) => drop(k));
  book.reset = () => { items.clear(); book.textures = book.buffers = 0; };                    // the context was lost, and everything with it
  // The picture on the screen, twice: one shown, one drawn.
  book.screen = () => gl.drawingBufferWidth * gl.drawingBufferHeight * 4 * 2;
  book.table = () => { const m = new Map(); for (const o of items.values()) if (o.kind === 'textures') { const r = m.get(o.what) || { what: o.what, n: 0, mb: 0 }; r.n++; r.mb += o.bytes / 1048576; m.set(o.what, r); } return [...m.values()].sort((a, b) => b.mb - a.mb).map((r) => ({ ...r, mb: Math.round(r.mb * 100) / 100 })); };
  return (gl.ledger = book);
}
