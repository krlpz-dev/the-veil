// The grimoire: every single thing one can find in the game, chapter after chapter. Nothing is listed by hand that is listed somewhere else: whatever is added to the game has its page here at once.
//   key     'arms.epee': the chapter and the thing. It never changes, a profile remembers it
//   of      what kind of page: how it is laid out (src/ui/book.js)      T    where its words are      art   its picture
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
import { ITEMS, LAID, PIECES, TRINKETS } from './items.js';
import { BONES, SPELLS } from './spells.js';
import { CARDS } from './cards.js';

const { BOOK } = T, scenes = Object.keys(T.BOOK.places), SCENE = 'scene_';
// Who is met on the road and has no entry in meets.js.
const ROAD = { marchand: 'pedlar', dame: 'dame', chien: 'dog', ...Object.fromEntries(Object.keys(SIGNS).map((k) => [k, k])) };
const FOES = [...Object.keys(ENEMIES).filter((k) => !ENEMIES[k].beast), 'assise'], BEASTS = Object.keys(ENEMIES).filter((k) => ENEMIES[k].beast), BOSSES = ['chevalier', 'precedent', 'noble'];

const list = (id, ids, words, more) => ids.map((k) => ({ key: `${id}.${k}`, id: k, get T() { return words(k); }, ...more?.(k) }));
const things = (id, ids, words) => ({ id, of: 'thing', list: list(id, ids, words) });
export const CHAPTERS = [
  ...LANDS.map((l) => ({ id: l, of: 'place', big: true, list: list(l, scenes.filter((k) => k.startsWith(l + '_')), (k) => ({ name: BOOK.places[k], line: T.SIGHTS[k]?.lines[0] || '' }), (k) => ({ art: 'place_' + k })) })),
  { id: 'fires', of: 'place', big: true, list: list('fires', scenes.filter((k) => k.startsWith('feu_')), (k) => ({ name: BOOK.places[k], line: T.SIGHTS[k]?.lines[0] || '' }), (k) => ({ art: 'place_' + k })) },
  { id: 'people', of: 'person', big: true, list: [...list('people', Object.keys(MEETS), (k) => T.VOICES[k] || T.ENCOUNTERS[k], (k) => ({ art: SCENE + MEETS[k].art })), ...list('people', Object.keys(ROAD), (k) => BOOK.people[k], (k) => ({ art: ({ dame: 'book_dame', passant: 'book_passant', fresque: 'book_fresque' })[k] || SCENE + ROAD[k] }))] },
  { id: 'foes', of: 'foe', big: true, list: list('foes', FOES.filter((k) => !BOSSES.includes(k)), (k) => BOOK.foes[k], (k) => ({ art: 'foe_' + k })) },
  { id: 'beasts', of: 'foe', big: true, list: list('beasts', BEASTS, (k) => BOOK.foes[k], (k) => ({ art: 'foe_' + k })) },
  { id: 'bosses', of: 'foe', big: true, list: list('bosses', BOSSES, (k) => BOOK.foes[k], (k) => ({ art: 'foe_' + k })) },
  things('arms', Object.keys(WEAPONS), (k) => T.WEAPONS[k]),
  things('gear', Object.keys(GEAR).filter((k) => GEAR[k].worth > 0), (k) => T.GEAR[k]),
  things('relics', Object.keys(RELICS).filter((k) => !JEWELS[k]), (k) => T.RELICS[k]),
  { id: 'jewels', of: 'thing', list: list('jewels', Object.keys(JEWELS), (k) => T.RELICS[k], () => ({ jewel: true })) },
  things('items', [...Object.keys(ITEMS), ...Object.keys(PIECES), ...Object.keys(LAID), ...Object.keys(TRINKETS)], (k) => T.ITEMS[k] || T.PIECES[k] || T.TRINKETS[k]),
  { id: 'spells', of: 'spell', list: list('spells', Object.keys(SPELLS), (k) => T.SPELLS[k], () => ({})) },
  things('bones', Object.keys(BONES), (k) => T.BONES[k]),
  { id: 'cards', of: 'card', list: list('cards', Object.keys(CARDS), (k) => T.CARDS[k], (k) => ({ art: CARDS[k].art })) },
];
const ALL = new Map(CHAPTERS.flatMap((c) => c.list.map((e) => [e.key, e])));
export const entry = (key) => ALL.get(key) || null, PAGES = ALL.size;
// The page of something he has in his hand.
const KIND = { weapon: 'arms', wear: 'gear', item: 'items', piece: 'items', fire: 'items', trinket: 'items', spell: 'spells', bone: 'bones' };
export const pageOf = (t) => (t.kind === 'relic' ? (JEWELS[t.id] ? 'jewels.' : 'relics.') + t.id : `${KIND[t.kind] || 'items'}.${t.id}`);
export const foePage = (type) => `${BOSSES.includes(type) ? 'bosses' : ENEMIES[type]?.beast ? 'beasts' : 'foes'}.${type}`;
