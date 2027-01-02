import { boxOf, xOf } from '../core/glass.js';
import { LOUD } from '../game/meta.js';
import { nameable, profile as mine } from '../game/profile.js';
import { any, known } from '../data/avatars.js';
import { Avatar } from './avatar.js';
import { plate } from './closer.js';
import { controls } from './controls.js';
import { erase } from './erase.js';
import { official } from './gate.js';
import { heard } from './heard.js';
import { help } from './help.js';
import { homes } from './homes.js';
import { pencil } from './icons.js';
import { leave } from './leave.js';
import { persona } from './persona.js';
import { tongues } from './tongues.js';
import { Word } from './word.js';

// How he wants it, over the first screen: who he is (persona.js), how loud the world and the music are, whether the phone shakes, which hand draws, the language (tongues.js), who waits on the first screen (homes.js), all the gestures (controls.js), whether he is shown what to do (help.js), what he sees of what they say to each other (heard.js), the way out (leave.js), his account.
//   await menu(ui, { host, spoken, picked })     spoken(): the language has changed, what lies under it has to be written again. picked(): somebody else waits on the first screen
//   Upright: himself, the rows, his account, one under the other. On its side: himself and his account on the left, the rows on the right.
const make = (tag, cls = '', css = '') => { const e = document.createElement(tag); e.className = cls; e.style.cssText = css; return e; }, clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), LIT = 1.25, DIM = 0.42;

export async function menu(ui, { host = ui.screen, spoken = () => {}, picked = () => {} } = {}) {
  const was = { keys: host.keys, refit: host.refit }; await ui.fonts; let how = 'again', turned = false; while (how === 'again') { how = host.isConnected ? await lays(ui, host, spoken, picked, turned) : 'back'; turned = true; } host.keys = was.keys; host.refit = was.refit;
}

// From nothing to as loud as it can be, in steps. on(v): he has moved it.
function level(ui, label, wide, get, on) {
  const el = make('div', 'level6', `width:${wide}px`), line = make('b'), knob = make('s'), notches = []; el.append(make('i'), line); for (let i = 0; i <= LOUD; i++) { const u = make('u', '', `left:${(i / LOUD) * 100}%`); notches.push(u); el.append(u); } el.append(knob); el.setAttribute('role', 'slider'); el.setAttribute('aria-label', label); el.setAttribute('aria-valuemin', 0); el.setAttribute('aria-valuemax', LOUD); el.tabIndex = 0;
  const show = () => { const v = get(); line.style.width = knob.style.left = `${(v / LOUD) * 100}%`; notches.forEach((u, i) => u.classList.toggle('on', i <= v)); el.setAttribute('aria-valuenow', v); }, to = (v) => { v = clamp(Math.round(v), 0, LOUD); if (v === get()) return; on(v); ui.buzz(5); };
  let id = null; const at = (e) => { const r = boxOf(el); to(((xOf(e) - r.left) / r.width) * LOUD); }; el.addEventListener('pointerdown', (e) => { e.stopPropagation(); if (id !== null || (e.pointerType === 'mouse' && e.button)) return; id = e.pointerId; try { el.setPointerCapture(id); } catch { /* gone */ } el.classList.add('held'); ui.audio?.unlock?.(); at(e); }); el.addEventListener('pointermove', (e) => { if (e.pointerId === id) at(e); });
  for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, (e) => { if (e.pointerId === id) { id = null; el.classList.remove('held'); } }); el.addEventListener('keydown', (e) => { const d = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.code]; if (d) { e.preventDefault(); e.stopPropagation(); to(get() + d); } }); show(); return { el, show };
}

