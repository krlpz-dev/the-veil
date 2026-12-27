// The way: a stretch of one country, then another one, and nobody knows how long it is. Which places come, in which order and by which exits is drawn from the seed before he wakes.
// How strong those he will meet are is not: that belongs to what looks at him, and is only known when he gets there (src/game/regard.js). Until then,
//   step    1..9, what it would be for somebody who neither hurries nor lingers       place   the number of the place in the run, from 1
//   climb   how much harder this place is than the first ones, by how far it is and how many countries lie behind it (src/data/climb.js)
//   odd     1: somebody far too strong for this place stands in it, and nothing says so. -1: somebody weaker
import { makeRng, hash } from '../core/rng.js';
import { clamp } from '../core/mathx.js';
import { ideaOf, sceneNames, SCENES } from './scenes.js';
import { campNames } from './camps.js';
import { defaultBudget } from './garrison.js';
import { MEETS, suits } from '../data/meets.js';
import { climbs } from '../data/climb.js';
import { APART as SPACED, CHANCE, DOORS, KINDS, MOST, WIDE } from '../data/dungeons.js';
import { below } from './donjon.js';
import { ASKED, ENDS, GATES, QUESTS } from '../data/quests.js';
import { SIGNS, shown } from '../data/signs.js';
import { LIES, SHARE, WAITS, WHERE, LEAVES, has } from '../data/leaves.js';
import { BURNT } from '../data/dealer.js';
import { lies } from '../game/bodies.js';
import { BURNS, EVENT, HASTE, FIRST as OPENS, FURTHER, PLACES, ROAD, SIGN, WALL, comesBack, isNew, longAgo, opening } from '../data/seldom.js';

export const STEPS = 9;
export const CROWD = ['meute', 'embuscade'], QUIET = ['feu', 'page', 'silence'];
const LEADS = { foret: ['village', 'ruines', 'falaises', 'cavernes', 'ville', 'ville', 'ville'], village: ['foret', 'ruines', 'falaises', 'crypte', 'greve', 'ville', 'ville', 'ville'], ruines: ['foret', 'village', 'falaises', 'falaises', 'crypte', 'cavernes', 'greve', 'abbaye', 'abbaye', 'forges', 'forges', 'ville', 'ville'], falaises: ['foret', 'village', 'ruines', 'cavernes', 'greve', 'ville', 'forges', 'forges'], crypte: ['ruines', 'village', 'foret', 'cavernes', 'ville', 'abbaye', 'abbaye', 'abbaye'], cavernes: ['foret', 'falaises', 'crypte', 'greve', 'forges', 'forges', 'forges'], ville: ['foret', 'village', 'ruines', 'falaises', 'falaises', 'forges', 'forges'], forges: ['foret', 'falaises', 'falaises', 'cavernes', 'crypte', 'abbaye', 'abbaye'], abbaye: ['foret', 'crypte', 'falaises', 'village', 'ville', 'ville'], greve: ['falaises', 'village', 'cavernes', 'ville', 'ville'], camp: ['village', 'falaises', 'crypte', 'foret', 'ville', 'abbaye', 'forges'], domaine: ['crypte', 'falaises', 'cavernes', 'foret'], cour: ['falaises', 'crypte', 'foret', 'cavernes', 'greve', 'forges', 'abbaye', 'ville'] }, STRETCH = [3, 5];      // which countries one comes to from there (twice: twice as often); places in one country before the next one
// Those who wait on the way, each one harder than the one before. Every one of them ends a stretch of the country he belongs to, with a fire in front of him: the dead knight in his nave, the veiled noble in the court, and those who keep the Eye, in the last one. The way goes there as soon as it has gone GAP places since the one before.
export const GUARDS = ['ruines', 'cour', 'cour']; const GAP = 7;
// Two countries that belong to one part of the way: the camp of those who were beaten there comes after the dead knight, and the park of the Nobles before their court. How often each of them is on the way. There is room in them for what takes several places (src/data/quests.js).
const AFTER = { camp: 0.6, domaine: 0.62 }, LONG = [4, 5], LARGE = new Set(['ville', 'forges', 'abbaye']);
const STARTS = Object.entries(SCENES).flatMap(([land, l]) => Object.keys(l).filter((k) => l[k].wake).map((k) => [land, k]));
const WISH = { solitude: 28, meute: 18, embuscade: 16, silence: 12, feu: 14 };
const LEARNS = [3, 4], APART = 2, OFTEN = 0.6;                                  // the first page is offered there, counted from 0, so that he has time to become somebody else; places between two of them, and then how often there is one
const FOLLOWS = [3, 5], AGAIN = [6, 8], SITS = { feu: 3, solitude: 2 };          // whoever sells: where he is met first, counted from 0, and how many places later he is met again; where he sits down
const ALSO = 0.26;                                                               // how often whoever can also be found where a pack was is among them: he would be there every time
const PATIENT = 0.8, FIRST = 1;                                                                // nobody stands beside the way before that place, counted from 0: he has to learn how to walk
const FORK = 0.68, STRANGE = 0.14;                                              // how often two ways lead out when what comes next allows it; how often somebody does not belong there

