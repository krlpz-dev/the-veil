// itch.io takes a thousand files at most, and the game has more pictures than that. There (VEIL_PACKED=1, tools/itch.mjs) the small ones travel together, about a megabyte at a time; everywhere else a picture is its own file and this gives back the address it was given.
// packs.json: { packs: [file], at: { 'assets/ui/book/x.webp': [pack, from, length] } }, beside the page.
const PACKED = typeof __PACKED__ !== 'undefined' && __PACKED__;

let list = null; const packs = new Map(), urls = new Map();
const once = (r) => { if (!r.ok) throw new Error(`${r.status} ${r.url}`); return r; };
const index = () => (list ||= fetch('packs.json').then(once).then((r) => r.json()).catch((e) => { list = null; throw e; }));
const pack = (file) => { if (!packs.has(file)) packs.set(file, fetch(file).then(once).then((r) => r.blob()).catch((e) => { packs.delete(file); throw e; })); return packs.get(file); };

export async function held(url) {
  if (!PACKED) return url;
  if (urls.has(url)) return urls.get(url);
  const all = await index(), at = all.at[url]; if (!at) return url;
  const b = await pack(all.packs[at[0]]); if (!urls.has(url)) urls.set(url, URL.createObjectURL(b.slice(at[1], at[1] + at[2], 'image/webp'))); return urls.get(url);
}
