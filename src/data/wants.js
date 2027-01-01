import { clamp } from '../core/mathx.js';

// Whom one of the dead goes after when there are two or three of them. Everything is counted in metres: what makes somebody tempting brings him that much nearer.
//   near    what a metre is worth to it
//   weak    whoever has no light left (half of it for half of his light)
//   open    his hands are busy: he drinks, he calls something, he looks into his bag
//   back    he looks the other way, and he is close
//   lone    nobody of his own stands near him
//   sore    he has just struck it; it forgets, little by little
//   crowd   for each one that is already on him, after the first: it goes where there is room
//   wall    it does not see him from where it is
const KINDS = {
  plain: { near: 1, weak: 3, open: 1, back: 0.5, lone: 0, sore: 2, crowd: 0.8, wall: 3 },             // blood, and whatever is close
  keen: { near: 1, weak: 4.5, open: 3, back: 1.5, lone: 0.5, sore: 1, crowd: 1.2, wall: 3 },          // those who have learnt to fight: they finish whoever is about to fall, and do not let anybody drink
  stalks: { near: 0.8, weak: 4, open: 2, back: 2, lone: 2.5, sore: 0.5, crowd: 0.8, wall: 2 },        // those who hunt: whoever has gone too far from the others
  brute: { near: 1, weak: 2, open: 0.5, back: 0, lone: 0, sore: 4, crowd: 0.3, wall: 3 },             // the big ones: whoever hurts them
  shoots: { near: 0.4, weak: 3, open: 2, back: 0.5, lone: 0, sore: 0.5, crowd: 0.8, wall: 6 },        // from afar: whoever they can see
};
const OF = {
  keen: ['garde', 'ancien', 'courtisan', 'chevalier', 'gardienne', 'precedent', 'dueliste', 'seigneur', 'noble', 'voile', 'veilleur', 'maudit'],
  stalks: ['frais_f', 'suiveur', 'longues', 'loup', 'chien'],
  brute: ['abomination', 'geant', 'colosse', 'decharne', 'gueule', 'masse', 'jumeaux', 'multiple', 'soude', 'apprenti', 'bourreau', 'sanglier'],
  shoots: ['archer', 'fondeur', 'erudit', 'doyen'],
}, KIND = Object.fromEntries(Object.entries(OF).flatMap(([k, l]) => l.map((t) => [t, KINDS[k]])));
const HIDDEN = 9, FEELS = 1.3, BEHIND = 1.9, CLOSE = 4.5, APART = 6, SORE = 6;                         // metres for whoever has gone out of its sight, unless it can touch him; radians; metres: a back is worth something, he is alone; seconds
export const wantsOf = (type, pack = false) => (pack ? KINDS.stalks : KIND[type] || KINDS.plain);

// How far he is for it. The smallest is the one it wants.
// p: { x, z, yaw, light, busy, hidden }.  sees: nothing solid between them.  others: his friends on their feet.  sore: seconds since he struck it.  on: how many of the dead are on him already.
export function far(k, e, p, { sees = true, others = [], sore = Infinity, on = 0 } = {}) {
  const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz); let v = d * k.near + k.crowd * Math.max(0, on - 1) - k.sore * clamp(1 - sore / SORE);
  if (p.hidden && d > FEELS) return v + HIDDEN; if (!sees) return v + k.wall;                           // it only knows what it can see
  v -= k.weak * (1 - clamp(p.light)); if (p.busy) v -= k.open;
  if (d < CLOSE && Math.cos(Math.atan2(dx, dz) - p.yaw) < Math.cos(BEHIND)) v -= k.back;
  if (others.length && others.every((o) => Math.hypot(o.x - p.x, o.z - p.z) > APART)) v -= k.lone; return v;
}
