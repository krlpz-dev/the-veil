import { plate } from './closer.js';
import { grid, image } from './press.js';
import { Say } from './say.js';
import { Scene } from './scene.js';
import { Word, breaks } from './word.js';

// Somebody one comes across, or something. A painting that lives, one sentence that says what is there, and two plates. What he has chosen happens before his eyes, one sentence says how it ended, and it goes out by itself.
//
//   await ui.meet({ art, line, ways: [{ how, text }], ends: { how: line }, chosen, writes })   how, or null: he could not stay. chosen(how): as soon as he has touched it. writes: what somebody writes who cannot speak
//   await ui.meet({ art, line, talk: [{ id, says, answers: [{ id, text, to }] }], from, hears })   somebody who speaks. to: what he says then, 'end': nothing more. from: where he begins, the first by default. hears(id): he says this now. Gives back the last answer, or 'heard'. line: only for those who cannot see the painting
//     art        which painting (scene.js), what happens in it: ACTS
//   el.state     for whoever drives it: plate(how), plates()
const COMES = 1.6, GOES = 0.5, TELLS = 0.8, ASKS = 0.45, STAYS = 2.6, SPEAKS = 0.052, LETTERS = [0.55, 1.5];      // seconds: out of the dark, back into it; until the words, until the plates after them; how long the last sentence stays; for each letter he says; how long a sentence takes to be there
const LINE = 21, TIP = 0.045, TALL = 0.98, BROAD = 0.52;                     // css px; where the end of his fingers is on the picture of his arm, how tall that is, in heights of the screen; a screen narrower than this for its height shows it smaller
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), ease = (t) => t * t * (3 - 2 * t), mix = (a, b, k) => a + (b - a) * k, make = (cls) => { const e = document.createElement('div'); e.className = cls; return e; };

// The letters on the plates: as large as the longest of them allows, the same on all of them, and a plate grows a little before they shrink. each, most: how wide a plate is, and may be. [css px of a letter, css px of a plate]
const LARGE = 28, EM = 21, RIM = 34;
function letters(list, each, most = each) {
  const dots = Math.max(...list.map((q) => breaks(q.text, 1e4, 'small').wide)); let k = Math.max(1, Math.round((LARGE / EM) * grid.dpr)); while (k > 1 && (dots * k) / grid.dpr + RIM > most) k--;
  return [(k * EM) / grid.dpr, Math.max(each, Math.min(most, Math.ceil((dots * k) / grid.dpr + RIM)))];
}

// ---- his own hand ---------------------------------------------------------------------------------------------------------
// It comes from under the screen. goes(x, y, k): the end of its fingers on its way to that point of the painting.
async function reaches(o, turn = 0.16) {
  const { ui, scene } = o, arm = await image(`${ui.base}ui/held_hand.webp`); if (!arm) return null; const s = Math.min(1, ui.vw / Math.max(ui.vh, 1) / BROAD), L = TALL * s, h = scene.holds(0, arm, { x: 0, y: 1.6, tall: L, turn, side: 1 });
  const goes = (x, y, k, sink = 0) => { const p = scene.at(x, y, 0.66), X = (p.x - ui.vw / 2) / ui.vh, Y = p.y / ui.vh, a = (0.5 - TIP) * L, from = 1.02 - Y; h.turn = turn + 0.10 * (1 - k); h.x = X - Math.sin(h.turn) * a - 0.05 * (1 - k); h.y = Y + Math.cos(h.turn) * a + from * (1 - k) + sink; }; goes(0.5, 0.5, 0); return { h, goes };
}
// What lies there and can be taken: it stays where it was painted until his hand has it.
async function lies(o) {
  const { ui, scene } = o, t = scene.d.thing, img = await image(`${ui.base}ui/held_${t.name}.webp`); if (!img) return null; const [x, y] = t.at, h = scene.holds(1, img, { tall: 0, light: 1 }), high = img.height / 2 / 1024;
  const stays = () => { const p = scene.at(x, y, 0.66); h.x = (p.x - ui.vw / 2) / ui.vh; h.y = p.y / ui.vh; h.tall = (high * scene.tall * scene.zoom) / ui.vh; }; return { h, stays, x, y, with: null };
}

