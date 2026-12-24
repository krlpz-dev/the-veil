import { Card } from './card.js';
import { Word } from './word.js';
import { dimmer } from './press.js';
import { CARDS } from '../data/cards.js';

// A level is owed to him. Three cards are laid down, one is touched: the two others go out, and it goes into him.
//
//   await ui.cards()      deals as long as something is owed. ui.who.draw() -> [{id, tier}], ui.who.take(id)
// He begins at level 1 on the screen, and growth.level counts those he has gained.
// The game holds its breath meanwhile, unless he is not alone (ui.who.together).
const EARLY = 0.55, clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

export async function cards(ui) {
  const { who, clock } = ui, { growth } = who, taken = []; if (!who.draw || !growth.owed) return taken;
  const el = ui.open('deal'), holds = !who.together; let gone = false; if (holds) { ui.held = true; ui.audio?.duck?.(0.6, 0.4); }
  el.onclose = () => { if (gone) return; gone = true; if (holds) ui.held = false; ui.audio?.duck?.(0, 0.4); };
  const dim = dimmer(ui, el, 0.2); el.dims = dim.refit; el.refit = () => el.dims(); dim(0); clock.run(0.25, dim, { by: ui.ease.out }); await ui.fonts;
  while (growth.owed > 0 && ui.screen === el) { const three = who.draw(); if (!three.length) break; let id = 'again', turned = false; while (id === 'again') { id = await deal(ui, el, three, growth.level - growth.owed + 2, turned); turned = true; } if (!id) break; taken.push(id); }
  if (ui.screen === el) { el.style.pointerEvents = 'none'; await clock.run(0.25, (k) => dim(1 - k)); ui.close(el); } return taken;
}

// 'again': the phone has been turned, the same three are laid down for the way he holds it now.
async function deal(ui, el, three, n, turned = false) {
  const { who, clock, texts } = ui, { growth } = who, { safe } = ui, short = ui.vh < 720, vw = Math.min(ui.vw, 460), gap = short ? 9 : 15, head = short ? 46 : 74, foot = short ? 8 : 24;
  // One under the other. On a phone that lies on its side: next to one another.
  const { flat } = ui, room = ui.vw - Math.max(safe.l, safe.r) * 2 - 28 - gap * 2, h = flat ? Math.min(340, ui.vh - safe.t - safe.b - head - foot - 6) : Math.min(232, (ui.vh - safe.t - safe.b - head - foot - gap * 2) / 3), w = flat ? Math.min(room / 3, h * 0.95) : Math.min(vw - 28, h * 1.95), high = flat ? h : h * 3 + gap * 2, y0 = safe.t + head + Math.max(0, (ui.vh - safe.t - safe.b - head - foot - high) / 2), x0 = (ui.vw - (flat ? w * 3 + gap * 2 : w)) / 2;
  const word = new Word(texts.fill(texts.LEVEL.level, { n }), { face: short ? 'small' : 'big', size: short ? 30 : 43, seed: n + 4 }); word.el.classList.add('at'); word.el.style.cssText = `left:0;right:0;text-align:center;top:${y0 - (short ? 40 : 62)}px;pointer-events:none`; word.sheet.canvas.style.margin = '0 auto'; el.append(word.el); clock.run(turned ? 0.02 : 0.45, (k) => word.set(k, 1.1));
  const all = three.map((c, i) => { const card = new Card(ui, { ...c, n: growth.held(CARDS[c.id].of) + 1 }, { w, h, stands: flat }); card.el.style.cssText += `;left:${x0 + (flat ? i * (w + gap) : 0)}px;top:${y0 + (flat ? 0 : i * (h + gap))}px;opacity:0`; el.append(card.el); return card; });
  await Promise.race([Promise.all(all.map((c) => c.ready)), clock.wait(1.2)]); if (ui.screen !== el) return null;
  let picked = null, answer; const done = new Promise((ok) => { answer = ok; }), was = el.onclose; el.onclose = () => { was?.(); answer(null); };
  const rare = !turned && all.some((c) => c.rare); if (!turned) ui.sound('page_touch', { gain: 0.45, rate: 1.1 }); if (rare) ui.sound('bell_far', { gain: 0.4, rate: 1.5 });
  const pick = (c) => { if (picked) return; picked = c; answer(c); }, stop = clock.add((dt, t) => {
    all.forEach((c, i) => { if (picked) return; const k = turned ? 1 : clamp((t - i * 0.1) / 0.3), e = 1 - (1 - k) ** 3; c.el.style.opacity = k.toFixed(2); c.el.style.transform = ui.still ? '' : `translateY(${(26 * (1 - e)).toFixed(1)}px)`; });
    for (const c of all) if (!picked || c === picked) c.glow(clock.t, clamp((t - 0.4) / 0.8));
  });
  for (const c of all) { c.el.onlit = (on) => c.light(on ? 1.35 : 1); ui.tap(c.el, () => pick(c), { after: turned ? 0 : EARLY, sound: null }); }
  let at = -1; const go = (d) => { at = (at + d + 3) % 3; all.forEach((c, i) => c.light(i === at ? 1.35 : 1)); }; el.keys = { left: () => go(-1), right: () => go(1), ok: () => at >= 0 && all[at] && pick(all[at]) };
  el.refit = () => { el.dims(); if (!picked) answer('again'); };
  const c = await done; if (c === 'again') { stop(); el.keys = null; el.onclose = was; for (const o of all) o.el.remove(); word.el.remove(); return c; } if (!c) { stop(); el.onclose = was; return null; }

  // It is his: seen for a moment alone, then it goes where he stands.
  el.keys = null; who.take(c.id); ui.buzz([12, 40, 26]); ui.sound('ui_confirm', { gain: 0.6 }); for (const o of all) o.el.style.pointerEvents = 'none'; c.el.style.zIndex = 3;
  const top = parseFloat(c.el.style.top), mid = (ui.vh - h) / 2 - top, over = (ui.vw - w) / 2 - parseFloat(c.el.style.left), him = who.at?.() || { x: ui.vw / 2, y: ui.vh / 2 };
  await clock.run(ui.still ? 0.05 : 0.38, (k) => { const e = ui.ease.inout(k); for (const o of all) if (o !== c) { o.el.style.opacity = clamp(1 - k * 1.7).toFixed(2); o.el.style.transform = `scale(${(1 - 0.06 * k).toFixed(3)})`; } word.set(1 - k); c.light(1 + 0.5 * Math.sin(k * 3.14)); c.el.style.transform = `translate(${(over * e).toFixed(1)}px,${(mid * e).toFixed(1)}px) scale(${(1 + 0.04 * e).toFixed(3)})`; });
  await clock.wait(0.55);
  await clock.run(ui.still ? 0.05 : 0.36, (k) => { const e = k * k, x = over + (him.x - ui.vw / 2) * e, y = mid + (him.y - ui.vh / 2) * e; c.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${(1.04 - 0.98 * e).toFixed(3)})`; c.el.style.opacity = k > 0.8 ? ((1 - k) * 5).toFixed(2) : 1; });
  stop(); for (const o of all) o.el.remove(); word.el.remove(); el.onclose = was; return c.id;
}
