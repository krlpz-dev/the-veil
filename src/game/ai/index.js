import { Frais, FraisF } from './flayed.js';
import { Gueux } from './gueux.js';
import { Bearer } from './bearer.js';
import { Moignon } from './moignon.js';
import { Courtisan } from './courtisan.js';
import { Ancien } from './ancien.js';
import { Garde } from './garde.js';
import { Abomination } from './abomination.js';
import { Precedent } from './precedent.js';
import { Noble } from './noble.js';

const BRAINS = { frais: Frais, frais_f: FraisF, gueux: Gueux, bouclier: Bearer, moignon: Moignon, courtisan: Courtisan, ancien: Ancien, garde: Garde, abomination: Abomination, precedent: Precedent, noble: Noble };
export const brainFor = (type, enemy) => new BRAINS[type](enemy);
