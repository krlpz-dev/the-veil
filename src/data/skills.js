// What he learns by doing. The words are in texts.en.json (PATHS), the rules in src/game/growth.js.
// A deed teaches one skill, by what it asked of him. Each rank changes him a little. Everything he learns also fills one bar, and a full bar is a level: he may take a card (cards.js).
export const SKILLS = ['strength', 'dexterity', 'breath', 'endurance', 'stealth', 'void'];

// What each deed teaches. What is done with the weapon is shared between strength and dexterity, by how heavy it is.
export const DEEDS = {
  blow: 0.09,       // a blow that touched, a loaded one counts twice
  kill: 0.42,       // times the square root of what the dead one was worth
  crowd: 0.4,       // times that, when he was one of a crowd and fell at the first blow
  truth: 0.16,      // it was a true one
  parry: 0.34, aside: 0.36,
  spent: 0.2,       // for a chest full of breath spent
  empty: 0.3,       // he had none left
  wound: 0.34,      // and is still standing
  mended: 0.22,     // he took care of it
  unseen: 0.5,      // the one he struck had not seen him
  near: 0.03,       // for each second close to somebody who has not seen him
  cast: 0.4,
};
export const need = (n) => 1 + 0.5 * n;                // for the rank that comes after n others
export const bar = (level) => 6.5 + 3.2 * level;       // for the level that comes after this one. The first evening is level 0

// What one rank changes: a little. They come slowly, so each of them can be felt.
export const RANK = { force: 0.045, dmg: 0.035, skill: 0.045, window: 0.03, aside: 0.03, lungs: 0.045, back: 0.045, bite: 0.035, seen: 0.045, power: 0.06 };
