import LIST from './avatars.json' with { type: 'json' };
import { PAGES } from './book.js';
import { HOMES } from './homes.js';
import { wakes } from './survivors.js';

// The round picture somebody goes by, on his profile and in the list of those who have tried the road of the day. Nearly all the paintings of the game can be taken from the first day (tools/ui_avatars.py cuts them). Those that would tell the end, or a scene one meets once in many lives, wait until he has been there.
//   free(profile, id)      any(profile, rng)   one of those that are free, for whoever has none yet
export const FACE = /^[a-z0-9_]{1,40}$/, ALL = LIST;
const page = (...keys) => (p) => keys.some((k) => p.knows(k)), end = (p) => p.sum('ends') > 0, hand = (p) => p.sum('hand') > 0, home = (id) => (p) => p.written() / PAGES >= HOMES.find((h) => h.id === id).from, woken = (id) => (p) => wakes(p, id);
export const WAITS = {
  home_guard: home('guard'), home_noble: home('noble'), home_scholar: home('scholar'), statue_assassine: woken('assassine'), pose_assassine: woken('assassine'),          // whoever waits on the first screen, once he has been there; the noblewoman, once she sleeps among the others
  scene_malthaus: end, scene_tranche: hand, scene_leve: hand, foe_gardienne: page('bosses.gardienne'),
  scene_scholars: page('erudits.erudits_neige', 'erudits.erudits_chateau'), scene_scholars_near: page('erudits.erudits_chateau'), scene_scholars_hands: page('erudits.erudits_salle'),
  scene_dame_eau: page('people.dame_eau'), scene_dame_dague: page('people.dame_eau'), scene_dame_reflet: page('people.dame_eau'),
  scene_coffre: page('ruines.ruines_cortege'), scene_transe: page('foret.foret_cercle'), scene_couronne: page('cour.cour_trone'), scene_pupille: page('falaises.falaises_plateau'), scene_cierge: page('crypte.crypte_cierge'), scene_cage: page('cour.cour_bete'),
  scene_genou: page('falaises.falaises_epee'), scene_lames: page('village.village_vivants'), scene_acier: page('ruines.ruines_bras'), scene_loups: page('foret.foret_loups'), scene_arbre: page('foret.foret_pendus'), scene_creuser: page('crypte.crypte_tombe'), scene_dormeurs: page('village.village_dormeurs'), scene_pont: page('ruines.ruines_pont'), scene_corde: page('falaises.falaises_treuil'), scene_clocher: page('village.village_tocsin'),
  scene_banner: page('camp.camp_etendard'), scene_stones: page('camp.camp_machine'), scene_five: page('domaine.domaine_chasse'), scene_maze: page('domaine.domaine_labyrinthe'), scene_scaffold: page('ville.ville_echafaud'), scene_pour: page('forges.forges_coulee'), scene_welded: page('forges.forges_fer'), scene_office: page('abbaye.abbaye_office'), scene_belfry: page('abbaye.abbaye_tour'),
};
// Landscapes with nobody and nothing in the middle have left the list. Whoever had taken one goes by what is nearest to it.
const LEFT = { scene_champ: 'scene_gisants', scene_aube: 'scene_seul', scene_troncs: 'scene_gone', scene_cordes: 'scene_gone', scene_roofs: 'scene_street', scene_rue: 'scene_street', scene_mains: 'scene_mud' };
export const known = (id) => (ALL.includes(id) ? id : LEFT[id] || null);
export const free = (profile, id) => ALL.includes(id) && (!WAITS[id] || WAITS[id](profile));
export const any = (profile, rng = Math.random) => { const l = ALL.filter((id) => !WAITS[id] && id.startsWith('scene_')); return l[Math.floor(rng() * l.length)]; };
