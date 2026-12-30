// The film of the first screen, when nobody has touched it for a while (src/ui/title.js, src/ui/film.js, tools/film.sh): upright, or lying like the phone. The same pictures at the same instants in both.
// It ends on the title of the game, the very one of the first screen: the same letters, dot for dot.   word: where the paper of the title is in its last picture, and how large one dot of it is
export const FILMS = { tall: { file: 'film.mp4', w: 720, h: 1280, word: { x: 84, y: 544, dot: 4 } }, wide: { file: 'film_wide.mp4', w: 1280, h: 720, word: { x: 364, y: 264, dot: 4 } } }, MUSIC = 'film.mp3';
export const CALM = 15;                                                        // seconds without a touch, the menu being there, before it begins
// Its music stops dead with a blow of a blade on the picture where the flames leave the title (tools/film_music.py): so it is held to the film. off: seconds by which it is ahead. -> null: put it where the film is; else how fast it goes
export const pace = (off, was = 1) => { const l = Math.abs(off); return l > 0.25 ? null : l > (was === 1 ? 0.035 : 0.01) ? (off > 0 ? 0.98 : 1.02) : 1; };
const CUT = 0.78;                                                              // how much of it may be left when it fills a screen of another shape. The title takes 0.72 of the upright one
const BOOK = 0.7;                                                              // the same on a tablet or an unfolded phone, whose shape is between the two films: neither of them loses anything of its title there

export const kindOf = (vw, vh) => (vw > vh ? 'wide' : 'tall');
// Where a film is on this screen, in css px: all of the screen when that cuts little of it, else whole, in the middle of the dark.
export function fits(vw, vh, kind = kindOf(vw, vh)) {
  const F = FILMS[kind], fills = Math.max(vw / F.w, vh / F.h), left = Math.min(1, vw / (F.w * fills)) * Math.min(1, vh / (F.h * fills)), between = vw / vh > FILMS.tall.w / FILMS.tall.h && vw / vh < FILMS.wide.w / FILMS.wide.h, k = left >= (between ? BOOK : CUT) ? fills : Math.min(vw / F.w, vh / F.h);
  return { k, x: (vw - F.w * k) / 2, y: (vh - F.h * k) / 2, w: F.w * k, h: F.h * k };
}
// Where its title is then: the corner of its paper, and one dot.
export const ends = (vw, vh, kind = kindOf(vw, vh)) => { const f = fits(vw, vh, kind), { x, y, dot } = FILMS[kind].word; return { x: f.x + x * f.k, y: f.y + y * f.k, dot: dot * f.k }; };
