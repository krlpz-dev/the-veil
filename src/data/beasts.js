// The animals: how they are built, how they hold themselves, how they go. Where their joints are at rest is in the .json of each one, which the tools read too.
import dog from './dog.json' with { type: 'json' };
import wolf from './wolf.json' with { type: 'json' };
import boar from './boar.json' with { type: 'json' };

// holds: metres and radians, only what differs from standing.
//   h, c: how high the hips and the shoulders are; back: how far the hips have gone back; fz, hz: where the front and the hind feet are; fx, hx: how far apart; ff, hf: how far what stands on them lies down (front, hind);
//   fy, hy: how high the feet are when they have left the ground; wide: how far the knees go out; neck: pitch of the neck; head: of the head, by itself; turn: which way it is turned; roll: he leans; tail: how high he holds it;
//   ears: -1 laid back, 1 pricked up; jaw: open.
// flesh: what a blade meets, in metres at rest: from where to where, how thick; on his legs it follows the bones. eye: his left one. height: what a man of the same size would be, for everything that is measured on one (Body.scale). kg: how much it weighs.
// moves: what a gesture adds to how he holds himself. A key: when, then what changes from there; what is not said stays as it was; 0: nothing any more. Of a blow, 0 to 1 is the time he takes, 1 to 2 when it hurts, 2 to 3 what comes after;
//   of any other gesture 0 to 1 is the whole of it. go: how much of its way the blow has made. does: his feet leave the ground, or come down.
// stride: metres one stride covers when he hardly moves, and how much more for each metre per second. trot, run: from which speed to which one he goes over to it. lifts: how high his feet go, walking and running.
export const DOG = {
  ...dog, stride: [0.42, 0.36], trot: [1.45, 2], run: null, lifts: [0.085, 0.085],
  holds: {
    sit: { h: 0.190, c: 0.475, back: -0.03, fz: 0.165, hz: -0.105, hx: 0.085, hf: 1, wide: 0.28, neck: 0.42, head: 0.05, tail: -0.35 },
    lie: { h: 0.128, c: 0.212, back: 0, fz: 0.545, hz: -0.140, fx: 0.075, hx: 0.120, ff: 1, hf: 1, wide: 0.6, neck: 0.05, head: 0.05, tail: 0.55 },
    // his head on his paws
    rest: { h: 0.122, c: 0.200, back: 0, fz: 0.560, hz: -0.140, fx: 0.085, hx: 0.125, ff: 1, hf: 1, wide: 0.65, neck: -1.02, head: 0.02, tail: 0.6, ears: -0.4 },
    // on somebody who lies there: his shoulders higher than his hips, one of his paws on the ground in front of him
    over: { h: 0.330, c: 0.390, back: 0, fz: 0.470, hz: -0.200, fx: 0.080, hx: 0.120, ff: 0.75, hf: 1, wide: 0.6, neck: -1.85, head: -0.82, tail: 0.35, ears: -0.2 },
    // his head on his arm
    mourn: { h: 0.330, c: 0.385, back: 0, fz: 0.470, hz: -0.200, fx: 0.080, hx: 0.120, ff: 0.75, hf: 1, wide: 0.6, neck: -1.72, head: -0.45, tail: 0.30, ears: -0.5 },
    growl: { h: 0.590, c: 0.560, back: 0.015, fz: 0.245, hz: -0.360, fx: 0.078, hx: 0.078, neck: -0.72, head: -0.02, tail: 0.18, ears: -0.9, jaw: 0.12 },
    // he knows that something is there
    wary: { h: 0.600, c: 0.580, back: 0.010, fz: 0.225, neck: -0.62, head: -0.06, tail: 0.02, ears: -0.4 },
    sniff: { h: 0.600, c: 0.560, fz: 0.250, neck: -1.42, head: -0.55, tail: -0.1, ears: 0.3 },
  },
};