// The country of each place, from the one where he was hidden: those he has not seen yet come first. ends: the places of GUARDS, counted from 0.
// soon, at: what waits for him (begins) is in that country, at that place, counted from 0.
function lands(r, first, soon = first, at = -1) {
  const out = [], ends = [], seen = new Set(); let b = first, from = 0; if (soon !== first) { for (let k = at; k > 0; k--) out.push(b); seen.add(b); b = soon; }
  for (;;) {
    for (let k = Math.max(r.int(...(AFTER[b] || LARGE.has(b) ? LONG : STRETCH)), out.length ? 0 : at + 1); k > 0; k--) out.push(b); let to = GUARDS[ends.length], past = false;
    if (b === to && out.length - from >= GAP) { ends.push(out.length - 1); from = out.length; past = ends.length === 1; to = GUARDS[ends.length]; if (!to) return { land: out, ends }; }
    seen.add(b); const l = LEADS[b].filter((q) => q !== to), fresh = l.filter((q) => !seen.has(q)), near = b !== to && out.length - from >= GAP - STRETCH[0];
    b = past && !seen.has('camp') && r.chance(AFTER.camp) ? 'camp' : near && ends.length === 1 && !seen.has('domaine') && r.chance(AFTER.domaine) ? 'domaine' : near ? to : r.pick(fresh.length ? fresh : l);
  }
}

// What each place is: [one kind] or [two, one for each exit]. After a crowd one breathes; a fire is never very far; nobody meets three lonely ones in a row. The first black page comes early, and always beside another way: nobody has to look.
// ends: where somebody waits for him, the knight first. at, event: what is there is already known, and there is only that.
function kinds(r, n, ends, start, first, at = -1, event = null) {
  const last = { fire: 1, page: 0, silence: 2, alone: 0, crowd: false }, out = [], l = r.pick(LEARNS), learns = l === at ? LEARNS.find((i) => i !== at) : l;
  const draw = (w) => { let s = 0, q; for (const k in w) s += w[k]; if (!s) return null; q = r.next() * s; for (const k in w) if (w[k] && (q -= w[k]) <= 0) return k; return null; };
  for (let i = 0; i < n; i++) {
    let list;
    if (i < 2) list = [i || !start ? 'solitude' : 'depart']; else if (ends.includes(i)) list = [i === ends[0] ? 'solitude' : 'boss']; else if (ends.includes(i + 1)) list = ['feu'];                             // there is always a fire in front of them
    else if (i === at) list = [event]; else if (i === 2) list = first ? ['meute'] : r.shuffle(CROWD);
    else {
      const w = { ...WISH }; if (last.crowd) w.meute = w.embuscade = 0; if (last.alone > 1) w.solitude = 0; if (last.silence < 3) w.silence = 0; const lit = last.fire < 3 || (ends.includes(i + 2) && last.fire < 6); w.feu *= lit ? 0 : 1 + (last.fire - 3) * 1.2;
      if (last.fire > 5) w.solitude = w.meute = w.embuscade = w.silence = 0;
      const reads = i === learns || (i > learns && last.page >= APART && r.chance(OFTEN)), a = reads ? 'page' : draw(w), b = reads ? draw(w) : !r.chance(FORK) ? null : CROWD.includes(a) ? CROWD.find((k) => k !== a) : a === 'solitude' ? null : draw({ feu: lit ? 0 : 1, silence: last.silence < 3 ? 0 : 1, [a]: 0 });
      list = b ? r.shuffle([a, b]) : [a];
    }
    last.crowd = CROWD.includes(list[0]); last.alone = list[0] === 'solitude' ? last.alone + 1 : 0; for (const [k, v] of [['fire', 'feu'], ['page', 'page'], ['silence', 'silence']]) last[k] = list.includes(v) ? 0 : last[k] + 1;
    out.push(list);
  }
  return out;
}

