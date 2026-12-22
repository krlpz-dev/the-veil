// All the words of the game are in texts.en.json: pure data, one value for each path (RELICS.os_noir.line). Keys never change their name.
// A list may grow or shrink: nothing in the game counts on its length.
import T from './texts.en.json' with { type: 'json' };

export const { TITLE, FIRST, VOID, PAGE, PAGE_ORDER, BODY, PATHS, MEMORIES, SCARS, HINTS, PLACES, REMAINS, WEAPONS, RELICS, ENDING } = T;
export const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, k) => values[k] ?? '');
export const UI = { ...T.UI, count: (n) => fill(n === 0 ? T.UI.count0 : n === 1 ? T.UI.count1 : T.UI.countN, { n }) };
