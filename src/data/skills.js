// What he learns by doing. The words are in texts.en.json (PATHS), the rules in src/game/growth.js.
// A deed teaches one skill, by what it asked of him. Each rank changes him a little. Everything he learns also fills one bar, and a full bar is a level: he may take a card (cards.js).
export const SKILLS = ['strength', 'dexterity', 'breath', 'endurance', 'stealth', 'void'];

// What each deed teaches. What is done with the weapon is shared between strength and dexterity, by how heavy it is.
export const DEEDS = {
  blow: 0.09,       // a blow that touched, a loaded one counts twice
  kill: 0.42,       // times the square root of what the dead one was worth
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
export const need = (n) => 0.7 + 0.3 * n;             // for the rank that comes after n others
export const bar = (level) => 2.4 + 0.8 * level;     // for the level that comes after this one. The first evening is level 0

// What one rank changes: very little.
export const RANK = { force: 0.03, dmg: 0.02, skill: 0.03, window: 0.02, aside: 0.02, lungs: 0.03, back: 0.03, bite: 0.02, seen: 0.03, power: 0.04 };