// The former body waits where it fell. The way goes through that very place again when there is a place like it about as far; otherwise he is somewhere in the same country.
// Gives back the nodes that are the very same place, which already know their scene, or null. The nave belongs to the knight (GUARDS), and there is one in a life.
const FIGHTS = ['solitude', ...CROWD], NAVE = 'colonnade';
// near: he is as close to the beginning as he can be.
function grave(steps, dead, near = false) {
  if (near) { const l = steps.find((s, i) => i > 1 && i < steps.length - 1 && s.every((n) => FIGHTS.includes(n.kind) && !n.rare && !n.knight)); for (const n of l || []) { n.precedent = dead; n.odd = 0; } return null; }
  if (dead.buried) return laid(steps, dead);
  const at = clamp((dead.place || Math.round(dead.step * 1.6)) - 1, 2, steps.length - 3), here = dead.at && dead.at.scene !== NAVE && sceneNames(dead.at.biome, dead.at.kind, dead.at.ways).includes(dead.at.scene) ? dead.at : null, loud = (l) => l?.some((n) => CROWD.includes(n.kind)); let row = -1, same = false, least = 1e9;
  for (let i = 2; i < steps.length - 1; i++) {
    const l = steps[i]; if (!l.every((n) => FIGHTS.includes(n.kind) && !n.rare && !n.knight)) continue;
    const land = !here || l[0].biome === here.biome, it = !!here && land && steps[i + 1].length === here.ways && !(CROWD.includes(here.kind) && (loud(steps[i - 1]) || loud(steps[i + 1]))), far = Math.abs(i - at) + (land ? 0 : 6) + (it ? 0 : 3);
    if (far < least) { least = far; row = i; same = it; }
  }
  if (row < 0) return null;
  for (const n of steps[row]) { n.precedent = dead; n.odd = 0; if (same) { Object.assign(n, { kind: here.kind, scene: here.scene, seed: here.seed, same: true, ...(here.wide && { wide: true }), ...(here.below && { below: here.below }) }); n.budget = defaultBudget(n); } }
  return same ? steps[row] : null;
}

// He had paid for his grave: he lies in the forest with all those the old man has buried, and not far. Where the way does not go through the forest, wherever there is earth.
const EARTH = { foret: 0, village: 2, camp: 2, domaine: 2, ville: 4, forges: 5, abbaye: 1, ruines: 3, falaises: 3, greve: 4, crypte: 6, cavernes: 6, cour: 7 }, EARLY = 4;
function laid(steps, dead) {
  let row = null, least = 1e9; for (let i = 2; i < steps.length - 1; i++) { const l = steps[i]; if (!l.every((n) => FIGHTS.includes(n.kind) && !n.rare && !n.knight)) continue; const far = Math.max(0, i - EARLY) + Math.max(...l.map((n) => EARTH[n.biome] ?? 4)) + (l.some((n) => CROWD.includes(n.kind)) ? 0.5 : 0); if (far < least) { least = far; row = l; } }
  for (const n of row || []) { n.precedent = dead; n.odd = 0; } return null;
}

// Somebody follows all this and sells what he finds. He comes back often enough to be waited for, only sits down where nobody fights, and is always at the last fire. Of two ways, one leads to him.
function follows(steps, r, always) {
  if (always) { for (const n of steps.flat()) if (SITS[n.kind] && !n.precedent && !n.rare && !n.knight) n.trader = true; return; }
  const last = steps.length - 2, seats = (i) => (steps[i] || []).filter((n) => SITS[n.kind] && !n.precedent && !n.rare && !n.knight), sits = (i) => { const l = seats(i), all = l.reduce((v, n) => v + SITS[n.kind], 0); let q = r.next() * all; const n = l.find((n) => (q -= SITS[n.kind]) <= 0) || l[0]; if (n) n.trader = true; };
  for (let want = r.int(...FOLLOWS), low = FOLLOWS[0], by = [0, -1, 1, -2, 2, 3]; ; by = [0, 1, -1, 2, 3, 4]) {      // nowhere to sit there: a place close to it
    const i = by.map((d) => want + d).find((i) => i >= low && i <= last - 2 && seats(i).length); if (i === undefined) break; sits(i); low = i + AGAIN[0]; want = i + r.int(...AGAIN);
  }
  sits(last);
}