// One letter after the other, with a nail in the dirt. y: where, in heights of the screen.
async function writes(o, text, y) {
  const { ui, clock } = o, wide = ui.vw - 48, k = Math.max(1, Math.min(Math.round((38 / EM) * grid.dpr), Math.floor((wide * grid.dpr) / (breaks(text, 1e4, 'small').wide + 6)))), w = new Word(text, { face: 'small', size: (k * EM) / grid.dpr, width: ui.vw, seed: 11, tone: 216, worn: 0.7 }), n = text.length, all = breaks(text, 1e4, 'small').wide; w.set(1, 1);
  const s = w.el.style; Object.assign(s, { position: 'absolute', left: '50%', top: `${(y * 100).toFixed(1)}%`, transform: 'translate(-50%,-50%) rotate(-1.4deg)', clipPath: 'inset(0 100% 0 0)' }); o.el.append(w.el);
  for (let i = 1; i <= n; i++) { if (text[i - 1] !== ' ') { o.sound('nail', { dur: 0.10 + Math.random() * 0.06, gain: 0.30, rate: 0.55 + Math.random() * 0.25 }); if (i % 2) ui.buzz(5); } const to = i === n ? 0 : 100 * (1 - (breaks(text.slice(0, i), 1e4, 'small').wide + 3) / (all + 6)); s.clipPath = `inset(0 ${to.toFixed(2)}% 0 0)`; await clock.wait(text[i - 1] === ' ' ? 0.12 : 0.07 + Math.random() * 0.06); if (o.over()) return; }
  await clock.wait(0.35);
}

