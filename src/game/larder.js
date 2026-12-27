// What the phone has already been given, it keeps. GitHub dates every file of the game anew each time it is published: without this, the whole of it comes again
// for one word that has changed. Each file is known by what is in it (__FILES__, written by vite.config.js): kept under that name, it cannot be an old one.
// Nothing here is needed: where the phone refuses, or has lost it, the network answers as before. The page and its code always come from the network, so nobody is left behind with yesterday's game.
/* global __FILES__ */
const NAME = 'the-veil.files', LATER = 2500, REST = 40;           // ms after the first file that has come, then between two of them: writing down waits for the game, never the other way round
export const listed = typeof __FILES__ === 'undefined' ? {} : __FILES__;

// 'https://…/assets/env/props.webp?x#y' -> 'env/props.webp'
export const inside = (url) => { const m = /(?:^|\/)assets\/([^?#]+)/.exec(url); return m && m[1]; };
const hex = (b) => Array.from(new Uint8Array(b), (v) => v.toString(16).padStart(2, '0')).join('');

export class Larder {
  constructor({ files = listed, store = globalThis.caches, digest = (b) => crypto.subtle.digest('SHA-256', b), later = LATER } = {}) {
    this.files = files; this.store = store; this.digest = digest; this.later = later; this.new = new Map(); this.id = 0; this.box = null;
  }
  // Under which name it is kept. null: nobody has said what should be in it.
  key(url) { const f = inside(url), h = f && Object.hasOwn(this.files, f) ? this.files[f] : null; return h && this.store ? `/the-veil.kept/${h}/${f}` : null; }
  open() { return (this.box ||= this.store.open(NAME)); }
  // The file, or null.
  async has(url) { const k = this.key(url); if (!k) return null; try { return (await (await this.open()).match(k)) || null; } catch { return null; } }
  // It has come from the network. It is kept only if it is the one that was meant: right after an update, the network may still hand out the old one.
  takes(url, blob) { const k = this.key(url); if (!k) return; this.new.set(k, blob); if (this.id || this.busy) return; this.id = setTimeout(() => this.writes(), this.later); this.id.unref?.(); }
  async writes() {
    clearTimeout(this.id); this.id = 0; if (this.busy) return; this.busy = true;
    try {
      const box = await this.open();
      for (const [k, blob] of this.new) { this.new.delete(k); const h = hex(await this.digest(await blob.arrayBuffer())); if (h.startsWith(k.split('/')[2])) await box.put(k, new Response(blob, { headers: { 'content-type': blob.type, 'content-length': String(blob.size) } })); await new Promise((ok) => setTimeout(ok, REST)); }
      if (!this.swept) { this.swept = true; await this.sweeps(box); }
    } catch { this.new.clear(); } finally { this.busy = false; }          // no room, or no right to: the network has it
  }
  // What this version of the game no longer has goes.
  async sweeps(box) { const mine = new Set(Object.entries(this.files).map(([f, h]) => `/the-veil.kept/${h}/${f}`)); for (const r of await box.keys()) if (!mine.has(decodeURI(new URL(r.url).pathname))) await box.delete(r); }
}
