// The deeds: what is kept of whoever plays, whatever becomes of his lives. Each has a small picture (src/ui/marks.js), a name and a line (FEATS in texts.en.json). {n} in the line is the figure below.
//   kin    the group it is shown in        icon   its picture: those that go further along the same road share it
//   sum    what adds up over all his lives, and how much of it (n)          top    the best he has done at once, and how much of that
//   all    a chapter of the grimoire (book.js): this many of its pages, or every one of them        pages   pages of the whole grimoire
// What each figure counts is told in src/game/chronicle.js. A name (kills_50) never changes: a profile remembers it, and a jewel can wait for it (jewels.js).
import { EYE } from './eye.js';

export const KINS = ['combat', 'blows', 'arms', 'foes', 'levels', 'road', 'oaths', 'graces', 'graces', 'places', 'people', 'leaves', 'magic', 'things', 'others', 'book'];
const F = {};
const kin = (k, all) => { for (const [id, f] of Object.entries(all)) F[id] = { kin: k, ...f }; };
const s = (icon, sum, n) => ({ icon, sum, n }), t = (icon, top, n) => ({ icon, top, n }), a = (icon, all, n) => ({ icon, all, ...(n && { n }) });

kin('combat', {
  kills_1: s('skull', 'kills', 1), kills_50: s('skull', 'kills', 50), kills_250: s('skull', 'kills', 250), kills_1000: s('skull', 'kills', 1000), kills_5000: s('skull', 'kills', 5000),
  life_30: t('moon', 'kills', 30), life_60: t('moon', 'kills', 60), chain_3: t('three', 'chain', 3), chain_5: t('three', 'chain', 5),
  parry_10: s('cross', 'parries', 10), parry_100: s('cross', 'parries', 100), parry_500: s('cross', 'parries', 500), parry_life_20: t('cross', 'parries', 20), stop_10: s('anvil', 'stops', 10),
  aside_10: s('foot', 'asides', 10), aside_100: s('foot', 'asides', 100),
  clean_1: s('shield', 'clean', 1), clean_25: s('shield', 'clean', 25), clean_row_5: t('shield', 'clean', 5),
  brink_1: s('candle', 'brink', 1), brink_25: s('candle', 'brink', 25), unseen_1: s('eye', 'unseen', 1), unseen_25: s('eye', 'unseen', 25), unseen_100: s('eye', 'unseen', 100), unseen_end: t('eye', 'shadow', 10), trap_1: s('foot', 'trap', 1),
});
kin('blows', {
  damage_100: s('drop', 'damage', 100), damage_1000: s('drop', 'damage', 1000), damage_10000: s('drop', 'damage', 10000), blow_5: t('hammer', 'blow', 5), blow_10: t('hammer', 'blow', 10),
  truth_10: s('point', 'truths', 10), truth_100: s('point', 'truths', 100), truth_1000: s('point', 'truths', 1000), heavy_50: s('hammer', 'heavy', 50), heavy_500: s('hammer', 'heavy', 500),
  sever_1: s('bone', 'severs', 1), sever_100: s('bone', 'severs', 100), heads_10: s('axe', 'heads', 10), heads_100: s('axe', 'heads', 100),
  wounds_10: s('wound', 'wounds', 10), wounds_100: s('wound', 'wounds', 100), healed_10: s('bandage', 'healed', 10), healed_100: s('bandage', 'healed', 100),
});
kin('arms', {
  sword_50: s('sword', 'by.sword', 50), sword_250: s('sword', 'by.sword', 250), dagger_50: s('dagger', 'by.dagger', 50), dagger_250: s('dagger', 'by.dagger', 250),
  spear_50: s('spear', 'by.spear', 50), spear_250: s('spear', 'by.spear', 250), axe_50: s('axe', 'by.axe', 50), axe_250: s('axe', 'by.axe', 250),
  hand_5: s('fist', 'by.hand', 5), tool_50: s('fork', 'by.tool', 50), black_50: s('black', 'by.void', 50), broke_10: s('broken', 'broke', 10),
  arms_10: a('rack', 'arms', 10), arms_20: a('rack', 'arms', 20), arms_all: a('rack', 'arms'),
});
kin('foes', {
  ancien_25: s('helm', 'kill.ancien', 25), garde_10: s('helm', 'kill.garde', 10), courtisan_10: s('crown', 'kill.courtisan', 10), assise_1: s('needle', 'kill.assise', 1), loup_5: s('paw', 'kill.loup', 5), sanglier_5: s('paw', 'kill.sanglier', 5),
  abomination_1: s('hulk', 'kill.abomination', 1), abomination_10: s('hulk', 'kill.abomination', 10), geant_1: s('hulk', 'kill.geant', 1), longues_1: s('hand', 'kill.longues', 1), gueule_1: s('jaw', 'kill.gueule', 1), maudit_1: s('black', 'kill.maudit', 1), masse_1: s('hulk', 'kill.masse', 1), jumeaux_1: s('hulk', 'kill.jumeaux', 1), multiple_1: s('hand', 'kill.multiple', 1),
  chevalier_1: s('knight', 'kill.chevalier', 1), chevalier_10: s('knight', 'kill.chevalier', 10), precedent_1: s('mirror', 'kill.precedent', 1), precedent_10: s('mirror', 'kill.precedent', 10), voile_2: s('veil', 'kill.voile', 2), noble_1: s('veil', 'kill.noble', 1), noble_3: s('veil', 'kill.noble', 3), noble_10: s('veil', 'kill.noble', 10), gardienne_1: s('sword', 'kill.gardienne', 1),
  planche_10: s('broken', 'kill.planche', 10), enchaine_10: s('hand', 'kill.enchaine', 10), seigneur_1: s('sword', 'kill.seigneur', 1), chien_10: s('paw', 'kill.chien', 10),
  foes_all: a('skull', 'foes'),
});
kin('levels', {
  level_3: t('stairs', 'level', 2), level_6: t('stairs', 'level', 4), level_10: t('stairs', 'level', 6), level_15: t('stairs', 'level', 8), levels_100: s('stairs', 'levels', 100),
  rank_10: t('arrow', 'rank', 10), rank_20: t('arrow', 'rank', 20), same_3: t('fan', 'same', 3), same_5: t('fan', 'same', 5), last_1: s('card', 'last', 1), rare_10: s('card', 'rare', 10),
  cards_15: a('card', 'cards', 15), cards_30: a('card', 'cards', 30), cards_all: a('card', 'cards'),
});
kin('road', {
  deaths_1: s('grave', 'deaths', 1), deaths_10: s('grave', 'deaths', 10), deaths_50: s('grave', 'deaths', 50), deaths_100: s('grave', 'deaths', 100),
  step_3: t('road', 'step', 3), step_5: t('road', 'step', 5), step_7: t('road', 'step', 7), step_9: t('road', 'step', 9),
  ends_1: s('castle', 'ends', 1), ends_5: s('castle', 'ends', 5), ends_20: s('castle', 'ends', 20), deep_3: t('pit', 'deep', 3), hand_1: s('hand', 'hand', 1),
  places_50: s('road', 'places', 50), places_500: s('road', 'places', 500), metres_10: s('boot', 'km', 10), metres_100: s('boot', 'km', 100),
  hours_1: s('glass', 'hours', 1), hours_10: s('glass', 'hours', 10), hours_50: s('glass', 'hours', 50), days_7: s('sun', 'days', 7), days_30: s('sun', 'days', 30),
  hunts_1: s('bird', 'hunts', 1), hunts_25: s('bird', 'hunts', 25), quiet_3: t('shoe', 'quiet', 3), row_1: s('teeth', 'row', 1), daily_1: s('sun', 'daily', 1), daily_7: s('sun', 'daily', 7),
});
kin('leaves', {
  leaves_1: a('page', 'leaves', 1), leaves_3: a('face', 'leaves', 3), leaves_6: a('eye', 'leaves', 6), leaves_9: a('veil', 'leaves', 9), leaves_12: a('hand', 'leaves', 12),
});
kin('oaths', {
  oath_page: s('page', 'oath.page', 1), oath_armure: s('coat', 'oath.armure', 1), oath_arme: s('sword', 'oath.arme', 1), oath_remede: s('flask', 'oath.remede', 1), oath_nuit: s('moon', 'oath.nuit', 1), oath_3: t('ring', 'oaths', 3), oath_5: t('ring', 'oaths', 5),
});
kin('graces', {
  grace_1: a('dame', 'graces', 1), graces_all: a('dame', 'graces'), gauge_90: t('ring', 'gauge', 90), gauge_150: t('ring', 'gauge', 150), glow_500: s('candle', 'glow', 500),
});
kin('places', {
  foret_all: a('tree', 'foret'), village_all: a('house', 'village'), falaises_all: a('cliff', 'falaises'), crypte_all: a('tomb', 'crypte'), cavernes_all: a('cave', 'cavernes'), greve_all: a('boat', 'greve'), camp_all: a('spear', 'camp'), domaine_all: a('bird', 'domaine'), ruines_all: a('column', 'ruines'), cour_all: a('tower', 'cour'), feux_all: a('fire', 'fires'),
  ville_all: a('house', 'ville'), forges_all: a('anvil', 'forges'), abbaye_all: a('tower', 'abbaye'),
  ville_door: s('door', 'ville_door', 1), ville_bed: s('moon', 'ville_bed', 1), ville_key: s('door', 'ville_key', 1), ville_pawn: s('scales', 'ville_pawn', 1), ville_keys: s('door', 'ville_keys', 1), ville_treasury: s('chest', 'ville_treasury', 1), ville_forced: s('axe', 'ville_forced', 1), ville_letter: s('page', 'ville_letter', 1), ville_cart: s('chest', 'ville_cart', 1), ville_roofs: s('house', 'ville_roofs', 1), ville_scaffold: s('axe', 'ville_scaffold', 1), ville_saved: s('help', 'ville_saved', 1),
  forges_heat: s('flame', 'forges_heat', 1), forges_metal: s('flame', 'forges_metal', 1), forges_smith: s('anvil', 'forges_smith', 1), forges_embers: s('log', 'forges_embers', 1), forges_store: s('bag', 'forges_store', 1), forges_sword: s('sword', 'forges_sword', 1), forges_apprentice: s('hulk', 'forges_apprentice', 1), forges_casting: s('anvil', 'forges_casting', 1), forges_poured: s('skull', 'forges_poured', 1), forges_welded: s('helm', 'forges_welded', 1), forges_pieces: s('broken', 'forges_pieces', 1), forges_giant: s('flame', 'forges_giant', 1),
  abbaye_light: s('sun', 'abbaye_light', 1), abbaye_window: s('hammer', 'abbaye_window', 1), abbaye_slab: s('tomb', 'abbaye_slab', 1), abbaye_register: s('book', 'abbaye_register', 1), abbaye_cured: s('face', 'abbaye_cured', 1), abbaye_patient: s('hand', 'abbaye_patient', 1), abbaye_office: s('candle', 'abbaye_office', 1), abbaye_book: s('book', 'abbaye_book', 1), abbaye_tower: s('stairs', 'abbaye_tower', 1), abbaye_top: s('tower', 'abbaye_top', 1), abbaye_herbs: s('flask', 'abbaye_herbs', 1), abbaye_recipe: s('page', 'abbaye_recipe', 1), abbaye_bound: s('book', 'abbaye_bound', 1),
  fires_1: s('fire', 'fires', 1), fires_25: s('fire', 'fires', 25), camp_1: s('log', 'camps', 1), camp_25: s('log', 'camps', 25),
  chests_10: s('chest', 'chests', 10), chests_100: s('chest', 'chests', 100), stashes_5: s('spade', 'stashes', 5), stashes_50: s('spade', 'stashes', 50), searched_25: s('purse', 'searched', 25), searched_250: s('purse', 'searched', 250),
});
kin('people', {
  met_1: s('face', 'met', 1), met_25: s('face', 'met', 25), people_all: a('face', 'people'), dog_1: s('dog', 'dog', 1), dog_end: s('dog', 'dogend', 1), dame_1: s('dame', 'dame', 1), dame_eau: s('water', 'met.dame_eau', 1),
  passant_1: s('shoe', 'met.passant', 1), fresque_1: s('ring', 'met.fresque', 1), bell_1: s('tower', 'bell', 1), bell_end: s('house', 'bell_end', 1), seau_1: s('log', 'seau', 1), crown_1: s('crown', 'crown', 1), crown_end: s('ring', 'crown_end', 1), plateau_1: s('eye', 'plateau', 1), traces_1: s('foot', 'traces', 1), vigil_1: s('candle', 'vigil', 1), cage_1: s('door', 'cage', 1), cage_end: s('helm', 'cage_end', 1), tree_1: s('dagger', 'tree', 1), tree_end: s('helm', 'tree_end', 1), sleepers_1: s('house', 'sleepers', 1), donjon_1: s('tower', 'donjon', 1), donjon_10: s('tower', 'donjon', 10), porte_1: s('door', 'met.porte', 1), manteau_1: s('coat', 'met.manteau', 1), moine_1: s('candle', 'met.moine_brule', 1), osselets_1: s('dice', 'met.osselets', 1),
  buys_1: s('coin', 'buys', 1), buys_25: s('coin', 'buys', 25), sells_25: s('scales', 'sells', 25), purse_50: t('purse', 'coins', 50), coins_1000: s('coin', 'coins', 1000),
});
kin('people', {
  volley_1: s('arrow', 'volley', 1), camp_order: s('page', 'camp_order', 1), camp_seal: s('broken', 'camp_seal', 1), camp_case: s('needle', 'camp_case', 1), camp_saw: s('teeth', 'camp_saw', 1), camp_banner: s('two', 'camp_banner', 1), camp_planted: s('castle', 'camp_planted', 1), camp_stones: s('three', 'camp_stones', 1), camp_tide: s('hulk', 'camp_tide', 1),
  park_veil: s('veil', 'park_veil', 1), park_kept: s('coat', 'park_kept', 1), park_name: s('dog', 'park_name', 1), park_silent: s('dagger', 'park_silent', 1), park_hedge: s('eye', 'park_hedge', 1), park_gate: s('door', 'park_gate', 1), park_five: s('sword', 'park_five', 1), park_cup: s('candle', 'park_cup', 1),
});
kin('magic', {
  spell_1: a('page', 'spells', 1), spells_7: a('page', 'spells', 7), spells_all: a('page', 'spells'), cast_25: s('spark', 'casts', 25), cast_250: s('spark', 'casts', 250), bones_10: s('bone', 'bones', 10), bones_all: a('bone', 'bones'),
  magic_25: s('spark', 'by.spell', 25), burn_10: s('flame', 'by.burn', 10), burn_100: s('flame', 'by.burn', 100), look_lost: s('eye', 'lost', 1), refused_1: s('door', 'refused', 1), looks_4: t('page', 'looks', 4),
  rift_1: s('crack', 'rifts', 1), rift_25: s('crack', 'rifts', 25), hand_black: s('hand', 'dips', 1), cape_black: s('coat', 'capes', 1), void_1: t('black', 'void', 1), void_4: t('black', 'void', 4), watched_1: s('eye', 'watched', 1), regard_9: t('eye', 'regard', 9),
});
kin('things', {
  bras_1: s('sword', 'bras', 1), bras_end: s('grave', 'bras_end', 1), purse: s('purse', 'purse', 1), purse_kept: s('road', 'purse_kept', 1), pont: s('chest', 'pont', 1), pont_end: s('castle', 'pont_end', 1), pont_cut: s('axe', 'pont_cut', 1), corde: s('chest', 'corde', 1), corde_end: s('hand', 'corde_end', 1),
  gear_10: a('coat', 'gear', 10), gear_all: a('coat', 'gear'), relics_10: a('ring', 'relics', 10), relics_20: a('ring', 'relics', 20), relics_all: a('ring', 'relics'), items_all: a('bag', 'items'), iron_12: t('anvil', 'weight', 12), used_50: s('flask', 'used', 50),
});
kin('others', { with_1: s('two', 'with', 1), with_50: s('two', 'with', 50), raise_1: s('help', 'raised', 1), raise_10: s('help', 'raised', 10), end_with: s('castle', 'endwith', 1) });
kin('book', { pages_25: { icon: 'book', pages: true, n: 25 }, pages_100: { icon: 'book', pages: true, n: 100 }, pages_200: { icon: 'book', pages: true, n: 200 }, jewels_all: a('ring', 'jewels', 12) });
// Nobody can do these while what they are about is put away. Their words stay in the texts, and whoever has done them has them again the day it comes back.
export const AWAY = EYE.on ? [] : ['watched_1'];
for (const id of AWAY) delete F[id];
export const FEATS = F;
