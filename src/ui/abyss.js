import { Plate, RATIO } from './plate.js';
import { Word } from './word.js';
import { Stone, smooth } from './stone.js';
import { COLD, Sheet, level, hash, dimmer } from './press.js';
import { Sign } from './glyph.js';
import { plate } from './closer.js';
import { swaps } from './swap.js';

// The black page. The hands that hold it, the hole in it, and one question. The dust falls into it and does not come out, and by places it falls round a sign.
// Far behind it, very small, there is a stone. Whoever is seen by it keeps the sign.
//   await page(ui, { sign, read })                true: he looks. sign: what is written there (src/data/spells.js). read: he has seen it already, nothing is asked
//   await pageResult(ui, key, { sign, read, held })
//                                                 key: won, lost, spent, refused. held: the spells one of which has to go for this one, or null when there is room
//                                                 Once the sign is written, two plates: he takes it, or he leaves it on the page. If one has to go he says which (swap.js), and can still change his mind
//                                                 gives back true: he takes it. 0..2: he takes it in the place of that one of held. false: he leaves it. null: the page has gone before he could say

// The sheet of parchment inside the framed plate, in fractions of the plate.
const HOLE = { x: 0.5, y: 0.5, w: 0.44, h: 0.53 };

export async function page(ui, { sign = null, read = false } = {}) {
  const { clock, texts } = ui, V = texts.VOID, el = ui.open('abyss'), tight = ui.vh < 700, dim = dimmer(ui, el, 0.5), me = (ui.abyss = { el });
  dim(0); clock.run(0.3, dim, { by: ui.ease.out });
  const p = new Plate(ui.base + 'ui/', 'page'), eye = new Stone(ui.base + 'ui/'); await Promise.all([ui.letters, p.load(), eye.load().catch(() => {})]);
  if (ui.screen !== el) return false;
  // Upright: the page, and what is said under it. On its side: the page on the left, the words on the right. The words are as wide as the short side of the phone allows, so that they stay when it is turned.
  const vw = Math.min(ui.vw, ui.vh * 1.1), say = document.createElement('div'); say.className = 'line'; el.classList.add('split'); el.append(p.el, say); let w, h, cx, cy, rx, ry;
  const lays = () => {
    const { vw: W, vh: H, flat } = ui; p.fit(flat ? Math.min(W * 0.38, (H - ui.safe.t - ui.safe.b - 28) / RATIO, 340) : Math.min(W * 0.76, (H * 0.5) / RATIO, 340)); p.place(flat ? ui.safe.l + (W * 0.46 - ui.safe.l - p.css) / 2 : (W - p.css) / 2, flat ? (H - p.css * RATIO) / 2 : H * (tight ? 0.06 : 0.085));
    ({ w, h } = p); cx = HOLE.x * w; cy = HOLE.y * h; rx = (HOLE.w * w) / 2; ry = (HOLE.h * h) / 2; const top = p.y + p.css * RATIO; say.style.top = `${Math.round(flat ? H * 0.2 : top + (H - top) * (tight ? 0.05 : 0.09))}px`;
    me.sign?.fit(Math.min(rx, ry) * 0.84); if (eye.d) { eye.fit(rx * 3.3); eye.light = { x: eye.bx - 26 * eye.f, y: eye.by - 40 * eye.f, r: eye.w * 0.44, k: 1.25, low: 0 }; }
  };
  lays(); el.refit = () => { dim.refit(); lays(); p.draw(); };
  const motes = Array.from({ length: 70 }, (_, i) => ({ a: hash(i, 1, 4) * 6.28, r: 0.1 + hash(i, 2, 4), v: 0.5 + hash(i, 3, 4) }));
  me.look = 0; me.open = 0; me.gx = 0; me.gy = 0; me.calm = 1; me.t = 0; me.eye = eye; me.sign = sign && new Sign(sign, Math.min(rx, ry) * 0.84); me.known = 0;      // known: how much of the sign is his
  p.over = () => { // drawn over the plate at each print
    const px = p.sheet.px, ink = p.ink; if (me.sign && me.calm > 0) me.sign.draw(px, w, h, cx, cy, { tone: 0.75 * ink * me.calm * smooth(0.4, 1.8, me.t), dust: 1, t: me.t });
    for (const m of motes) {
      const e = m.r ** 0.8, x = Math.round(cx + Math.cos(m.a) * rx * e * 0.98), y = Math.round(cy + Math.sin(m.a) * ry * e * 0.98), t = 235 * (0.35 + 0.65 * m.r) * ink * me.calm;
      if (m.r > 0.07) { px[y * w + x] = COLD[level(x, y, t | 0)] || px[y * w + x]; if (m.r > 0.55) { const X = Math.round(x - Math.cos(m.a)), Y = Math.round(y - Math.sin(m.a)); px[Y * w + X] = COLD[level(X, Y, (t * 0.5) | 0)] || px[Y * w + X]; } }
    }
    if (me.look > 0 && eye.d) { // something, where there was nothing
      const { w: ew, y0, y1, bx, by, light: g } = eye, o = me.open; eye.sink = Math.min(1, o * 4); eye.lift = [o, smooth(0, 0.8, o), smooth(0.12, 1, o)]; eye.gx = me.gx; eye.gy = me.gy; eye.turn = me.t * 0.12; const W = eye.compose(me.t);
      for (let y = Math.ceil(cy - ry); y < cy + ry; y++) for (let x = Math.ceil(cx - rx); x < cx + rx; x++) {
        const u = (x - cx) / rx, v = (y - cy) / ry, e = 1 - (u * u) ** 2 - (v * v) ** 2; if (e <= 0) continue; const X = Math.round(x - cx + bx), Y = Math.round(y - cy + by); if (X < 0 || Y < 0 || X >= ew || Y >= eye.h) continue;
        const q = 1 - ((X - g.x) ** 2 + (Y - g.y) ** 2) / (g.r * g.r); if (q <= 0) continue; const t = (Y >= y0 && Y <= y1 ? W[(Y - y0) * ew + X] : eye.O[Y * ew + X]) * g.k * q * me.look * Math.min(1, e * 3) * ink, i = Math.round(y) * w + Math.round(x);
        if (me.look > 0.5 || t > 3) px[i] = COLD[level(x, y, t > 255 ? 255 : t | 0)] || 0xff000000;
      }
    }
    if (me.known > 0) me.sign.draw(px, w, h, cx, cy, { k: me.known, tone: ink * (0.94 + 0.06 * Math.sin(me.t * 2.1)) });
  };
  let acc = 0; me.stop = clock.add((dt) => { if (!el.isConnected) return false; me.t += dt; for (const m of motes) { m.a += dt * (0.25 + 0.5 / (m.r + 0.12)) * m.v * 0.5; m.r -= dt * (0.05 + 0.06 / (m.r + 0.15)) * m.v; if (m.r < 0.05) { m.r = 1; m.a = Math.random() * 6.28; } } if ((acc += dt) < (me.look > 0 ? 0 : 1 / 31)) return; acc = 0; p.draw(); });
  clock.run(0.7, (k) => p.set(k, 0.95), { delay: 0.1 });

  if (read) { Object.assign(me, { p, say, vw, said: true }); me.wait = clock.run(2.5, () => {}); me.wait.then(() => { if (!me.told) ui.close(el); }); return true; }
  const ask = new Word(V.ask, { face: 'small', size: 30, width: vw - 44, seed: 9 }); ask.el.style.display = 'block'; ask.sheet.canvas.style.margin = '0 auto'; say.append(ask.el); clock.run(0.7, (k) => ask.set(k), { delay: 0.35 });
  Object.assign(me, { p, say, ask, vw });

  let answer; const done = new Promise((r) => { answer = r; }); el.onclose = () => answer(false);
  const foot = document.createElement('div'); foot.className = 'mid'; foot.style.cssText = `bottom:calc(${tight ? 'var(--foot,3%)' : '7.5%'} + var(--b));gap:${tight ? 26 : 38}px`; el.append(foot);
  const yes = ui.choice(V.yes, () => answer(true), { size: 43, seed: 2, cursor: true, after: 0.25, sound: 'ui_confirm' }), no = ui.choice(V.no, () => answer(false), { size: 43, seed: 5, after: 0.25 }); foot.append(yes, no); ui.pair(yes, no); el.keys = { ok: () => answer(!yes.contains(ui.mark(yes)) ? false : true), left: () => ui.mark(yes, yes), right: () => ui.mark(yes, no), no: () => answer(false) };
  clock.run(0.4, (k) => { yes.word.set(k); yes.cursor.set(k); no.word.set(k); }, { delay: 0.75 });
  const said = await done;
  foot.style.pointerEvents = 'none'; clock.run(0.2, (k) => { foot.style.opacity = 1 - k; ask.set(1 - k); }).then(() => foot.remove());
  me.said = said; me.wait = clock.run(2.5, () => {}); me.wait.then(() => { if (!me.told) ui.close(el); }); // nobody has anything to add
  return said;
}

