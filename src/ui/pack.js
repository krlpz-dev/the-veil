import { boxOf, xOf, yOf } from '../core/glass.js';
import { masks } from '../game/things.js';
import { faceOf } from '../data/survivors.js';
import { Say } from './say.js';
import { attributes } from './attributes.js';
import { closer } from './closer.js';
import { deck } from './deck.js';
import { spells } from './spells.js';
import { copy, picture } from './fine.js';
import { brief, tells } from './gauges.js';
import { cross, way } from './icons.js';
import { switches } from './pause.js';
import { Sheet, grid } from './press.js';
import { Mark } from './marks.js';
import { Sign } from './signs.js';
import { nails, small as pins } from './nails.js';
import { rankOf } from '../data/rank.js';
import { cureOf } from '../data/stats.js';
import { Slab } from './slab.js';
import { handled, wordsOf } from './stuff.js';

// What he has, and what he is, on six pages. An engraving for each of them is at the bottom, where the thumb is, in a frame because it can be pressed. Nothing is written that can be seen.
//   equipment     he lies there carved in stone, in what he wears, with the rest of it in the niches round him and his bag at his feet (slab.js). A touch on a part of him lights it, and what he carries that could go there
//   flesh         the lid is pushed aside: the same man with nothing on, and what is open on him. Under him his life and what he can take for it, large, each with what it gives: one touch and it is done, on the worst of his wounds or on the one he has touched
//   inventory     what he finds without looking, and his bag
//   magic         the three spells he can hold, and the black bones he carries (spells.js)
//   attributes    how far he has come in each skill (attributes.js)
//   skills        his cards (deck.js)
// A touch on a thing brings it to the middle of the screen, large, with its words and what can be done with it (closer.js). A finger can also take it from one place to another.
//
//   ui.who     what the game lets one see: { things, growth, light, most, near, bound, sealed, wounds, heals(), treat(), refuses(), drop(), lights(), brews(), brew(), together, quits() }     (src/game/game.js)
//   await ui.pack({ tab })       until he closes it. tab: 0..5, the last one he has looked at when it is not said
const PAGES = ['equipment', 'flesh', 'inventory', 'magic', 'attributes', 'skills'], MARK = ['equipment', 'flesh', 'bag', 'page', 'arm', 'skills'], QUICK = ['quick0', 'quick1', 'quick2'], BAG = ['bag0', 'bag1', 'bag2', 'bag3', 'bag4', 'bag5'];
const relic = (id) => ({ kind: 'relic', id }), UNDER = { top: 'shirt', legs: 'rags' };   // what is under his clothes
const TAP = 9, LIFT = 46;                                              // css px: a finger that has moved less than this has only touched; how far above it a thing hangs
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), ease = (t) => t * t * (3 - 2 * t), make = (tag, cls = '', css = '') => { const e = document.createElement(tag); e.className = cls; e.style.cssText = css; return e; };
let last = 0;

