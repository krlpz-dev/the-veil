// What is left of one life when the next one begins. All of it is here, in one place, because the rule is not decided yet.
//
// For now, nothing: neither what he carried nor what his body had learnt. Only what has been understood stays with the player (the page,
// the things he has held once, the truth of a weapon, the memories he has been told). That part is the save: src/game/meta.js.

// How a new life starts.
export function inherit() {
  return { weapon: 'epee', worn: {}, bag: [], notches: { strength: 0, dexterity: 0, breath: 0 }, scars: [] };
}

// What a dead man leaves behind. Whoever is found wearing his face gives back one piece of it.
export function bequeath({ things }) {
  return { weapon: things.get('held').id, relics: things.list() };
}
