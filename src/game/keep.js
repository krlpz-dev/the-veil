// What is left of one life when the next one begins: nothing. Whoever dies loses everything, and the next one wakes in his shirt, with empty hands.
// The rule may still change; all of it is here, and in recordDeath (src/game/meta.js).

// How a new life starts. What he will wear and hold lies in a chest not far from him (src/game/start.js).
export function inherit() {
  return { weapon: null, wear: {}, worn: {}, bag: [], coins: 0, level: 0, skills: {}, cards: {} };
}

// The dead man himself stays in the world, on what he had: his clothes, his weapon and his way of using it. Whoever puts him down takes one thing back, no more (keepsake, things.js); only a grave he has paid for gives it all (tomb.js).
//   on, bag   ids of things: what he had on him, what was in his bag        left   { id: n }, of those that do not last        made   { id: 1..3 }, how well his weapons and his clothes are made        black   ids of those that have been in a breach        manner   how he fought (manner.js)
export function bequeath({ things, hero }) {
  const ids = (l) => l.map((t) => t.id), left = Object.fromEntries([...things.onHim, ...things.inBag].filter((t) => t.left > 0).map((t) => [t.id, t.left]));
  return { weapon: things.get('held')?.id || null, on: ids(things.onHim), bag: ids(things.inBag), left, black: ids([...things.onHim, ...things.inBag].filter((t) => t.black)), made: Object.fromEntries([...things.onHim, ...things.inBag].filter((t) => t.make).map((t) => [t.id, t.make])), coins: things.coins, look: hero.look || null, manner: hero.manner?.sum() || null };
}