// What takes several places (QUESTS): the country has room for it, its places come one after the other, and all the ways lead there. It takes nothing away from anybody: neither a fire, nor a page, nor whoever waits or sells. used: the scenes that have been taken already.
// only: the one a tester wants to see.
const ROOM = 7;                                                // how many places without a fire there may be
function tasks(steps, r, meta, used, only = null) {
  const lit = (i) => steps[i].some((n) => n.kind === 'feu'), dark = (i) => { let a = i, b = i; while (a > 0 && !lit(a - 1)) a--; while (b < steps.length - 1 && !lit(b + 1)) b++; return b - a + 1; };
  const free = (i) => i > 2 && i < steps.length - 2 && !steps[i - 1].some((n) => n.same) && steps[i].every((n) => !(n.knight || n.rare || n.opens || n.precedent || n.trader || n.first || n.quest || n.scene || n.kind === 'boss')) && (!steps[i].some((n) => n.kind === 'page') || (steps[i].length > 1 && i > 5)) && (!lit(i) || (steps[i].length > 1 && dark(i) <= ROOM));
  // Never two crowds in a row: whoever is next to one that has to be there leaves some room round it, when nothing holds him where he is.
  const crowds = (i) => !!steps[i]?.every((n) => /meute|embuscade/.test(n.kind)), loose = (n) => !(n.knight || n.rare || n.opens || n.precedent || n.first || n.quest || n.scene || n.meet), next = (i) => [i - 1, i + 1].filter(crowds), calm = (i, kind) => !/meute|embuscade/.test(kind) || next(i).every((j) => steps[j].some(loose));
  const eases = (i) => { for (const j of next(i)) { const n = steps[j].find(loose); if (n) { n.kind = 'solitude'; n.budget = defaultBudget(n); } } };
  const becomes = (i, { scene, kind, meet }, quest) => { const n = steps[i].find((q) => q.kind !== 'feu' && q.kind !== 'page') || steps[i][0]; steps[i] = [n]; for (const k of ['camp', 'mild']) delete n[k]; Object.assign(n, { id: String(i + 1), kind, scene, odd: 0, ...(meet && { meet }), ...(quest && { quest }) }); n.budget = defaultBudget(n); used.add(ideaOf(n.biome, scene)); if (/meute|embuscade/.test(kind)) eases(i); };
  for (let a = 0, b; a < steps.length; a = b) {
    const land = steps[a][0].biome; for (b = a + 1; b < steps.length && steps[b][0].biome === land; ) b++; const end = ENDS[land]; let last = b; if (end) { let i = b - 1; const good = (k) => free(k) && calm(k, end.kind); while (i > a && !good(i)) i--; if (good(i)) { becomes(i, end); for (const n of steps[i]) n.ends = true; last = i; } }
    const all = Object.keys(QUESTS).filter((id) => QUESTS[id].land === land && (!only || id === only)); if (!all.length) continue;
    const wants = only || r.chance(ASKED), fits = (parts, k, i) => { if (k === parts.length) return []; const { first, gap } = parts[k], l = first ? [a] : gap ? Array.from({ length: gap[1] - gap[0] + 1 }, (_, j) => i + gap[0] + j) : r.shuffle([a, a + 1, a + 2]); for (const j of l) if (j < b && free(j) && calm(j, parts[k].kind)) { const more = fits(parts, k + 1, j); if (more) return [j, ...more]; } return null; };
    if (wants) for (const id of r.shuffle(all)) { if (!only && !longAgo(meta, 'quest.' + id, 1)) continue; const { parts } = QUESTS[id], at = fits(parts, 0, 0); if (!at) continue; at.forEach((i, part) => becomes(i, parts[part], { id, part })); break; }
    const gate = GATES[land]; if (gate && a > 0 && free(a)) becomes(a, gate);
  }
}

