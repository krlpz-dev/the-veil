// What is left of one life when the next one begins: nothing. Whoever dies loses everything, and the next one wakes in his shirt, with empty hands.
// The rule may still change; all of it is here, and in recordDeath (src/game/meta.js).

// How a new life starts. What he will wear and hold lies in a chest not far from him (src/game/start.js).
export function inherit() {
  return { weapon: null, wear: {}, worn: {}, bag: [], coins: 0, notches: { strength: 0, dexterity: 0, breath: 0 }, scars: [] };
}

// The dead man himself stays in the world, on what he had: his clothes, his weapon and his way of using it. Whoever puts him down takes it all back.
//   on, bag   ids of things: what he had on him, what was in his bag        left   { id: n }, of those that do not last        manner   how he fought (manner.js)
export function bequeath({ things, hero }) {
  const ids = (l) => l.map((t) => t.id), left = Object.fromEntries(things.onHim.filter((t) => t.left > 0).map((t) => [t.id, t.left]));
  return { weapon: things.get('held')?.id || null, on: ids(things.onHim), bag: ids(things.inBag), left, coins: things.coins, look: hero.look || null, manner: hero.manner?.sum() || null };
}