async function lays(ui, host, spoken, picked, turned) {
  const { clock, texts, flat, safe, cloud } = ui, T = texts.MENU, A = texts.BOOK.account, profile = ui.profile || mine, tight = ui.vh < 700, el = make('div', 'menu6', turned ? '' : 'opacity:0'); el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', T.title); host.append(el);
  const word = (text, size, light = 1, o = {}) => new Word(text, { face: 'small', size, seed: text.length + 3, width: 900, worn: 0.2, ...o }).set(1, light); let open = true, busy = false, other = false, answer;          // other: the phone has been turned while he was writing his name
   const done = new Promise((ok) => { answer = ok; });
  // 'again': the next one is there before anything is painted, or one would see through to the first screen.
  const ends = (how) => { if (!open) return; open = false; off?.(); if (how === 'again') { el.remove(); answer(how); return; } el.style.pointerEvents = 'none'; clock.run(ui.still ? 0.02 : 0.25, (k) => { el.style.opacity = 1 - k; }).then(() => { el.remove(); answer(how); }); };
  // ---- where everything is
  const foot = safe.b + (flat ? 12 : tight ? 14 : 28), half = flat ? ui.vw * 0.4 : ui.vw, wide = Math.min(flat ? ui.vw - half - safe.r - 26 : ui.vw - 44, 400), x = flat ? half + (ui.vw - safe.r - half - wide) / 2 : (ui.vw - wide) / 2, size = flat ? Math.min(112, ui.vh * 0.28) : tight ? 96 : 128;
  // ---- himself
  const face = new Avatar(ui, size), him = make('button', 'him6', `left:${flat ? safe.l : 0}px;width:${flat ? half - safe.l : ui.vw}px;top:${safe.t + (flat ? 22 : tight ? 16 : 44)}px`), room = (flat ? half - safe.l : ui.vw) - 68; let name, called; him.type = 'button'; him.setAttribute('aria-label', T.me); el.append(him);
  const round = make('i', 'pen6'), beside = make('span', 'called6'), at = size / 2 + (size / 2 - 14) * Math.SQRT1_2 + (face.wide - size) / 2; round.style.left = round.style.top = `${at}px`; round.append(pencil(15)); face.el.append(round); him.append(face.el, beside);          // both can be changed: a pencil in his picture, one after his name, which stays in the middle
  const himself = () => { name = nameable(profile.p.name); let px = tight || flat ? 30 : 36; const wrote = () => word(name || texts.PERSONA.name, px, name ? 1.15 : 0.6); called = wrote(); while (called.sheet.w * called.sheet.dot > room && px > 14) { px -= 2; called = wrote(); } beside.replaceChildren(called.el, pencil(18)); face.shows(known(profile.p.face) || (profile.p.face = any(profile))); }; himself();
  const knows = async () => { if (busy || !open) return; busy = true; await persona(ui, { host: el, back: true, said: himself }); busy = false; if (other) ends('again'); }; him.onlit = (on) => { face.set(1, on ? 1.25 : 1); called.set(1, on ? 1.6 : name ? 1.15 : 0.6); }; ui.tap(him, knows);
  // ---- the rows
  const rows = [], row = (label, what) => rows.push([label, what]), pair = (list, is, takes) => { const box = make('div', 'pair6'), all = list.map(([id, text]) => { const b = make('button'), w = word(text, 23); b.type = 'button'; b.setAttribute('aria-label', text); b.append(w.el); b.onlit = (on) => w.set(1, on ? 1.6 : id === is() ? LIT : DIM); ui.tap(b, () => { if (id === is()) return; takes(id); show(); }); box.append(b); return [id, b]; }), show = () => { for (const [id, b] of all) { b.onlit(false); b.setAttribute('aria-pressed', String(id === is())); } }; show(); return box; };
  const bars = [], bar = (label, key) => { const b = level(ui, label, Math.min(190, wide * 0.52), () => (ui.settings.sound ? ui.settings[key] : 0), (v) => { if (!ui.settings.sound) ui.setSetting('sound', true); ui.setSetting(key, v); for (const q of bars) q.show(); if (key === 'loud') ui.sound('ui_tick', { gain: 0.9 }); }); bars.push(b); row(label, b.el); };
  bar(T.sound, 'loud'); bar(T.music, 'music'); if (typeof navigator !== 'undefined' && navigator.vibrate && matchMedia('(pointer:coarse)').matches) row(T.vibration, pair([[true, T.on], [false, T.off]], () => ui.settings.vibration, (v) => { ui.setSetting('vibration', v); if (v) ui.buzz([30, 40, 30]); }));
  row(T.hand, pair([[false, T.right], [true, T.left]], () => !!ui.settings.left, (v) => ui.setSetting('left', v)));
  const opens = (label, does, sign = '', now = '') => { const b = make('button', 'go6'), w = word(label, tight || flat ? 25 : 28, 0.95, { left: true }); b.type = 'button'; b.setAttribute('aria-label', now ? `${label}, ${now}` : label); b.innerHTML = sign; if (now) { const s = make('span', 'now6'); s.append(word(now, 23, LIT).el, ...b.childNodes); b.append(s); } b.prepend(w.el); b.onlit = (on) => w.set(1, on ? 1.6 : 0.95); ui.tap(b, async () => { if (busy || !open) return; busy = true; await does(ui, el); busy = false; if (other) ends('again'); }); row(null, b); };
  const arrow = '<svg viewBox="0 0 12 20" width="10" height="17" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 2l8 8-8 8"/></svg>'; opens(T.tongue, async (u, e) => { if (await tongues(u, e)) { spoken(); ends('again'); } }, arrow, texts.TONGUES[texts.tongue]); if (!ui.shop?.shut) opens(T.home, (u, e) => homes(u, e, picked), arrow); opens(texts.CONTROLS.title, controls, arrow); opens(T.help.title, help, arrow); opens(texts.PARTY.ways.title, heard, arrow); if (ui.shop?.shut) opens(texts.SHOP.row, async (u, e) => { if ((await ui.sells({ host: e })) === 'bought') { picked?.(); other = true; } }, arrow); opens(T.leave, leave);
  const acc = cloud && cloud.state !== 'off' ? cloud : null, accH = acc ? (tight ? 70 : 84) : 0, top = flat ? safe.t + 14 : him.offsetTop + him.offsetHeight + (tight ? 12 : 30), low = foot + 52 + (flat ? 8 : tight ? 10 : 20) + (flat ? 0 : accH), high = Math.min(62, (ui.vh - top - low) / rows.length), y0 = top + (flat ? Math.max(0, (ui.vh - top - low - high * rows.length) / 2) : Math.max(0, Math.min(30, (ui.vh - top - low - high * rows.length) / 3)));
  rows.forEach(([label, what], i) => { const r = make('div', 'row6', `left:${x}px;width:${wide}px;top:${y0 + i * high}px;height:${high}px`); r.append(...(label ? [word(label, tight || flat ? 25 : 28, 0.95, { left: true }).el] : []), what); el.append(r); });
  // ---- his account
  const his = make('div', 'acc6', flat ? `left:${safe.l}px;width:${half - safe.l}px;bottom:${foot - 4}px;min-height:52px` : `left:0;width:${ui.vw}px;bottom:${foot + 52 + (tight ? 10 : 20)}px;height:${accH}px`); let failed = false, off = null;
  const enters = async () => { if (busy || !open) return; busy = true; failed = false; const e = await acc.enter(); busy = false; if (!open) return; failed = !!e && !/closed|cancelled/.test(e); if (!e && !ui.roads?.named) { await knows(); } draws(); };
  const draws = () => { if (!open) return; const line = (t) => { const s = make('span'); s.textContent = t; return s; }; if (acc.state === 'busy') { his.replaceChildren(line(A.busy)); return; } if (acc.state === 'out') { const g = official(ui, enters); if (flat) g.style.fontSize = `${Math.min(16.8, ((half - safe.l - 24) / 275) * 16.8)}px`; his.replaceChildren(...(failed ? [line(A.refused)] : []), g); return; } const two = make('div', flat ? 'two6 down6' : 'two6'), way = (text, light, fn) => { const b = make('button'), w = word(text, flat ? 17 : ui.vw < 380 ? 19 : 21, light); b.type = 'button'; b.setAttribute('aria-label', text); b.append(w.el); b.onlit = (on) => w.set(1, on ? 1.6 : light); ui.tap(b, fn); two.append(b); }; way(A.leave, 0.8, () => { if (!busy) acc.leave(); }); way(A.erase, 0.55, async () => { if (busy || !open) return; busy = true; await erase(ui, el); busy = false; if (other) ends('again'); }); his.replaceChildren(line(acc.state === 'lost' ? A.lost : A.signed), two); };
  if (acc) { el.append(his); acc.ready().catch(() => {}); draws(); off = acc.on(draws); }
  const press = make('div', 'ways3', flat ? `left:${x}px;right:auto;width:${wide}px;bottom:${foot}px` : `bottom:${foot}px`); press.append(plate(ui, texts.DAILY.back, () => { if (!busy) { ui.sound('ui_tick', { gain: 0.5 }); ends('back'); } }, { how: 'back', wide: 210 })); el.append(press);
  host.keys = { ok: () => busy && el.keys?.ok?.(), no: () => { if (busy) el.keys?.no?.(); else ends('back'); }, left: () => busy && el.keys?.left?.(), right: () => busy && el.keys?.right?.() }; host.refit = () => { if (busy) { other = true; el.refit?.(); } else ends('again'); }; if (!turned) clock.run(ui.still ? 0.02 : 0.3, (k) => { if (open) el.style.opacity = k; }); return done;
}
