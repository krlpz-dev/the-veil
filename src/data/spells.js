// Black magic: what the torn pages teach, and what a black bone holds. The words are in texts.en.json (SPELLS, BONES), what they do is in src/game/works.js.
// It lights nothing and it makes nothing. It takes away what was there. The signs are in glyphs.json: the same strokes on the page, on the torn leaf and in the dust.
//   how     the gesture (src/anim/casts.js): thrown from the open hand, pressed into the ground, or drawn over himself        self   it is for nobody else
//   wind    seconds before it leaves him. A blow in between, and nothing has left      rest   seconds before his hands are his own again
//   wait    seconds before the same one answers again                                 uses   how many times, before he has to sit by a fire
//   needs   it is for somebody: with nobody there, the hand does not even move
//   reach   metres. What each of them does with the rest of its numbers is told where it is done
export const SPELLS = {
  tear: { how: 'throw', wind: 0.42, rest: 0.26, wait: 6, uses: 3, reach: 7.5, wide: 0.5, dmg: 2.6, knees: 1.6 },
  thread: { how: 'throw', needs: true, wind: 0.34, rest: 0.22, wait: 5, uses: 4, reach: 9, dmg: 0.3, near: 1.35, knees: 1.3 },
  noon: { how: 'down', wind: 0.42, rest: 0.34, wait: 9, uses: 3, reach: 7, radius: 2.3, lasts: 5, dmg: 0.62, slow: 0.42 },
  rubbed: { how: 'self', self: true, wind: 0.4, rest: 0.12, wait: 10, uses: 3, lasts: 3.4 },
  cloth: { how: 'self', self: true, wind: 0.4, rest: 0.12, wait: 10, uses: 3, lasts: 7, takes: 1 },
  hush: { how: 'down', wind: 0.42, rest: 0.26, wait: 12, uses: 2, self: true, reach: 8, lasts: 3.2 },
};
// Somebody's bone, black all the way through. Whoever breaks it lets out what it holds, once.
export const BONES = Object.fromEntries(Object.keys(SPELLS).map((id) => ['bone_' + id, { spell: id }]));
