// The grimoire: every single thing one can find in the game, chapter after chapter. Nothing is listed by hand that is listed somewhere else: whatever is added to the game has its page here at once.
//   key     'arms.epee': the chapter and the thing. It never changes, a profile remembers it
//   of      what kind of page: how it is laid out (src/ui/book.js)      T    where its words are      art   its picture, public/assets/ui/book/<art>.webp (tools/book_shots.mjs, tools/book.py)
//   big     few on a page, because one wants to look at them
import * as T from './texts.js';
import { LANDS } from './biomes.js';
import { ENEMIES } from './enemies.js';
import { MEETS } from './meets.js';
import { SIGNS } from './signs.js';
import { WEAPONS } from './weapons.js';
import { GEAR } from './wear.js';
import { RELICS } from './relics.js';
import { JEWELS } from './jewels.js';
import { ITEMS, LAID, PIECES, TRINKETS, VESSELS } from './items.js';
import { BONES, FIRES, LIT, OFFICE, SPELLS } from './spells.js';
import { CARDS } from './cards.js';
import { ALL as SLEEPERS } from './survivors.js';
import { GRACES } from './graces.js';
import { OATHS } from './oaths.js';
import { LEAVES, artOf } from './leaves.js';

const { BOOK } = T, scenes = Object.keys(T.BOOK.places);
// Who is met on the road and has no entry in meets.js.
const ROAD = ['marchand', 'chevalier_brule', 'dame', 'chien', 'malthaus', ...Object.keys(SIGNS).filter((k) => !SIGNS[k].needs)];
// 'multiple' is being made again: nobody meets him yet, so he has no page.
const FOES = [...Object.keys(ENEMIES).filter((k) => !ENEMIES[k].beast && k !== 'multiple'), 'assise'], BEASTS = Object.keys(ENEMIES).filter((k) => ENEMIES[k].beast), BOSSES = ['chevalier', 'precedent', 'dueliste', 'noble', 'gardienne'];

