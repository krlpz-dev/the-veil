import { plate } from './closer.js';
import { image } from './press.js';
import { Say } from './say.js';
import { Scene } from './scene.js';

// Somebody one comes across, or something. A painting that lives, one sentence that says what is there, and two plates. What he has chosen happens before his eyes, one sentence says how it ended, and it goes out by itself.
//
//   await ui.meet({ art, line, ways: [{ how, text }], ends: { how: line }, chosen })          how, or null: he could not stay. chosen(how): as soon as he has touched it
//   await ui.meet({ art, talk: [{ id, says, answers: [{ id, text, to }] }] })         somebody who speaks. to: what he says then, 'end': nothing more. Gives back the last answer, or 'heard'
//     art        which painting (scene.js), what happens in it: ACTS
//   el.state     for whoever drives it: plate(how), plates()
const COMES = 1.6, GOES = 0.5, TELLS = 0.8, ASKS = 0.45, STAYS = 2.6, SPEAKS = 0.052, LETTERS = [0.55, 1.5];      // seconds: out of the dark, back into it; until the words, until the plates after them; how long the last sentence stays; for each letter he says; how long a sentence takes to be there
const LINE = 21, TIP = 0.045, TALL = 0.98, BROAD = 0.52;                     // css px; where the end of his fingers is on the picture of his arm, how tall that is, in heights of the screen; a screen narrower than this for its height shows it smaller
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), ease = (t) => t * t * (3 - 2 * t), mix = (a, b, k) => a + (b - a) * k, make = (cls) => { const e = document.createElement('div'); e.className = cls; return e; };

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

// ---- what happens ---------------------------------------------------------------------------------------------------------
// comes: before anybody has chosen anything. Then one for each thing one can choose: it calls tells() when the last sentence may come. o: { ui, scene, clock, over(), tells(), sound(...) }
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
};

export async function meet(ui, page) {
  const { clock, audio } = ui, el = ui.open('meet', 'black'), scene = new Scene(ui, page.art), foot = make('foot3'), acts = ACTS[page.art] || {}; let over = false, answer, given = null, said = null, ways = null, t = 0, acc = 1, ends = null, last = false; const done = new Promise((ok) => { answer = ok; });
  const o = { ui, scene, clock, audio, over: () => over, sound: (name, q) => audio?.stuff?.(name, q), tells: () => ends?.() };
  el.quiet = () => true; el.onclose = () => { over = true; scene.leaves(); answer(given); }; const [ok] = await Promise.all([scene.load(), ui.fonts, ui.letters]); if (over) return done; if (ok) await acts.comes?.(o); if (over) return done; el.append(scene.canvas, foot); const fit = () => scene.fit(); fit();


  // ---- what is said, and what can be answered
  const long = (text) => clamp(text.length * 0.016, ...LETTERS);
  async function says(text, late = 0) {
    const old = said; if (old) { said = null; await clock.run(0.22, (k) => old.fade(k)); old.el.remove(); } if (over || !text) return; const s = (said = new Say(text, 'line3')); s.el.style.fontSize = `${ui.vh < 600 ? LINE - 2 : LINE}px`; foot.prepend(s.el); scene.hushed = true; await clock.run(long(text), (k) => s.set(k), { delay: late });
  }
  const room = (list) => { ways = make('pick3'); ways.style.height = `${list * 58 + (list - 1) * 10}px`; foot.append(ways); };                                       // what can be pressed has its place before it is there, and after
  function offers(list, fn) {
    const W = ui.vw, side = list.length === 2 && list.every((q) => q.text.length < 13), each = side ? Math.min(190, (W - 42) / 2) : Math.min(360, W - 40), box = ways; let used = false; box.replaceChildren(); box.className = side ? 'pick3' : 'pick3 high'; box.style.pointerEvents = '';
    for (const q of list) { const size = Math.min(side && each < 160 ? 25 : 28, Math.floor((each - 36) / Math.max(q.text.length * 0.44, 1))), b = plate(ui, q.text, () => { if (used || over) return; used = true; fn(q); }, { how: q.how || q.id, main: false, size, wide: each }); box.append(b); } box.style.opacity = 0; clock.run(0.35, (k) => { box.style.opacity = k; });
  }
  async function clears() { ways.style.pointerEvents = 'none'; await clock.run(0.2, (k) => { ways.style.opacity = 1 - k; }); ways.replaceChildren(); }

  // ---- one thing, and two ways to answer it
  async function chooses(q) {
    given = q.how; page.chosen?.(q.how); ui.buzz(8); const line = page.ends?.[q.how]; let told = null; ends = () => { ends = null; told = says(line); }; const old = said; said = null; if (old) clock.run(0.25, (k) => old.fade(k)).then(() => old.el.remove()); await clears(); if (over) return;
    await acts[q.how]?.(o); if (over) return; ends?.(); await told; if (over) return; last = true; await clock.wait(STAYS); leave();
  }
  // ---- somebody who speaks
  async function speaks(id) {
    const at = page.talk.find((q) => q.id === id); if (!at || over) return leave(); scene.says(at.says.length * SPEAKS); ui.sound('whisper', { gain: 0.10, rate: 0.7 + Math.random() * 0.2 }); await says(at.says); if (over) return;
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
  clock.wait(TELLS).then(async () => { if (over) return; if (page.talk) speaks(page.talk[0].id); else { await says(page.line); if (over) return; await clock.wait(ASKS - 0.3); if (!over) offers(page.ways, chooses); } });

  async function leave() {
    if (over) return; over = true; el.style.pointerEvents = 'none'; const from = scene.come; clock.run(GOES * 0.6, (k) => { foot.style.opacity = 1 - k; }); await clock.run(GOES, (k) => { scene.come = from * (1 - ease(k)) * 0.96; for (const h of scene.held) if (h) h.light = 1 - k; }); ui.close(el);
  }
  return done;
}