// A stranger beside the way: one in a life at most, and in most lives nobody. When: src/data/seldom.js. Those he has never met come first, and whoever can only be in a few countries before the others.
// Of two ways, the other one leads to him as well when he could be there too. only: the one a tester wants to see, everywhere.
const comes = (l, key) => { for (const q of l) if (suits(q, key)) { q.meet = key; if (MEETS[key].scene) q.scene = MEETS[key].scene; } };
function strangers(steps, r, seed, only, meta, from = 0, dog = false) {          // dog: one waits for him already, beside somebody he has been
  const { n, meet, met } = meta.road || ROAD;
  if (only) { comes(steps.flat(), only); return; }
  const early = MEETS[HASTE.meet] && longAgo(meta, 'meet.' + HASTE.meet, 1) && meta.road?.lives?.['meet.' + HASTE.meet] === undefined ? HASTE.meet : null, there = early ? steps.map((l, i) => (i < FIRST || i >= steps.length - 2 ? 0 : l.filter((q) => suits(q, early)).length / l.length)) : [], i = there.indexOf(1) >= 0 ? there.indexOf(1) : there.findIndex((k) => k > 0); if (i > 0) { comes(steps[i], early); return; }
  if (meta.pawn) { const i = steps.findIndex((l, k) => k > 0 && k < steps.length - 2 && l.some((q) => suits(q, 'preteur'))); if (i > 0) { comes(steps[i], 'preteur'); return; } }      // something of his is still there (src/game/pawn.js)
  const last = steps.length - 2, begins = Math.max(FIRST, from, meet - n), next = steps.findIndex((l) => l[0].biome !== steps[0][0].biome), past = steps.findIndex((l, i) => i > next && l[0].biome !== steps[next][0].biome);
  for (const key of Object.keys(MEETS)) { const { second } = MEETS[key]; if (!second || next < 0 || !longAgo(meta, 'meet.' + key, 1) || !makeRng(hash(seed, 1013)).chance(second)) continue; for (let i = Math.max(begins, next); i < Math.min(last, past < 0 ? last : past); i++) if (steps[i].some((q) => suits(q, key))) { comes(steps[i], key); return; } }      // whoever is only in the second country comes before the others there
  const all = Object.keys(MEETS).filter((key) => MEETS[key].lands.length && !MEETS[key].second && !(dog && key === 'chien_garde') && !(n < MEETS[key].late) && longAgo(meta, 'meet.' + key, 1) && (MEETS[key].calm || r.chance(ALSO))), fresh = all.filter((key) => !met.includes(key)), old = comesBack(met, (key) => MEETS[key].dear).filter((key) => all.includes(key)), wants = isNew(met.length, r) ? [fresh, old] : [old, fresh];
  const draws = []; if (wants[0] === fresh) for (let i = begins; i < Math.min(last, begins + FURTHER); i++) draws.push([i, fresh]); for (let i = begins; i < last; i++) for (const l of wants) draws.push([i, l]);
  const own = fresh.filter((key) => MEETS[key].lands.length === 1 && LARGE.has(MEETS[key].lands[0])); if (own.length && r.chance(PATIENT)) for (let i = Math.min(last, SEEN) - 1; i >= begins; i--) draws.unshift([i, own]);      // the way seldom gets to those countries: whoever has never met the people there may wait for them
  for (const [i, l] of draws) {
    const some = l.filter((key) => steps[i].some((q) => suits(q, key))).map((key) => [key, (MEETS[key].dear ? 2 : 1) / Math.max(2, MEETS[key].lands.length) ** 2]); if (!some.length) continue;
    let v = r.next() * some.reduce((a, e) => a + e[1], 0); const [key] = some.find((e) => (v -= e[1]) <= 0) || some[0]; comes(steps[i], key); return;
  }
}

// Then what is only there to be seen, where nobody waits for him, and not in every life. Of two ways, the other one has it as well when it can.
function signs(steps, r, meta) {
  for (const key of Object.keys(SIGNS)) { const { needs } = SIGNS[key], whole = key === 'fresque' && has(meta, 'oeil'); if ((needs && !has(meta, needs)) || !r.chance(whole ? WALL : SIGN)) continue; const at = (land) => steps.filter((l) => l.some((n) => !n.sign && shown(n, key) && (!land || n.biome === land))), here = whole ? at('ruines') : [], free = here.length ? here : at(); if (free.length) for (const n of r.pick(free)) if (!n.sign && shown(n, key)) n.sign = key; }
}

// A leaf in the hand of Malthaus (src/data/leaves.js): one in a life at most. Of two ways, both have it. Nobody finds one in the first life of all.
function leaf(steps, r, meta) {
  const { n = 0, at = 0 } = meta.leaves || {}, sure = (meta.runs || 0) - at > WAITS; if (n >= LEAVES.length || !(meta.deaths > 0 || meta.victories > 0) || !(r.chance(SHARE) || sure)) return;
  const free = (q) => LIES.includes(q.kind) && !q.meet && !q.trader && !q.precedent && !q.knight && !q.quest, l = steps.filter((s) => s[0].place >= WHERE[0] && s[0].place <= WHERE[1] && s.some(free)); if (l.length) for (const q of r.pick(l)) if (free(q)) q.leaf = true;
}

