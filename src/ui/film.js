import { FILMS, ends, fits, kindOf } from '../data/film.js';
import { APP } from '../app.js';
import { LOUD } from '../game/meta.js';

// The film, over the first screen (title.js says when). Its music is not in it: title.js plays it.
//   reel(ui)                                      the one for this phone, as it is held, begins to come. -> { ready, bad }
//   await film(ui, { host, begins, at, leaves })  -> where its title stands on the screen when it has been seen to its end, null when he has left it.   begins(): its first picture is there. at(t, stuck): where it is, at each picture, and whether it stands still, waiting for the network. leaves(s): he goes, and it takes s seconds to go dark
//   drops(ui)                                     nothing of it is needed any more
// A touch, and a cross is there for a moment, at the top right. The way back of the phone leaves it too. The phone is turned: the other one goes on from the same instant.
const HANGS = 7, SHOWN = 4, COMES = 0.5, GOES = 1.1;                             // seconds: how long it may stand still on a slow network, how long the cross stays, how it comes, how it goes dark
const CROSS = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="#e2d8bd" stroke-width="2.2" stroke-linecap="square" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg>';

export function reel(ui, kind = kindOf(ui.vw, ui.vh)) {
  const all = (ui.films ||= {}); if (all[kind]) return all[kind]; const v = document.createElement('video'), r = (all[kind] = { v, kind, url: null, ready: false, bad: false }), src = ui.base + FILMS[kind].file;
  v.preload = 'auto'; v.playsInline = true; v.disableRemotePlayback = true; v.disablePictureInPicture = true; v.setAttribute('playsinline', ''); v.setAttribute('aria-hidden', 'true'); v.addEventListener('canplay', () => { r.ready = true; }); v.addEventListener('error', () => { r.bad = true; });
  // The application gives its files whole, never a part of one: the film is taken at once, like the music (audio.theme).
  if (APP) fetch(src).then((f) => f.blob()).then((b) => { if (ui.films !== all) return; v.src = r.url = URL.createObjectURL(b); v.load(); }).catch(() => { r.bad = true; }); else { v.src = src; v.load(); } return r;
}
export function drops(ui) { for (const { v, url } of Object.values(ui.films || {})) { v.pause(); v.removeAttribute('src'); v.load(); if (url) URL.revokeObjectURL(url); } ui.films = null; }

export function film(ui, { host, begins = () => {}, at: tells = () => {}, leaves = () => {} }) {
  const { clock, settings } = ui, el = document.createElement('div'), way = document.createElement('button'), was = { keys: host.keys, refit: host.refit }; let r = reel(ui), next = null, over = false, began = false, dumb = false, at = -1, idle = 0, out = 0, lit = 0, light = 0, done; const kept = new Promise((ok) => { done = ok; });
  el.className = 'film9'; way.type = 'button'; way.className = 'plate3 cross9'; way.innerHTML = `<i></i>${CROSS}`; way.setAttribute('aria-label', ui.texts.UI.skip); way.style.opacity = 0; way.onlit = (on) => way.classList.toggle('lit', on); el.append(r.v, way); host.append(el);
  const level = () => (settings.sound ? (settings.loud ?? LOUD) / LOUD : 0) ** 1.8 * 0.7, loud = (v, k = 1) => { const l = level() * k; v.muted = dumb || !l; try { v.volume = l; } catch { /* the phone keeps it for itself */ } };          // as loud as the rest of the game (audio.js)
  // Before the first touch of all a browser refuses the sound: the film goes on without it, and that touch gives it back.
  const runs = async (v) => { loud(v); try { await v.play(); } catch (e) { if (over || e?.name !== 'NotAllowedError' || dumb) return; dumb = v.muted = true; v.play().catch(() => {}); } };
  const places = () => { const f = fits(ui.vw, ui.vh, r.kind); r.v.style.cssText = `left:${f.x}px;top:${f.y}px;width:${f.w}px;height:${f.h}px;opacity:${light}`; way.style.top = `${ui.safe.t + 14}px`; way.style.right = `${ui.safe.r + 14}px`; };
  const turns = () => { places(); const kind = kindOf(ui.vw, ui.vh); next = kind === r.kind ? null : reel(ui, kind); if (next) { next.v.muted = true; next.asked = false; } };
  const ending = (how) => { over = true; document.removeEventListener('visibilitychange', hides); host.keys = was.keys; host.refit = was.refit; r.v.pause(); next?.v.pause(); el.remove(); done(how); };
  const goes = () => { if (over) return; over = true; way.style.pointerEvents = 'none'; host.keys = {}; leaves(GOES); const l = light, w = lit, { v } = r; clock.run(ui.still ? 0.02 : GOES, (k) => { loud(v, 1 - k); light = l * (1 - k); v.style.opacity = light; way.style.opacity = w * (1 - Math.min(1, k * 2)); }).then(() => ending(null)); };
  const hides = () => { if (over) return; if (document.hidden) r.v.pause(); else runs(r.v); };
  ui.tap(way, () => { if (lit > 0.3) goes(); }, { sound: null }); el.addEventListener('pointerdown', () => { out = SHOWN; }); el.addEventListener('pointerup', () => { if (dumb && !over) { dumb = false; runs(r.v); } });
  document.addEventListener('visibilitychange', hides); host.keys = { ok: () => { out = SHOWN; }, no: goes }; host.refit = () => { was.refit?.(); turns(); }; places(); r.v.currentTime = 0; runs(r.v);
  clock.add((dt) => {
    if (over) return false; if (!el.isConnected) { ending(null); return false; }          // a life has begun on another phone, and has taken everything away
    const { v } = r; if (r.bad) { goes(); return false; } if (v.ended) { ending(ends(ui.vw, ui.vh, r.kind)); return false; }
    if (!v.seeking && v.currentTime > 0) { if (!began) { began = true; begins(); } if (light < 1) { light = ui.still ? 1 : Math.min(1, light + dt / COMES); v.style.opacity = light; } }
    // The other one, as soon as it can be shown at the instant where this one is.
    if (next && !next.bad && next.ready) { const n = next.v; if (!next.asked) { next.asked = true; n.currentTime = Math.min(v.currentTime + 0.15, v.duration - 0.05); } else if (!n.seeking && v.currentTime >= n.currentTime) { v.pause(); r = next; next = null; v.replaceWith(n); places(); at = -1; runs(n); return; } }
    out = v.duration - v.currentTime < 0.9 ? 0 : Math.max(0, out - dt); lit += ((out > 0 ? 1 : 0) - lit) * Math.min(1, dt * 9); way.style.opacity = lit < 0.02 ? 0 : lit.toFixed(2);
    if (document.hidden || v.currentTime !== at) { at = v.currentTime; idle = 0; } else if ((idle += dt) > HANGS) { goes(); return false; } if (began) tells(at, idle > 0.3);
  });
  return kept;
}
