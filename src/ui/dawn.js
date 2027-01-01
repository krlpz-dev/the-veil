import { Vapour } from './vapour.js';
import { grid } from './press.js';

// Somebody comes, before he wakes: a few seconds of pictures (tools/dawn.py), printed like the film of the first screen. She comes down out of the black in her veils, her hand is on what he hides in, and there is only light there. What one hears goes on over the place itself (tools/dawn_sound.py).
//   dawns(ui, where)            it is asked for while one reads what happened. where: `${biome}_${scene}`
//   await dawn(ui, where)       false: there is none for that place, or it has not come in time, and the night is simply there. Its last picture stays on the glass: whoever opens the place takes it away (ui.reveal)
// A touch, and it is over.
// Each of them is there twice (tools/dawn.py): for a phone that stands, and for one that lies on its side ("-large").
export const DAWNS = { village_puits: 'puits', foret_maison: 'maison', foret_grotte: 'grotte', foret_camp: 'camp', foret_cage: 'cage', greve_barque: 'barque', crypte_fosse: 'fosse', camp_charrette: 'charrette', domaine_armoire: 'armoire' };
// Where one looks when its top and its bottom do not both fit: [when, how far down], in seconds and in parts of its height.
const LOOKS = [[0, 0.40], [1.2, 0.42], [3.3, 0.56], [5.9, 0.60]];
const WAITS = 1.2, HANGS = 2.5, TALL = 2.1, BROAD = 1.144;                         // seconds: how long the night waits for it, how long it may stand still; how tall the standing one is on a screen that lies down, in heights of it; css px to a dot, about

// The inks and the dots of the film of the first screen, the very same: four of them, and how much light each one gives.
const PRINT = /* glsl */`
uniform sampler2D uFilm; uniform vec4 uAt;                                       // its left, its top, its width and its height, in dots
const vec3 FOUR[4] = vec3[4](vec3(11., 12., 12.) / 255., vec3(34., 55., 53.) / 255., vec3(102., 128., 116.) / 255., vec3(236., 230., 208.) / 255.);
const float GIVES[4] = float[4](.0012, .0293, .1981, .7954);
void main() {
  vec2 p = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y), u = (p - uAt.xy) / uAt.zw; if (u.x < 0. || u.x > 1. || u.y < 0. || u.y > 1.) { o = vec4(FOUR[0], 1.); return; }
  float v = texture(uFilm, u).r; v += .6 * (v - textureLod(uFilm, u, 2.).r);
  v *= mix(1., smoothstep(0., .12, min(u.x, 1. - u.x)), step(1., uAt.x));        // where it does not fill the screen it ends in the dark
  float l = clamp(v * 1.12, 0., 1.); l *= l * .9; int n = l >= GIVES[2] ? 2 : l >= GIVES[1] ? 1 : 0; ivec2 c = ivec2(p) & 3;
  o = vec4(FOUR[n + int(step((SCREEN[c.y * 4 + c.x] + .5) / 16., (l - GIVES[n]) / (GIVES[n + 1] - GIVES[n])))], 1.);
}`;
const whole = new Map(), named = (ui, where) => DAWNS[where] && DAWNS[where] + (ui.vw > ui.vh ? '-large' : ''), clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const looks = (at, t) => { let i = 1; while (i < at.length - 1 && at[i][0] < t) i++; const [a, p] = at[i - 1], [b, q] = at[i], k = clamp((t - a) / (b - a)); return p + (q - p) * k * k * (3 - 2 * k); };
export function dawns(ui, where) {
  const name = named(ui, where); if (!name) return null; ui.audio?.dawns?.(); let r = whole.get(name); if (r) return r.come; r = { url: null }; whole.set(name, r);
  return (r.come = fetch(`${ui.base}dawn/${name}.mp4`).then((f) => { if (!f.ok) throw new Error('dawn ' + f.status); return f.blob(); }).then((b) => { r.url = URL.createObjectURL(b); return r.url; }).catch((e) => { console.warn('[dawn]', e); whole.delete(name); return null; }));
}

export async function dawn(ui, where) {
  if (!DAWNS[where] || ui.still) return false; const { clock, audio } = ui, air = (ui.vapour ||= new Vapour()); if (!air.on) return false;
  const el = ui.open('dawn', 'black'); let over = false, done; const shown = new Promise((ok) => { done = ok; }); el.onclose = () => { over = true; done(true); };
  const url = await Promise.race([dawns(ui, where), clock.wait(WAITS)]); if (ui.screen !== el) return false; if (!url) { ui.close(el); return false; }
  const v = document.createElement('video'); v.muted = v.playsInline = true; v.preload = 'auto'; v.disableRemotePlayback = true; v.setAttribute('playsinline', ''); v.setAttribute('muted', ''); v.src = url;
  let t = 0, last = -1, idle = 0, came = false, seen = null, gone = 0; const c = air.canvas, { gl } = air;
  const places = () => { air.fit(ui.vw, ui.vh, Math.max(grid.k, Math.round(BROAD * grid.dpr))); c.style.display = ''; c.style.opacity = 1; c.style.visibility = ''; if (came) draws(); };
  const draws = () => {
    const r = v.videoWidth / v.videoHeight || 0.5625, turned = r < 1 && ui.vw > ui.vh, H = turned ? air.h * TALL : Math.max(air.h, air.w / r), W = H * r, y = clamp(air.h * 0.5 - H * looks(LOOKS, last), air.h - H, 0);       // turned: the phone was laid down meanwhile
    air.other(PRINT, { uSize: [air.w, air.h], uT: 0, uAt: [(air.w - W) / 2, y, W, H] });
  };
  const ends = () => { if (over) return; over = true; v.pause(); seen?.stop?.(1.2); done(true); };
  const touch = document.createElement('button'); touch.type = 'button'; touch.tabIndex = -1; touch.style.cssText = 'position:absolute;inset:0'; touch.setAttribute('aria-label', ui.texts.UI.skip); ui.tap(touch, () => { if (t > 0.3) ends(); }, { sound: null }); el.keys = { ok: ends, no: ends }; el.refit = places;
  places(); el.append(c, touch); const hides = () => { if (over) return; if (document.hidden) v.pause(); else v.play().catch(() => {}); }; document.addEventListener('visibilitychange', hides);
  v.play().catch(() => { gone = HANGS; });
  clock.add((dt) => {
    if (over) return false; t += dt; if (v.error || gone >= HANGS) { ends(); return false; }
    if (v.readyState >= 2 && v.currentTime !== last) { last = v.currentTime; idle = 0; if (!came) { came = true; seen = audio?.dawn?.({ at: last }); } air.keep('uFilm', v); draws(); } else if (!document.hidden && (idle += dt) > HANGS) { ends(); return false; }
    if (v.ended) { over = true; done(true); return false; }
  });
  await shown; document.removeEventListener('visibilitychange', hides); v.removeAttribute('src'); v.load(); air.forget('uFilm'); return true;
}
