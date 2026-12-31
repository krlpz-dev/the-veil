import { MORE_WEAR } from './armoury.js';
import { LATER_WEAR } from './forged.js';

// What a survivor is made of, and what he can put on. The cloth is in public/assets/wear (made by tools/wear_*.py), the words are in texts.en.json (GEAR).
//   on       the place it takes: top, legs, or cape (what covers the head and the shoulders)
//   guard    what it keeps away from the flesh, by part of the body (0..1)
//   weight   what it costs to have it on him: some breath, every time he strikes, parries or steps aside (WEARY)
//   lasts    how many blows it takes before there is nothing left of it. Nothing said: it does not wear out
//   worth    0: what one wakes up in. 1: what any chest may hold. 2: rarer. 3: no merchant has one and no chest at the start of a life. One of them has been taken from somewhere (sheet, game/shut.js), the others are found by whoever goes far (DARK)
export const GEAR = {
  shirt: { on: 'top', weight: 0, worth: 0, guard: {} },
  jerkin: { on: 'top', weight: 1, worth: 1, guard: { torso: 0.16 }, lasts: 24 },
  coat: { on: 'top', weight: 2, worth: 2, guard: { torso: 0.2, arms: 0.2 }, lasts: 22 },
  rags: { on: 'legs', weight: 0, worth: 0, guard: {} },
  hose: { on: 'legs', weight: 0, worth: 1, guard: { legs: 0.1 }, lasts: 12 },
  boots: { on: 'legs', weight: 1, worth: 2, guard: { legs: 0.22 }, lasts: 24 },
  mantle: { on: 'cape', weight: 0, worth: 1, guard: { torso: 0.06 }, lasts: 12 },
  cloak: { on: 'cape', weight: 1, worth: 1, guard: { torso: 0.1 }, lasts: 14 },
  hood: { on: 'cape', weight: 1, worth: 2, guard: { head: 0.2, torso: 0.06 }, lasts: 18 },
  sheet: { on: 'cape', weight: 0, worth: 3, guard: { torso: 0.1 }, void: 0.6, gives: { sent: 0.7 } },
  // What is cut like something above, in another stuff. like: whose shape it has. page: what it is made of (tools/wear_over.py). dye: what is left of its colour. iron: what is strapped over it (src/data/gear.json). short: nothing hangs down his back
  gambeson: { on: 'top', weight: 1, worth: 1, guard: { torso: 0.2 }, lasts: 22, like: 'jerkin', page: 'quilt' },
  mail: { on: 'top', weight: 3, worth: 2, guard: { torso: 0.3, arms: 0.22 }, lasts: 40, like: 'shirt', page: 'mail' },
  scales: { on: 'top', weight: 3, worth: 2, guard: { torso: 0.36 }, lasts: 44, like: 'jerkin', page: 'scales' },
  cuirass: { on: 'top', weight: 4, worth: 2, guard: { torso: 0.44 }, lasts: 56, like: 'jerkin', iron: ['plate'] },
  breeches: { on: 'legs', weight: 0, worth: 1, guard: { legs: 0.14 }, lasts: 18, like: 'hose', dye: [0.72, 0.52, 0.4] },
  chausses: { on: 'legs', weight: 2, worth: 2, guard: { legs: 0.3 }, lasts: 40, like: 'hose', page: 'mail_legs' },
  greaves: { on: 'legs', weight: 2, worth: 2, guard: { legs: 0.36 }, lasts: 48, like: 'boots', dye: [0.8, 1.15, 1.6], iron: ['greave_r', 'greave_l'] },
  fur: { on: 'cape', weight: 1, worth: 1, guard: { torso: 0.1, arms: 0.08 }, lasts: 20, like: 'mantle', page: 'fur' },
  coif: { on: 'cape', weight: 2, worth: 2, guard: { head: 0.32, torso: 0.1 }, lasts: 40, like: 'hood', page: 'mail_hood', short: true },
  // Made to be looked at (tools/gear_fine.py, src/data/harness.json). hides: his head is under it, and so is what he wears on it. falls: what hangs down his back (src/anim/wool.js)
  harnois: { on: 'top', weight: 4, worth: 2, guard: { torso: 0.48, arms: 0.36 }, lasts: 60, like: 'shirt', page: 'mail', dye: [0.5, 0.5, 0.54], iron: ['breast', 'fauld', 'shoulder_l', 'shoulder_r', 'arm_l', 'arm_r'] },
  epaule: { on: 'top', weight: 2, worth: 2, guard: { torso: 0.24, arms: 0.2 }, lasts: 36, like: 'jerkin', dye: [0.7, 0.66, 0.64], iron: ['great_l', 'arm_l', 'cross'] },
  jambieres: { on: 'legs', weight: 3, worth: 2, guard: { legs: 0.44 }, lasts: 54, like: 'hose', page: 'mail_legs', dye: [0.5, 0.5, 0.54], iron: ['thigh_l', 'thigh_r', 'knee_l', 'knee_r'] },
  voile: { on: 'cape', weight: 0, worth: 2, guard: { head: 0.12, torso: 0.06 }, lasts: 14, like: 'hood', dye: [0.17, 0.175, 0.2], falls: 'voile', gives: { seen: 0.85 } },
  loup: { on: 'cape', weight: 2, worth: 2, guard: { head: 0.24, torso: 0.14, arms: 0.08 }, lasts: 26, like: 'mantle', page: 'fur', dye: [0.62, 0.6, 0.6], iron: ['wolf', 'ruff'], hides: true, falls: 'pelt' },
  plumes: { on: 'cape', weight: 0, worth: 2, guard: { torso: 0.1 }, lasts: 14, like: 'mantle', page: 'fur', dye: [0.2, 0.21, 0.25], iron: ['plumage'], falls: 'plumes', gives: { aside: 0.8 } },
  // What the Void has been in. void: how much of it there is, see src/data/taint.js. gives: what it changes in him (src/game/growth.js)
  blackmail: { on: 'top', weight: 0, worth: 3, guard: { torso: 0.42, arms: 0.34 }, like: 'shirt', page: 'mail', dye: [0.2, 0.21, 0.24], void: 1 },
  blackboots: { on: 'legs', weight: 0, worth: 3, guard: { legs: 0.3 }, like: 'boots', dye: [0.035, 0.04, 0.05], void: 1, gives: { aside: 0.4 } },
  blackhood: { on: 'cape', weight: 0, worth: 3, guard: { head: 0.24, torso: 0.06 }, like: 'hood', dye: [0.12, 0.125, 0.15], void: 1.2, gives: { seen: 0.5 } },
  blackcoat: { on: 'top', weight: 0, worth: 3, guard: { torso: 0.24, arms: 0.24 }, like: 'coat', dye: [0.16, 0.165, 0.19], void: 1, gives: { back: 1.2 } },
  ...MORE_WEAR, ...LATER_WEAR,
};
export const cutOf = (id) => GEAR[id]?.like || id;
// Nothing of what he has on his head is seen under it.
export const covered = (look) => cutOf(look?.cape) === 'hood' || !!GEAR[look?.cape]?.hides;
export const FOUND = Object.keys(GEAR).filter((id) => (GEAR[id].worth === 1 || GEAR[id].worth === 2) && !GEAR[id].own);
export const DARK = Object.keys(GEAR).filter((id) => GEAR[id].void && id !== 'sheet');
export const ON = ['top', 'legs', 'cape'], BARE = { top: 'shirt', legs: 'rags', cape: null };
// A cape that has been in the black of a breach (game/rift.js) is still the same cape, and it has no colour left. What hunts him does not see it well, and he does not stay himself for long under it.
//   seen     how much is left of what the regard gains (game/regard.js)         sent   and of what brings the next hunt closer (game/hunt.js)
//   eyes     how far those who are sent can see him, of what they would see otherwise (actors/enemy.js)
//   mind     what it takes from him every second he has it on, and for good (game/mind.js)
//   mire     what is left of his steps in a breach: it does not hold him, and takes nothing from him
export const BLACK = [0.05, 0.055, 0.065], VEILED = { seen: 0.4, sent: 0.5, eyes: 0.5, mind: 1 / 260, forever: 1 / 1500, mire: 0.8 };
const SHEET = [0.21, 0.215, 0.245];                                                           // black by nature: it is a cloth like another, and it has been under the dust
export const capeDye = (look) => (look?.black ? BLACK : look?.cape === 'sheet' ? SHEET : GEAR[look?.cape]?.dye || look?.dyes?.cape);
// What falls from a wimple is not the linen of the wimple.
export const fallDye = (look) => (!look?.black && GEAR[look?.cape]?.cloth) || capeDye(look);
// The same things on, whoever wears them.
export const sameWear = (a, b) => !a?.black === !b?.black && !a?.her === !b?.her && a?.as === b?.as && ON.every((k) => a?.[k] === b?.[k]);

