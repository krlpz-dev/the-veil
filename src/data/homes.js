import { PAGES } from './book.js';

// Who waits on the first screen (src/ui/title.js). The Lady for whoever begins; others take her place as the grimoire is written. from: which part of all its pages, 0..1.
export const HOMES = [{ id: 'dame', from: 0 }, { id: 'guard', from: 0.35 }, { id: 'noble', from: 0.7 }, { id: 'scholar', from: 1 }];
export const homeAt = (part) => HOMES.findLast((h) => part >= h.from)?.id || HOMES[0].id;
// The same, for somebody. Whoever has come once can always be called back: the grimoire grows with the game, and what was the whole of it one day is not any more.
export function reached(profile) {
  const i = HOMES.findIndex((h) => h.id === homeAt(profile.written() / PAGES)); if (i > profile.top('home')) { profile.most('home', i); profile.save(true); } return Math.max(i, Math.min(profile.top('home'), HOMES.length - 1));
}
export const came = (profile, id) => HOMES.findIndex((h) => h.id === id) <= reached(profile);
// Who is there: the one he has chosen (src/ui/homes.js), or else the last who has come. Always the Lady for whoever has only what is free (Karl).
export const homeOf = (profile) => (profile.shop?.shut ? HOMES[0].id : HOMES.some((h) => h.id === profile.p.home) && came(profile, profile.p.home) ? profile.p.home : HOMES[reached(profile)].id);
