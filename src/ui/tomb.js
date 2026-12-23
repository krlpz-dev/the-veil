import { grid, Sheet, COLD, BLOOD } from './press.js';
import { Say } from './say.js';
import { Word } from './word.js';
import { switches } from './pause.js';
import { deeds } from './deeds.js';
import { Slab, Loose, DARK, WALL } from './slab.js';
import { soundOf } from '../data/weapons.js';

// He looks at himself. The stone shuts, its eye goes up, and his own tomb comes out of the ground.
// On the lid, what he carries: one takes a thing with a finger and puts it down somewhere else, or one touches it, and three words under it do the same. Pushed aside, the lid uncovers what he has become.
// A thing that is brought to the eye is swallowed, and gives back some light. What is left at his feet stays on the ground.
//
//   ui.who     what the game lets one see: { things, growth, light, dead, sealed, offer(), sheds(), done() }     (src/game/game.js)
//   await ui.tomb()              until he gets up
//   await ui.tomb({ choices })   only the flesh, and one of these scars has to open -> its id

const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), ease = (t) => t * t * (3 - 2 * t);
const UNDER = { top: 'shirt', legs: 'rags' };                          // what is under his clothes
const LIFT = 54, TAP = 9;                                              // css px: how far above the finger a small thing hangs; a finger that has moved less than this has only touched
const STUFF = { casque: 'iron', clou: 'iron', cle: 'iron', cloche: 'bell', dent: 'bone', os_noir: 'bone', bague: 'bone', aiguille: 'bone', horse: 'bone', whistle: 'bone', tally: 'bone', alliance: 'ring', de: 'ring', fiole: 'glass', flask: 'glass', salve: 'glass', spectacles: 'glass' };   // what is not in the list is soft
export const stuffOf = (t) => (t.kind === 'weapon' ? 'iron' : STUFF[t.id] || 'cloth');
// The words of a thing, whatever it is: { name, line, effect }. A tool that is about to give way has another line, and nothing else tells it.
const TIRED = 0.4;
export function wordsOf(texts, t) {
  const w = (({ weapon: texts.WEAPONS, relic: texts.RELICS, wear: texts.GEAR, item: texts.ITEMS, trinket: texts.TRINKETS })[t.kind] || {})[t.id] || { name: t.id, line: '' };
  return w.worn && soundOf(t) < TIRED ? { ...w, line: w.worn } : w;
}