// The burnt knight who sells black bones (src/game/dealer.js): in every life, as often as BURNS says. He sits where nobody else waits and where every way leads, and nothing says so. always: for testers.
const LATER = 3;                                                               // places
function burns(steps, r, always) {
  if (always) { for (const n of steps.flat()) if (SITS[n.kind] && !n.precedent && !n.rare && !n.knight && !n.quest) n.trader = BURNT; return; }
  const last = steps.length - 2, calm = (n) => SITS[n.kind] && !(n.meet || n.precedent || n.knight || n.rare || n.quest || n.sign || n.leaf || n.opens), all = (i) => steps[i].every(calm), free = (i) => all(i) && !steps[i].some((n) => n.trader);
  // Where there is no such place he comes a little later. Then the old man gives him his, but not the first one, nor the last fire; then it is any place that is left; then one of two ways leads to him.
  const sold = steps.findIndex((l) => l.some((n) => n.trader)), old = (i) => all(i) && i < last - 1 && i !== sold, one = (i) => steps[i].some((n) => calm(n) && !n.trader), END = Infinity;
  for (let k = 0, was = -END; k < BURNS.times; k++) {
    const [a, b] = k ? BURNS.then.map((d) => was + d) : BURNS.first.map((d) => d - 1), l = []; for (const [may, from, to] of [[free, a, b], [free, b, b + LATER], [old, a, b + LATER], [free, b, END], [old, b, END], [free, BURNS.first[0] - 1, END], [one, BURNS.first[0] - 1, END]]) { if (l.length) break; for (let i = from; i < last && i <= to; i++) if (may(i) && Math.abs(i - was) > 1) l.push(i); if (to === END) l.length = Math.min(l.length, 1); }
    if (!l.length) return; was = r.pick(l); for (const n of steps[was].filter(calm)) n.trader = BURNT; for (const n of steps[was - 1]) for (const x of n.exits) if (steps[was].find((q) => q.id === x.to).trader === BURNT) delete x.trader;
  }
}

// A place that is an event by itself (PLACES, src/data/seldom.js): one in a life at most, where there would have been a fight, and where nobody waits for him. Not among the first ones: he has to have become somebody. Nor so far that most of them never get there.
const GROWN = 4, SEEN = 15, staged = (n, key) => Object.assign(n, { rare: key, kind: PLACES[key].kind, scene: PLACES[key].scene, odd: 0, budget: 0 });
function rare(steps, r, meta) {
  if (!r.chance(EVENT)) return;
  const room = (n, k) => { for (let i = n.place, left = k; left > 0; i++) { const l = steps[i]; if (!l || l[0].biome !== n.biome || i > n.place + 2) return false; if (l.every((q) => !(q.quest || q.meet || q.knight || q.precedent || q.trader || q.kind === 'boss'))) left--; } return true; };
  const free = (n, { land, kind, leaves = 0 }) => n.biome === land && room(n, leaves) && steps[n.place - 1].every((q) => q === n || q.kind !== kind) && (!CROWD.includes(kind) || CROWD.includes(n.kind) || ![n.place - 2, n.place].some((i) => steps[i]?.some((q) => CROWD.includes(q.kind)))) && FIGHTS.includes(n.kind) && !n.precedent && !n.trader && !n.meet && !n.knight && !n.sign && !n.quest;
  for (const key of r.shuffle(Object.keys(PLACES))) {
    const { kind } = PLACES[key], l = steps.filter((s, i) => i >= GROWN && i < SEEN && s.some((n) => free(n, PLACES[key]))); if (!l.length || !longAgo(meta, 'place.' + key, 1)) continue;
    const n = staged(r.pick(l).find((q) => free(q, PLACES[key])), key); for (const e of steps.flat().flatMap((q) => q.exits)) if (e.to === n.id) e.next = kind; return;
  }
}

// The first rare thing of all his lives (FIRST, src/data/seldom.js) is one of those places, and every way leads to it. His way begins in its country, and it is the third of his life. When nobody can wake there he comes from next to it. Then, and for whoever has never played, the first crowd is before it: it comes right after, or one place later when it is a crowd as well. Counted from 0.
const SOON = 2, begins = (key, early) => (early ? SOON : CROWD.includes(PLACES[key].kind) ? SOON + 2 : SOON + 1);