// What a cut does to those who are light: their back gives way, their head goes round to it.
const FLINCHES = { keys: [[0, 0], [0.22, { h: -0.05, c: -0.09, back: 0.05, neck: -0.30, turn: 0.35, tail: -0.5, ears: -1, jaw: 0.2 }], [0.55, { h: -0.03, c: -0.05, turn: 0.12, jaw: 0.05 }], [1, 0]] };
// The same one with nobody to follow: he runs, and he has learnt to bite.
export const STRAY = {
  ...DOG, run: [3.0, 4.0], lifts: [0.085, 0.17], height: 0.82, kg: 17, eye: [0.024, 0.8185, 0.487],
  flesh: { pelvis: [[0, 0.580, -0.36], [0, 0.600, -0.17], 0.085], back: [[0, 0.590, -0.11], [0, 0.580, 0.05], 0.09], chest: [[0, 0.555, 0.09], [0, 0.575, 0.26], 0.112], neck: [[0, 0.650, 0.265], [0, 0.735, 0.355], 0.072], head: [[0, 0.800, 0.410], [0, 0.775, 0.600], 0.058], arm: 0.040, fore: 0.028, wrist: 0.024, thigh: 0.066, shank: 0.033, hock: 0.027 },
  bite: [[0, 0.780, 0.47], [0, 0.765, 0.65], 0.08],
  moves: {
    // he comes in low, shuts his mouth on what is nearest, and is already drawing back
    nip: { keys: [[0, 0], [0.6, { h: -0.06, c: -0.07, back: 0.05, neck: -0.30, head: 0.10, ears: -0.9, jaw: 0.10 }], [1, { h: -0.04, c: -0.05, back: 0.02, neck: -0.22, jaw: 0.35 }], [1.45, { h: 0.02, c: 0.05, back: -0.07, neck: 0.08, head: 0.04, jaw: 0.60 }], [1.75, { neck: 0.02, turn: 0.25, jaw: 0 }], [2.2, { h: -0.05, c: -0.04, back: 0.06, neck: -0.20, turn: -0.15 }], [3, 0]], go: [[0.8, 0], [1.6, 1]] },
    hurt: FLINCHES, parried: { keys: [[0, 0], [0.18, { h: -0.06, c: 0.05, back: 0.10, neck: 0.36, head: 0.25, turn: 0.45, roll: 0.14, jaw: 0.35, ears: -1 }], [0.5, { h: -0.09, c: -0.06, neck: -0.1, head: 0, turn: 0.2, roll: 0.04, jaw: 0.1 }], [1, 0]] }, rise: { keys: [[0, 0], [1, 0]] },
  },
  holds: {
    ...DOG.holds,
    prowl: { h: 0.590, c: 0.575, back: 0.01, fz: 0.235, neck: -0.62, head: -0.02, tail: -0.05, ears: -0.6 },
    hurt: { h: 0.545, c: 0.590, fz: 0.215, neck: -0.75, head: -0.12, tail: -0.6, ears: -1 },
  },
};

