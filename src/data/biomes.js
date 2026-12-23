// The three places of a run. ground: the four layers of the splat map, in RGBA order. air: what one walks through to get out of it (gfx/fx/post.js).
export const BIOMES = {
  foret: {
    ground: ['grass', 'dirt', 'leaves', 'mud'],
    abyss: false,
    sky: [0.055, 0.075, 0.095], under: [0.02, 0.028, 0.024], moon: [0.1, 0.14, 0.2], fog: [0.03, 0.045, 0.045], mist: 0.35,
    air: { kind: 'leaves', color: [0.013, 0.019, 0.016] }, ambience: 'amb_forest', step: 'step_grass',
  },
  ruines: {
    ground: ['flags', 'grass', 'dirt', 'leaves'],
    abyss: true,
    sky: [0.06, 0.065, 0.11], under: [0.02, 0.02, 0.035], moon: [0.11, 0.12, 0.22], fog: [0.075, 0.075, 0.1], mist: 0.5,
    air: { kind: 'mist', color: [0.098, 0.102, 0.128] }, ambience: 'amb_ruins', step: 'step_stone',
  },
  cour: {
    ground: ['cobbles', 'grass', 'dirt', 'flags'],
    abyss: true,
    sky: [0.05, 0.055, 0.09], under: [0.018, 0.018, 0.03], moon: [0.1, 0.11, 0.19], fog: [0.05, 0.055, 0.075], mist: 0.4,
    air: { kind: 'dark', color: [0.004, 0.004, 0.006] }, ambience: 'amb_crypt', step: 'step_stone',
  },
};

// What a place can be. Only the player ever learns which.
export const KINDS = ['depart', 'solitude', 'meute', 'silence', 'embuscade', 'feu', 'page', 'boss'];
