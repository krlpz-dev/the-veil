// The size of the screen, as it really is. An iPhone may give the page the width of a desk (980) for an instant, when it opens it or wakes it, then its own, without a word, or before the page can be measured again:
// everything measured in between is two and a half times too large. Here the box itself is watched, and whoever listens to `resize` is told again. They do nothing when nothing has changed.
const AGAIN = [60, 400, 1500];                                                 // milliseconds after the page has come back

export function watches(el, win = window) {
  const { document: doc } = win, tell = () => win.dispatchEvent(new win.Event('resize')); let w = -1, h = -1;
  const looks = () => { const r = el.getBoundingClientRect(); if (Math.abs(r.width - w) < 1 && Math.abs(r.height - h) < 1) return; const first = w < 0; w = r.width; h = r.height; if (!first) tell(); };
  looks(); if (win.ResizeObserver) new win.ResizeObserver(looks).observe(el);
  const back = () => { if (!doc.hidden) for (const ms of AGAIN) win.setTimeout(tell, ms); };
  win.addEventListener('pageshow', back); win.addEventListener('orientationchange', back); doc.addEventListener('visibilitychange', back); return looks;
}

// The interface is drawn for a phone. On a tablet, on a phone that unfolds, the same page is shown larger, like a print held nearer: everything in it still counts in the pixels of a phone, and one of them is `glass.zoom` css px of this screen.
// On a phone it is 1, always. A folded phone that is held on its side has less room than any other: there it is a little under 1.
//   fits(w, h, { touch, dpr, sides, ends })   the zoom of a screen of w by h css px.  sides, ends: what the edges take of it (safe areas)
//   shown(p)      a place of the screen, for the interface        xOf(e), yOf(e)  where a finger is, for the interface       boxOf(el)  where something is, in the same pixels
const LYING = [740, 480], STANDING = 740, HELD = 600, SMALL = [640, 750];       // what a page that lies wants at least; the height of one that stands; css px: under this width one that stands is a phone; a phone on its side with less than the first is given the second
export const LEANS = 1.25;                                                      // wider than that times its height: it lies on its side
export const glass = { zoom: 1 };

export function fits(w, h, { touch = true, dpr = 2, sides = 0, ends = 0 } = {}) {
  if (!touch) return 1; const W = w - sides, H = h - ends, step = 1 / (4 * Math.max(1, dpr)), whole = (z, by = step) => Math.floor(z / by + 1e-6) * by;          // by steps, so that its dots fall on those of the screen
  if (w > h * LEANS) { const z = Math.min(W / LYING[0], H / LYING[1]); return z > 1 ? Math.max(1, whole(z)) : W < SMALL[0] ? Math.max(0.75, whole(W / SMALL[1], step / 2)) : 1; }
  return w < HELD ? 1 : Math.max(1, whole(H / STANDING));
}
// The phone has been opened, or closed: it is another glass. Turned, its short side stays about the same.
export const unfolds = (w, h, W, H) => { const k = Math.min(W, H) / Math.min(w, h); return k > 1.25 || k < 0.8; };
export const shown = (p) => (p && glass.zoom !== 1 ? { ...p, x: p.x / glass.zoom, y: p.y / glass.zoom } : p);
export const xOf = (e) => e.clientX / glass.zoom, yOf = (e) => e.clientY / glass.zoom;
export function boxOf(el) { const r = el.getBoundingClientRect(), z = glass.zoom; return z === 1 ? r : { left: r.left / z, top: r.top / z, right: r.right / z, bottom: r.bottom / z, width: r.width / z, height: r.height / z, x: r.x / z, y: r.y / z }; }
