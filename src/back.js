// An iPhone, in a browser: a swipe that begins at the left edge of the glass is its way back, and a dodge or a blow that begins there throws the game away.
// The game refuses that swipe (touchstart, src/core/input.js), and Safari obeys. Chrome does not when the page before is one of its own, its new tab: it then has a swipe of its own (side_swipe_mediator.mm), which asks the page nothing.
// So the page before is made to be the game itself: Chrome leaves the swipe to the page again, and if one goes through all the same, it only goes from the game to the game, without loading anything.
// Whoever wants to leave goes back twice without touching the game in between.
// Only there: elsewhere nothing may add to the history (src/ui/leave.js). The icon of the home screen has no page before it.
const MARK = 'veil.back';

export const apple = ({ userAgent = '', maxTouchPoints = 0 } = {}) => /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);          // an iPad says that it is a Mac

export function holds(win = window) {
  const { history, location, navigator, document: doc } = win; if (!apple(navigator) || navigator.standalone) return false;
  let on = history.state === MARK, here = location.href, long = history.length;          // loaded again, it still has itself before it
  // A browser skips, on the way back, a page added without a touch: so it is done as a finger leaves.
  doc.addEventListener('pointerdown', () => { here = location.href; }, true);
  doc.addEventListener('pointerup', () => { if (on) return; on = true; history.pushState(MARK, '', location.href); long = history.length; }, true);
  // He is on the first of the two: its address is the one he had, with the friends he plays with.
  // Another invitation touched while the game is open says the same thing to the page, but it adds to the history or comes while he is on the first: that address is kept, main.js goes there.
  win.addEventListener('popstate', (e) => { const back = on && history.length === long; on = e.state === MARK; long = history.length; if (back && !on && location.href !== here) history.replaceState(null, '', here); });
  return true;
}
