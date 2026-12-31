// The desktop version: how the picture is laid on the glass. Nothing of this is in the game of the phones (branch main).
//
// Every point of the glass is painted. What is drawn dot by dot (screen tones, dust, the edges that dissolve) keeps the size it has for the eye, however fine the glass:
// `dot` is how many painted points one of those dots is wide.

const DOTS = 620;                                       // about as many dots as that in the height of the picture

// share: painted points for one of the glass, along one side. chase: this much may be given up to follow a fast glass; below it, only to hold sixty pictures.
export const LEVELS = [
  { share: 1, cast: 1, mist: true, chase: true },
  { share: 0.85, cast: 1, mist: true, chase: true },
  { share: 0.72, cast: 1, mist: true, chase: true },
  { share: 0.6, cast: 1, mist: true, chase: false },
  { share: 0.5, cast: 1, mist: true, chase: false },
  { share: 0.4, cast: 1, mist: true, chase: false },
];
// What he can ask for: 'auto' follows the machine, the others stay where they are. fine: painted larger than the glass and brought down, for a glass that is not fine itself.
export const QUALITIES = { auto: null, fine: { share: 1.5, cast: 1, mist: true }, full: LEVELS[0], light: LEVELS[3] };
export const RATES = { free: Infinity, sixty: 60 };
const MOST = 12e6, SIDE = 8192;                         // painted points at most

// css: { w, h, dpr }. Gives { w, h, dot, out: [w, h] }: the painted picture, its dot, the glass.
export function sizes(css, plan) {
  const W = Math.max(2, Math.round(css.w * css.dpr)), H = Math.max(2, Math.round(css.h * css.dpr)); let k = plan.share;
  if (k > 1 && css.dpr >= 1.5) k = 1;
  k = Math.min(k, Math.sqrt(MOST / (W * H)), SIDE / W, SIDE / H);
  const w = Math.max(2, Math.round(W * k)), h = Math.max(2, Math.round(H * k));
  return { w, h, out: [W, H], dot: Math.max(1, Math.round(Math.min(w, h) / DOTS)) };
}

const KEY = 'the-veil.pc';
export function choices() { let v = null; try { v = JSON.parse(localStorage.getItem(KEY)); } catch { /* nothing kept */ } return { quality: v && Object.hasOwn(QUALITIES, v.quality) ? v.quality : 'auto', rate: v && Object.hasOwn(RATES, v.rate) ? v.rate : 'free' }; }
export function keeps(c) { try { localStorage.setItem(KEY, JSON.stringify(c)); } catch { /* for this evening only */ } }