export async function pageResult(ui, key, { sign = null, held = null, read = false } = {}) {
  const { clock, texts } = ui, V = texts.VOID, me = ui.abyss, text = V[key]; if (!text) return;
  if (!me || !me.say || !me.el.isConnected) { ui.whisper(text, { dur: 2.6 }); await clock.wait(1.2); return null; } // the page is already gone: only the words
  me.told = true; me.wait?.stop(); const { el, p, say, vw } = me; say.textContent = ''; const last = async (w) => { el.style.pointerEvents = 'none'; await clock.run(0.35, (k) => { p.set(1 - k); w?.set(1 - k); say.style.opacity = 1 - k; }); ui.close(el); };
  if (read) { await clock.wait(0.5); const his = sign && el.isConnected ? await taught(ui, me, null, sign, held) : null; await last(); return his; }
  const w = new Word(text, { face: 'small', size: 30, width: vw - 44, seed: 11 }); w.el.style.display = 'block'; w.sheet.canvas.style.margin = '0 auto'; say.append(w.el);
  let skip; const out = new Promise((r) => { skip = r; }); ui.tap(el, () => skip(), { sound: null, after: 0.7 });
  clock.run(0.6, (k) => w.set(k), { delay: key === 'won' ? 1.55 : 0.2 });
  const snd = (kind, o) => ui.audio?.stone?.(kind, o);
  if (key === 'won') { // it was shut, it opens; it was looking elsewhere, it turns, and it stops
    me.gx = -0.9; me.gy = 0.3; snd('grind', { dur: 0.9, gain: 0.3, rate: 1.1 });
    clock.run(0.5, (k) => { me.calm = 1 - k; me.look = k; }, { delay: 0.05 }); clock.run(0.8, (k) => { me.open = k; }, { delay: 0.25, by: ui.ease.inout });
    clock.run(0.62, (k) => { me.gx = -0.9 * (1 - k); me.gy = 0.3 * (1 - k); }, { delay: 1.1, by: (k) => k ** 1.7 }).then(() => { if (!el.isConnected) return; me.gx = me.gy = 0; snd('thud', { dur: 0.05, gain: 0.7 }); ui.buzz(24); }); clock.run(0.3, (k) => { me.look = 1 - k; }, { delay: 2.6 });
  }
  if (key === 'lost') { me.gx = 1.15; me.gy = 0.25; snd('grind', { dur: 1.6, gain: 0.16, rate: 0.8 }); clock.run(2, (k) => { me.look = Math.sin(k * 3.14) ** 0.7 * 0.62; me.open = 0.46 * Math.sin(k * 3.14) ** 0.5; me.gx = 1.15 - k * 2.3; me.calm = 1 - Math.sin(k * 3.14); }, { delay: 0.1 }); } // it goes by, half open. It was not for you
  if (key === 'refused') clock.run(0.4, (k) => p.set(1, 0.95 - k * 0.55));
  if (key === 'spent') clock.run(0.5, (k) => { me.calm = 1 - k; });
  await Promise.race([clock.wait(key === 'won' ? 2.95 : 2.3), out]);
  const his = key === 'won' && sign && el.isConnected ? await taught(ui, me, w, sign, held) : null;
  await last(w); return his;
}