// ---- what happens ---------------------------------------------------------------------------------------------------------
// comes: before anybody has chosen anything. Then one for each thing one can choose: it calls tells() when the last sentence may come. o: { ui, scene, clock, over(), tells(), sound(...) }
// Of those who speak: says(o, id): what happens before he says this, he waits for it.  leaves(o, id): one has left him, and this was the last thing he said.  tone: how high his voice is.  o.each(dt): every picture
const claws = (o, k = 1) => { const { scene, clock } = o, dur = 0.55 + Math.random() * 0.6; o.sound('claws', { dur, gain: 0.42 * k, rate: 0.85 + Math.random() * 0.25 }); for (const at of [0.10, 0.34 + Math.random() * 0.12]) if (at < dur) clock.wait(at).then(() => { if (!o.over()) scene.jolts(0.30 * k); }); };
export const ACTS = {
  // A hand that offers a ring. It closes, on his or on what it had.
  mud: {
    async comes(o) { o.ring = await lies(o); o.each = () => { const r = o.ring; if (r && !r.with) r.stays(); }; },
    async yes(o) {
      const { ui, scene, clock, ring } = o, arm = await reaches(o); if (o.over()) return; const X = 0.572, Y = 0.300; o.sound('cloth', { dur: 0.6, gain: 0.35, rate: 0.7 });
      const at = (k, x = 0, y = 0) => arm?.goes(X + x, Y + y, k); await clock.run(1.05, (k) => { at(ease(k)); }); if (o.over()) return; ui.buzz(8); await clock.run(0.22, () => at(1)); if (o.over()) return;
      // It has him.
      ui.buzz([34, 60, 20]); o.sound('earth', { dur: 0.5, gain: 0.5, rate: 1.3 }); o.sound('knock', { dur: 0.16, gain: 0.5, rate: 0.55 }); await clock.run(0.24, (k) => { scene.turns = ease(k); at(1, 0, 0.012 * ease(k)); }); if (o.over()) return; o.tells();
      if (ring) { ring.with = arm; ring.h.tall = 0; } scene.falls?.(1);
      await clock.run(1.55, (k) => { const q = Math.sin(k * 60) * 0.0016 * (1 - k * 0.5), pull = 0.012 - 0.014 * Math.sin(Math.min(1, k * 1.6) * Math.PI); at(1, q, pull); scene.come = mix(1, 0.62, Math.sin(k * Math.PI)); }); if (o.over()) return;
      ui.buzz(10); await clock.run(0.55, (k) => { scene.turns = 1 - ease(k); at(1); }); if (o.over()) return;
      o.sound('cloth', { dur: 0.6, gain: 0.3, rate: 0.6 }); await clock.run(0.95, (k) => { at(1 - k * k); }); if (arm) arm.h.tall = 0;
    },
    async no(o) { const { scene, clock, ui } = o; o.tells(); o.sound('earth', { dur: 0.6, gain: 0.35, rate: 1.1 }); await clock.run(0.75, (k) => { scene.turns = ease(k); }); if (o.over()) return; if (o.ring) o.ring.h.tall = 0; ui.buzz(12); },
  },
  // A man who gives away his dagger. The last thing one sees of it is the blade; when there is light again he has gone.
  gift: {
    async yes(o) {
      const { ui, scene, clock } = o, H = [...scene.d.lamp.slice(0, 2)]; o.sound('cloth', { dur: 0.5, gain: 0.4, rate: 0.8 }); ui.buzz(12); await clock.run(1.15, (k) => { const e = ease(k); scene.heart = [mix(H[0], 0.46, e), mix(H[1], 0.485, e)]; scene.come = mix(1, 0.10, ease(clamp(k * 1.15))); }); if (o.over()) return; o.audio?.play?.('clang', { gain: 0.10, rate: 1.35 });
      await clock.run(0.4, (k) => { scene.come = 0.10 * (1 - k); }); if (o.over()) return; const there = await scene.becomes('gone'); if (o.over() || !there) return; scene.heart = null; for (let i = 0; i < 4; i++) clock.wait(0.5 + i * 0.75).then(() => { if (!o.over()) ui.sound('step_grass', { gain: 0.16 * (1 - i * 0.2), rate: 0.7 }); });
      clock.run(0.9, () => {}).then(() => o.tells()); await clock.run(1.7, (k) => { scene.come = ease(k); });
    },
    async no(o) { const { scene, clock } = o; o.tells(); o.sound('cloth', { dur: 0.5, gain: 0.25, rate: 0.7 }); await clock.run(0.9, (k) => { scene.lids = ease(k); scene.bows = ease(k); }); },
  },
  // An old man who counts on his fingers. When he hopes, he does not count any more.
  count: {
    tone: 0.62,
    async says(o, id) { const { scene, clock } = o; if (id !== 'r99epi1') return; scene.moves(2, 0); for (const n of [0, 1]) scene.moves(n, 0.4); await clock.run(1.2, (k) => { scene.lids = 0.85 * ease(k); scene.bows = 0.8 * ease(k); }); },
  },
  // A woman with her back against a door, and somebody behind it. He scratches, until he listens.
  door: {
    tone: 1.28,
    comes(o) { let next = 1.5; o.quiet = o.from === 'porte6'; o.each = (dt) => { if (o.quiet || o.over() || (next -= dt) > 0) return; next = 3.8 + Math.random() * 3.4; claws(o); }; },
    async says(o, id) { const { clock, ui } = o; if (id === 'porte3') { claws(o, 1.5); ui.buzz(14); await clock.wait(1.0); } if (id === 'porte6' && !o.quiet) { claws(o, 1.2); await clock.wait(0.9); o.quiet = true; await clock.wait(1.5); } },
    leaves(o, id) { if (id !== 'porte6') return; o.sound('knock', { dur: 0.2, gain: 0.9, rate: 0.5 }); o.scene.jolts(1.5); o.ui.buzz([30, 40, 16]); },
  },
  // A man who has bound his own eyes, with a candle in his hands. It goes out before he asks about it.
  blind: {
    tone: 0.8,
    comes(o) { if (o.from === 'aveugle6') o.scene.fire = 0; },
    async says(o, id) {
      const { scene, clock, ui } = o; if (id !== 'aveugle6' || scene.fire <= 0) return; await clock.wait(0.5); if (o.over()) return; o.sound('gale', { dur: 1.6, gain: 0.10, rate: 1.4 });
      await clock.run(1.5, (k) => { scene.fire = Math.max(0.12, (1 - 0.72 * k) * (0.80 + 0.20 * Math.sin(k * 31)) - 0.25 * Math.max(0, Math.sin(k * 13 + 1)) * k); }); if (o.over()) return; ui.sound('light_out', { gain: 0.22, rate: 1.3 }); await clock.run(0.22, (k) => { scene.fire = 0.12 * (1 - k); }); scene.fire = 0; await clock.wait(1.3);
    },
  },
  // A guard who died on his feet. Without his spear he is a heap of iron. When he has heard the word he holds his head up, and that is all he will ever do.
  guard: {
    async yes(o) {
      const { ui, scene, clock } = o, arm = await reaches(o, 0.10), X = 0.362, Y = 0.565; if (o.over()) return; o.sound('cloth', { dur: 0.6, gain: 0.3, rate: 0.8 });
      await clock.run(1.05, (k) => arm?.goes(X, Y, ease(k))); if (o.over()) return; ui.buzz(10); o.sound('knock', { dur: 0.14, gain: 0.3, rate: 1.3 }); await clock.run(0.3, () => arm?.goes(X, Y, 1)); if (o.over()) return;
      scene.moves(2, 1); o.sound('crack', { dur: 0.3, gain: 0.35, rate: 0.8 }); await clock.run(0.55, (k) => { arm?.goes(X + 0.016 * ease(k), Y + 0.004 * k, 1); scene.bows = ease(k); }); if (o.over()) return;
      ui.buzz([26, 40, 60]); scene.jolts(1.2); await clock.run(0.26, (k) => { scene.come = 1 - ease(k); if (arm) arm.h.light = 1 - k; }); if (o.over()) return; if (arm) arm.h.tall = 0;
      o.audio?.play?.('clang', { gain: 0.24, rate: 0.62 }); o.audio?.play?.('body_fall', { gain: 0.7, rate: 0.85 }); o.sound('earth', { dur: 0.7, gain: 0.5, rate: 0.9 }); for (const [at, rate] of [[0.22, 1.1], [0.46, 0.8]]) clock.wait(at).then(() => { if (!o.over()) o.sound('tin', { dur: 0.3, gain: 0.22, rate }); });
      const there = await scene.becomes('fallen'); if (o.over() || !there) return; await clock.wait(0.75); if (o.over()) return; clock.wait(0.7).then(() => o.tells()); await clock.run(1.5, (k) => { scene.come = ease(k); });
    },
    async no(o) {
      const { ui, scene, clock } = o; ui.sound('whisper', { gain: 0.15, rate: 0.85 }); scene.moves(0, 0); await clock.wait(1.0); if (o.over()) return; o.sound('gale', { dur: 2.2, gain: 0.12, rate: 0.9 }); o.sound('tin', { dur: 0.3, gain: 0.10, rate: 0.7 }); ui.buzz(8);
      await clock.run(1.4, (k) => { scene.bows = -0.95 * ease(k); }); if (!o.over()) o.tells();
    },
  },
  // A noble under his veil, who holds his cloak open. It closes on whoever has come near, or he looks at him.
  noble: {
    async yes(o) { const { ui, scene, clock } = o; o.sound('cloth', { dur: 1.8, gain: 0.5, rate: 0.55 }); ui.buzz(8); await clock.run(1.9, (k) => { scene.cover = ease(k); }); if (o.over()) return; ui.buzz(6); await clock.wait(0.5); if (!o.over()) o.tells(); },
    async no(o) { const { scene, clock } = o; await clock.run(3.4, (k) => { scene.nears = ease(k); }); if (!o.over()) o.tells(); },
  },
  // A scholar who keeps a flame in his burnt hands. It goes from his fingers to others, or he has to look for wood.
  flame: {
    async yes(o) {
      const { ui, scene, clock } = o, arm = await reaches(o, 0.06), [x, y] = scene.d.dies, X = x + 0.004, Y = y + 0.030; if (o.over()) return; const has = (dy, k) => { scene.flies = [X - x, Y + 0.003 + dy - y, k]; scene.heart = [mix(x, X, k), mix(y, Y + 0.003 + dy, k) - 0.036]; };
      o.sound('cloth', { dur: 0.6, gain: 0.28, rate: 0.8 }); await clock.run(1.15, (k) => arm?.goes(X, Y, ease(k))); if (o.over()) return; ui.buzz(8); await clock.run(0.45, () => arm?.goes(X, Y, 1)); if (o.over()) return;
      ui.sound('light_in', { gain: 0.22, rate: 1.1 }); await clock.run(0.7, (k) => { arm?.goes(X, Y, 1); has(0, ease(k)); }); if (o.over()) return; ui.buzz([8, 60, 8]); o.tells(); await clock.run(1.5, (k) => { const down = 0.105 * ease(k); arm?.goes(X, Y + down, 1); has(down, 1); scene.lids = 0.7 * ease(k); });
      o.each = () => { arm?.goes(X, Y + 0.105, 1); has(0.105, 1); };
    },
    async no(o) {
      const { ui, scene, clock } = o; o.sound('gale', { dur: 0.7, gain: 0.16, rate: 1.7 }); await clock.run(0.55, (k) => { scene.fire = Math.max(0.16, 1 - 0.8 * k + 0.12 * Math.sin(k * 26)); }); if (o.over()) return; ui.sound('light_out', { gain: 0.24, rate: 1.2 }); await clock.run(0.16, (k) => { scene.fire = 0.16 * (1 - k); }); scene.fire = 0; ui.buzz(8);
      await clock.wait(1.1); if (o.over()) return; o.tells(); await clock.run(1.3, (k) => { scene.bows = 0.9 * ease(k); scene.lids = 0.9 * ease(k); });
    },
  },
  // A young man whose mouth is sewn. One cuts the thread and hears why it was there, or he answers in his own way.
  sewn: {
    async yes(o) {
      const { ui, scene, clock } = o; o.sound('cloth', { dur: 0.5, gain: 0.25, rate: 0.9 }); await clock.run(1.3, (k) => { scene.nears = 0.92 * ease(k); }); if (o.over()) return;
      for (const [wait, rate] of [[0.35, 1.5], [0.55, 1.7], [0.42, 1.4]]) { await clock.wait(wait); if (o.over()) return; o.sound('snap', { dur: 0.10, gain: 0.34, rate }); o.sound('nail', { dur: 0.12, gain: 0.25, rate: 1.4 }); ui.buzz(10); scene.jolts(0.35); }
      await clock.wait(0.35); if (o.over()) return; await clock.run(0.12, (k) => { scene.come = 1 - k; }); const there = await scene.becomes('scream'); if (o.over() || !there) return; scene.nears = 0.92;
      o.audio?.play?.('flayed_alert', { gain: 0.95, rate: 1.22 }); o.audio?.play?.('flayed_death', { gain: 0.35, rate: 1.4 }); ui.buzz([90, 30, 60, 30, 40]); await clock.run(0.10, (k) => { scene.come = k; }); for (let i = 0; i < 7; i++) clock.wait(i * 0.13).then(() => { if (!o.over()) scene.jolts(1.3 * (1 - i * 0.12)); });
      await clock.run(1.5, (k) => { scene.nears = 0.92 - 0.30 * ease(k); }); if (o.over()) return; o.tells(); await clock.wait(0.7); if (o.over()) return; o.audio?.play?.('abom_roar', { gain: 0.20, rate: 0.62 }); ui.buzz([20, 50, 20]);
    },
    async no(o) {
      const { scene, clock } = o; await clock.run(0.5, (k) => { scene.lids = 0.6 * ease(k); scene.bows = 0.8 * ease(k); }); if (o.over()) return; await clock.run(0.9, (k) => { scene.come = mix(1, 0.24, ease(k)); }); if (o.over()) return; if (o.page.writes) await writes(o, o.page.writes, 0.665); if (o.over()) return; o.tells();
    },
  },
  // A man who rocks an empty coat. He stops when somebody has said it, and when he says it himself.
  coat: { tone: 0.7, says(o, id) { o.scene.moves(0, id === 'manteau2' || id === 'manteau4' ? 0 : 1); } },
};

