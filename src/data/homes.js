// Who waits on the first screen (src/ui/title.js). The Lady for whoever begins; others take her place as the grimoire is written. from: which part of all its pages, 0..1.
export const HOMES = [{ id: 'dame', from: 0 }, { id: 'guard', from: 0.35 }, { id: 'noble', from: 0.7 }, { id: 'scholar', from: 1 }];
export const homeAt = (part) => HOMES.findLast((h) => part >= h.from)?.id || HOMES[0].id;
