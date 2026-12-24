// Who comes for the man who digs a grave under the ground (src/game/digger.js). Nothing of the Void: only the dead of the place, and the noise of his spade is what they hear.
// Same writing as src/data/tocsin.js. A line is a wave. '|' : from another side. ' : one of a crowd, it falls at the first blow.
export const COMES = [
  "frais'",
  "frais' | frais_f'",
  "frais' frais_f' | gueux'",
  "ancien | frais'",
  "frais_f frais' | gueux' frais_f'",
  "frais' gueux | ancien frais'",
];
export const DIGS = 104, WHEN = [3, 18, 36, 54, 70, 86];                        // seconds it takes him when nobody touches him; how far he is when each wave leaves
export const PACE = [0.42, 1];                                                // how fast he digs when he is nearly dead, and unhurt
