// All the words of the game: texts.en.json and texts.fr.json, pure data, one value for each path (RELICS.os_noir.line). Keys never change their name, and both files have the same ones (tests/texts.test.js).
// speak('fr') puts the other words in the same objects: whoever has imported them reads the new ones. So a word is read when it is shown, never kept from the start.
import EN from './texts.en.json' with { type: 'json' };
import FR from './texts.fr.json' with { type: 'json' };

export const TONGUES = { en: 'English', fr: 'Français' };
const ALL = { en: EN, fr: FR }, T = structuredClone(EN);
export const { PROLOGUE, PROLOGUE_NEXT, SURVIVORS, STIGMATA, OATHS, GRACES, DAILY, PERSONA, MENU, CONTROLS, LEAVES, VOID, BODY, PACK, MAGIC, STATS, RARITY, WOUNDS, PATHS, CARDS, SETS, LEVEL, HINTS, SIGHTS, DEEPER, REMAINS, FORMER, HUNT, BELL, CAGE, DUEL, BRAWL, HEAP, WOLVES, TREE, BEHIND, DIGGER, BRIDGE, WINCH, ABSENT, RIFT, TRADER, ENCOUNTERS, QUEST, VOICES, KNOWN, WEAPONS, RELICS, GEAR, TAINT, ITEMS, TRINKETS, PIECES, SPELLS, BONES, MIND, ENDING, BOSSES, PARTY, UI, DEATH, SONG, BOOK, FEATS, SHOP } = T;
export let { TITLE, FIRST } = T, tongue = 'en';
export const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, k) => values[k] ?? '');

// In French a space comes before ? ! : ; % and inside « », and the line is never cut there.
const tied = (s) => s.replace(/ (?=[?!:;%»])/g, '\u00a0').replace(/« /g, '«\u00a0');
const said = (v, fr) => (typeof v === 'string' ? (fr ? tied(v) : v) : Array.isArray(v) ? v.map((x) => said(x, fr)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, said(x, fr)])) : v);
// What has not been written in that language stays in English.
function pour(to, words, english, fr) {
  for (const k in english) {
    const v = words?.[k] ?? english[k], own = words?.[k] !== undefined && fr;
    if (Array.isArray(v)) to[k].splice(0, Infinity, ...said(v, own)); else if (typeof v === 'object') pour(to[k], words?.[k], english[k], fr); else to[k] = said(v, own);
  }
}
export function speak(id) { if (!Object.hasOwn(ALL, id)) id = 'en'; if (id !== tongue) { pour(T, ALL[id], EN, id === 'fr'); ({ TITLE, FIRST } = T); tongue = id; } return id; }
// Where a word is in the texts, and which word is there: two phones that do not speak the same language understand each other like that (src/net/show.js).
let places = null, placed = '';
const finds = (o, at) => { for (const k in o) { const v = o[k], p = at ? `${at}.${k}` : k; if (typeof v === 'string') { if (!places.has(v)) places.set(v, p); } else finds(v, p); } };
export function pathOf(word) { if (placed !== tongue) { places = new Map(); finds(T, ''); placed = tongue; } return places.get(word) || null; }
export const wordAt = (path) => { const v = path.split('.').reduce((o, k) => (o && Object.hasOwn(o, k) ? o[k] : undefined), T); return typeof v === 'string' ? v : null; };
// The language of whoever opens the game for the first time: the one of his phone.
export const spoken = (list) => (/^fr\b/i.test(list?.[0] || '') ? 'fr' : 'en');