export const WOLF = {
  ...wolf, stride: [0.50, 0.38], trot: [1.7, 2.4], run: [3.4, 4.6], lifts: [0.10, 0.22], height: 0.95, kg: 46, eye: [0.036, 0.8985, 0.642],
  flesh: { pelvis: [[0, 0.715, -0.42], [0, 0.735, -0.19], 0.118], back: [[0, 0.70, -0.12], [0, 0.685, 0.06], 0.125], chest: [[0, 0.66, 0.10], [0, 0.68, 0.30], 0.15], neck: [[0, 0.755, 0.31], [0, 0.85, 0.46], 0.095], head: [[0, 0.87, 0.50], [0, 0.835, 0.74], 0.07], arm: 0.05, fore: 0.033, wrist: 0.028, thigh: 0.085, shank: 0.04, hock: 0.032 },
  bite: [[0, 0.85, 0.56], [0, 0.825, 0.80], 0.085],
  moves: {
    // gathered on his hind legs, long in the air, jaws first
    pounce: {
      keys: [[0, 0], [0.42, { h: -0.13, c: -0.15, back: 0.05, neck: -0.26, head: 0.16, ears: -0.8, jaw: 0.10 }], [0.84, { h: -0.18, c: -0.19, back: 0.08, neck: -0.32, head: 0.20, jaw: 0.16 }], [1, { h: -0.02, c: 0.13, back: 0.00, neck: 0.05, head: 0.02, fz: 0.10, hz: -0.06 }],
        [1.28, { h: 0.11, c: 0.24, back: -0.02, neck: 0.12, head: 0.08, fz: 0.27, fy: 0.42, hz: -0.33, hy: 0.10, jaw: 0.62, tail: 0.5 }], [1.62, { h: 0.17, c: 0.20, neck: 0.02, head: -0.02, fz: 0.36, fy: 0.40, hz: -0.42, hy: 0.36, jaw: 0.66 }], [1.80, { neck: -0.10, head: -0.12, jaw: 0 }],
        [2.04, { h: 0.02, c: -0.04, fz: 0.16, fy: 0.10, hz: -0.10, hy: 0.26, neck: -0.30, head: -0.05 }], [2.22, { h: 0.03, c: -0.13, fz: 0.10, fy: 0, hz: 0.12, hy: 0, neck: -0.18, tail: 0.1 }], [2.5, { h: -0.09, c: -0.03, fz: 0.02, hz: 0.04, neck: -0.1, ears: -0.5 }], [3, 0]],
      go: [[0.92, 0], [1, 0.05], [2.05, 0.95], [2.3, 1]], does: [[1, 'leaves'], [2.04, 'lands']],
    },
    // he shakes what he holds
    tears: { keys: [[0, 0], [0.12, { neck: -0.25, jaw: 0.02, back: 0.05, h: -0.04 }], [0.26, { turn: 0.5, roll: 0.14 }], [0.42, { turn: -0.55, roll: -0.14 }], [0.58, { turn: 0.5, roll: 0.12 }], [0.74, { turn: -0.4, roll: -0.1 }], [0.88, { turn: 0.1, roll: 0, neck: -0.12 }], [1, 0]] },
    hurt: FLINCHES,
    parried: { keys: [[0, 0], [0.16, { h: -0.07, c: 0.07, back: 0.12, neck: 0.42, head: 0.30, turn: 0.5, roll: 0.16, jaw: 0.4, ears: -1 }], [0.5, { h: -0.12, c: -0.07, neck: -0.1, head: 0, turn: 0.25, roll: 0.05, jaw: 0.1 }], [1, 0]] },
    howls: { keys: [[0, 0], [0.14, { neck: 0.55, head: 0.85, c: 0.02, ears: -0.7, jaw: 0.12, tail: -0.2 }], [0.22, { neck: 0.7, head: 1.05, jaw: 0.34 }], [0.72, { neck: 0.74, head: 1.1, jaw: 0.30 }], [0.84, { jaw: 0.05 }], [1, 0]] },
    rise: { keys: [[0, 0], [1, 0]] },
  },
  holds: {
    lie: { h: 0.150, c: 0.250, back: 0, fz: 0.560, hz: -0.180, fx: 0.090, hx: 0.140, ff: 1, hf: 1, wide: 0.6, neck: -0.25, head: 0.05, tail: 0.5, ears: -0.6 },
    // he goes round somebody: his head lower than his back
    prowl: { h: 0.690, c: 0.690, fz: 0.262, neck: -0.52, head: -0.04, tail: -0.05, ears: -0.25 },
    growl: { h: 0.690, c: 0.650, back: 0.02, fz: 0.300, hz: -0.440, fx: 0.096, hx: 0.094, neck: -0.62, head: 0.00, tail: 0.25, ears: -0.95, jaw: 0.14 },
    // over what he has brought down
    eats: { h: 0.700, c: 0.560, back: 0.04, fz: 0.350, hz: -0.440, fx: 0.120, ff: 0.12, neck: -1.35, head: -0.62, tail: -0.12, ears: -0.35, jaw: 0.10 },
    sniff: { h: 0.705, c: 0.670, fz: 0.300, neck: -1.28, head: -0.50, tail: -0.1, ears: 0.3 },
    // the back leg he does not put down any more
    hurt: { h: 0.640, c: 0.690, fz: 0.250, neck: -0.75, head: -0.12, tail: -0.55, ears: -1 },
  },
};

