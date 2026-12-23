// What is left of one life when the next one begins: nothing. Whoever dies loses everything, and the next one wakes in his shirt, with empty hands.
// The rule may still change; all of it is here, and in recordDeath (src/game/meta.js).

// How a new life starts. What he will wear and hold lies in a chest not far from him (src/game/start.js).
export function inherit() {
  return { weapon: null, wear: {}, worn: {}, bag: [], coins: 0, notches: { strength: 0, dexterity: 0, breath: 0 }, scars: [] };
}

// The dead man himself stays in the world, with his clothes and what he had. Whoever puts him down takes it back.
export function bequeath({ things, hero }) {
  return { weapon: things.get('held')?.id || null, relics: things.list(), look: hero.look || null };
}
