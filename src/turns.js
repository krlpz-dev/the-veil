// The phone may be held either way. A game put on the home screen when it only stood upright is kept upright by its icon until Chrome makes that icon again, a day later or much more.
// Meanwhile the page can ask for it, but Chrome only listens to a page that fills the whole screen: the first touch fills it. An icon that knows how to turn begins at ?app=2 (public/*.webmanifest), and nothing of this is done then.
const KEY = 'veil.turns', OWN = 'input,.google,.gate,.account5,.party button';          // what opens a window of its own needs the touch for itself

// Whether the icon he came by still holds the phone upright.
export function stale({ search = '', standalone = false, phone = false, store = null } = {}) {
  let known = false; try { if (new URLSearchParams(search).get('app') === '2') store?.setItem(KEY, '2'); known = store?.getItem(KEY) === '2'; } catch { /* he keeps nothing */ }
  return standalone && phone && !known;
}

export function turns(win = window) {
  const { document: doc, screen, navigator } = win, frees = () => { try { screen.orientation?.lock?.('any')?.catch?.(() => {}); } catch { /* the phone decides */ } };
  let store = null; try { store = win.localStorage; } catch { /* he keeps nothing */ }
  if (!stale({ search: win.location.search, standalone: win.matchMedia('(display-mode: standalone)').matches, phone: /Android/.test(navigator.userAgent), store })) return false;
  const fills = (e) => { if (doc.fullscreenElement || e.target?.closest?.(OWN)) return; try { doc.documentElement.requestFullscreen?.({ navigationUI: 'hide' })?.then(frees, () => {}); } catch { /* not from here */ } };
  win.addEventListener('pointerup', fills); return true;
}
