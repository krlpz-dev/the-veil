import { closes as ends } from '../app.js';
import { plate } from './closer.js';
import { Say } from './say.js';

// Enough: the game goes dark and closes itself. A browser only lets a page do that when nothing has been opened before it in the same window: the icon on the home screen, or a tab of its own. Nothing here may add to its history (replaceState, never pushState; src/back.js, on an iPhone in a browser, is the only one), or the icon could not close it either.
// Where it is refused, he is told that he can close it himself, and he can come back.
//   await leave(ui, host)     host: the menu.   Comes back only when the game is still there and he wants it again
const SAYS = 500;          // ms after which it has clearly not been closed

export async function leave(ui, host, { closes = ends } = {}) {
  const { clock, texts, audio } = ui, T = texts.MENU, el = document.createElement('div'), was = { keys: host.keys, refit: host.refit }; el.className = 'left6'; el.style.opacity = 0; host.append(el); host.keys = {}; host.refit = null;
  await clock.run(ui.still ? 0.02 : 0.35, (k) => { el.style.opacity = k; }); if (audio) audio.on = false; closes(); await new Promise((ok) => { setTimeout(ok, SAYS); });
  await new Promise((ok) => { const s = new Say(T.closed).set(1), back = plate(ui, texts.DAILY.back, ok, { how: 'back', wide: 210 }); el.append(s.el, back); host.keys = { ok, no: ok }; });
  if (audio) audio.on = !!ui.settings.sound; host.keys = was.keys; host.refit = was.refit; clock.run(ui.still ? 0.02 : 0.2, (k) => { el.style.opacity = 1 - k; }).then(() => el.remove());
}