const list = (id, ids, words, more) => ids.map((k) => ({ key: `${id}.${k}`, id: k, get T() { return words(k); }, ...more?.(k) }));
const things = (id, ids, words) => ({ id, of: 'thing', list: list(id, ids, words) });
export const CHAPTERS = [
  ...LANDS.map((l) => ({ id: l, of: 'place', big: true, list: list(l, scenes.filter((k) => k.startsWith(l + '_')), (k) => ({ name: BOOK.places[k], line: T.SIGHTS[k]?.lines[0] || '' }), (k) => ({ art: 'place_' + k })) })),
  { id: 'fires', of: 'place', big: true, list: list('fires', scenes.filter((k) => k.startsWith('feu_')), (k) => ({ name: BOOK.places[k], line: T.SIGHTS[k]?.lines[0] || '' }), (k) => ({ art: 'place_' + k })) },
  // The castle of the scholars and what they give (src/game/ledge.js): on no plan, so it has a chapter of its own, and nobody needs it to have seen every place of a country.
  { id: 'erudits', of: 'place', big: true, list: list('erudits', scenes.filter((k) => k.startsWith('erudits_')), (k) => ({ name: BOOK.places[k], line: k === 'erudits_' + LIT ? T.SPELLS[LIT].line : '' }), (k) => ({ art: 'place_' + k })) },
  // Whoever gets up at the beginning of a life (survivors.js). The page of one who still sleeps is black, and a touch says what he waits for (src/ui/book.js).
  { id: 'survivors', of: 'survivor', big: true, list: list('survivors', SLEEPERS, (k) => { const { name, gift, lack } = T.SURVIVORS[k]; return { name, line: gift, effect: lack }; }) },
  // The words he can give before he leaves (oaths.js). A seal is his when he has kept one as far as the end.
  { id: 'oaths', of: 'oath', big: true, list: list('oaths', Object.keys(OATHS), (k) => T.OATHS[k], (k) => ({ sworn: true, art: OATHS[k].art })) },
  // What the White Lady can be asked for (graces.js). It is written the day he leaves with it; what he could ask for already can be read there.
  { id: 'graces', of: 'grace', big: true, list: list('graces', Object.keys(GRACES), (k) => T.GRACES[k], (k) => ({ asked: true, art: GRACES[k].art })) },
  // What Malthaus has written and thrown away (leaves.js): each has a page to itself.
  { id: 'leaves', of: 'leaf', big: true, list: list('leaves', LEAVES, (k) => ({ name: T.LEAVES.title, line: T.LEAVES[k] }), (k) => ({ art: artOf(k) })) },
  { id: 'people', of: 'person', big: true, list: [...list('people', Object.keys(MEETS), (k) => T.VOICES[k] || T.ENCOUNTERS[k], (k) => ({ art: 'person_' + k })), ...list('people', ROAD, (k) => BOOK.people[k], (k) => ({ art: 'person_' + k }))] },
  { id: 'foes', of: 'foe', big: true, list: list('foes', FOES.filter((k) => !BOSSES.includes(k)), (k) => BOOK.foes[k], (k) => ({ art: 'foe_' + k })) },
  { id: 'beasts', of: 'foe', big: true, list: list('beasts', BEASTS, (k) => BOOK.foes[k], (k) => ({ art: 'foe_' + k })) },
  { id: 'bosses', of: 'foe', big: true, list: list('bosses', BOSSES, (k) => BOOK.foes[k], (k) => ({ art: 'foe_' + k })) },
  things('arms', Object.keys(WEAPONS), (k) => T.WEAPONS[k]),
  things('gear', Object.keys(GEAR).filter((k) => GEAR[k].worth > 0), (k) => T.GEAR[k]),
  things('relics', Object.keys(RELICS).filter((k) => !JEWELS[k]), (k) => T.RELICS[k]),
  { id: 'jewels', of: 'thing', list: list('jewels', Object.keys(JEWELS), (k) => T.RELICS[k], () => ({ jewel: true })) },
  things('items', [...Object.keys(ITEMS), ...Object.keys(VESSELS), ...Object.keys(PIECES), ...Object.keys(LAID), ...Object.keys(TRINKETS)], (k) => T.ITEMS[k] || T.PIECES[k] || T.TRINKETS[k]),
  { id: 'spells', of: 'spell', list: list('spells', Object.keys(SPELLS), (k) => T.SPELLS[k], () => ({})) },
  things('bones', Object.keys(BONES), (k) => T.BONES[k]),
  { id: 'cards', of: 'card', list: list('cards', Object.keys(CARDS), (k) => T.CARDS[k], (k) => ({ art: CARDS[k].art })) },
];
const ALL = new Map(CHAPTERS.flatMap((c) => c.list.map((e) => [e.key, e])));
// The thing that a page is about, when it is one that he can have in his hand. of: the chapter.
const OF = { arms: 'weapon', gear: 'wear', relics: 'relic', jewels: 'relic', items: 'item', spells: 'spell', bones: 'bone' };
export const thingOf = (of, e) => (OF[of] ? { kind: OF[of], id: e.id } : null);
export const entry = (key) => ALL.get(key) || null, PAGES = ALL.size;
// The page of something he has in his hand.
const KIND = { weapon: 'arms', wear: 'gear', item: 'items', piece: 'items', fire: 'items', trinket: 'items', spell: 'spells', bone: 'bones' };
export const pageOf = (t) => (FIRES.includes(t.id) ? 'survivors.maitre' : t.id === LIT ? 'erudits.erudits_' + LIT : t.id === OFFICE ? 'abbaye.abbaye_office' : t.kind === 'relic' ? (JEWELS[t.id] ? 'jewels.' : 'relics.') + t.id : `${KIND[t.kind] || 'items'}.${t.id}`);
export const foePage = (type) => `${BOSSES.includes(type) ? 'bosses' : ENEMIES[type]?.beast ? 'beasts' : 'foes'}.${type}`;
