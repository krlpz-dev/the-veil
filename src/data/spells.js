// Black magic: what the torn pages teach, and what a black bone holds. The words are in texts.en.json (SPELLS, BONES), what they do is in src/game/works.js.
// It lights nothing and it makes nothing. It takes away what was there. The signs are in glyphs.json: the same strokes on the page, on the torn leaf and in the dust.
//   how     the gesture (src/anim/casts.js): thrown from the open hand, pressed into the ground, or drawn over himself        self   it is for nobody else
//   wind    seconds before it leaves him. A blow in between, and nothing has left      rest   seconds before his hands are his own again
//   wait    seconds before the same one answers again: that is all it needs, he can call it as often as he likes
//   needs   it is for somebody: with nobody there, the hand does not even move
//   goes    it takes him somewhere: where the finger is, or as far as it reaches      wide    it is for more than one: metres between them, and alone nobody can be tied
//   reach   metres. What each of them does with the rest of its numbers is told where it is done
export const SPELLS = {
  tear: { how: 'throw', wind: 0.42, rest: 0.26, wait: 14, reach: 7.5, wide: 0.5, dmg: 2.6, knees: 1.6 },
  thread: { how: 'throw', needs: true, wind: 0.34, rest: 0.22, wait: 10, reach: 9, dmg: 0.3, near: 1.35, knees: 1.3 },
  noon: { how: 'down', wind: 0.42, rest: 0.34, wait: 20, reach: 7, radius: 2.3, lasts: 5, dmg: 0.62, slow: 0.42 },
  rubbed: { how: 'self', self: true, wind: 0.4, rest: 0.12, wait: 24, lasts: 3.4 },
  cloth: { how: 'self', self: true, wind: 0.4, rest: 0.12, wait: 24, lasts: 7, takes: 1 },
  hush: { how: 'down', wind: 0.42, rest: 0.26, wait: 28, self: true, reach: 8, lasts: 3.2 },
  flame: { how: 'self', self: true, wind: 0.4, rest: 0.12, wait: 34, lasts: 12, sharp: 1.2, burns: 3, dmg: 0.45 },
  pyre: { how: 'throw', needs: true, wind: 0.42, rest: 0.26, wait: 20, reach: 8, burns: 6, dmg: 0.5 },
  wave: { how: 'down', self: true, wind: 0.42, rest: 0.26, wait: 16, reach: 4.6, dmg: 0.3, push: 3.2 },
  step: { how: 'self', self: true, goes: true, wind: 0.28, rest: 0.1, wait: 12, reach: 5 },
  leech: { how: 'throw', needs: true, wind: 0.4, rest: 0.3, wait: 30, reach: 5, dmg: 1.2, gives: 0.16, slow: 0.5, chills: 3.5 },
  double: { how: 'self', self: true, wind: 0.4, rest: 0.12, wait: 30, reach: 10, lasts: 7, radius: 1.9, dmg: 1.6 },
  knot: { how: 'throw', needs: true, wide: 4.5, wind: 0.4, rest: 0.24, wait: 26, reach: 8, lasts: 9, share: 0.6 },
  hands: { how: 'down', wind: 0.42, rest: 0.34, wait: 22, reach: 7.5, radius: 2.3, lasts: 3.8, dmg: 0.4 },
};
// The one gesture that is not black: the scholars teach it (src/game/hall.js). It does give light. It costs him nothing of what he is, it answers once (`uses`) and only a fire gives it back, and the first black page he reads puts it out for good.
// It is not among the others when one goes through them: no page, no bone and no chapter of the book has it.
//   near   metres: how close somebody has to be to be healed too      gives   how much strength      reach   metres: the flayed who come closer than this stop, once each, for `stops` seconds
export const LIT = 'lueur';
Object.defineProperty(SPELLS, LIT, { value: { how: 'throw', self: true, wind: 0.42, rest: 0.26, wait: 1, uses: 1, near: 3, gives: 0.4, reach: 5, stops: 2.2, lasts: 9 } });
// What the book of the office holds (src/game/office.js): it is on no other page, and no bone has it either. Those who hear it go down on their knees, as they did.
//   lasts   how long they stay there, seconds
export const OFFICE = 'psaume';
Object.defineProperty(SPELLS, OFFICE, { value: { how: 'self', self: true, wind: 0.5, rest: 0.2, wait: 34, reach: 8.5, lasts: 5 } });
// The fire of the one who has gone on studying it (survivors.js: maitre). It is the same as in LIT, and he knows what else to do with it. No page teaches it and no bone holds it, it costs him nothing of what he is, and he gives one of them up for each black page he learns.
//   cautere   it closes his worst wound: gives, how much strength      brandon   it leaves his hand and catches on somebody, for `burns` seconds      brasier   it runs along the ground in front of him: arc, radians; speed, metres a second
export const FIRES = ['cautere', 'brandon', 'brasier'];
const FIRE = {
  cautere: { how: 'self', self: true, wind: 0.6, rest: 0.2, wait: 60, gives: 0.35 },
  brandon: { how: 'throw', needs: true, wind: 0.38, rest: 0.24, wait: 12, reach: 8.5, burns: 6, dmg: 0.4 },
  brasier: { how: 'throw', wind: 0.5, rest: 0.34, wait: 18, reach: 6, arc: 1.5, speed: 9, dmg: 0.8 },
};
for (const id of FIRES) Object.defineProperty(SPELLS, id, { value: FIRE[id] });
// It is a flame, and nothing of what the Void asks for has to be paid.
export const pale = (id) => id === LIT || FIRES.includes(id);
// Somebody's bone, black all the way through. Whoever breaks it lets out what it holds, once.
export const BONES = Object.fromEntries(Object.keys(SPELLS).map((id) => ['bone_' + id, { spell: id }]));
// One that no page teaches. stays: what it does is not over before he has left the place.
BONES.bone_split = { spell: 'flame', stays: true };
