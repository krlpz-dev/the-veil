// The countries of a run.
// ground: the four layers of the splat map, in RGBA order. stones: the faces of its walls, what they show from above, its rock; the usual ones otherwise (src/gfx/kit.js). soft: one walks on earth there, not on stone.
// sky, under, moon, fog, mist: the night. night: how much of it comes down, hue: over the abyss it is bluer, under the trees it is not. glow: leaves drink more of the gaze than stone gives back.
// sea: how many metres below there is water, instead of nothing (src/gfx/ground.js).
// tide: how much water the sea has left on the ground, 0 to 1: it lies in the hollows, and shows what stands over it (src/gfx/ground.js, src/gfx/mirror.js).
// birds: black ones hang in the air, stopped (src/gfx/fx/flock.js).
// shafts: how strong the light is that the clouds let through, in beams (src/gfx/light.js). gusts: the wind pushes there, and nobody hears anything (src/game/wind.js).
// dust: what a step raises, always paler than the ground it leaves. leaves: how many of them fall in one picture. falls: what else does (src/gfx/fx/fx.js). smoke: how thick the one is that the wind drives across it (src/gfx/fx/drift.js).
// air: what one walks through to get out of it (src/gfx/fx/post.js). into, out: how long that takes, when it is not as long as elsewhere, rest: how much longer it stays dark, seconds.
// near: how far the light that follows him reaches there, fires: how strong flames are and how far they reach, both 1 as anywhere else.
// INSIDE: what has a vault or a roof over it. The night does not come in, hardly anything is seen but what a flame reaches, and the shadows are thrown by it: one good flame to a room, and never many of them.
export const INSIDE = { night: 0.17, glow: 0.4, near: 0.62, fires: [1.7, 1.25] };
export const BIOMES = {
  foret: {
    ground: ['grass', 'dirt', 'leaves', 'mud'], soft: true,
    abyss: false,
    sky: [0.055, 0.075, 0.095], under: [0.02, 0.028, 0.024], moon: [0.1, 0.14, 0.2], fog: [0.03, 0.045, 0.045], mist: 0.35, night: 1.62, hue: [1, 1.05, 0.88], glow: 1.04,
    dust: [0.26, 0.215, 0.15], leaves: 7,
    air: { kind: 'leaves', color: [0.013, 0.019, 0.016] }, ambience: 'amb_forest', step: 'step_grass',
  },
  // A whole village that has burnt, and has not finished.
  village: {
    ground: ['dirt', 'mud', 'ash', 'cobbles'], stones: ['daub', 'walltop', 'cliff'], soft: true,
    abyss: false,
    sky: [0.074, 0.07, 0.066], under: [0.03, 0.024, 0.02], moon: [0.13, 0.13, 0.135], fog: [0.052, 0.045, 0.04], mist: 0.3, night: 1.5, hue: [1.06, 1, 0.94], glow: 1,
    dust: [0.29, 0.27, 0.245], falls: 'ash', smoke: 1,
    air: { kind: 'smoke', color: [0.59, 0.578, 0.572], into: 0.7, out: 1.15 }, ambience: 'amb_ruins', step: 'step_grass',
  },
  // A path cut into the edge of black rock. The sea is grey, and a long way down.
  falaises: {
    ground: ['turf', 'dirt', 'rock', 'flags'], stones: ['wall', 'walltop', 'basalt'], soft: true,
    abyss: true, sea: 34, shafts: 2.8, gusts: true, birds: true,
    sky: [0.07, 0.08, 0.095], under: [0.024, 0.028, 0.034], moon: [0.15, 0.165, 0.19], fog: [0.06, 0.068, 0.078], mist: 0.3, night: 1.5, hue: [0.96, 1, 1.06], glow: 1,
    dust: [0.29, 0.28, 0.26],
    air: { kind: 'spray', color: [0.62, 0.66, 0.70], into: 0.75, out: 1.2 }, ambience: 'amb_cliffs', step: 'step_grass',
  },
  // Ways cut square under the ground, and the dead on both sides of them. Nothing shines there but what somebody has lit.
  crypte: {
    ground: ['tombs', 'dirt', 'mud', 'flags'], stones: ['niches', 'walltop', 'wall'],
    abyss: false,
    sky: [0.05, 0.066, 0.057], under: [0.023, 0.031, 0.023], moon: [0, 0, 0], fog: [0.01, 0.013, 0.011], mist: 0.1, hue: [0.96, 1.04, 0.92], ...INSIDE,
    dust: [0.29, 0.28, 0.25],
    air: { kind: 'candle', color: [0.003, 0.003, 0.003], rest: 0.35 }, ambience: 'amb_crypt', step: 'step_stone',
  },
  // What water has made under the rock. Nobody has cut anything there, and nobody has ever lit it: one sees what a flame reaches, and whoever stands in its light is seen from everywhere.
  cavernes: {
    ground: ['rock', 'dirt', 'mud', 'shingle'], stones: ['wall', 'walltop', 'cave'],
    abyss: false,
    sky: [0.036, 0.046, 0.05], under: [0.02, 0.026, 0.028], moon: [0, 0, 0], fog: [0.006, 0.008, 0.009], mist: 0.12, hue: [0.94, 1.02, 1.05], ...INSIDE, near: 0.5, fires: [1.95, 1.3],
    dust: [0.27, 0.265, 0.25],
    air: { kind: 'well', color: [0.60, 0.62, 0.62], into: 0.95, out: 1.25, rest: 0.3, whole: true }, ambience: 'amb_crypt', step: 'step_stone', black: true, echo: true,       // black: game/gloom.js. echo: game/echoes.js
  },
  // The sea went out one night, and has not come back. Its water still lies in the sand and gives back the sky. Nothing stands there between anybody and anybody else, and the sand keeps every step.
  greve: {
    ground: ['sand', 'silt', 'wrack', 'shingle'], soft: true,
    abyss: false, tide: 1, prints: true, open: 1.3,
    sky: [0.10, 0.112, 0.125], under: [0.036, 0.04, 0.044], moon: [0.2, 0.222, 0.248], fog: [0.21, 0.232, 0.245], mist: 1.1, night: 2.1, hue: [0.97, 1, 1.05], glow: 1,
    dust: [0.28, 0.28, 0.27],
    air: { kind: 'ebb', color: [0.50, 0.535, 0.55], into: 0.95, out: 1.35, whole: true, still: 2.1 }, ambience: 'amb_shore', step: 'step_grass',      // still: seconds one hears nothing any more. One has heard the sea all the time and never seen it: here is the water, and it makes no noise
  },
  // A plain of turned earth. An army was sent there to stop the tide, and it was beaten in one night. The banners still stand; the wind has done the rest.
  camp: {
    ground: ['dirt', 'mud', 'turf', 'ash'], stones: ['wall', 'walltop', 'cliff'], soft: true,
    abyss: false, open: 1.12,
    sky: [0.094, 0.086, 0.078], under: [0.034, 0.029, 0.025], moon: [0.17, 0.162, 0.15], fog: [0.088, 0.08, 0.07], mist: 0.46, night: 1.75, hue: [1.05, 1, 0.93], glow: 1,
    dust: [0.28, 0.25, 0.21],
    air: { kind: 'banner', color: [0.045, 0.014, 0.013], into: 0.85, out: 1.25, whole: true }, ambience: 'amb_ruins', step: 'step_grass',
  },
  // The park of the Nobles. Everything in it is straight, and black; what they walk on was brought there by cart. Here and there, a lamp that somebody still lights.
  domaine: {
    ground: ['turf', 'leaves', 'shingle', 'flags'], stones: ['hedge', 'hedgetop', 'wall'], soft: true,
    abyss: false,
    sky: [0.07, 0.082, 0.094], under: [0.026, 0.031, 0.031], moon: [0.135, 0.158, 0.19], fog: [0.048, 0.06, 0.062], mist: 0.42, night: 1.7, hue: [0.98, 1.02, 0.98], glow: 1,
    dust: [0.27, 0.26, 0.23], leaves: 2,
    air: { kind: 'thicket', color: [0.050, 0.066, 0.050], into: 0.85, out: 1.2, whole: true }, ambience: 'amb_forest', step: 'step_grass',
  },
  // A town that shut its gates to keep the flayed out. Some of them were inside already. The houses lean towards one another over the street, and somebody still trims two or three lamps.
  ville: {
    ground: ['cobbles', 'dirt', 'mud', 'flags'], stones: ['colombage', 'walltop', 'wall'], soft: true,
    abyss: false,
    sky: [0.06, 0.064, 0.078], under: [0.026, 0.024, 0.026], moon: [0.13, 0.14, 0.17], fog: [0.046, 0.047, 0.055], mist: 0.34, night: 1.45, hue: [0.99, 1, 1.06], glow: 1,
    dust: [0.28, 0.275, 0.265],
    air: { kind: 'shutters', color: [0.03, 0.025, 0.021], into: 0.85, out: 1.2, whole: true }, ambience: 'amb_ruins', step: 'step_stone',
  },
  // Where everything the kingdom held in its hand was made. Black halls, chimneys, metal that still runs. The night is thick with soot, and what one sees one sees by the fires.
  forges: {
    ground: ['flags', 'dirt', 'ash', 'mud'], stones: ['suie', 'walltop', 'cliff'], soft: true,
    abyss: false,
    sky: [0.05, 0.043, 0.04], under: [0.028, 0.02, 0.016], moon: [0.1, 0.094, 0.092], fog: [0.045, 0.034, 0.028], mist: 0.3, night: 1.3, hue: [1.08, 1, 0.9], glow: 1,
    dust: [0.24, 0.225, 0.21], falls: 'ash', smoke: 0.6,
    air: { kind: 'sparks', color: [0.02, 0.011, 0.007], into: 0.75, out: 1.2 }, ambience: 'amb_ruins', step: 'step_stone',
  },
  // An abbey without a roof. Its glass is whole, and the moon comes down through it.
  abbaye: {
    ground: ['flags', 'dirt', 'turf', 'leaves'], stones: ['wall', 'walltop', 'cliff'], soft: true,
    abyss: false, open: 1.1, shafts: 1.6,
    sky: [0.066, 0.076, 0.1], under: [0.022, 0.026, 0.036], moon: [0.17, 0.19, 0.25], fog: [0.06, 0.068, 0.088], mist: 0.42, night: 1.6, hue: [0.95, 1, 1.12], glow: 1,
    dust: [0.29, 0.29, 0.28], leaves: 2,
    air: { kind: 'pages', color: [0.03, 0.03, 0.036], into: 0.85, out: 1.25, whole: true }, ambience: 'amb_ruins', step: 'step_stone',
  },
  ruines: {
    ground: ['flags', 'grass', 'dirt', 'leaves'],
    abyss: true,
    sky: [0.06, 0.065, 0.11], under: [0.02, 0.02, 0.035], moon: [0.11, 0.12, 0.22], fog: [0.075, 0.075, 0.1], mist: 0.5, night: 1.2, hue: [0.95, 1, 1.2], glow: 0.95,
    dust: [0.31, 0.3, 0.28], leaves: 3,
    air: { kind: 'mist', color: [0.098, 0.102, 0.128] }, ambience: 'amb_ruins', step: 'step_stone',
  },
  cour: {
    ground: ['cobbles', 'grass', 'dirt', 'flags'],
    abyss: true,
    sky: [0.05, 0.055, 0.09], under: [0.018, 0.018, 0.03], moon: [0.1, 0.11, 0.19], fog: [0.014, 0.015, 0.02], mist: 0.24, hue: [1, 1, 1], ...INSIDE, night: 0.24, glow: 0.55, near: 0.9,                 // wider than a crypt: whoever stands in the middle of it has to be seen
    dust: [0.31, 0.3, 0.28], falls: 'dust',
    air: { kind: 'dark', color: [0.004, 0.004, 0.006] }, ambience: 'amb_crypt', step: 'step_stone',
  },
};

export const LANDS = Object.keys(BIOMES);

// What a place can be. Only the player ever learns which.
export const KINDS = ['depart', 'solitude', 'meute', 'silence', 'embuscade', 'feu', 'page', 'boss'];