// Returns { seed, depth, steps: [[node], [node, node], ...], start }: steps[i] = the places one may choose there. A node knows its exits: { side, next: kind, to: node id }.
// start: the run begins where somebody was hidden, in the country of that place. true, or its name. Without it the way begins on the road, in the forest. trader: he sits wherever he can; dealer: the same for the burnt knight; meet: this one is wherever he could be (testers).
export function planRun(seed, meta = {}, { start = null, trader = false, dealer = false, meet = null, quest = null, near: early = false } = {}) {
  const r = makeRng(hash(seed, 9137)), depth = Math.max(0, meta.depth | 0), first = !(meta.runs > 1 || meta.deaths > 0 || meta.victories > 0), green = !(meta.victories > 0 || meta.deaths > 2);
  const one = start === true && !meet && opening(meta) ? makeRng(hash(seed, 877)).pick(OPENS.filter((key) => longAgo(meta, 'place.' + key, 1))) : null, soon = one && PLACES[one].land, wakes = STARTS.some((s) => s[0] === soon), near = STARTS.filter((s) => !one || (wakes ? s[0] === soon : LEADS[s[0]].includes(soon))), at = one ? begins(one, wakes && !first) : -1;
  const from = STARTS.find((s) => s[1] === start) || (start ? makeRng(hash(seed, 71)).pick(near) : ['foret']), { land, ends } = lands(r, from[0], soon || from[0], at), shape = kinds(r, land.length, ends, start, first, at, PLACES[one]?.kind), told = new Set(), t = makeRng(hash(seed, 411));
  let was = 0; const gone = land.map((b, i) => (i && b !== land[i - 1] ? ++was : was));      // countries behind him. The last place has its own rules: whoever is there is as hard as she is
  const steps = shape.map((list, i) => list.map((kind, k) => {
    const node = { id: `${i + 1}${list.length > 1 ? 'ab'[k] : ''}`, step: clamp(1 + Math.floor(i * 0.6), 1, STEPS), place: i + 1, biome: land[i], kind, scene: null, seed: hash(seed, i + 1, k, 31), depth, climb: i === land.length - 1 ? 0 : climbs(i + 1, gone[i]), first: first && i < 2, exits: [] };
    if (kind === 'boss') { node.step = STEPS; if (i === land.length - 1) node.end = true; } if (i === ends[0]) Object.assign(node, { knight: true, scene: NAVE, odd: 0 }); else if (i > 1 && (kind === 'solitude' || CROWD.includes(kind))) { const u = t.next(); node.odd = u < STRANGE ? 1 : u > 1 - STRANGE ? -1 : 0; } if (green && i === 2) node.mild = true;     // one body less in the first crowd, for the first three lives
    node.budget = defaultBudget(node);
    if (kind === 'feu') { const c = campNames(land[i]), l = c.filter((q) => !told.has(q)); node.camp = t.pick(l.length ? l : c); told.add(node.camp); }          // who sat at that fire: never the same story twice in a run
    return node;
  }));
  if (one) for (const n of steps[at]) { delete n.mild; staged(n, one).opens = true; }
  const used = new Set([ideaOf(GUARDS[0], NAVE)]), his = lies(meta, seed), dead = his ? grave(steps, his, early) : null; if (dead) for (const n of dead) used.add(ideaOf(n.biome, n.scene));
  follows(steps, makeRng(hash(seed, 733)), trader);
  tasks(steps, makeRng(hash(seed, 641)), meta, used, quest);
  steps.forEach((opts, i) => { const next = steps[i + 1]; for (const n of opts) n.exits = next ? next.map((q, k) => ({ side: next.length > 1 ? (k ? 'right' : 'left') : 'only', next: q.kind, to: q.id, ...(q.trader && { trader: true }) })) : []; });
  // A scene never comes twice in a run, nor another that says the same thing: the places with the least choice are served first. The first ones show nobody but the dead.
  const wish = steps.flat().filter((n) => !n.scene).map((n, i) => ({ n, i, names: n.kind === 'depart' && from[1] ? [from[1]] : sceneNames(n.biome, n.kind, n.exits.length).filter((q) => (n.place > 1 || !SCENES[n.biome][q].people) && !(n.biome === GUARDS[0] && q === NAVE)) })).sort((a, b) => a.names.length - b.names.length || a.i - b.i);
  for (const { n, names } of wish) { const left = names.filter((q) => !used.has(ideaOf(n.biome, q))); n.scene = r.pick(left.length ? left : names); used.add(ideaOf(n.biome, n.scene)); }
  strangers(steps, makeRng(hash(seed, 577)), seed, meet, meta, at + 1, his?.dog);
  signs(steps.slice(at + 1), makeRng(hash(seed, 601)), meta); for (const n of steps.flat()) if (n.sign === 'fresque' && n.biome === 'ruines' && has(meta, 'oeil')) n.whole = true;
  leaf(steps, makeRng(hash(seed, 887)), meta);
  if (at < 0 && !meet) rare(steps, makeRng(hash(seed, 659)), meta);
  burns(steps, makeRng(hash(seed, 691)), dealer);
  aside(steps, makeRng(hash(seed, 683)));
  return { seed, depth, steps, start: steps[0][0] };
}
// What there is beside the way (src/data/dungeons.js): a place wider than the others, with a path that leaves the road; and now and then something under the ground. It takes the place of nobody.
const GATE = (n) => GATES[n.biome]?.scene === n.scene, STAIRS = /^(foret_arrache|ruines_escalier|cour_escalier|cavernes_percee)$/;                  // these scenes have their own (donjon.js, leads)
function aside(steps, r) {
  let last = -SPACED, many = 0; for (const [i, l] of steps.entries()) {
    const deep = r.chance(CHANCE) && many < MOST && i - last >= SPACED; if (l.some((n) => STAIRS.test(n.biome + '_' + n.scene))) { last = i; many++; }
    for (const n of l) {
      const u = r.next(), v = r.next(), s = r.next(); if (n.quest || GATE(n) || n.place < WIDE.from || !KINDS.includes(n.kind) || n.knight || n.rare || n.precedent || n.first || i >= steps.length - 2) continue;
      if (u < WIDE.chance && WIDE.lands.includes(n.biome) && !n.meet && !n.trader) n.wide = true; if (!deep || n.meet || n.trader || n.sign || last === i || !DOORS[n.biome]) continue;
      const list = DOORS[n.biome], [, skin] = list[Math.floor(v * list.length)]; n.below = below({ ...n, seed: hash(n.seed, Math.floor(s * 1e6)) }, skin);
    }
    if (l.some((n) => n.below)) { last = i; many++; }
  }
}
// Somebody knows where one can rest: one of the next places becomes a fire that was not on the way. The same one for all of them. Gives back its node, or null.
const NEXT = 3;                                                                // that many places from here, at most
export function rests(plan, id) {
  const { steps } = plan, i = steps.findIndex((l) => l.some((n) => n.id === String(id).replace('*', ''))), taken = (n) => n.kind === 'page' || n.kind === 'boss' || n.knight || n.rare || n.precedent || n.trader || n.quest; let had = null; if (i < 0) return null;
  for (let j = i + 1; j <= i + NEXT && j < steps.length - 2; j++) {
    const l = steps[j], lit = l.find((n) => n.kind === 'feu'), free = lit ? [] : l.filter((n) => !taken(n)); had ||= lit; if (!free.length) continue;
    const r = makeRng(hash(free[0].seed, 61)), alone = free.filter((n) => !n.meet), n = r.pick(alone.length ? alone : free); for (const k of ['meet', 'sign', 'odd', 'mild', 'wide', 'below']) delete n[k];
    n.kind = 'feu'; n.scene = r.pick(sceneNames(n.biome, 'feu', n.exits.length)); n.camp = r.pick(campNames(n.biome)); n.budget = defaultBudget(n); for (const q of steps[j - 1]) for (const e of q.exits) if (e.to === n.id) e.next = 'feu'; return n;
  }
  return had || null;                                                           // no room for another: the one that burns there already
}
// The same place for somebody who is looked at this hard: what stands in it is stronger or weaker, nothing else changes.
export const ripe = (node, step) => (node.kind === 'boss' ? node : { ...node, step, budget: node.rare ? 0 : defaultBudget({ ...node, step }) });
export const findNode = (plan, id) => plan.steps.flat().find((n) => n.id === id) || null;
// The node behind an exit of a built place (or of a node).
export const nextNode = (plan, exit) => (exit?.to ? findNode(plan, exit.to) : null);