export async function meet(ui, page) {
  const { clock, audio } = ui, el = ui.open('meet', 'black'), scene = new Scene(ui, page.art), foot = make('foot3'), acts = ACTS[page.art] || {}; let over = false, answer, given = null, said = null, ways = null, t = 0, acc = 1, ends = null, last = false; const done = new Promise((ok) => { answer = ok; });
  const o = { ui, el, page, scene, clock, audio, from: page.from, over: () => over, sound: (name, q) => audio?.stuff?.(name, q), tells: () => ends?.(), quiet: false }; let now = null;
  el.quiet = () => true; el.onclose = () => { over = true; scene.leaves(); answer(given); }; const [ok] = await Promise.all([scene.load(), ui.fonts, ui.letters]); if (over) return done; if (ok) await acts.comes?.(o); if (over) return done; el.append(scene.canvas, foot); const fit = () => scene.fit(); fit();


  // ---- what is said, and what can be answered
  const long = (text) => clamp(text.length * 0.016, ...LETTERS);
  async function says(text, late = 0) {
    const old = said; if (old) { said = null; await clock.run(0.22, (k) => old.fade(k)); old.el.remove(); } if (over || !text) return; const s = (said = new Say(text, 'line3')); s.el.style.fontSize = `${ui.vh < 600 ? LINE - 2 : LINE}px`; foot.prepend(s.el); scene.hushed = true; await clock.run(long(text), (k) => s.set(k), { delay: late });
  }
  const room = (list) => { ways = make('pick3'); ways.style.height = `${list * 58 + (list - 1) * 10}px`; foot.append(ways); };                                       // what can be pressed has its place before it is there, and after
  function offers(list, fn) {
    const W = ui.vw, side = !page.talk && list.length === 2 && list.every((q) => q.text.length < 13), [size, each] = side ? letters(list, Math.min(190, (W - 42) / 2)) : letters(list, Math.min(360, W - 40), W - 36), box = ways; let used = false; box.replaceChildren(); box.className = side ? 'pick3' : 'pick3 high'; box.style.pointerEvents = '';
    for (const q of list) { const b = plate(ui, q.text, () => { if (used || over) return; used = true; fn(q); }, { how: q.how || q.id, main: false, size, wide: each }); box.append(b); } box.style.opacity = 0; clock.run(0.35, (k) => { box.style.opacity = k; });
  }
  async function clears() { ways.style.pointerEvents = 'none'; await clock.run(0.2, (k) => { ways.style.opacity = 1 - k; }); ways.replaceChildren(); }

  // ---- one thing, and two ways to answer it
  async function chooses(q) {
    given = q.how; page.chosen?.(q.how); ui.buzz(8); const line = page.ends?.[q.how]; let told = null; ends = () => { ends = null; told = says(line); }; const old = said; said = null; if (old) clock.run(0.25, (k) => old.fade(k)).then(() => old.el.remove()); await clears(); if (over) return; ways.style.height = '8px';            // nothing else will be pressed: the last sentence stands lower, and leaves him to be seen
    await acts[q.how]?.(o); if (over) return; ends?.(); await told; if (over) return; last = true; await clock.wait(STAYS); leave();
  }
  // ---- somebody who speaks
  async function speaks(id) {
    const at = page.talk.find((q) => q.id === id); if (!at || over) return leave(); if (acts.says) { if (said) await says(''); if (over) return; await acts.says(o, id); if (over) return; } now = id; page.hears?.(id);
    scene.says(at.says.length * SPEAKS); ui.sound('whisper', { gain: 0.10, rate: (acts.tone || 0.8) * (0.94 + Math.random() * 0.12) }); await says(at.says); if (over) return;
    if (!at.answers.length) { given = 'heard'; last = true; await clock.wait(STAYS + at.says.length * 0.02); leave(); return; }
    offers(at.answers, async (q) => { given = q.id; ui.buzz(6); await clears(); if (over) return; if (q.to === 'end') leave(); else speaks(q.to); });
  }

  room(page.talk ? Math.max(1, ...page.talk.map((q) => q.answers.length)) : page.ways.length > 2 || page.ways.some((q) => q.text.length > 12) ? page.ways.length : 1);
  clock.add((dt) => {
    if (!el.isConnected) return false; t += dt; acc += dt; if (!over && !given && t < COMES + 0.1) scene.come = ease(clamp(t / COMES)); scene.hush += ((scene.hushed ? 1 : 0) - scene.hush) * Math.min(1, dt * 3); if (ui.who?.together && ui.who.sealed) leave();
    if (acc > 0.022) { o.each?.(acc); scene.draw(acc); acc = 0; }
  });
  audio?.stuff?.('cloth', { dur: 0.6, gain: 0.25, rate: 0.6 }); el.refit = fit; el.addEventListener('pointerup', () => { if (last) leave(); }); el.keys = { ok: () => { if (last) leave(); } };
  el.state = { scene, leave, plates: () => [...el.querySelectorAll('.pick3 .plate3')].map((b) => b.dataset.how), plate: (how) => { const b = [...el.querySelectorAll('.pick3 .plate3')].find((q) => !how || q.dataset.how === how), r = b?.getBoundingClientRect(); return r ? [r.x + r.width / 2, r.y + r.height / 2] : null; } };
  clock.wait(TELLS).then(async () => { if (over) return; if (page.talk) { if (!ok && page.line) { await says(page.line); await clock.wait(STAYS); if (over) return; } speaks(page.from || page.talk[0].id); } else { await says(page.line); if (over) return; await clock.wait(ASKS - 0.3); if (!over) offers(page.ways, chooses); } });

  async function leave() {
    if (over) return; over = true; el.style.pointerEvents = 'none'; acts.leaves?.(o, now); const from = scene.come; clock.run(GOES * 0.6, (k) => { foot.style.opacity = 1 - k; }); await clock.run(GOES, (k) => { scene.come = from * (1 - ease(k)) * 0.96; for (const h of scene.held) if (h) h.light = 1 - k; }); ui.close(el);
  }
  return done;
}
