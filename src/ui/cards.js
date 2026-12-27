import { Card } from './card.js';
import { Word } from './word.js';
import { dimmer } from './press.js';
import { Ascent } from './ascent.js';
import { CARDS } from '../data/cards.js';

// A level is owed to him. Three cards are laid down, one is touched: the two others go back into the dark, and it goes up in stars (ascent.js).
//
//   await ui.cards()      deals as long as something is owed. ui.who.draw() -> [{id, tier}], ui.who.take(id)
// He begins at level 1 on the screen, and growth.level counts those he has gained.
// The game holds its breath meanwhile, unless he is not alone (ui.who.together).
// Seconds after his touch: it is in the middle; it is white and begins to burn; nothing is left of it (BLOOM and BURNT in tools/rise.py: what one hears); the next thing may come. The two others have DARK.
const EARLY = 0.55, MIDDLE = 0.44, BLOOM = 0.75, BURNT = 2.15, OVER = 2.25, DARK = 0.62;
const clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

export async function cards(ui) {
  const { who, clock } = ui, { growth } = who, taken = []; if (!who.draw || !growth.owed) return taken;
  ui.audio?.irons?.(); ui.audio?.rises?.(); const el = ui.open('deal'), holds = !who.together; let gone = false; if (holds) { ui.held = true; ui.audio?.duck?.(0.6, 0.4); }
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
    for (const c of all) if (!picked || c === picked) c.glow(clock.t, clamp((t - 0.4) / 0.8) * (c.fade ?? 1));
  });
  for (const c of all) { c.el.onlit = (on) => c.light(on ? 1.35 : 1); ui.tap(c.el, () => pick(c), { after: turned ? 0 : EARLY, sound: null }); }
  let ascent = null; const ready = () => (ascent ||= new Ascent(ui, all[0])); if (!ui.still) clock.wait(EARLY).then(() => { if (!picked && ui.screen === el) ready(); });
  let at = -1; const go = (d) => { at = (at + d + 3) % 3; all.forEach((c, i) => c.light(i === at ? 1.35 : 1)); }; el.keys = { left: () => go(-1), right: () => go(1), ok: () => at >= 0 && all[at] && pick(all[at]) };
  el.refit = () => { el.dims(); if (!picked) answer('again'); };
  const c = await done; if (c === 'again') { stop(); el.keys = null; el.onclose = was; for (const o of all) o.el.remove(); word.el.remove(); return c; } if (!c) { stop(); el.onclose = was; return null; }

  // It is his.
  el.keys = null; who.take(c.id); ui.buzz([14, 740, 6, 190, 6, 150, 8, 210, 6, 170, 8, 240, 6]); if (!ui.audio?.iron?.('small')) ui.sound('ui_confirm', { gain: 0.6 }); ui.audio?.rise?.(); for (const o of all) { o.el.onlit = null; o.el.style.pointerEvents = 'none'; } c.el.style.zIndex = 3;
  const top = parseFloat(c.el.style.top), left = parseFloat(c.el.style.left), others = all.filter((o) => o !== c), goes = (e, z) => { c.el.style.transform = `translate(${(((ui.vw - w) / 2 - left) * e).toFixed(1)}px,${(((ui.vh - h) / 2 - top) * e).toFixed(1)}px) scale(${z.toFixed(3)})`; };
  if (ui.still) await clock.run(0.4, (k) => { for (const o of others) o.el.style.opacity = clamp(1 - k * 2).toFixed(2); word.set(1 - k); c.light(1 + 0.6 * k); c.el.style.opacity = clamp((1 - k) * 2).toFixed(2); });
  else {
    const up = ready(); el.append(up.behind); up.place(); let dark = false;
    await clock.run(OVER, (k) => {
      const t = k * OVER, warm = clamp((t - 0.16) / (BLOOM - 0.16)), burn = clamp((t - BLOOM) / (BURNT - BLOOM)), z = 1 + 0.05 * ui.ease.smooth(warm); up.place(); goes(ui.ease.inout(clamp(t / MIDDLE)), z); word.set(clamp(1 - t / 0.3));
      if (!dark) { const d = clamp(t / DARK); others.forEach((o, i) => { up.fades(o, d, i === 1); if (o.aura) o.aura.forEach((a) => { a.style.opacity = clamp(0.7 - d * 2).toFixed(2); }); }); if (d === 1) { dark = true; for (const o of others) o.el.style.visibility = 'hidden'; } }
      if (burn === 0) up.whitens(c, clamp((t - 0.12) / (BLOOM - 0.17))); else if (burn < 1) { up.burns(c, burn); if (ui.screen === el) up.sows(burn, ui.vw / 2, ui.vh / 2, z); } else c.el.style.visibility = 'hidden';
      up.halo(warm ** 1.8 * (1 - ui.ease.smooth(clamp((burn - 0.35) / 0.65)))); c.fade = 1 - clamp(burn * 1.6);
    }); up.lets();
  }
  stop(); for (const o of all) o.el.remove(); word.el.remove(); el.onclose = was; return c.id;
}
