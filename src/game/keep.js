// What is left of one life when the next one begins: nothing. Whoever dies loses everything, and the next one starts bare.
// The rule may still change; all of it is here, and in recordDeath (src/game/meta.js).

// How a new life starts.
export function inherit() {
  return { weapon: 'epee', worn: {}, bag: [], notches: { strength: 0, dexterity: 0, breath: 0 }, scars: [] };
}

// The dead man himself stays in the world, with what he had. Whoever is found wearing his face gives back one piece of it.
export function bequeath({ things }) {
  return { weapon: things.get('held').id, relics: things.list() };
}
