// What the body learns. The words are in texts.en.js, the rules in src/game/growth.js.
// A deed feeds one of three paths, by what it asked of him. A path that is full is a notch. Every so many notches a scar opens, and he chooses which.
export const PATHS = ['strength', 'dexterity', 'breath'];

// What each deed teaches. What is done with the weapon is shared between strength and dexterity, by how heavy it is.
export const DEEDS = {
  blow: 0.09,       // a blow that touched, a loaded one counts twice
  kill: 0.42,       // times the square root of what the dead one was worth
  truth: 0.16,      // it was a true one
  parry: 0.34, aside: 0.36,
  spent: 0.2,       // for a chest full of breath spent
  empty: 0.3,       // he had none left
  wound: 0.16,      // and is still standing
};
export const need = (n) => 0.7 + 0.3 * n;             // for the notch that comes after n others
export const EVERY = 3;                               // notches between two scars

// What one notch changes.
export const NOTCH = { force: 0.08, dmg: 0.036, skill: 0.07, window: 0.04, aside: 0.06, lungs: 0.08, back: 0.06 };

// of: the path it belongs to. by: the part of the body. Two scars that are too near each other never ask to open together. The lines themselves are in src/ui/slab.js.
export const SCARS = {
  palm: { of: 'strength', by: 'hands', breath: 0.3 },              // something is cut off
  shoulder: { of: 'strength', by: 'shoulder' },                       // a wound does not stop the blow
  ribs: { of: 'strength', by: 'chest', load: 0.6 },                // the weapon goes up faster
  knees: { of: 'strength', by: 'knees', reach: 1.9, stun: 0.7 },   // who stands beside the dead one staggers
  lip: { of: 'dexterity', by: 'head', dmg: 3 },                   // who has not seen him falls at the first blow
  finger: { of: 'dexterity', by: 'hands', window: 1.5 },
  ankle: { of: 'dexterity', by: 'feet', aside: 0.5 },
  hip: { of: 'dexterity', by: 'thigh' },                           // the first blow out of the scabbard is a true one
  lung: { of: 'breath', by: 'chest', empty: 0.5, back: 1.25 },
  belly: { of: 'breath', by: 'belly' },                            // each of the dead fills his chest
  lid: { of: 'breath', by: 'head', light: 0.35, haste: 1.4 },
  heart: { of: 'breath', by: 'chest', free: 3 },                   // seconds without cost after a wound
};
