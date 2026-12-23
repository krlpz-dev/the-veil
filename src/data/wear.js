// What a survivor is made of, and what he can put on. The cloth is in public/assets/wear (made by tools/wear_*.py), the words are in texts.en.json (GEAR).
//   on       the place it takes: top, legs, or cape (what covers the head and the shoulders)
//   guard    what it keeps away from the flesh, by part of the body (0..1)
//   weight   what it costs to have it on him
//   worth    0: what one wakes up in. 1: what any chest may hold. 2: rarer
export const GEAR = {
  shirt: { on: 'top', weight: 0, worth: 0, guard: {} },
  jerkin: { on: 'top', weight: 1, worth: 1, guard: { torso: 0.16 } },
  coat: { on: 'top', weight: 2, worth: 2, guard: { torso: 0.2, arms: 0.2 } },
  rags: { on: 'legs', weight: 0, worth: 0, guard: {} },
  hose: { on: 'legs', weight: 0, worth: 1, guard: { legs: 0.1 } },
  boots: { on: 'legs', weight: 1, worth: 2, guard: { legs: 0.22 } },
  mantle: { on: 'cape', weight: 0, worth: 1, guard: { torso: 0.06 } },
  cloak: { on: 'cape', weight: 1, worth: 1, guard: { torso: 0.1 } },
  hood: { on: 'cape', weight: 1, worth: 2, guard: { head: 0.2, torso: 0.06 } },
};
export const ON = ['top', 'legs', 'cape'], BARE = { top: 'shirt', legs: 'rags', cape: null };

// How much of a blow stays in the cloth, by segment of the body (SEG, src/anim/skeleton.js).
const COVERS = { torso: [0, 1], head: [2], arms: [3, 4, 5, 6], legs: [7, 8, 9, 10] };
export function guardOf(look) {
  const out = new Float32Array(12);
  for (const p of ON) { const g = GEAR[look[p]]?.guard || {}; for (const k in g) for (const s of COVERS[k]) out[s] += g[k]; }
  return out;
}

// Eight things at most on one body, each with its page and its dye.
export const SLOT = { flesh: 0, hair: 1, beard: 2, shirt: 3, top: 4, legs: 5, feet: 6, cape: 7 };
export const HAIR = ['hair_short', 'hair_mane', 'hair_tied', 'hair_ring'], BEARD = ['beard', 'beard_long'];

// One garment hides faces of another (tools/wear_cover.py): these bits say what is worn.
const TOP = 1, MANTLE = 2, JERKIN = 4, COAT = 8, HOOD = 16;
// Sections of flesh a garment closes itself, because it is thicker than he is: pairs of segments, a * 12 + b.
const pairs = (...l) => l.map(([a, b]) => a * 12 + b);
const COAT_CUTS = pairs([0, 1], [1, 3], [3, 4], [1, 5], [5, 6], [0, 7], [0, 9], [7, 9]), HOOD_CUTS = pairs([1, 2]), BOOT_CUTS = pairs([7, 8], [9, 10]);
const NAVY = [0.62, 0.8, 1.12];

// look: { hair, beard, top, legs, cape, dyes: { hair, skin, top, legs, cape } }. Gives back the meshes to put together: { file, mesh, slot, dye }, what covers what, and the cape that hangs.
export function layersOf(look) {
  const { top, legs, cape } = look, coat = top === 'coat', hood = cape === 'hood', d = look.dyes || {}, out = [], closed = new Set(), mask = TOP | (hood ? HOOD : cape || coat ? MANTLE : 0) | (top === 'jerkin' ? JERKIN : 0) | (coat ? COAT : 0);
  const add = (file, mesh, slot, dye) => out.push({ file, mesh, slot: SLOT[slot], dye: dye || null }), close = (l) => l.forEach((p) => closed.add(p));
  if (hood) { add('hood', 'hood', 'cape', d.cape); if (!coat) add('hood', 'strap', 'cape', d.cape); add('hood', 'cuts', 'cape'); close(HOOD_CUTS); }
  else { add('body', 'head', 'flesh', d.skin); if (look.hair) add(look.hair, look.hair, 'hair', d.hair); if (look.beard) add(look.beard, look.beard, 'beard', d.hair); }
  if (!hood && (cape || coat)) add('mantle', 'mantle', 'cape', cape ? d.cape : NAVY);          // the coat alone still has its own shoulders
  if (coat) { add('coat', 'coat', 'top', d.top); add('coat', 'cuts', 'top'); close(COAT_CUTS); }
  else { add('body', 'arms', 'flesh', d.skin); add('shirt', 'shirt', 'shirt', d.shirt); if (top === 'jerkin') add('jerkin', 'jerkin', 'top', d.top); }
  if (legs === 'boots') { add('boots', 'boots', 'feet'); if (coat) add('boots', 'hose', 'feet'); else add('breeches', 'breeches', 'legs', d.legs); add('boots', 'cuts', 'feet'); close(BOOT_CUTS); }
  else if (legs === 'hose') add('hose', 'hose', 'legs', d.legs);
  else { add('body', 'legs', 'flesh', d.skin); add('rags', 'rags', 'legs', d.legs); }
  add('body', 'cuts', 'flesh');
  return { list: out, mask, closed, hang: hood ? 'hero' : cape === 'cloak' ? 'cloak' : null };
}

// Somebody else, every time. rng: of the life that begins.
const SHADES = [[1, 1, 1], [1.5, 1.32, 1.12], [2.1, 1.75, 1.3], [0.62, 0.62, 0.66], [1.9, 1.85, 1.85], [1.55, 0.98, 0.7]], CLOTH = [[1, 1, 1], [1, 0.95, 0.86], [0.9, 0.93, 0.98], [0.96, 0.9, 0.84]], WOOL = [[1, 1, 1], [0.86, 0.98, 0.9], [1.12, 0.98, 0.86], [0.82, 0.86, 0.98]], SKIN = [[1, 1, 1], [0.93, 0.9, 0.88], [1.04, 1, 0.97], [0.84, 0.77, 0.72]];
export function somebody(rng) {
  const p = (l) => l[Math.floor(rng.next() * l.length)];
  return { hair: p(HAIR), beard: rng.next() < 0.6 ? p(BEARD) : null, top: BARE.top, legs: BARE.legs, cape: BARE.cape, dyes: { hair: p(SHADES), skin: p(SKIN), shirt: p(CLOTH), legs: p(WOOL) } };
}
// The same somebody, read back from a save: only what exists is kept.
export function cleanLook(l) {
  if (!l || typeof l !== 'object') return null;
  const known = (v, list) => (list.includes(v) ? v : null), worn = (p) => (typeof l[p] === 'string' && Object.hasOwn(GEAR, l[p]) && GEAR[l[p]].on === p ? l[p] : BARE[p]), dyes = {};
  for (const k of ['hair', 'skin', 'shirt', 'top', 'legs', 'cape']) { const d = l.dyes?.[k]; if (Array.isArray(d) && d.length === 3 && d.every((x) => Number.isFinite(x) && x >= 0 && x <= 4)) dyes[k] = [...d]; }
  return { hair: known(l.hair, HAIR), beard: known(l.beard, BEARD), top: worn('top'), legs: worn('legs'), cape: worn('cape'), dyes };
}