export async function pack(ui, { tab = last, turned = false } = {}) {
  const { who, clock, texts, audio } = ui, { things } = who, T = texts.UI, P = texts.PACK, el = ui.open('pack', 'black'); let over = false, answer; const done = new Promise((ok) => { answer = ok; });
  ui.held = true; audio?.duck?.(0.85, 0.3); el.quiet = () => true; if (!turned) el.style.opacity = 0; let stop = null, at = -1;
  el.onclose = () => { ui.held = false; stop?.(); over = true; answer(null); };
  const slab = new Slab(ui.base + 'ui/'); await Promise.all([ui.fonts, slab.load()]); if (ui.screen !== el) return done;

  // ---- where everything is, in css px of a page
  // A phone that lies on its side: the five engravings stand on the left, the cross and the rest are on the right, and the page has the whole height between them.
  const { flat } = ui, tight = ui.vh < 720, nav = flat ? 60 : tight ? 52 : 60, lift = tight ? 16 : 30, side = ui.safe.l + 12 + nav + 18, room_ = ui.vw - ui.safe.r - 66 - side, wide = flat ? Math.min(room_, 820) : Math.min(ui.vw, 560), x0 = flat ? side + (room_ - wide) / 2 : (ui.vw - wide) / 2, pad = flat ? 6 : 16, head = ui.safe.t + (flat ? 12 : tight ? 50 : 64), H = flat ? ui.vh - ui.safe.b - 12 - head : ui.vh - ui.safe.b - nav - lift - (tight ? 10 : 14) - head, dot = grid.dot;
  const sets = Array.from({ length: PAGES.length - 1 }, () => { const e = make('div', 'at panel', `left:${x0}px;top:${head}px;width:${wide}px;height:${H}px;display:none`); el.append(e); return { el: e, cells: {}, slots: {} }; }), [stone, bag] = sets, pages = [stone, ...sets];
  const put = (page, p, x, y, w, h) => { page.cells[p] = { x, y, w, h }; const s = (page.slots[p] = make('div', 'at slot', `left:${x}px;top:${y}px;width:${w}px;height:${h}px`)); page.el.append(s); return s; };

  // The slab, and one line of space under it: what he has touched, or his life when he looks at his wounds. Lying on its side: the lid alone, as high as the page, and what is at his feet lies beside it, in frames like those of the inventory, with that line under them.
  const line = flat ? 0 : tight ? 26 : 34, whole_ = flat ? slab.d.size[1] / slab.d.size[0] : slab.ratio, room = (H - line) / dot, most_ = Math.floor(Math.min(wide / dot - 4, room / whole_, 480 / dot)), W = flat ? most_ + 2 : Math.floor(wide / dot); slab.fit(W, most_, !flat); const top = Math.round(Math.max(0, room - slab.H) * 0.35) * dot, low = top + slab.H * dot, paper = new Sheet(W, slab.H);
  paper.canvas.classList.add('at'); Object.assign(paper.canvas.style, { left: 0, top: `${top}px` }); stone.el.append(paper.canvas); for (const p of slab.places) { if (flat && slab.low(p)) continue; const [x, y, w, h] = slab.box(p); stone.cells[p] = { x: (slab.x + x) * dot, y: top + y * dot, w: w * dot, h: h * dot }; }
  const bx = W * dot + 26, bw = wide - bx - pad, across = 3, bc = flat ? Math.min((bw - (across - 1) * 12) / across, (H - 34 - 12 - 24) / 3) : 0, by = flat ? Math.max(0, (H - 34 - bc * 3 - 36) * 0.4) : 0, bl = bx + (bw - bc * across - (across - 1) * 12) / 2;
  if (flat) { QUICK.forEach((p, i) => put(stone, p, bl + i * (bc + 12), by, bc, bc)); BAG.forEach((p, i) => put(stone, p, bl + (i % 3) * (bc + 12), by + bc + 24 + ((i / 3) | 0) * (bc + 12), bc, bc)); }
  const said = make('div', 'at row3', flat ? `left:${bx}px;width:${bw}px;top:${H - 30}px` : `left:0;right:0;top:${low + 7}px`), life = make('div', 'at life', flat ? `left:${bl}px;width:${bw - (bl - bx) * 2}px;top:${H - 22}px` : `left:${(wide - slab.w * dot) / 2}px;width:${slab.w * dot}px;top:${low + 12}px`), blood = make('i'), lost = make('b'); life.append(blood, lost); life.setAttribute('role', 'img'); stone.el.append(said, life); let light = who.light;
  // What he can take, while he looks at himself: up to four of them, side by side, under his feet or beside him. The line of his life lies over them, with what the lit one would give back in white.
  const FEW = 4, HEAL = flat ? { x: bx, y: Math.max(0, H - 300) * 0.4, w: bw } : { x: 6, y: top + slab.h * dot + (tight ? -22 : 14), w: wide - 12 }, gain = make('u'), rack = make('div', 'at rack5', `left:${HEAL.x}px;width:${HEAL.w}px;top:${HEAL.y + 20}px;height:${H - HEAL.y - 20 - (flat ? 40 : 0)}px`), pain = make('div', 'at row3 pain5', flat ? `left:${bx}px;width:${bw}px;top:${H - 32}px` : `left:0;right:0;top:${HEAL.y - 42}px`); life.append(gain); stone.el.append(pain, rack);
  Object.assign(life.style, { left: `${HEAL.x}px`, width: `${HEAL.w}px`, top: `${HEAL.y}px` });
  const dotsAt = (X, Y) => [X / dot - slab.x, (Y - top) / dot], lid = { x: 0, to: 0, held: false }, hot = {}, glow = {}; let dim = 0, laid = false, dirty = true, gone = [];
  // Three things side by side, with their names.
  const rows = flat ? 2 : 3, cols = flat ? 6 : 3, footH = tight ? 44 : 58, gap = 12, apart = tight ? 12 : 22, gaps = flat ? 1 : 2, cw = (wide - pad * 2 - gap * (cols - 1)) / cols, ch = Math.min(cw * 1.2, (H - footH - apart * gaps - rows * gap) / rows); let y = Math.max(0, (H - footH - apart * gaps - rows * (ch + gap)) * 0.4);
  if (flat) { QUICK.forEach((p, i) => put(bag, p, pad + i * (cw + gap), y, cw, ch)); BAG.forEach((p, i) => put(bag, p, pad + i * (cw + gap), y + ch + gap + apart, cw, ch)); }
  else for (const list of [QUICK, BAG]) { list.forEach((p, i) => put(bag, p, pad + (i % 3) * (cw + gap), y + ((i / 3) | 0) * (ch + gap), cw, ch)); y += Math.ceil(list.length / 3) * (ch + gap) + apart; }
  const sum = make('div', 'at coins purse', `left:${pad}px;top:${H - footH}px;height:${footH - 4}px`), many = make('span'), load = make('div', 'at coins purse load', `right:${pad}px;top:${H - footH}px;height:${footH - 4}px`), much = make('span'); many.textContent = String(things.coins); sum.setAttribute('aria-label', `${texts.BODY.coins.name} ${things.coins}`); sum.append(many); load.append(much, new Sign('weight', 30).set(1).canvas); bag.el.append(sum, load); sum.prepend(new Sign('coins', 34).set(1.1).canvas);
  // The light he carries back to the White Lady, once there is some.
  const ray = who.glow > 0 ? make('div', 'at coins purse ray', `left:0;right:${flat ? 0 : 52}px;top:${H - footH}px;height:${footH - 4}px;color:#cfd8cf`) : null; if (ray) { const n = make('span'); n.textContent = String(who.glow); ray.setAttribute('aria-label', `${texts.BODY.glow.name} ${who.glow}`); ray.append(new Mark('candle', { size: 36, frame: false, base: ui.base }).set(1).canvas, n); bag.el.append(ray); }

  // ---- a place, and what is in it
  let grab = null, near = null, sel = null, one = null, lit_ = null; const away = new Set();          // one: the wound he has touched. near: what is large, in the middle. lit_: the remedy under his finger. sel: the part of him that is lit
  const page = () => pages[at] || stone, holds = (p) => things.at[p] || null, spotOf = (t, g = page()) => Object.keys(g.cells).find((p) => holds(p) === t), there = () => at !== 1;          // there: the lid, and all that is on it, is pushed aside when he looks at his flesh, and what is in his bag is shown large
  const small = (t, c) => picture(ui, t).then((a) => copy(a, c.w - (t.kind === 'weapon' ? 14 : 12), c.h - 10));
  function draw(p, g = page()) {
    if (g === stone && !g.slots[p]) { laid = false; return null; } const s = g.slots[p], t = holds(p); if (!s) return null; s.classList.toggle('gone', !!t && away.has(t)); s.classList.toggle('fresh', !!t && things.fresh.has(t)); if (s.shown === t) return null; s.shown = t; s.classList.toggle('bare', !t);
    if (!t) { s.replaceChildren(); return null; } return small(t, g.cells[p]).then((c) => { if (s.shown === t) s.replaceChildren(c, nails(ui, t, { word: false }).el); });
  }
  const wounds = () => who.wounds || [], inBag = () => [...QUICK, ...BAG].map((p) => things.at[p]).filter(Boolean), worst = () => wounds().reduce((a, o) => (a && a.bite >= o.bite ? a : o), null), aim_ = () => (wounds().includes(one) ? one : worst()), gives = (t) => cureOf(t, who.growth.heal), shuts = (t) => !!who.heals?.(t) && wounds().length > 0;
  // One of each kind: those that close a wound first when there is one, last when there is none, and then by how much they give.
  const cures = () => [...new Map(inBag().filter((t) => gives(t)?.life).map((t) => [t.id, t])).values()].sort((a, b) => (wounds().length ? 1 : -1) * (!!who.heals?.(b) - !!who.heals?.(a)) || gives(b).life - gives(a).life).slice(0, FEW);
  // One line under the stone: the name of what he has touched, or what is asked of him.
  function row() { const t = sel && holds(sel); life.style.display = rack.style.display = pain.style.display = at === 1 ? '' : 'none'; if (flat) for (const p in stone.slots) stone.slots[p].style.display = at === 1 ? 'none' : ''; says(sel && at === 0 ? (t ? wordsOf(texts, t).name : sel === 'brow' && slab.shut ? P.nohelm : UNDER[sel] ? texts.GEAR[UNDER[sel]].name : texts.BODY[sel].name) : '', false, t); }
  // What this wound costs him, said over his feet.
  function hurtsHim() { const o = at === 1 && wounds().includes(one) ? one : null, text = o ? texts.WOUNDS[o.part].effect : at === 1 && who.near ? P.fight : ''; if (pain.text === text) return; pain.text = text; pain.replaceChildren(); if (!text) return; const s = new Say(text); pain.append(s.el); clock.run(0.2, (k) => s.set(k)); }
  let laid_ = '';
  async function lays() {
    const l = cures(), key = l.map((t) => `${t.id} ${inBag().filter((q) => q.id === t.id).length} ${idle(t)}`).join() + `|${wounds().length} ${whole()} ${!!who.sealed}`; if (key === laid_) return; laid_ = key; lit_ = null; if (!l.length) { rack.replaceChildren(); if (wounds().length || !whole()) { const s = new Say(P.none, 'red'); s.set(1); rack.append(s.el); } return; }
    const each = Math.min(124, (HEAL.w - (l.length - 1) * 8) / l.length), art = await Promise.all(l.map((t) => picture(ui, t))); if (over || key !== laid_) return;
    const made = l.map((t, i) => {
      const b = make('button', 'cure5b', `width:${each}px`), f = make('div', 'slot'), name = make('span'), n = inBag().filter((q) => q.id === t.id).length, more = brief(ui, t); b.type = 'button'; b.dataset.how = 'treat'; name.textContent = wordsOf(texts, t).name; b.setAttribute('aria-label', name.textContent); b.append(f, name, more); if (n > 1) { const m = make('em'); m.textContent = `×${n}`; f.append(m); }
      b.classList.toggle('off', !!who.sealed || idle(t)); b.onlit = (on) => { lit_ = on ? t : null; made.forEach((q, k) => q.firstChild.classList.toggle('on', on ? q === b : !k && !q.classList.contains('off'))); }; ui.tap(b, () => takes(t), { sound: null }); b.art = [f, art[i]]; return b;
    }); rack.replaceChildren(...made); made[0].firstChild.classList.toggle('on', !made[0].classList.contains('off'));
    // The words need what they need, the picture has the rest.
    const words = Math.max(...made.map((b) => b.offsetHeight - b.firstChild.offsetHeight)), high = clamp(rack.clientHeight - words - 4, 44, 104); for (const b of made) { const [f, a] = b.art; f.style.height = `${high}px`; f.prepend(copy(a, each - 18, high - 12)); }
  }
  // Why not while they are after him. What heals him waits for his fingers, outside.
  const shy = (t) => (who.near && t.kind === 'item' ? P.fight : T.near);
  // One touch: he takes it, there and then.
  function takes(t) { if (over || near || grab) return; const no = (text) => { pain.text = null; const s = new Say(text, 'red'); s.set(1); pain.replaceChildren(s.el); ui.buzz([6, 40, 6]); }; if (who.sealed) { no(shy(t)); return; } if (!things.where(t)) return; if (idle(t)) { no(why(t)); return; } ui.buzz(8); heal(t, shuts(t) ? aim_() : null); }
  function says(text, red = false, t = null) { if (said.text === text && said.of === t) return; said.text = text; said.of = t; if (!text) { said.replaceChildren(); return; } const s = new Say(text, red ? 'red' : ''); said.replaceChildren(s.el, ...(t ? [nails(ui, t, { word: false }).el] : [])); clock.run(0.2, (k) => s.set(k)); }
  function all() { row(); if (at === 1) { hurtsHim(); lays(); } laid = false; const l = []; for (const p in bag.cells) l.push(draw(p, bag)); for (const p in stone.slots) l.push(draw(p, stone)); const n = things.weight, r = things.room; much.textContent = `${n} / ${r}`; load.setAttribute('aria-label', `${P.weight} ${n} / ${r}`); load.classList.toggle('red', n > r); dots(); return Promise.all(l); }
  function pulse() { const most = who.most ?? 1; blood.style.width = `${(clamp(light) * 100).toFixed(1)}%`; lost.style.width = `${(clamp(1 - most) * 100).toFixed(1)}%`; const t = at === 1 && !who.sealed && (lit_ || cures()[0]), g = t && !idle(t) ? gives(t).life / 10 : 0; gain.style.left = `${(clamp(light) * 100).toFixed(1)}%`; gain.style.width = `${(Math.max(0, Math.min(g, clamp(most + (g && shuts(t) ? 0.09 : 0)) - clamp(light))) * 100).toFixed(1)}%`; life.setAttribute('aria-label', `${P.life} ${Math.round(light * 100)}`); }

  // How rare it is, at the foot of each niche that has something in it.
  function pinned() { if (slab.shut && !lid.x) slab.strikes(paper.px); for (const p of slab.places) { const t = holds(p), c = !slab.open(p) && t && !away.has(t) && there(p) && slab.box(p); if (!c || c[1] >= slab.H) continue; const n = rankOf(t); if (slab.low(p) || !lid.x) pins(paper.px, W, Math.round(slab.x + c[0] + (c[2] - n * 5 + 2) / 2), Math.round(c[1] + c[3] - 5), n); } }

  // His bag at his feet goes away with the lid.
  function foot_() { const k = clamp(lid.x / slab.most); paper.canvas.style.clipPath = k > 0 ? `inset(0 0 ${((top + slab.H * dot - HEAL.y + 14) * Math.min(1, k * 1.6)).toFixed(1)}px 0)` : ''; rack.style.opacity = clamp(k * 2 - 1); }

  // One part of him is lit, with what he carries that could go there.
  function choose(p) { sel = p; row(); }
  // What is lit on the stone now, 0..1.
  function wanted() {
    const o = {}; for (const p of slab.places) { const t = holds(p); if (!t || !there(p) || away.has(t)) continue; if (things.fresh.has(t)) o[p] = 0.35; if (at === 0 && sel && slab.low(p) && things.may(t, sel)) o[p] = 0.8; }
    if (at === 0 && sel) o[sel] = 1; for (const p in hot) if (hot[p] > (o[p] || 0)) o[p] = hot[p]; return o;
  }
  function rests() { one = null; dirty = true; row(); }

  // ---- one thing, closer
  const whole = () => who.light >= (who.most ?? 1) - 0.01, sewn = (t) => !!who.refuses?.(t), idle = (t) => t.kind === 'item' && !(who.heals?.(t) && wounds().length) && (whole() || sewn(t)), why = (t) => who.sworn?.(t) || (sewn(t) ? texts.BODY.sewn.name : P.nothing);          // nothing of him needs it, or he cannot take it for now
  const place = (p) => { if (p instanceof Element) return box(p); const s = page().slots[p]; if (s) return box(s); const c = stone.cells[p]; return { x: x0 + c.x, y: head + c.y, w: c.w, h: c.h }; }, box = (e) => { const r = boxOf(e), o = boxOf(el); return { x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height }; };
  const ways = (t) => { const l = []; if (who.bound) return l; const calm = !who.sealed, add = (how, text) => l.push({ how, text, fn: () => act(how, t) }); if (calm && ((t.kind === 'item' && !idle(t)) || t.kind === 'fire')) add('use', P.use); if (calm && who.brews?.(t)) add('brew', T.brew); else if (things.goes(t, 'equip') || things.goes(t, 'equip') === '') add('equip', T.equip); else if (at !== 1 && (things.goes(t, 'stow') || things.goes(t, 'stow') === '')) add('stow', T.stow); if (things.lets(t)) add('drop', T.drop); return l; };
  async function closerTo(o) { if (near || over) return; const token = (near = { over: false }), c = await o(), n = !over && near === token && (await closer(ui, el, { ...c, back: () => { near = null; c.back?.(); } })); if (n) { near = n; if (over) n.el.remove(); } }
  const barred = (t) => who.bound || (who.sealed && (t.kind === 'item' || t.kind === 'fire'));
  const look = (t, p) => closerTo(async () => {
    const w = wordsOf(texts, t), art = await picture(ui, t), more = tells(ui, t, things.beside(t)), g = page(), fresh = things.fresh.has(t); things.fresh.delete(t); const from = place(p), still = g === stone && slab.open(p); if (!still) { away.add(t); draw(p, g); }          // what he wears stays on him
    return { art: copy(art, 100, 100), from, lying: t.kind === 'weapon', name: w.name, lines: [[w.line, ''], [more.says ? w.effect : '', 'effect'], [barred(t) ? shy(t) : idle(t) || who.sworn?.(t) ? why(t) : things.covered(t) ? P.covered : masks(t) ? P.masks : '', barred(t) ? 'red' : 'note']], ways: ways(t), rare: t, fresh, stats: more.el, back: () => { away.delete(t); if (!over) { all(); g.live?.again?.(); } } };
  });
  const bare = (p) => closerTo(async () => { const g = texts.GEAR[UNDER[p]]; return { art: copy(await picture(ui, relic(UNDER[p])), 100, 100), from: place(p), name: g.name, lines: [[g.line, ''], [g.effect, 'effect']] }; });
  const riches = () => closerTo(async () => ({ art: copy(await picture(ui, relic('purse')), 100, 100), from: box(sum.firstChild), name: `${things.coins} ${texts.BODY.coins.name}`, lines: [[texts.BODY.coins.goes, '']] }));

  // ---- what he can do
  async function act(how, t) {
    if (over || grab) return; const c = near, no = (text) => { c.tell(text, true); ui.buzz([6, 40, 6]); }; if (who.bound || (who.sealed && (how === 'use' || how === 'brew'))) { no(shy(t)); return; } ui.buzz(8);
    if (how === 'use') {
      if (t.kind === 'fire') { const from = things.where(t); await c.shut(true); if (over) return; who.lights?.(from); leave(); return; }          // on the ground, not in here
      const cures = shuts(t); if (idle(t)) { no(why(t)); return; } await c.shut(true); if (over) return; if (cures) turn(1);          // he looks at what he is doing
      heal(t, cures ? aim_() : null); return;
    }
    if (how === 'brew') { await c.shut(true); if (over) return; who.brew(); leave(); return; }          // the pieces come together on a page of their own (join.js)
    const from = things.where(t); if (how === 'drop') { if (!things.lets(t)) { no(T.never); return; } await c.shut(true); if (over) return; const p = spotOf(t); if (!who.drop(from)) return; handled(ui, t, 0.8); if (p) falls(t, p); all(); page().live?.again?.(); return; }
    // The part of him that is lit takes it, unless it lies there already, like the weapon on his back: that one goes to his hands.
    const way = things.goes(t, how), to = way && how === 'equip' && sel && sel !== from && things.may(t, sel) ? sel : way; if (!to) { no(who.sworn?.(t) || (to === '' ? T.full : T.never)); return; } await c.shut(true); if (over) return; if (how === 'equip' && at !== 0) { turn(0); await clock.wait(0.12); if (over) return; } moves(from, to);
  }
  function heal(t, wound) {
    if (over || !who.treat?.(t, wound)) return; if (wound) gone.push({ o: wound, k: 1 }); if (t.id === 'flask') ui.sound('ui_tick', { gain: 0.5, rate: 1.9 }); else audio?.stuff?.('cloth', { dur: 0.5, gain: 0.5, rate: t.id === 'bandage' ? 0.9 : 1.2 }); ui.sound('light_in', { gain: 0.45 }); ui.buzz([0, 14, 40, 22]); rests(); all();
  }
  // From one place to another, through the air. What was there comes back the other way.
  function moves(from, to, air = null) {
    const g = page(), was = { ...things.at }, t = was[from], seen = new Map(); for (const p in g.cells) { const q = holds(p); if (q) seen.set(q, mid(p)); } if (air) seen.set(t, air); if (!things.move(from, to)) { ui.buzz([6, 40, 6]); return false; }
    handled(ui, t); things.fresh.delete(t); if (at === 0) choose(slab.low(to) ? null : to); all(); for (const p in g.cells) { const q = holds(p), a = q && seen.get(q), b = q && mid(p); if (a && (a[0] !== b[0] || a[1] !== b[1])) flies(q, a, p); else if (q === t && !a) flies(q, [wide / 2, H], p); } return true;
  }
  const mid = (p, g = page()) => { const c = g.cells[p]; return [c.x + c.w / 2, c.y + c.h / 2]; };
  // A picture in the air. pose(x, y): its middle.
  async function loose(t, p) { const g = page(), e = g === stone && !g.slots[p] ? slab.loose(t, p) : await small(t, g.cells[p]), w = parseFloat(e.style.width), h = parseFloat(e.style.height); e.classList.add('at', 'loose'); e.pose = (x, y, a = 0, k = 1) => { e.style.transform = `translate(${x - w / 2}px,${y - h / 2}px) rotate(${a}deg) scale(${k})`; }; g.el.append(e); return e; }
  async function flies(t, [x, y], to) {
    const g = page(); away.add(t); draw(to, g); const l = await loose(t, to), [a, b] = mid(to, g); l.pose(x, y); await clock.run(ui.still ? 0.02 : 0.22, (k) => { const e = ease(k); l.pose(x + (a - x) * e, y + (b - y) * e - Math.sin(Math.PI * k) * 9); }); l.remove(); away.delete(t); if (!over) { ui.buzz(5); draw(to, g); }
  }
  async function falls(t, p) { const c = page().cells[p], l = await loose(t, p), x = c.x + c.w / 2, y = c.y + c.h / 2; await clock.run(ui.still ? 0.02 : 0.36, (k) => { l.pose(x, y + 110 * k * k, 14 * k); l.style.opacity = 1 - k; }); l.remove(); }

  // ---- a finger
  let finger = null; const inPage = (e) => [xOf(e) - x0, yOf(e) - head], gapTo = (c, X, Y) => Math.max(c.x - X, X - c.x - c.w, c.y - Y, Y - c.y - c.h), lit = (p, k) => { if (page() === stone) hot[p] = k; else page().slots[p]?.style.setProperty('--lit', k); }, onHim = (X, Y) => { const [x, y] = dotsAt(X, Y); return at === 0 && x > slab.w * 0.22 && x < slab.w * 0.78 && y > 0 && y < slab.h; };
  const hurts = (o) => { const c = slab.where(o); return [(slab.x + c.x) * dot, top + c.y * dot]; }, wound = (X, Y, far) => { let best = null, bd = far; if (at === 1) for (const o of wounds()) { const [x, y] = hurts(o), d = Math.hypot(x - X, y - Y); if (d < bd) { bd = d; best = o; } } return best; };
  function what(X, Y) {
    const o = wound(X, Y, 34); if (o) return { wound: o }; const { cells } = page(); let best = null, bd = flat ? 9 : 5; for (const p in cells) { if (at < 2 && (slab.open(p) || !there(p))) continue; const d = gapTo(cells[p], X, Y); if (d < bd) { bd = d; best = p; } } if (best) return { place: best, thing: holds(best) };
    if (at === 2) return Y > H - footH && X < wide / 2 ? { coins: true } : {}; const p = at === 0 ? slab.touched(...dotsAt(X, Y)) : null; return p ? { place: p, thing: holds(p), part: true } : { lid: true };
  }
  // The remedies are buttons of their own: if the page took hold of the finger, they would never know that it has left them.
  const pointed = (e) => { if (finger || over || near || at > 2 || e.isPrimary === false || rack.contains(e.target)) return; const [X, Y] = inPage(e), g = page().el; audio?.unlock?.(); const w = what(X, Y); finger = { id: e.pointerId, x: xOf(e), y: yOf(e), X, Y, far: 0, what: w, lid: lid.x }; if (w.thing && !w.part) lit(w.place, 0.6); try { g.setPointerCapture(e.pointerId); } catch { /* gone */ } };
  const moved = (e) => {
    const f = finger; if (e.pointerId !== f?.id || over) return; [f.X, f.Y] = inPage(e); f.far = Math.max(f.far, Math.hypot(xOf(e) - f.x, yOf(e) - f.y)); if (f.far < TAP) return;
    if (f.slides || (at < 2 && !f.what.thing && !grab)) { if (!f.slides) { f.slides = true; choose(null); } lid.held = true; lid.x = clamp(f.lid + (xOf(e) - f.x) / dot, 0, slab.most); dirty = true; return; }          // the lid follows him
    const { thing: t, place: p } = f.what; if (!t || grab || t.kind === 'spell') return; if (who.bound || (who.sealed && at === 1)) { if (at < 2) says(shy(t), true); return; }
    const [x, y] = mid(p), g = (grab = { t, place: p, from: things.where(t), over: null, l: null, x, y, vx: 0, vy: 0 }); loose(t, p).then((l) => { if (grab !== g) { l.remove(); return; } g.l = l; l.pose(g.x, g.y); away.add(t); draw(p); }); handled(ui, t, 0.5); ui.buzz(6); lit(p, 0); for (const q in page().cells) if (q !== g.from && things.may(t, q)) lit(q, 0.45);
  };
  const release = (e) => {
    const f = finger; if (e.pointerId !== f?.id) return; finger = null; if (f.slides) { const by = lid.x - f.lid; lid.held = false; if (Math.abs(by) > slab.most * 0.14) turn(by > 0 ? 1 : 0); return; } if (f.what.place) lit(f.what.place, 0);
    if (grab) {
      const { t, from, place, over: to, l, x, y } = grab; grab = null; for (const q in page().cells) lit(q, 0); l?.remove(); away.delete(t); if (to?.part) { heal(t, to); return; }
      const p = to === 'man' ? things.goes(t, 'equip') : to; if (p && moves(from, p, [x, y])) return; if (to) ui.buzz([6, 40, 6]); row(); if (!to && at === 0 && things.covered(t)) { says(P.nohelm, true); ui.buzz([6, 40, 6]); } flies(t, [x, y], place); return;
    }
    if (e.type !== 'pointerup' || f.far >= TAP) return; ui.sound('ui_tick', { gain: 0.5 }); ui.buzz(5); const w = f.what;
    if (w.wound) { one = one === w.wound ? null : w.wound; dirty = true; hurtsHim(); return; } if (at === 1) { if (one) { one = null; dirty = true; hurtsHim(); } return; } if (w.part) { if (w.place !== sel) choose(w.place); else if (w.thing) look(w.thing, w.place); else if (UNDER[sel]) bare(sel); else choose(null); } else if (w.thing) { if (at === 0 && !slab.low(w.place)) choose(w.place); look(w.thing, w.place); } else if (w.coins) riches(); else if (at === 0) choose(w.place && !slab.low(w.place) && w.place !== sel ? w.place : null);
  };
  for (const g of [stone, bag]) { g.el.addEventListener('pointerdown', pointed); g.el.addEventListener('pointermove', moved); g.el.addEventListener('pointerup', release); g.el.addEventListener('pointercancel', release); }
  // Where it would go if the finger let go now: a place that takes it, a wound, himself, or his bag.
  function aim(dt) {
    const g = grab, { t, from } = g, { cells } = page(), { X, Y } = finger; let to = null; for (const [Yy, far] of [[Y - LIFT, 8], [Y, 14]]) { let bd = far; if (!to) for (const p in cells) { if (p === from || !things.may(t, p) || (at < 2 && (slab.open(p) || !there(p)))) continue; const d = gapTo(cells[p], X, Yy); if (d < bd) { bd = d; to = p; } } }        // under the thing, or else under the finger
    if (!to && at === 1 && who.heals?.(t)) to = wound(X, Y - LIFT, 34) || wound(X, Y, 26); if (!to && at === 0 && onHim(X, Y) && things.goes(t, 'equip')) to = 'man';
    if (to !== g.over) { one = to?.part ? to : null; dirty = true; const his = things.goes(t, 'equip'); if (at === 0 && his && slab.open(his)) hot[his] = to === 'man' ? 1 : 0.45; for (const q of [g.over, to]) if (q && cells[q]) lit(q, q === to ? 1 : 0.45); g.over = to; if (to) ui.buzz(4); }
    let tx = X, ty = Y - LIFT; if (cells[to]) { const [a, b] = mid(to); tx += (a - tx) * 0.5; ty += (b - ty) * 0.5; } const k = 620 / (1 + things.weigh(t) * 0.55), c = 2 * Math.sqrt(k) * 0.82; g.vx += ((tx - g.x) * k - g.vx * c) * dt; g.vy += ((ty - g.y) * k - g.vy * c) * dt; g.x += g.vx * dt; g.y += g.vy * dt; g.l?.pose(g.x, g.y, clamp(g.vx * 0.014, -14, 14), 1.12);
  }

  // ---- the six pages, and the way out
  const bar = make('div', 'at tabs', flat ? `left:${ui.safe.l + 12}px;width:${nav}px;top:${head}px;height:${H}px` : `left:${x0}px;width:${wide}px;bottom:${ui.safe.b + lift}px;height:${nav}px`), tabs = PAGES.map((name, i) => { const b = make('button', 'tab3'), s = new Sign(MARK[i], tight ? 28 : 32); b.type = 'button'; b.dataset.tab = name; b.setAttribute('aria-label', P[name]); b.append(s.canvas); b.sign = s; b.onlit = (on) => { b.lit = on; dots(); }; ui.tap(b, () => { if (!near) turn(i); }, { sound: 'page_touch' }); bar.append(b); return b; }); el.append(bar);
  // The page he is on is lit. A mark on those where something waits for him.
  const dots = () => tabs.forEach((b, i) => b.sign.set(i === at || b.lit ? 1.3 : 1, { hurt: i === 1 && wounds().length > 0, news: i === 2 && [...things.fresh].some((t) => /^(bag|quick)/.test(things.where(t) || '')) || (i === 3 && [...things.fresh].some((t) => t.kind === 'spell')) }));
  function turn(i) {
    if (grab) return; if (i < 2) lid.to = i ? slab.most : 0; if (at === i) return; const was = page(), first = at < 0 || at > 1; at = last = i; one = null; sel = null; tabs.forEach((b, k) => { b.classList.toggle('on', k === i); b.setAttribute('aria-pressed', k === i); }); const g = pages[i];
    for (const o of sets) { o.el.style.display = o === g ? '' : 'none'; o.live?.remove(); o.live = null; } if (i < 2 && first) lid.x = lid.to; else if (i < 2 && !ui.still) audio?.stone?.('grind', { dur: 0.36, gain: 0.3, rate: 0.85 });
    if (i === 3) g.live = spells(ui, g.el, look); if (i === 4) g.live = attributes(ui, g.el); if (i === 5) g.live = deck(ui, g.el); all(); if (g !== was || first) g.el.style.opacity = 0; if (g !== was || first) clock.run(0.16, (k) => { g.el.style.opacity = k; });
  }
  const signs = switches(ui, el, { hints: true }), x = cross(), shut = make('button', 'icon'); x.set(0.9); shut.type = 'button'; shut.setAttribute('aria-label', P.close); shut.style.cssText = `right:calc(6px + var(--r));top:calc(${tight && !flat ? -6 : 2}px + var(--t));z-index:3`; shut.append(x.canvas); shut.onlit = (on) => x.set(on ? 1.4 : 0.9); const back = () => { if (near) near.shut?.(); else leave(); }; ui.tap(shut, back, { sound: 'ui_confirm' }); el.append(shut);
  // Enough for now. He is asked once, because the finger may have slipped.
  if (who.quits) { const b = make('button', 'icon'), i = way(); b.type = 'button'; b.dataset.how = 'quits'; b.setAttribute('aria-label', T.quit); b.append(i.canvas); i.set(0.8); b.onlit = (on) => i.set(on ? 1.3 : 0.8); ui.tap(b, () => { if (!near && !grab) stops(); }); el.append(b); signs.push(b); }
  const stops = () => closerTo(async () => ({ name: T.quit, mid: true, lines: [[who.returns ? T.left : T.lost, '']], ways: [{ how: 'stay', text: T.stay, fn: () => near?.shut?.() }, { how: 'quit', text: T.quits, fn: async () => { if (over) return; await near?.shut?.(true); if (over) return; await leave(); who.quits(); } }] }));
  // As far from one another as the glass allows, up to the cross: a finger must not take one for its neighbour.
  const count = signs.length, room5 = Math.floor(clamp((flat ? ui.vh - ui.safe.t - ui.safe.b - 72 : ui.vw - ui.safe.l - ui.safe.r - 78) / count, 48, 68)), broad = Math.min(60, room5 - 4);
  signs.forEach((b, i) => { b.style.cssText = flat ? `right:calc(6px + var(--r));bottom:calc(${6 + (count - 1 - i) * room5}px + var(--b));height:${broad}px` : `left:calc(${i * room5 + 4}px + var(--l));top:calc(${tight ? -6 : 2}px + var(--t));width:${broad}px`; });

  // ---- time
  function stands(dt) {
    if (Math.abs(who.light - light) > 0.002) light += (who.light - light) * Math.min(1, dt * 3.2); pulse(); if (!lid.held && lid.x !== lid.to) { lid.x += (lid.to - lid.x) * (1 - Math.exp(-dt * 11)); if (Math.abs(lid.x - lid.to) < 1 || ui.still) lid.x = lid.to; dirty = true; }
    const want = wanted(), all_ = at === 0 && sel && !grab ? 1 : 0; let glows = false; for (const p of slab.places) { const a = glow[p] || 0, b = want[p] || 0; if (a !== b) { glow[p] = Math.abs(a - b) < 0.03 ? b : a + (b - a) * Math.min(1, dt * 14); glows = true; stone.slots[p]?.style.setProperty('--lit', glow[p].toFixed(2)); } } if (dim !== all_) { dim = Math.abs(dim - all_) < 0.03 ? all_ : dim + (all_ - dim) * Math.min(1, dt * 12); dirty = true; }
    if (gone.length) { for (const g of gone) g.k -= dt / 0.7; gone = gone.filter((g) => g.k > 0); dirty = true; } if (!laid) { laid = dirty = true; slab.face = faceOf(who.growth.who, things.at); slab.lay(things.at, away); glows = true; } if (glows) { slab.light(glow); dirty = true; }
    if (!dirty) return; dirty = false; if (lid.x > 0) slab.flesh(wounds(), { lit: aim_(), gone }); slab.print(paper.px, { off: lid.x, dim }); pinned(); if (!flat) foot_(); paper.put();
  }
  stop = clock.add((dt) => {
    if (!el.isConnected) return false; if (over) return; if (at < 2) stands(dt); if (grab && finger) aim(dt);
  });
  turn(clamp(tab, 0, PAGES.length - 1)); el.keys = { ok: back, no: back, left: () => turn(Math.max(0, at - 1)), right: () => turn(Math.min(PAGES.length - 1, at + 1)) }; el.refit = () => { ui.close(el); ui.pack({ tab: at, turned: true }); }; el.onbag = () => leave();
  el.state = { pages, turn, spot: (p) => { const [a, b] = mid(p); return [x0 + a, head + b]; }, part: (n) => { for (let y = 10; y < slab.h; y += 5) for (let x = slab.w * 0.3; x < slab.w * 0.7; x += 5) if (slab.touched(x, y) === n && slab.touched(x + 4, y + 4) === n && slab.touched(x + 8, y + 8) === n) return [x0 + (slab.x + x + 4) * dot, head + top + (y + 4) * dot]; return null; }, wound: (o) => { const [x, y] = hurts(o); return [x0 + x, head + y]; }, way: (how) => { const r = el.querySelector(`[data-how=${how}]`)?.getBoundingClientRect(); return r && [r.left + r.width / 2, r.top + r.height / 2]; } };
  audio?.stuff?.('cloth', { dur: 0.35, gain: 0.35, rate: 0.7 }); if (!turned) clock.run(ui.still ? 0.02 : 0.16, (k) => { el.style.opacity = k; });

  async function leave() { if (over) return; over = true; el.style.pointerEvents = 'none'; audio?.stuff?.('cloth', { dur: 0.25, gain: 0.25, rate: 0.9 }); await clock.run(ui.still ? 0.02 : 0.13, (k) => { el.style.opacity = 1 - k; }); ui.close(el); }
  return done;
}