export const BOAR = {
  ...boar, stride: [0.36, 0.30], trot: [1.3, 1.9], run: [2.8, 3.8], lifts: [0.07, 0.15], height: 0.98, kg: 115, eye: [0.087, 0.685, 0.738], light: { rim: 2.8, dim: 1.45, pool: 0.34 },
  flesh: { pelvis: [[0, 0.66, -0.50], [0, 0.68, -0.24], 0.17], back: [[0, 0.66, -0.16], [0, 0.66, 0.04], 0.195], chest: [[0, 0.66, 0.10], [0, 0.66, 0.32], 0.215], neck: [[0, 0.685, 0.42], [0, 0.69, 0.54], 0.165], head: [[0, 0.66, 0.62], [0, 0.50, 0.90], 0.095], arm: 0.072, fore: 0.045, wrist: 0.035, thigh: 0.11, shank: 0.05, hock: 0.035 },
  bite: [[0, 0.62, 0.70], [0, 0.47, 0.98], 0.13],
  moves: {
    // his head goes down, his whole weight behind it, and comes up under what it meets
    charge: {
      keys: [[0, 0], [0.5, { h: -0.03, c: -0.05, back: 0.07, neck: -0.12, head: 0.06, ears: -0.4 }], [0.9, { h: -0.06, c: -0.07, back: 0.10, neck: -0.18 }], [1.05, { h: 0.01, c: -0.03, back: -0.02, neck: -0.20, head: 0.10, ears: -0.9 }], [1.9, { neck: -0.20, head: 0.12 }], [2.12, { neck: 0.26, head: 0.42, c: 0.04, turn: 0.18, roll: 0.06, jaw: 0.2 }],
        [2.4, { h: -0.10, c: -0.04, back: 0.08, neck: -0.05, head: 0.05, turn: -0.1, roll: 0, fz: 0.10, hz: 0.12, jaw: 0.05 }], [3, 0]],
      go: [[0.96, 0], [1.04, 0.01], [2, 0.86], [2.45, 1]],
    },
    // what stands too near his head
    gore: { keys: [[0, 0], [0.6, { c: -0.06, neck: -0.24, head: -0.12, turn: -0.42, roll: -0.08, back: 0.05 }], [1, { turn: -0.5, c: -0.07 }], [1.5, { neck: 0.18, head: 0.50, turn: 0.45, roll: 0.14, c: 0.03, back: -0.05, jaw: 0.18 }], [2, { neck: 0.24, head: 0.55, turn: 0.62, jaw: 0.1 }], [3, 0]], go: [[0.9, 0], [2, 1]] },
    // he has seen somebody: he scrapes the earth, twice
    scrapes: { keys: [[0, 0], [0.18, { c: -0.03, back: 0.03, neck: -0.08 }], [0.30, { fz: 0.07, roll: 0.03 }], [0.42, { fz: -0.10 }], [0.56, { fz: 0.07, roll: -0.03 }], [0.70, { fz: -0.10 }], [0.84, { fz: 0, roll: 0 }], [1, 0]] },
    hurt: { keys: [[0, 0], [0.22, { h: -0.04, c: -0.07, back: 0.04, neck: -0.14, turn: 0.22, tail: 0.4, ears: -0.9, jaw: 0.22 }], [0.55, { h: -0.02, c: -0.04, turn: 0.08, jaw: 0.05 }], [1, 0]] },
    parried: { keys: [[0, 0], [0.18, { h: -0.03, c: 0.05, back: 0.09, neck: 0.24, head: 0.30, turn: 0.34, roll: 0.10, jaw: 0.26, ears: -0.9 }], [0.55, { h: -0.06, c: -0.05, neck: -0.05, head: 0, turn: 0.15, roll: 0.03, jaw: 0.08 }], [1, 0]] },
    rise: { keys: [[0, 0], [1, 0]] },
  },
  holds: {
    lie: { h: 0.190, c: 0.270, back: 0, fz: 0.560, hz: -0.260, fx: 0.130, hx: 0.180, ff: 1, hf: 1, wide: 0.6, neck: -0.15, head: 0.05, tail: 0.1, ears: -0.4 },
    // his snout in the earth
    roots: { h: 0.640, c: 0.625, fz: 0.290, neck: -0.42, head: -0.10, ears: 0.3 },
    // he has seen somebody: his head low, his bristles up
    lowers: { h: 0.632, c: 0.640, back: 0.03, fz: 0.300, hz: -0.500, neck: -0.28, head: 0.22, tail: 0.9, ears: 0.6 },
    stunned: { h: 0.560, c: 0.600, back: 0.02, fz: 0.330, hz: -0.500, fx: 0.165, hx: 0.150, neck: -0.45, head: -0.18, tail: -0.1, ears: -0.7, jaw: 0.16 },
  },
};
