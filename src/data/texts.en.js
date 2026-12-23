// All the words of the game are in texts.en.json: pure data, one value for each path (RELICS.os_noir.line). Keys never change their name.
// A list may grow or shrink: nothing in the game counts on its length.
import T from './texts.en.json' with { type: 'json' };

export const { TITLE, PROLOGUE, FIRST, VOID, BODY, PATHS, CARDS, SETS, LEVEL, MEMORIES, SCARS, HINTS, SIGHTS, DEEPER, REMAINS, FORMER, HUNT, WEAPONS, RELICS, GEAR, ITEMS, TRINKETS, SPELLS, BONES, MIND, ENDING } = T;
export const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, k) => values[k] ?? '');
const NUMBERS = 'none one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(' ');
// A sentence for none, one for one, one for more. A small number is written in letters, with a capital where a sentence begins.
const count = (t, key, n) => fill(n === 0 ? t[key + '0'] : n === 1 ? t[key + '1'] : t[key + 'N'], { n: NUMBERS[n] ?? n }).replace(/(^|\. )([a-z])/g, (_, a, b) => a + b.toUpperCase());
export const UI = { ...T.UI, count: (n) => count(T.UI, 'count', n) };
export const DEATH = { ...T.DEATH, places: (n) => count(T.DEATH, 'places', n), kills: (n) => count(T.DEATH, 'kills', n) };