// How much of a blow stays in the cloth, by segment of the body (SEG, src/anim/skeleton.js).
export const COVERS = { torso: [0, 1], head: [2], arms: [3, 4, 5, 6], legs: [7, 8, 9, 10] };
export function guardOf(look) {
  return covers(ON.map((p) => GEAR[look[p]]?.guard));
}
// The same for any list of guards: a garment well or badly made has its own (defOf, weapons.js). However much iron there is on him, a part of the blow goes through: MOST.
export const MOST = 0.75, WEARY = 0.04;
export function covers(guards) {
  const out = new Float32Array(12);
  for (const g of guards) for (const k in g || {}) for (const s of COVERS[k]) out[s] += g[k];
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

// The iron that is strapped over what he has on.
export const ironOf = (look) => ON.flatMap((p) => GEAR[look?.[p]]?.iron || []);
// look: { hair, beard, top, legs, cape, dyes: { hair, skin, shirt, top, legs, feet, cape, arms: what they are covered with, in a gown }, singed: his gown has been too near a fire, flayed, black: his cape has been in a breach, empty: only what is on his back, and nobody in it }. Gives back the meshes to put together: { file, mesh, page, slot, dye }, what covers what, and the cape that hangs.
// flayed: he has scratched himself to the bone. The same body with another page: what is under the skin.
export function layersOf(look) {
  const top = cutOf(look.top), legs = cutOf(look.legs), cape = GEAR[look.cape]?.crown && !GEAR[look.cape].like ? null : cutOf(look.cape), stuff = (p) => GEAR[look[p]]?.page, tint = (p, d) => GEAR[look[p]]?.dye || d, coat = top === 'coat', gown = top === 'gown', skirts = top === 'skirts', hood = cape === 'hood', sleeves = look.dyes?.arms && gown ? look.dyes.arms : GEAR[look.top]?.arms, d = { ...look.dyes, top: tint('top', look.dyes?.top), legs: tint('legs', look.dyes?.legs), feet: tint('legs', look.dyes?.feet) }, wool = capeDye(look), out = [], closed = new Set(), mask = TOP | (hood ? HOOD : cape || coat ? MANTLE : 0) | (top === 'jerkin' ? JERKIN : 0) | (coat ? COAT : 0);
  const add = (file, mesh, slot, dye, page = null) => out.push({ file, mesh, page: page || (look.flayed && slot === 'flesh' ? 'flayed' : file), slot: SLOT[slot], dye: dye || null }), close = (l) => l.forEach((p) => closed.add(p));
  if (look.empty) { add(top, top, top === 'shirt' && !stuff('top') ? 'shirt' : 'top', d.top, stuff('top')); return { list: out, mask: 0, closed, hang: null }; }                       // nobody is in it
  if (hood) { add('hood', 'hood', 'cape', wool, stuff('cape')); if (!coat) add('hood', 'strap', 'cape', wool, stuff('cape')); add('hood', 'cuts', 'cape', wool, stuff('cape')); close(HOOD_CUTS); }
  else { const under = sleeves && GEAR[look.cape]?.hides; add('body', 'head', under ? 'shirt' : 'flesh', under ? sleeves : d.skin); if (look.hair && !skirts) add(look.hair, look.hair, 'hair', d.hair); if (look.beard) add(look.beard, look.beard, 'beard', d.hair); }
  if (!hood && (cape || coat)) add('mantle', 'mantle', 'cape', cape ? wool : NAVY, stuff('cape'));          // the coat alone still has its own shoulders
  if (coat) { add('coat', 'coat', 'top', d.top); add('coat', 'cuts', 'top', d.top); close(COAT_CUTS); }
  else if (gown) { if (sleeves) add('body', 'arms', 'shirt', sleeves); else add('body', 'arms', 'flesh', d.skin); add('gown', 'gown', 'top', d.top, look.singed ? 'singed' : null); }        // what the women one meets have on: nothing is worn under it, and nobody finds one
  else if (skirts) { add('body', 'arms', 'flesh', d.skin); add('skirts', 'skirts', 'top', d.top); add('skirts', 'linen', 'shirt', d.shirt); add('skirts', 'locks', 'hair', d.hair, 'hair_mane'); }                  // tucked up, with a kerchief, an apron and a bag: the kerchief leaves some of her hair out
  else { if (sleeves) add('body', 'arms', 'shirt', sleeves); else add('body', 'arms', 'flesh', d.skin); if (top === 'shirt' && stuff('top')) add('shirt', 'shirt', 'top', d.top, stuff('top')); else add('shirt', 'shirt', 'shirt', d.shirt); if (top === 'jerkin') add('jerkin', 'jerkin', 'top', d.top, stuff('top')); }
  if (gown) add('body', 'legs', 'flesh', d.skin);
  else if (skirts) add('body', 'legs', 'feet', d.feet, look.flayed ? 'flayed' : null);
  else if (legs === 'boots') { add('boots', 'boots', 'feet', d.feet); if (coat) add('boots', 'hose', 'feet', d.feet); else add('breeches', 'breeches', 'legs', d.legs); add('boots', 'cuts', 'feet', d.feet); close(BOOT_CUTS); }
  else if (legs === 'hose') add('hose', 'hose', 'legs', d.legs, stuff('legs'));
  else { add('body', 'legs', 'flesh', d.skin); add('rags', 'rags', 'legs', d.legs); }
  add('body', 'cuts', 'flesh');
  return { list: out, mask, closed, hang: GEAR[look.cape]?.short ? null : GEAR[look.cape]?.falls || (hood ? 'hero' : cape === 'cloak' || cape === 'sheet' ? cape : null) };
}

// The colour of the iron somebody has on, and how much of the sky its edges catch (Body.plates). metal: one of these, or that of everybody.
export const METAL = { black: [[0.36, 0.36, 0.41], 2.4], dark: [[0.62, 0.62, 0.68], 1.7], brown: [[0.62, 0.49, 0.36], 1.7] };
export const metalOf = (look) => METAL[look?.metal] || [[1, 1, 1], 1];
// Somebody in particular (survivors.js): what is his takes the place of what chance had given him. as: who, so that the same clothes on two men are not taken for the same.
export const somebodyElse = (look, id, own) => ({ ...look, ...own, dyes: { ...look?.dyes, ...own?.dyes }, as: id });
// Somebody else, every time. rng: of the life that begins.
const SHADES = [[1, 1, 1], [1.5, 1.32, 1.12], [2.1, 1.75, 1.3], [0.62, 0.62, 0.66], [1.9, 1.85, 1.85], [1.55, 0.98, 0.7]], CLOTH = [[1, 1, 1], [1, 0.95, 0.86], [0.9, 0.93, 0.98], [0.96, 0.9, 0.84]], WOOL = [[1, 1, 1], [0.86, 0.98, 0.9], [1.12, 0.98, 0.86], [0.82, 0.86, 0.98]], SKIN = [[1, 1, 1], [0.93, 0.9, 0.88], [1.04, 1, 0.97], [0.84, 0.77, 0.72]];
export function somebody(rng) {
  const p = (l) => l[Math.floor(rng.next() * l.length)];
  return { hair: p(HAIR), beard: rng.next() < 0.6 ? p(BEARD) : null, top: BARE.top, legs: BARE.legs, cape: BARE.cape, dyes: { hair: p(SHADES), skin: p(SKIN), shirt: p(CLOTH), legs: p(WOOL) } };
}
// One of those who have scratched themselves to the bone, in what is left of his clothes. as: which ones, any if it is not said.
export const FOLK = {
  plain: { top: 'shirt', legs: 'rags', cape: null }, worker: { top: 'jerkin', legs: 'rags', cape: null }, shawl: { top: 'shirt', legs: 'rags', cape: 'mantle' },
  booted: { top: 'jerkin', legs: 'boots', cape: null }, soldier: { top: 'coat', legs: 'boots', cape: null }, reaper: { top: 'shirt', legs: 'rags', cape: 'hood' },
};
const VILLAGE = ['plain', 'worker', 'shawl', 'booted', 'reaper'];
const FILTH = [[0.42, 0.4, 0.385], [0.33, 0.325, 0.325], [0.47, 0.43, 0.39], [0.37, 0.32, 0.3]], MUD = [[0.58, 0.56, 0.54], [0.46, 0.47, 0.48], [0.64, 0.57, 0.5]], NIGHT = [[0.36, 0.36, 0.38], [0.29, 0.28, 0.28], [0.44, 0.4, 0.37]], OPEN = [[1, 1, 1], [0.86, 0.8, 0.78], [0.66, 0.6, 0.6], [0.44, 0.41, 0.43]];      // the last one is turning black
const ARMY = [[0.5, 0.44, 0.42], [0.42, 0.37, 0.36], [0.55, 0.47, 0.42]];                                 // what the rain has left of one colour
export function soldier(rng, cape = false) { const l = villager(rng, 'soldier'), k = ARMY[Math.floor(rng.next() * ARMY.length)]; return { ...l, cape: cape ? 'mantle' : null, dyes: { ...l.dyes, top: k, cape: k, feet: [0.6, 0.58, 0.56] } }; }
export function villager(rng, as = null) {
  const p = (l) => l[Math.floor(rng.next() * l.length)], hair = rng.next() < 0.3 ? 'hair_mane' : null;
  return { flayed: true, hair, beard: null, ...FOLK[as || p(VILLAGE)], dyes: { skin: p(OPEN), shirt: p(FILTH), top: p(MUD), legs: p(MUD), cape: p(NIGHT), hair: p(MUD) } };
}
// The man who was cutting his own face out of a block (tailleur, src/world/scenes.ruines.js). The dust of it is on him from head to foot.
export const CUTTER = { hair: 'hair_short', beard: 'beard', top: 'jerkin', legs: 'boots', cape: null, dyes: { hair: [1.4, 1.7, 2.1], skin: [0.46, 0.47, 0.48], shirt: [0.42, 0.42, 0.41], top: [0.62, 0.68, 0.72], legs: [0.74, 0.62, 0.5], feet: [0.6, 0.66, 0.7] } };
// The one who sits beside the road (game/behind.js). One hardly sees that there is still a face.
export const HOODED = { hair: null, beard: null, ...FOLK.reaper, dyes: { skin: [0.62, 0.6, 0.58], shirt: [0.3, 0.29, 0.29], legs: [0.34, 0.33, 0.33], cape: [0.3, 0.29, 0.29] } };
// He buries the others. Good leather, good boots, all of it the colour of the earth he turns, and a long beard on what has been bone for a while. His hat is in gear.json.
const DRIED = [[1.2, 1.85, 2.05], [1.05, 1.5, 1.6]], SOIL = [[0.46, 0.43, 0.4], [0.38, 0.37, 0.36], [0.5, 0.44, 0.37]];
export function spademan(rng) { const p = (l) => l[Math.floor(rng.next() * l.length)]; return { flayed: true, hair: null, beard: rng.next() < 0.6 ? 'beard_long' : null, top: 'jerkin', legs: 'boots', cape: null, dyes: { skin: p(DRIED), shirt: p(FILTH), top: p(SOIL), legs: p(SOIL), feet: [0.62, 0.58, 0.55], hair: [1.5, 1.55, 1.6] } }; }
// She goes along the lines the tide has left, with the others, and picks up teeth (game/ai/ramasseuse.js). Her skirts are tucked up, her sleeves are rolled up, and the mud has dried on her legs.
const GOWNS = [[0.24, 0.225, 0.22], [0.2, 0.22, 0.28], [0.29, 0.225, 0.19], [0.27, 0.275, 0.28]], LAUNDRY = [[0.86, 0.84, 0.8], [0.74, 0.74, 0.76], [0.8, 0.73, 0.62]], LOCKS = [[0.35, 0.3, 0.28], [0.62, 0.6, 0.6], [0.24, 0.22, 0.21]], SILTED = [[0.52, 0.55, 0.55], [0.44, 0.47, 0.48]];
export function picker(rng) { const p = (l) => l[Math.floor(rng.next() * l.length)]; return { flayed: true, hair: null, beard: null, top: 'skirts', legs: 'rags', cape: null, dyes: { skin: p(OPEN), hair: p(LOCKS), top: p(GOWNS), shirt: p(LAUNDRY), feet: p(SILTED) } }; }
// One whom the Void has taken hold of. His flesh is as black as theirs, and what he had on that day is still there: the linen of longues, the apron of gueule. was: what he was wearing, when that is known.
const GONE = [[0.2, 0.19, 0.21], [0.25, 0.22, 0.23]], LINENS = [[0.86, 0.84, 0.8], [0.72, 0.72, 0.74], [0.8, 0.72, 0.6]];
export function taken(rng, type, was = null) {
  const p = (l) => l[Math.floor(rng.next() * l.length)]; if (type === 'geant') return was || villager(rng, 'worker');
  const pale = p(LINENS), skin = p(GONE); if (was) return { ...was, cape: null, dyes: { ...was.dyes, skin } };
  const mouth = type === 'gueule', gown = !mouth && rng.next() < 0.5; return { flayed: true, hair: mouth ? null : gown ? 'hair_mane' : p([null, 'hair_mane']), beard: null, top: mouth ? 'jerkin' : gown ? 'gown' : 'shirt', legs: 'rags', cape: null, dyes: { skin, shirt: pale, top: gown ? pale : p(MUD), legs: p(MUD), hair: skin } };
}
// He was to die that morning (game/scaffold.js). They had taken his coat.
export const LIVING = { hair: 'hair_short', beard: 'beard', top: 'shirt', legs: 'boots', cape: null, dyes: { hair: [0.6, 0.52, 0.45], skin: [1, 0.93, 0.87], shirt: [0.6, 0.55, 0.48], legs: [0.5, 0.45, 0.4] } };
// The old man who digs (game/digger.js): there is nothing on him that was not made to work in.
export const DIGGER = { hair: null, beard: 'beard', top: 'jerkin', legs: 'boots', cape: null, dyes: { hair: [1.1, 1.08, 1.04], skin: [1.02, 0.96, 0.9], shirt: [0.7, 0.62, 0.52], top: [0.5, 0.42, 0.34], legs: [0.46, 0.4, 0.34] } };
// The tall one of the clearing (game/pack.js). There is nothing on him any more, and he is as black as what made him.
export const KEEPER = { flayed: true, hair: null, beard: null, top: null, legs: 'rags', cape: null, dyes: { skin: [0.2, 0.19, 0.21], legs: [0.1, 0.1, 0.11] } };      // what keeps Malthaus
export const GAUNT = { flayed: true, hair: null, beard: null, top: null, legs: 'rags', cape: null, dyes: { skin: [0.2, 0.19, 0.21] } };
// He was at court. The wine of the cloth has gone brown, the leather is still good, and he has kept his hair.
const COLOURS = [[1.5, 0.36, 0.3], [0.66, 0.74, 0.32], [1.5, 0.98, 0.34], [1.05, 0.46, 0.66]], FINE = [[0.5, 0.44, 0.4], [0.36, 0.33, 0.32]];
export function courtier(rng) { const p = (l) => l[Math.floor(rng.next() * l.length)]; return { flayed: true, hair: 'hair_mane', beard: rng.next() < 0.3 ? 'beard' : null, top: 'coat', legs: 'boots', cape: null, dyes: { skin: p(OPEN), top: p(COLOURS), legs: p(FINE), hair: p(MUD) } }; }
// The woman who sings to a cradle. She has been there long enough for her clothes to have lost their colour.
export const MOTHER = { hair: 'hair_tied', beard: null, top: 'gown', legs: 'rags', cape: 'mantle', dyes: { hair: [0.5, 0.43, 0.38], skin: [1.3, 1.36, 1.44], top: [0.66, 0.62, 0.6], cape: [0.6, 0.54, 0.5] } };
// Those of the night who are still human (game/ai/seigneur.js): men and women, each in the iron of a house. Black wool that somebody has pressed, and faces that have not been out in the sun for a long time. metal: the colour of the iron.
const HOUSES = [
  { top: 'harnois', legs: 'jambieres', cape: 'cloak', metal: 'black' }, { top: 'epaule', legs: 'jambieres', cape: 'cloak', metal: 'dark' },
  { top: 'cuirass', legs: 'greaves', cape: 'mantle', metal: 'black' }, { top: 'scales', legs: 'chausses', cape: 'cloak', metal: null }, { top: 'harnois', legs: 'jambieres', cape: 'mantle', metal: 'brown' },
], PRESSED = [[0.2, 0.2, 0.23], [0.34, 0.12, 0.12], [0.2, 0.24, 0.32], [0.3, 0.28, 0.27]], COMBED = [[0.36, 0.33, 0.32], [1.5, 1.32, 1.12], [2.1, 1.9, 1.6], [0.62, 0.62, 0.66]];
export function highborn(rng) {
  const p = (l) => l[Math.floor(rng.next() * l.length)], her = rng.next() < 0.5, { metal, ...house } = p(HOUSES), wool = p(PRESSED);
  return { her, metal, look: { hair: her ? p(['hair_tied', 'hair_mane']) : p(['hair_short', 'hair_tied', 'hair_mane']), beard: her || rng.next() < 0.6 ? null : 'beard', ...house, dyes: { hair: p(COMBED), skin: p([[1.24, 1.27, 1.32], [1.16, 1.18, 1.24]]), shirt: [0.7, 0.7, 0.74], top: wool, legs: [0.3, 0.3, 0.32], feet: [0.3, 0.3, 0.32], cape: wool } } };
}
// The two who fight over the chest (game/brawl.js): they were on the road together, and one tells them apart by their coats.
export const SWORDSMEN = [
  { hair: 'hair_short', beard: 'beard', top: 'jerkin', legs: 'boots', cape: null, dyes: { hair: [0.42, 0.34, 0.28], skin: [1.1, 1.06, 1.02], shirt: [0.9, 0.86, 0.8], top: [0.86, 0.74, 0.6], legs: [0.6, 0.56, 0.52] } },
  { hair: null, beard: null, top: 'shirt', legs: 'boots', cape: 'mantle', dyes: { hair: [0.5, 0.46, 0.42], skin: [1.2, 1.16, 1.12], shirt: [0.8, 0.8, 0.84], top: [0.8, 0.8, 0.84], legs: [0.45, 0.45, 0.5], cape: [0.5, 0.52, 0.6] } },
];
// She kneels on the cliffs behind the second sword (game/duel.js). Black wool, good linen, and she has looked after them.
export const DUELLIST = { hair: 'hair_tied', beard: null, top: 'gown', legs: 'rags', cape: 'mantle', dyes: { hair: [0.5, 0.45, 0.4], skin: [1.24, 1.26, 1.3], top: [0.62, 0.6, 0.64], cape: [0.42, 0.4, 0.43] } };
// Somebody one has been, where he has stayed. His own clothes, so that he is known at first sight, after the rain, the ground and his own nails.
// far: the void has looked back at him. What it has touched is darker than what only the Veil has gnawed.
export function former(look, far = false) {
  const k = far ? 0.82 : 1, d = look?.dyes || {}, old = (c, r, g, b) => (c || [1, 1, 1]).map((v, i) => v * [r, g, b][i] * k);
  return { ...BARE, hair: null, beard: null, ...look, flayed: true, dyes: { hair: old(d.hair, 0.62, 0.6, 0.6), skin: OPEN[far ? 3 : 1], shirt: old(d.shirt, 0.6, 0.555, 0.52), top: old(d.top, 0.78, 0.74, 0.7), legs: old(d.legs, 0.74, 0.7, 0.67), cape: old(d.cape, 0.8, 0.76, 0.74) } };
}
// The same somebody, read back from a save: only what exists is kept.
export function cleanLook(l) {
  if (!l || typeof l !== 'object') return null;
  const known = (v, list) => (list.includes(v) ? v : null), worn = (p) => (typeof l[p] === 'string' && Object.hasOwn(GEAR, l[p]) && GEAR[l[p]].on === p ? l[p] : BARE[p]), dyes = {};
  for (const k of ['hair', 'skin', 'shirt', 'top', 'legs', 'cape']) { const d = l.dyes?.[k]; if (Array.isArray(d) && d.length === 3 && d.every((x) => Number.isFinite(x) && x >= 0 && x <= 4)) dyes[k] = [...d]; }
  return { hair: known(l.hair, HAIR), beard: known(l.beard, BEARD), top: worn('top'), legs: worn('legs'), cape: worn('cape'), dyes, ...(l.black === true && { black: true }), ...(l.her === true && { her: true }), ...(l.flayed === true && { flayed: true }), ...(Object.hasOwn(METAL, l.metal ?? '') && { metal: l.metal }) };
}
// The dead knight of the nave: a long black coat under the iron, and bare bone wherever there is neither.
export const KNIGHT = { flayed: true, hair: null, beard: null, top: 'coat', legs: 'boots', cape: null, dyes: { skin: [1.35, 2.5, 3], top: [0.1, 0.09, 0.085], legs: [0.1, 0.09, 0.085], feet: [0.2, 0.22, 0.26], cape: [0.42, 0.42, 0.44] } };
