import { Frais, FraisF } from './flayed.js';
import { Gueux } from './gueux.js';
import { Ancien } from './ancien.js';
import { Abomination } from './abomination.js';
import { Precedent } from './precedent.js';
import { Noble } from './noble.js';

const BRAINS = { frais: Frais, frais_f: FraisF, gueux: Gueux, ancien: Ancien, abomination: Abomination, precedent: Precedent, noble: Noble };
export const brainFor = (type, enemy) => new BRAINS[type](enemy);
