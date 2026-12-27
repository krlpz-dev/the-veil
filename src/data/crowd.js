// What the dead gain when there are two or three of them against them. Alone, nothing changes: the first column is always 1.
// By how many more of them there are: how much longer one lasts, and how much more light its blow takes.
//   plain   there are more of these as well (net/net.js), so each of them gains little: two or three blows still do it
//   lone    never more than one of these, and nobody would call them a boss
//   great   one meets them face to face, and there are two or three swords on them at once
const LIFE = { plain: [1, 1.2, 1.35], lone: [1, 1.5, 2], great: [1, 1.6, 2.2] }, BITE = { plain: [1, 1.1, 1.2], lone: [1, 1.1, 1.2], great: [1, 1.12, 1.25] };
const MOST = 0.86;                         // of his light: a blow that leaves him on his feet when he is alone does not kill him outright because he has friends
export const GREAT = new Set(['chevalier', 'noble', 'gardienne', 'precedent', 'dueliste', 'abomination', 'geant', 'colosse', 'maudit', 'decharne', 'bourreau', 'apprenti', 'soude', 'doyen']);
// Nothing kills a great one at once, whatever it is made of: a blow, a spell, a bell, molten metal.
//   MOST_AT_ONCE   parts of its life it can lose at once; it can lose as much again a second later (Enemy.bleeds)
//   the others     what is left, against them, of what finishes anybody else: parts of their life
export const MOST_AT_ONCE = 0.25, KNELLED = 0.1, SENTENCED = 0.06, MOLTEN = 0.2, INSIDE = 0.12;
export const ALONE = new Set([...GREAT, 'voile', 'vivant', 'fossoyeur', 'seigneur', 'loup', 'sanglier', 'suiveur']);
const rank = (type) => (GREAT.has(type) ? 'great' : ALONE.has(type) ? 'lone' : 'plain'), at = (l, n) => l[n > 0 ? Math.min(n, l.length - 1) : 0];
export const lasts = (type, n) => at(LIFE[rank(type)], n);
export const bites = (type, n, bite) => Math.max(bite, Math.min(bite * at(BITE[rank(type)], n), MOST));
