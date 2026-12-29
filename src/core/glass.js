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
