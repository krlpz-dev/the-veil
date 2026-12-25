// The phone may be held either way. A game put on the home screen when it only stood upright is kept upright by its icon until Chrome makes that icon again, a day later or much more.
// Meanwhile the page can ask for it, but Chrome only listens to a page that fills the whole screen: the first touch fills it. An icon that knows how to turn begins at ?app=2 (public/*.webmanifest), and nothing of this is done then, unless the picture stays upright in a phone that lies on its side.
// Chrome empties the screen as soon as he goes to another app, to send an invitation for example, and the phone is held upright again: only a touch can fill it once more, and he is told so when he turns the phone.
const KEY = 'veil.turns', OWN = 'input,.google,.gate,.account5,.party button';          // what opens a window of its own needs the touch for itself

// Whether the icon he came by still holds the phone upright.
export function stale({ search = '', standalone = false, phone = false, store = null } = {}) {
  let known = false; try { if (new URLSearchParams(search).get('app') === '2') store?.setItem(KEY, '2'); known = store?.getItem(KEY) === '2'; } catch { /* he keeps nothing */ }
  return standalone && phone && !known;
}

// gravity, as the phone feels it: true on its side, false upright, null when it lies flat or in between.
export const leans = ({ x, y } = {}) => (Math.abs(x) > 6.5 && Math.abs(y) < 5 ? true : Math.abs(y) > 6.5 && Math.abs(x) < 5 ? false : null);
const HELD = 700, AGAIN = 20000, SAID = 4500;                                                        // ms on its side before one is sure of it; ms before he is told once more; ms it stays on the screen

// asks: he has to touch the screen. heard: he has, while it was still being said.
export function turns(win = window, { asks = () => {}, heard = () => {}, now = () => performance.now() } = {}) {
  const { document: doc, screen, navigator } = win; if (!/Android/.test(navigator.userAgent)) return false;
  const shows = (m) => win.matchMedia(`(display-mode: ${m})`).matches; if (!shows('standalone') && !shows('fullscreen')) return false;       // loaded again while it filled the screen, it is still the game of the icon
  let store = null; try { store = win.localStorage; } catch { /* he keeps nothing */ }
  const old = stale({ search: win.location.search, standalone: true, phone: true, store }), frees = () => { try { screen.orientation?.lock?.('any')?.catch?.(() => {}); } catch { /* the phone decides */ } };
  let since = null, stuck = false, told = -AGAIN;
  const fills = (e) => { if (doc.fullscreenElement || !(old || stuck) || e.target?.closest?.(OWN)) return; try { doc.documentElement.requestFullscreen?.({ navigationUI: 'hide' })?.then(() => { frees(); if (now() - told < SAID) heard(); }, () => {}); } catch { /* not from here */ } };
  win.addEventListener('pointerup', fills, true);                                       // before anything on the screen keeps the touch for itself
  win.addEventListener('devicemotion', (e) => {
    const side = leans(e.accelerationIncludingGravity || {}); if (side === null) return; if (!side || win.innerWidth > win.innerHeight) { since = null; stuck = false; return; }
    const t = now(); since ??= t; if (t - since < HELD) return; if (doc.fullscreenElement) { since = t; frees(); return; } stuck = true; if (t - told > AGAIN) { told = t; asks(); }
  });
  doc.addEventListener('visibilitychange', () => { since = null; stuck = false; told = -AGAIN; if (!doc.hidden && doc.fullscreenElement) frees(); });
  return true;
}
