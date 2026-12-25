// Whoever is left-handed holds the glass the other way round (src/core/input.js): what the words say of his thumbs, and of the side of the glass, is said the other way round too. Of his thumbs only: his left hand stays his left hand.
let other = false;
export const mirrors = (on) => { other = !!on; };
const SIDES = [[/\bpouce (gauche|droit)\b/g, { gauche: 'droit', droit: 'gauche' }], [/\bappuyé à (gauche|droite)\b/g, { gauche: 'droite', droite: 'gauche' }], [/\b(left|right)(?= thumb\b)/g, { left: 'right', right: 'left' }], [/\bpressed on the (left|right)\b/g, { left: 'right', right: 'left' }]];
export const hands = (text) => (!other || typeof text !== 'string' ? text : SIDES.reduce((t, [is, to]) => t.replace(is, (m, side) => m.replace(side, to[side])), text));
