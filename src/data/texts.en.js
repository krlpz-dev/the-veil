// All the words of the game are in texts.en.json: pure data, one value for each path (RELICS.os_noir.line). Keys never change their name.
// A list may grow or shrink: nothing in the game counts on its length.
import T from './texts.en.json' with { type: 'json' };

export const { TITLE, PROLOGUE, FIRST, VOID, BODY, PATHS, CARDS, SETS, LEVEL, MEMORIES, SCARS, HINTS, SIGHTS, DEEPER, REMAINS, FORMER, HUNT, WEAPONS, RELICS, GEAR, ITEMS, TRINKETS, SPELLS, BONES, MIND, ENDING, PARTY } = T;
export const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, k) => values[k] ?? '');
export const { UI, DEATH } = T;