export async function tomb(ui, { choices = null } = {}) {
  const { who, clock, gate, audio, texts } = ui, { things, growth } = who, T = texts.UI, el = ui.open('tomb'), k0 = gate.k, y0 = gate.y; let over = false, answer;
  ui.held = true; audio?.duck?.(0.85, 0.4); el.quiet = () => true;
  const done = new Promise((ok) => { answer = ok; }), free = () => { ui.held = false; oil?.canvas.remove(); if (!over) { over = true; if (gate.slit) gate.slit = 0; gate.place(y0); gate.pose(k0); up(); answer(null); } }; el.onclose = free;
  const up = () => { if (!choices) things.fresh.clear(); who.done(); }, slab = new Slab(ui.base + 'ui/'); let oil = null;
  gate.gain = gate.force = 1; const shut = gate.load().then(() => { if (!k0) gate.place(); return gate.shut({ dur: 0.42 }); }).catch(() => el.classList.add('black'));
  await Promise.all([slab.load(), ui.fonts, shut]); if (ui.screen !== el) return done;

  // ---- where things go
  const dot = grid.dot, tight = ui.vh < 700, W = Math.ceil(ui.vw / dot), H = Math.ceil(ui.vh / dot), head = (tight ? 74 : 112) + ui.safe.t * 0.7, foot = (tight ? 146 : 170) + ui.safe.b, room = (ui.vh - head - foot) / dot;
  slab.fit(W, Math.floor(Math.min(W - 6, room / slab.ratio, 470 / dot))); const top = Math.round(head / dot + Math.max(0, room - slab.H) * 0.4) * dot, left = slab.x * dot, low = top + slab.H * dot, most = Math.round(slab.w * 0.9), eyeY = clamp((ui.safe.t * 0.6 + (tight ? 40 : 58)) / ui.vh, 0.03, 0.12);
  const paper = new Sheet(W, slab.H); paper.canvas.classList.add('at'); Object.assign(paper.canvas.style, { left: 0, top: `${top}px` }); el.append(paper.canvas);
  const pad = document.createElement('div'); pad.className = 'at'; pad.style.inset = 0; el.append(pad);
  const scale = new Sheet(W, 13); scale.canvas.classList.add('at'); Object.assign(scale.canvas.style, { left: 0, top: `${low + 3}px` }); el.append(scale.canvas);

  // ---- the state of it
  const lid = { x: choices ? most : 0, v: 0, to: choices ? most : 0, held: false, sound: 0 }, away = new Set(), air = new Set(), lit = {}; let sel = null, grab = null, finger = null, wanted = {}, dirty = true, skin = true, bump = 0, pulse = 0, fed = 0, slit = 0, life = who.light, cut = null, risen = 0, asked = choices || (growth.owed ? who.offer() : []), skinAt = 0;
  const lay = () => { slab.lay(things.at, away, sel?.thing || null); dirty = true; weigh(); count(); offers(); };
  const words = { dead: T.dead }, bare = () => { slab.flesh({ paths: Object.keys(growth.n).map((id) => ({ id, name: texts.PATHS[id].name, n: growth.n[id], part: growth.along(id) })), dead: who.dead, words, scars: [...growth.scars], asked, cut, pulse, lit: sel?.path || (sel?.dead ? 'dead' : null) }); dirty = true; };
  const thud = (hard, x = null, y = 0, wide = 20) => { audio?.stone?.('thud', { dur: 0.05, gain: 0.1 + 0.3 * hard, rate: 1.25 - 0.3 * hard }); ui.buzz(Math.round(4 + 11 * hard)); if (ui.still) return; bump = Math.max(bump, hard); if (x !== null) slab.crumble(x, y, wide, Math.round(3 + 9 * hard)); };
  const ring = (t, gain = 1) => { const s = stuffOf(t); if (s === 'iron') ui.sound('clang', { gain: 0.16 * gain, rate: t.kind === 'weapon' ? 1.1 : 1.6 }); else if (s === 'bell') ui.sound('bell_far', { gain: 0.3 * gain, rate: 1.7 }); else if (s === 'ring') ui.sound('clang', { gain: 0.07 * gain, rate: 2.6 }); else if (s === 'glass') ui.sound('ui_tick', { gain: 0.5 * gain, rate: 1.9 }); else if (s === 'bone') ui.sound('hit_bone', { gain: 0.16 * gain, rate: 1.7 }); else ui.sound('page_touch', { gain: 0.3 * gain, rate: 1.3 }); };

  // ---- what it weighs: one stroke for each weight, those he can carry, and in red what is too much. The thing one looks at is brighter.
  function weigh() {
    const { px, w } = scale, n = things.weight, room = things.room, all = Math.max(n, room), place = sel?.thing && things.where(sel.thing), mine = place && !place.startsWith('ground') ? things.weigh(sel.thing) : 0, x0 = Math.round((w - all * 6 + 4) / 2); px.fill(0);
    for (let i = 0; i < all; i++) {
      const pal = i >= room ? BLOOD : COLD, q = i >= n ? 1 : i >= n - mine ? 3 : 2, tall = i >= n ? 3 : 9 + ((i * 7) % 3) - 1;
      for (let y = 0; y < tall; y++) { const x = x0 + i * 6 + (y > 4 ? 0 : 1); for (let a = -1; a <= 2; a++) { const X = x + a; if (X < 0 || X >= w) continue; const o = (11 - y) * w + X; if (a === 0 || (a === 1 && i < n)) px[o] = pal[q]; else px[o] ||= DARK; } }
    }
    scale.put();
  }
  // What he can pay with: a number, at the end of the same line.
  let purse = null, coins = -1;
  function count() {
    if (coins === things.coins || choices) return; coins = things.coins; purse?.remove(); purse = null; if (!coins) return;
    const w = new Word(String(coins), { face: 'small', size: 25, seed: 9, worn: 0.4 }), c = new Sheet(9, 9), o = [1, 2, 3, 3, 3, 2, 1]; purse = document.createElement('div'); purse.className = 'at'; purse.setAttribute('aria-label', `${coins}`);
    for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) { const e = Math.hypot(x - 3, y - 3); if (e < 3.6) c.px[(y + 1) * 9 + x + 1] = COLD[e > 2.6 ? 3 : x + y < 6 ? 2 : 1]; } c.put(); w.set(1, 0.9);
    purse.style.cssText = `right:${ui.vw - left - slab.w * dot}px;top:${low - (tight ? 1 : 0)}px;display:flex;align-items:center;gap:5px;pointer-events:none`; c.canvas.style.position = 'static'; purse.append(c.canvas, w.el); el.append(purse);
  }

  // ---- the words under it
  const wide = Math.min(ui.vw, 470), high = foot - ui.safe.b - 15, ROW = tight ? 42 : 52, band = document.createElement('div'); band.className = 'at'; band.style.cssText = `left:${(ui.vw - wide) / 2}px;width:${wide}px;top:${low + 15}px;height:${high}px;pointer-events:none`; el.append(band);
  const ink = (w, v, g) => w.word.set(v, g), at = (b, x, y) => { b.style.cssText += `;position:absolute;left:${x}%;top:${y}px;transform:translateX(-50%);min-height:${tight ? 40 : 46}px;min-width:104px;padding:4px 8px;white-space:nowrap`; band.append(b); return b; };
  const page = ui.choice(T.carried, () => slide(0), { face: 'small', size: 28, seed: 3 }), under = ui.choice(T.flesh, () => slide(1), { face: 'small', size: 28, seed: 5 }), go = ui.choice(T.open, () => leave(), { size: tight ? 36 : 42, seed: 4, sound: 'ui_confirm' });
  if (!choices) { at(page, 27, tight ? 10 : 14); at(under, 73, tight ? 10 : 14); at(go, 50, tight ? 62 : 72); }
  let shown = 0, block = null; const face = () => (lid.to > most / 2 ? 1 : 0);
  const menu = (v) => { shown = v; ink(page, v, face() ? 0.55 : 1.15); ink(under, v, face() ? 1.15 : asked.length ? 0.75 + 0.3 * Math.sin(pulse * 4) : 0.55); ink(go, v, 1); for (const b of [page, under, go]) b.style.visibility = v > 0 ? '' : 'hidden'; };
  menu(0);
  // Nothing: the words come back.
  function tell(name = null, line = '', effect = '', red = false) {
    const old = block; block = null; if (old) clock.run(0.1, (k) => { old.style.opacity = 1 - k; }).then(() => old.remove()); const from = shown;
    if (!name && !line) { clock.run(0.2, (k) => { if (!block && !over) menu(Math.max(from, k)); }); return; }
    clock.run(0.1, (k) => { if (block) menu(from * (1 - k)); });
    const b = (block = document.createElement('div')); b.className = 'at'; b.style.cssText = `left:0;right:0;top:${tight ? 0 : 6}px;text-align:center;padding:0 22px`; const add = (o, css) => { o.el.style.cssText += css; b.append(o.el); return o; };
    const w = name && add(new Word(name, { face: 'small', size: 28, seed: name.length, width: wide - 40 }), ''), l = line && add(new Say(line, 'say'), `;padding:0;font-size:calc(var(--s) * 1px);line-height:1.22;color:#98a295;text-wrap:balance;margin-top:${name ? (tight ? 0 : 3) : tight ? 16 : 24}px`), e = effect && add(new Say(effect, 'say'), `;padding:0;font-size:calc(var(--s) * 1.08px);line-height:1.24;color:${red ? '#c4684e' : '#cfc6ae'};text-wrap:balance;margin-top:${tight ? 1 : 4}px`); band.append(b);
    let size = tight ? 16 : 17; do b.style.setProperty('--s', size); while (sel?.thing && b.offsetTop + b.offsetHeight > high - ROW && (size -= 0.5) >= 13);
    clock.run(0.24, (k) => { w?.set(k); }); clock.run(0.3, (k) => { l?.set?.(k); }, { delay: 0.03 }); clock.run(0.32, (k) => { e?.set?.(k); }, { delay: 0.08 }); return b;
  }

  // Said once. Then the words come back.
  let hushed = null; const again = () => { const was = sel; sel = hushed = null; if (was) look(was); else tell(); };
  function murmur(line, dur = 2.6) { const b = (hushed = tell(null, line)); clock.wait(dur).then(() => { if (block === b && !over && !choices) again(); }); }

  // What is being looked at: { thing }, { place }, { path }, { scar }, { dead }, or nothing.
  const same = (a, b) => a === b || (!!a && !!b && ['thing', 'place', 'path', 'scar', 'dead'].every((k) => a[k] === b[k]));
  function look(what, say = true) {
    const was = sel; sel = what; if (same(was, what)) return; lay(); skin = true; if (!say) return;
    if (!what) { if (choices) tell(null, T.scar); else tell(); return; }
    if (what.thing) { const w = wordsOf(texts, what.thing); tell(w.name, w.line, w.effect); }
    else if (what.scar) { const s = texts.SCARS[what.scar]; tell(s.name, growth.has(what.scar) ? s.line : asked.includes(what.scar) && !growth.scars.size ? T.trace : s.line, s.effect, true); }
    else if (what.path) { const p = texts.PATHS[what.path]; tell(p.name, who.memory(what.path) || p.line, p.effect); }
    else if (what.dead) tell(T.dead, T.count(who.dead)); else { const bare = texts.GEAR[UNDER[what.place]]; tell(bare?.name || texts.BODY[what.place.replace(/\d$/, '')].name, bare?.line || texts.BODY.none); }
  }

  // ---- what he can do with it
  const HOWS = ['equip', 'stow', 'drop'], row = choices ? null : deeds(ui, HOWS.map((h) => [h, T[h]]), (how) => act(how), { size: tight ? 30 : 34 }); if (row) { row.el.style.bottom = `${tight ? 0 : 4}px`; band.append(row.el); }
  // Told again each time something has moved. The two places at his feet are never full: see sink.
  let told = 0;
  function offers() {
    if (!row) return; const t = sel?.thing, on = t ? 1 : 0; if (t) row.can(Object.fromEntries(HOWS.map((h) => { const to = things.goes(t, h); return [h, to === null ? null : !who.sealed && (to !== '' || h === 'drop') && to !== false]; })));
    if (on === told) return; told = on; const from = row.ink; clock.run(on ? 0.3 : 0.12, (k) => { if (told === on && !over) row.show(from + (on - from) * k); }, { delay: on ? 0.12 : 0 });
  }
  function act(how) {
    const t = sel?.thing, from = t && things.where(t); if (!from || over || grab || away.has(t)) return; if (who.sealed) { murmur(T.near); thud(0.1); return; }
    let to = things.goes(t, how); if (to === null) return; if (to === '' && how === 'drop') { sink(); to = things.goes(t, how); }
    const was = { ...things.at }; if (!to || !things.move(from, to)) { murmur(to === '' ? T.full : T.never); thud(0.15); return; } audio?.stone?.('crumbs', { dur: 0.12, gain: 0.12 + 0.05 * heavy(t) }); if (hushed === block) again(); settle(was);
  }
  // Everything that has changed place goes there through the air, except what he has in his fingers. was: where things were.
  function settle(was, mine = null) { for (const p of slab.places) { const t = things.at[p]; if (!t || was[p] === t || t === mine) continue; const o = slab.places.find((q) => was[q] === t); fly(lift(t, o), p, 0.3); } lay(); }
  // No room left at his feet: what lay there first goes under.
  function sink() {
    const t = things.at.ground0, l = lift(t, 'ground0'), y = l.y; who.sheds(); l.flying = true; lay(); clock.run(ui.still ? 0.02 : 0.34, (k) => { l.y = y + 26 * k * k; l.sheet.canvas.style.opacity = 1 - k; }).then(() => { l.remove(); air.delete(l); away.delete(t); });
  }

  // ---- what is under a finger, in dots of the slab
  const spotOf = (e) => ({ x: (e.clientX - left) / dot, y: (e.clientY - top) / dot });
  const into = (p, [x, y, w, h], m = 0) => Math.max(x - m - p.x, p.x - (x + w + m), y - m - p.y, p.y - (y + h + m));
  function under_(p) {
    const f = slab.f, open = lid.x > most / 2;
    if (p.y < -6) return { eye: true }; if (p.y > slab.H + 2) return {};
    if (open && p.y < slab.h) {
      let best = null, bd = 26 / dot; for (const id of [...asked, ...growth.scars]) for (let u = 0; u <= 1; u += 0.1) { const q = slab.along(id, u), d = Math.hypot(q.x - p.x, q.y - p.y) - (asked.includes(id) ? 8 / dot : 0); if (d < bd) { bd = d; best = id; } } if (best) return { scar: best };
      const { paths: a, dead: b } = WALL; if (p.x < (a[0] + a[2] + 14) * f) { const id = Object.keys(growth.n)[Math.floor((p.y / f - a[1] + 16) / a[3])]; if (id) return { path: id }; } if (p.x > (b[0] - 14) * f && p.y > (b[1] - 16) * f) return { dead: true }; return { lid: true };
    }
    // What he holds lies over what he wears, and is no wider than itself.
    if (!open && things.at.held && Math.abs(p.x - slab.d.axis * f) < 18 * f && into(p, slab.box('held')) < 0) return { place: 'held', thing: things.at.held };
    let best = null, bd = 9 / dot; for (const place of slab.places) { if (place === 'held' || (open && !slab.low(place))) continue; const d = into(p, slab.box(place)); if (d < bd && (things.at[place] || !place.startsWith('ground'))) { bd = d; best = place; } }
    return best ? { place: best, thing: things.at[best] } : p.x > 0 && p.x < slab.w ? { lid: true } : {};
  }

  // ---- a thing in the air
  const heavy = (t) => things.weigh(t);
  function lift(t, place) { const l = new Loose(slab, t, place, el); l.from = place; away.add(t); air.add(l); l.draw(); l.place(left, top); return l; }
  function take(t, place) {
    const l = lift(t, place), p = finger.at; grab = { l, dx: l.x - p.x, dy: l.y - p.y, t: 0, over: null }; lay(); ui.buzz(5 + heavy(t) * 3); audio?.stone?.('crumbs', { dur: 0.12, gain: 0.12 + 0.05 * heavy(t) }); ring(t, 0.6);
  }
  // Where it would go if the finger let go now.
  function aim() {
    const { l } = grab, t = l.t, mid = { x: l.x, y: l.y }; wanted = {}; if (l.y < -10 && finger.far > TAP * 2) { return things.may(t, 'eye') ? 'eye' : null; }
    let best = null, bd = 30 * slab.f; for (const p of slab.places) { if (p === l.from || !things.may(t, p) || (lid.x > most / 2 && !slab.low(p))) continue; const b = slab.box(p), d = Math.max(0, Math.min(into(finger.at, b), into(mid, b))); wanted[p] = p.startsWith('ground') ? 0.3 : 0.45; if (d < bd) { bd = d; best = p; } }
    if (best) wanted[best] = 1; return best;
  }
  function drop() {
    const { l } = grab, to = grab.over; grab = null; wanted = {};
    if (to === 'eye') { swallow(l); return; } const was = { ...things.at };
    if (!to || !things.move(l.from, to)) { fly(l, l.from, 0.2, true); if (to) murmur(T.never); return; }
    settle(was, l.t); fly(l, things.where(l.t), 0.13);
  }
  // Falls into its place, with all its weight.
  function fly(l, place, dur, back = false) {
    const x = l.x, y = l.y, z0 = l.size, z1 = l.t.kind === 'weapon' ? 1 : slab.spot(l.t, place).s.w / l.s.w, up = Math.max(l.up, back ? 4 : 9), q = slab.spot(l.t, place), tx = q.x + q.s.w / 2, ty = q.y + q.s.h / 2, hard = clamp(0.16 + heavy(l.t) * 0.24); l.flying = true; l.sway *= 0.5;
    clock.run(ui.still ? 0.02 : dur, (k) => { const s = ease(Math.min(1, k * 1.15)); l.x = x + (tx - x) * s; l.y = y + (ty - y) * s; l.size = z0 + (z1 - z0) * s; l.up = up * (1 - k ** 3); l.sway *= 0.9; }).then(() => {
      if (!el.isConnected) return; l.remove(); air.delete(l); away.delete(l.t); lay(); if (back) { audio?.stone?.('grind', { dur: 0.09, gain: 0.1 }); return; } thud(hard, tx, ty + q.s.h * 0.4, q.s.w); ring(l.t);
    });
  }
  // The eye keeps it.
  function swallow(l) {
    const v = things.give(l.from); if (!v) { fly(l, l.from, 0.24, true); murmur(T.never); return; }
    const x = l.x, y = l.y, ey = (eyeY * ui.vh - top) / dot, ex = slab.w / 2; l.flying = true; fed = 0.9; sel = null; lay(); ui.sound('void_open', { gain: 0.45, rate: 1.7, delay: -0.6 }); murmur(T.feed);
    clock.run(0.42, (k) => { const s = ease(k), a = k * 5, r = 9 * Math.sin(Math.PI * k); l.x = x + (ex - x) * s + Math.cos(a) * r; l.y = y + (ey - y) * s + Math.sin(a) * r * 0.6; l.size = 1 - 0.86 * k ** 1.5; l.up = 0; }).then(() => {
      l.remove(); air.delete(l); away.delete(l.t); fed = 0; ui.buzz([0, 20, 30, 50]); clock.wait(0.12).then(() => { if (!el.isConnected) return; gate.stone.crumble(10); gate.land(1.6, 12, 'edge'); ui.sound('light_in', { gain: 0.7 }); }); lay();
    });
  }
  // Touched twice: it goes where it belongs. What is worn goes to the bag, and back.
  function belongs(t, place) {
    if (t.kind === 'weapon') return place === 'held' ? null : 'held';
    const all = things.fits(t), free = (l) => l.find((p) => !things.at[p]), bag = (p) => p.startsWith('bag'), worn = t.kind === 'relic' || t.kind === 'wear' ? all[0] : null, sack = free(all.filter(bag));
    if (place.startsWith('ground')) return worn && !things.at[worn] ? worn : free(all) || worn; return bag(place) ? worn || free(all.filter((p) => !bag(p))) : sack;
  }

  // ---- a finger
  pad.addEventListener('pointerdown', (e) => {
    if (finger || over || risen < 1) return; const p = spotOf(e), what = under_(p); finger = { id: e.pointerId, at: p, x: e.clientX, y: e.clientY, far: 0, what, t: clock.t, was: sel, lid: lid.x }; try { pad.setPointerCapture(e.pointerId); } catch { /* gone */ }
    audio?.unlock?.(); if (what.eye) return;
    if (what.thing) { things.fresh.delete(what.thing); look({ thing: what.thing }); if (who.sealed) { finger.sealed = true; ui.sound('ui_tick', { gain: 0.5 }); } else take(what.thing, what.place); }
    else if (what.scar) { look({ scar: what.scar }); if (asked.includes(what.scar) && (!cut || cut.u < 1)) { cut = { id: what.scar, u: 0, back: false, on: false }; finger.cut = true; } ui.sound('ui_tick', { gain: 0.5 }); ui.buzz(6); }
  });
  pad.addEventListener('pointermove', (e) => {
    if (e.pointerId !== finger?.id || over) return; const g = finger, dx = e.clientX - g.x, dy = e.clientY - g.y; g.at = spotOf(e); g.far = Math.max(g.far, Math.hypot(dx, dy)); if (g.far < TAP) return;
    if (g.sealed) { if (!g.told) { g.told = true; murmur(T.near); thud(0.1); } return; }
    if (g.cut) { trace(g.at); return; }
    if (!grab && !choices && !g.slide && (g.what.lid || g.what.place || g.what.path || g.what.dead || g.what.scar) && Math.abs(dx) > Math.abs(dy) * 0.8) { g.slide = true; g.x = e.clientX; lid.held = true; }
    if (g.slide) lid.want = clamp(g.lid + (e.clientX - g.x) / dot, 0, most);
  });
  const release = (e) => {
    if (e.pointerId !== finger?.id) return; const g = finger, tapped = e.type === 'pointerup' && g.far < TAP; finger = null;
    if (g.slide) { lid.held = false; const moved = lid.x - g.lid; lid.to = Math.abs(moved) > most * 0.16 ? (moved > 0 ? most : 0) : g.lid > most / 2 ? most : 0; if (lid.to !== (g.lid > most / 2 ? most : 0)) { look(null); if (lid.to && asked.length) hintScar(); } return; }
    if (g.cut && cut && cut.u < 1) { const c = cut, u = c.u; c.on = false; clock.run(0.3, (k) => { if (cut === c && !finger) { c.u = u * (1 - k); skin = true; } }).then(() => { if (cut === c && c.u <= 0) cut = null; }); }
    if (grab) {
      const { l } = grab; if (!tapped) { drop(); return; } grab = null; wanted = {}; const to = same(g.was, { thing: l.t }) ? belongs(l.t, l.from) : null;
      if (to) { const was = { ...things.at }; if (things.move(l.from, to)) { settle(was, l.t); fly(l, to, 0.26); return; } } fly(l, l.from, 0.1, true); return;
    }
    if (!tapped) return;
    if (g.what.eye) { if (!choices) { ui.sound('ui_confirm', { gain: 0.8 }); leave(); } } else if (g.what.scar || g.sealed) return; else if (g.what.place) look(same(g.was, { place: g.what.place }) ? null : { place: g.what.place }); else if (g.what.path) look({ path: g.what.path }); else if (g.what.dead) look({ dead: true }); else look(null);
  };
  pad.addEventListener('pointerup', release); pad.addEventListener('pointercancel', release);

  // ---- a scar opens under the finger that draws it
  function trace(p) {
    const c = cut; if (!c || c.u >= 1) return; let u = 0, d = 1e9; for (let i = 0; i <= 40; i++) { const q = slab.along(c.id, i / 40), e = Math.hypot(q.x - p.x, q.y - p.y); if (e < d) { d = e; u = i / 40; } } if (d > 40 / dot) return;
    if (!c.on) { c.on = true; c.back = u > 0.5; } if (c.back) u = 1 - u; if (u <= c.u || u > c.u + 0.45) return;
    if (u - (c.heard ?? -1) > 0.12) { c.heard = u; audio?.leather?.('in', { dur: 0.12, gain: 0.3, rate: 0.75 }); ui.buzz(9); } c.u = u; skin = true; if (u >= 0.9) opened(c);
  }
  function opened(c) {
    c.u = 1; slab.bleed(c.id); skin = true; ui.sound('sever', { gain: 0.5, rate: 0.8 }); ui.sound('blood_splat', { gain: 0.5, delay: 0.12 }); ui.buzz([28, 40, 60]); if (!ui.still) bump = 1; finger = null; asked = [];
    if (choices) { clock.wait(1.35).then(() => leave(c.id)); return; }
    growth.open(c.id); if (growth.owed) asked = who.offer(); clock.wait(1.6).then(() => { if (cut === c) cut = null; skin = true; });
  }

  // ---- the lid
  // Something is owed to him.
  function hintScar() { murmur(T.scar); }
  function slide(open) { lid.held = false; lid.to = open ? most : 0; look(null); if (open && asked.length) hintScar(); if (Math.abs(lid.to - lid.x) > 2) audio?.stone?.('grind', { dur: 0.36, gain: 0.3, rate: 0.85 }); }
  function push(dt) {
    const was = lid.x;
    if (lid.held) { lid.x += ((lid.want ?? lid.x) - lid.x) * (1 - Math.exp(-dt * 20)); lid.v = 0; }
    else if (lid.x !== lid.to) { const s = Math.sign(lid.to - lid.x); lid.v = clamp(lid.v + s * dt * 2600, -950, 950); lid.x += lid.v * dt; if ((lid.to - lid.x) * s <= 0) { lid.x = lid.to; const hard = clamp(Math.abs(lid.v) / 950, 0.2, 1); lid.v = 0; thud(hard, lid.to ? slab.w - 8 : 10, slab.h * 0.6, 26); menu(shown); } }
    else { lid.v = 0; return; }
    const go = Math.abs(lid.x - was); if (go < 0.05) return; dirty = true; if (was === 0 || was < most * 0.02) skin = true; lid.sound += go; if (lid.held && lid.sound > 9) { lid.sound = 0; audio?.stone?.('grind', { dur: 0.16, gain: 0.1 + 0.22 * clamp(go / dt / 500), rate: 0.8 }); if (Math.random() < 0.3) slab.crumble(lid.x, slab.h - 2, 30, 2); ui.buzz(3); }
  }

  // ---- time
  const oilH = Math.ceil((head + 30) / dot);
  function eye(dt) {
    const l = grab?.l, near = fed > 0 ? 1 : l && things.may(l.t, 'eye') && finger?.far > TAP * 2 ? clamp((34 - l.y) / 70) : 0, want = near * 0.78; if (Math.abs(want - slit) < 0.004 && !slit) return;
    slit = Math.abs(want - slit) < 0.01 ? want : slit + (want - slit) * Math.min(1, dt * (want > slit ? 7 : 14)); gate.slit = slit; gate.touch(); if (!slit) { if (oil) oil.canvas.style.display = 'none'; return; }
    if (!oil) { oil = new Sheet(W, oilH); oil.canvas.classList.add('sheet'); ui.root.prepend(oil.canvas); } oil.canvas.style.display = ''; const s = gate.stone; s.turn += dt * (0.1 + 0.5 * (fed > 0 ? 1 : 0)); s.whirl(oil.px, W, oilH, W / 2, (eyeY * ui.vh) / dot + 4, slab.w * 0.23, { gain: 1.25 }); for (let i = 0; i < oil.px.length; i++) if (!oil.px[i]) oil.px[i] = DARK; oil.put();
  }
  clock.add((dt) => {
    if (!el.isConnected) return false; pulse += dt; push(dt); eye(dt); if (fed > 0) fed -= dt * 0.2;
    if (Math.abs(who.light - life) > 0.002) { life += (who.light - life) * Math.min(1, dt * 2.6); dirty = true; }
    if (grab) {
      const { l } = grab, t = l.t, p = finger?.at || { x: l.x, y: l.y }, k = ease(clamp((grab.t += dt) / 0.16)), small = t.kind !== 'weapon'; const over_ = finger?.far > TAP ? aim() : null; if (over_ !== grab.over) { grab.over = over_; if (over_ && over_ !== 'eye') { ui.buzz(4); ui.sound('ui_tick', { gain: 0.25, rate: 1.3 }); } }
      let x = p.x + grab.dx * (small ? 1 - k : 1), y = p.y + (small ? grab.dy * (1 - k) - (k * LIFT) / dot : grab.dy); if (over_ && over_ !== 'eye' && small) { const m = slab.middle(over_); x += (m.x - x) * 0.45; y += (m.y - y) * 0.45; }
      if (finger?.far > TAP) l.pull(dt, x, y, heavy(t)); l.up += (9 - l.up) * Math.min(1, dt * 16);
    } else wanted = {};
    for (const l of air) { l.draw(l.flying ? 1.1 : 1.25); l.place(left, top + (risen < 1 ? 999 : 0)); }
    const beat = 0.34 + 0.3 * Math.sin(pulse * 3.4); let glow = false; for (const p of slab.places) { const v = Math.max(wanted[p] || 0, things.fresh.size && things.fresh.has(things.at[p]) ? beat : 0), n = lit[p] || 0; if (Math.abs(v - n) > 0.015) { lit[p] = n + (v - n) * Math.min(1, dt * 13); glow = true; } else if (n !== v) { lit[p] = v; glow = true; } } if (glow) { slab.light(lit); dirty = true; }
    if (slab.run(dt)) skin = true; if (slab.fall(dt) || bump) dirty = true; if (asked.length && lid.x > 0 && pulse - skinAt > 0.07) skin = true; if (asked.length && shown && !face()) menu(shown);
    if (skin && lid.x > 0) { skin = false; skinAt = pulse; bare(); }
    if (dirty) { dirty = false; slab.print(paper.px, { off: lid.x, light: life }); paper.put(); }
    if (risen >= 1) { bump = Math.max(0, bump - dt * 8); paper.canvas.style.transform = bump ? `translate(${Math.round((Math.random() - 0.5) * 2.4 * bump)* dot}px,${Math.round(bump * 1.6) * dot}px)` : ''; }
  });

  // ---- it comes out of the ground
  lay(); bare(); const set = (v) => { risen = v; const y = Math.round(((1 - v) * (ui.vh - top)) / dot) * dot; paper.canvas.style.transform = `translateY(${y}px)`; scale.canvas.style.opacity = v < 1 || choices ? 0 : 1; if (purse) purse.style.opacity = scale.canvas.style.opacity; }; set(0);
  if (!ui.still) audio?.stone?.('grind', { dur: 0.5, gain: 0.36, rate: 0.7 }); await clock.run(ui.still ? 0.05 : 0.5, (k) => { gate.place(y0 + (eyeY - y0) * ease(clamp(k * 1.25))); set(k >= 1 ? 1 : 1 - (1 - ease(k)) ** 1.4); }); if (ui.screen !== el) return done; gate.place(eyeY); set(1); thud(0.9, slab.w / 2, slab.H - 4, slab.w * 0.9);
  const sw = choices ? [] : switches(ui, el); for (const b of sw) { b.style.bottom = 'auto'; b.style.top = `calc(2px + var(--t))`; }
  // Something has found no place: that is what he has to look at.
  const lost = !choices && things.ground[0]; if (choices) tell(null, T.scar); else if (lost) look({ thing: lost }); else clock.run(0.3, (k) => { if (!block) menu(k); });
  el.keys = choices ? {} : { ok: () => leave(), no: () => leave(), left: () => slide(0), right: () => slide(1) }; el.refit = () => ui.close(el); el.state = { slab, lid, spot: (p) => { const m = slab.middle(p); return [left + m.x * dot, top + m.y * dot]; }, line: (id, u) => { const q = slab.along(id, u); return [left + q.x * dot, top + q.y * dot]; } };

  // ---- he gets up
  async function leave(id = null) {
    if (over) return; over = true; el.style.pointerEvents = 'none'; for (const l of air) l.remove(); for (const b of sw) b.remove(); const from = shown, b = block; up(); if (gate.slit) { gate.slit = slit = 0; gate.touch(); }
    clock.run(0.12, (k) => { menu(from * (1 - k)); if (b) b.style.opacity = 1 - k; if (row) row.el.style.opacity = 1 - k; scale.canvas.style.opacity = 1 - k; if (purse) purse.style.opacity = 1 - k; }); if (!ui.still) audio?.stone?.('grind', { dur: 0.3, gain: 0.3, rate: 0.8 });
    await clock.run(ui.still ? 0.05 : 0.32, (k) => { gate.place(eyeY + (y0 - eyeY) * ease(k)); set(0.999 * (1 - k ** 1.8)); }); gate.place(y0); paper.canvas.style.display = 'none';
    if (!choices) await gate.part({ dur: 0.32, to: k0 }); ui.close(el); answer(id);
  }
  return done;
}
