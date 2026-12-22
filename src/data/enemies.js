// hp: a normal sword blow takes about 0.52, a true one 1.25. bite: how much light (0..1) their blow takes from you.
export const ENEMIES = {
  frais: {
    char: 'frais', height: 1.72, hp: 0.95, walk: 0.8, run: 4.3, turn: 7, radius: 0.32, poise: 0, sight: 7.5,
    blows: { claw1: { reach: 1.15, wind: 0.46, hit: 0.14, end: 0.62, step: 0.7, bite: 0.34 }, lunge: { reach: 2.6, wind: 0.55, hit: 0.3, end: 0.95, step: 2.3, bite: 0.4 } },
    voice: 'flayed',
  },
  frais_f: {
    char: 'frais_f', height: 1.66, hp: 0.8, walk: 0.9, run: 4.9, turn: 9, radius: 0.3, poise: 0, sight: 8.5,
    blows: { claw2: { reach: 1.1, wind: 0.38, hit: 0.13, end: 0.55, step: 0.8, bite: 0.3 }, lunge: { reach: 3, wind: 0.5, hit: 0.3, end: 0.9, step: 2.7, bite: 0.36 } },
    voice: 'flayed',
  },
  ancien: {
    char: 'ancien', height: 1.82, hp: 1.9, walk: 1.25, run: 2.6, turn: 4.5, radius: 0.34, poise: 1, sight: 9,
    weapons: ['epee_rouillee', 'hachette', 'lance'],
    blows: { slash: { reach: 1.75, wind: 0.68, hit: 0.14, end: 0.8, step: 0.9, bite: 0.5 }, chop: { reach: 1.6, wind: 0.85, hit: 0.13, end: 0.95, step: 0.7, bite: 0.6 }, thrust: { reach: 2.3, wind: 0.6, hit: 0.12, end: 0.75, step: 1.3, bite: 0.45 } },
    voice: 'bone',
  },
  abomination: {
    char: 'abomination', height: 2.7, hp: 3.4, walk: 1.8, run: 5.2, turn: 3.2, radius: 0.75, poise: 3, sight: 11,
    blows: { slam: { reach: 2.4, wind: 0.8, hit: 0.14, end: 1.05, step: 0.8, bite: 0.7, blast: 1.7 }, sweep: { reach: 2.7, wind: 0.62, hit: 0.22, end: 0.9, step: 0.9, bite: 0.55 }, charge: { reach: 7, wind: 0.75, hit: 0.9, end: 1.2, step: 6.5, bite: 0.7 } },
    voice: 'abom',
  },
  precedent: {
    char: 'hero', height: 1.8, hp: 1.5, walk: 1.6, run: 4.0, turn: 8, radius: 0.32, poise: 0, sight: 10, voice: null,
  },
  noble: {
    char: 'noble', height: 2.0, hp: 6.2, walk: 1.4, run: 4.4, turn: 6, radius: 0.38, poise: 2, sight: 30, weapons: ['or'],
    blows: { slash1: { reach: 2.1, wind: 0.6, hit: 0.14, end: 0.5, step: 1.2, bite: 0.5 }, slash2: { reach: 2.1, wind: 0.34, hit: 0.14, end: 0.7, step: 1.0, bite: 0.5 }, lunge: { reach: 4.2, wind: 0.7, hit: 0.16, end: 0.85, step: 3.6, bite: 0.55 }, judgment: { reach: 2.6, wind: 1.05, hit: 0.14, end: 1.15, step: 1.0, bite: 0.95, blast: 2.2 } },
    voice: null,
  },
};
