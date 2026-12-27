import { called } from '../game/profile.js';

// What they write to each other while they play. The words go as they are: nobody translates them.
export const MOST = 120, KEPT = 40;                                              // letters in one message; how many of them can be read again
// Anything at all becomes one line that can be shown, or ''.
export const tidy = (s) => Array.from((typeof s === 'string' ? s : '').replace(/[\u0000-\u001f\u007f-\u009f\u200e\u200f\u2028-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim()).slice(0, MOST).join('').trim();
export const whose = (n) => called(n);
// Seconds a message stays over a head: the time to look up, and to read it.
export const lasts = (s) => Math.min(9, 3.6 + s.length * 0.055);