// It has seen him. What it was looking through writes itself in the hole, and this is all there is to know about it: a name, and what it does. Then it is for him to say whether he wants it.
async function taught(ui, me, said, id, held) {
  const { clock, texts } = ui, { el, p, say, vw } = me, t = texts.SPELLS[id], T = texts.UI, tight = ui.vh < 700, WRITES = said ? 1.5 : 0.7; if (!t) return null;
  me.sign ||= new Sign(id, p.w * 0.22); clock.run(0.25, (k) => { me.look = Math.min(me.look, 1 - k); me.calm = Math.min(me.calm, 1 - k); said?.set(1 - k); }); await clock.wait(0.3); if (!el.isConnected) return null; say.textContent = '';
  const name = new Word(t.name, { face: 'big', size: tight ? 34 : 43, width: vw - 40, seed: t.name.length, worn: 0.35 }), does = new Word(t.effect, { face: 'small', size: tight ? 25 : 28, width: Math.min(vw - 52, 380), seed: 5 });
  for (const w of [name, does]) { w.el.style.display = 'block'; w.sheet.canvas.style.margin = '0 auto'; say.append(w.el); } does.el.style.marginTop = tight ? '4px' : '10px'; say.setAttribute('role', 'status'); say.setAttribute('aria-label', `${t.name}. ${t.effect}`);
  for (const s of me.sign.strokes) ui.audio?.stuff?.('nail', { dur: Math.max(0.07, (s.end - s.at) * WRITES), delay: s.at * WRITES, gain: 0.34, rate: 0.9 + 0.2 * hash(Math.round(s.at * 97), 3, 1) }); ui.buzz(me.sign.strokes.flatMap((s, i, l) => [9, Math.max(0, Math.round(((l[i + 1]?.at ?? s.at) - s.at) * WRITES * 1000) - 9)]));
  clock.run(WRITES, (k) => { me.known = k; }); clock.run(0.55, (k) => name.set(k), { delay: WRITES * 0.62 }); clock.run(0.7, (k) => does.set(k), { delay: WRITES * 0.62 + 0.4 });
  await clock.wait(WRITES * 0.62 + 0.8); if (!el.isConnected) return null;

  const foot = document.createElement('div'), old = el.refit; let answer, asking = false; const done = new Promise((r) => { answer = r; }); el.onclose = () => answer(null);
  const takes = async () => {
    if (!held) { answer(true); return; } if (asking) return; asking = true; const one = await swaps(ui, el, { t: { kind: 'spell', id }, list: held, title: held.length > 1 ? texts.VOID.full : texts.fill(T.swap, { name: texts.SPELLS[held[0].id].name }), first: held.length > 1 ? null : held[0] }); asking = false; if (one) answer(held.indexOf(one));
  };
  const lays = () => { const wide = Math.min(176, ((ui.flat ? ui.vw * 0.54 - ui.safe.r : ui.vw) - 42) / 2); foot.className = 'ways3'; foot.style.cssText = ui.flat ? `left:46%;right:${ui.safe.r + 10}px` : ''; foot.replaceChildren(plate(ui, T.takes, takes, { how: 'take', main: true, wide }), plate(ui, T.leave, () => answer(false), { how: 'leave', wide })); };
  foot.addEventListener('pointerdown', (e) => e.stopPropagation());          // the page under them listens for a touch as well, and would take hold of the finger
  lays(); el.append(foot); el.refit = () => { old?.(); lays(); }; el.keys = { ok: takes, no: () => answer(false) }; foot.style.opacity = 0; clock.run(0.3, (k) => { foot.style.opacity = k; });
  const his = await done; el.onclose = null; el.refit = old; foot.style.pointerEvents = 'none'; if (typeof his === 'number') ui.audio?.stuff?.('nail', { dur: 0.35, gain: 0.4, rate: 0.7 }); if (el.isConnected) clock.run(0.25, (k) => { foot.style.opacity = 1 - k; }); return his;
}
