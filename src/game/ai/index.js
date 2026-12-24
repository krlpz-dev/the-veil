import { Frais, FraisF } from './flayed.js';
import { Gueux } from './gueux.js';
import { Bearer } from './bearer.js';
import { Moignon } from './moignon.js';
import { Courtisan } from './courtisan.js';
import { Ancien } from './ancien.js';
import { Garde } from './garde.js';
import { Abomination } from './abomination.js';
import { Geant } from './geant.js';
import { Longues } from './longues.js';
import { Gueule } from './gueule.js';
import { Maudit } from './maudit.js';
import { Precedent } from './precedent.js';
import { Noble } from './noble.js';
import { Loup } from './loup.js';
import { Sanglier } from './sanglier.js';

const BRAINS = { frais: Frais, frais_f: FraisF, gueux: Gueux, bouclier: Bearer, moignon: Moignon, courtisan: Courtisan, ancien: Ancien, garde: Garde, abomination: Abomination, geant: Geant, longues: Longues, gueule: Gueule, maudit: Maudit, precedent: Precedent, noble: Noble, loup: Loup, sanglier: Sanglier };
export const brainFor = (type, enemy) => new BRAINS[type](enemy);
