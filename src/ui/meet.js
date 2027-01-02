import { long as worth } from './cut.js';
import { plate, seat } from './closer.js';
import { grid, image } from './press.js';
import { cost } from './purse.js';
import { Say } from './say.js';
import { SIDE, Scene, engraved } from './scene.js';
import { Word, breaks } from './word.js';

// Somebody one comes across, or something. A painting that lives, one sentence that says what is there, and two plates. What he has chosen happens before his eyes, one sentence says how it ended, and it goes out by itself.
//
//   await ui.meet({ art, line, ways: [{ how, text, cost, short }], ends: { how: line }, chosen, writes })   how, or null: he could not stay. chosen(how): as soon as he has touched it; it can give back how it turns out, when that is not his to choose. writes: what somebody writes who cannot speak
//     shows: which of his small things he can give away here: the answer is 'shows'. In a talk it is on what is said then
//     next: { how: { line, ways, ends } }   that answer is not the end: this is said then, and something else is asked. No sentence at the end: it goes out at once
//   await ui.meet({ art, line, talk: [{ id, says, answers: [{ id, text, to }] }], from, hears })   somebody who speaks. to: what he says then, 'end': nothing more. from: where he begins, the first by default. last: the last thing of what he tells, for the painting. hears(id): he says this now. Gives back the last answer, or 'heard'. line: only for those who cannot see the painting
//     art        which painting (scene.js), what happens in it: ACTS
//   several of them look at it (src/net/show.js): by, whose answers these are, as it is written beside them; picked(how, given), to tell the others. On their phones turn(): a promise of what he answers next, { how, given }, or null, and drives(state)
//   el.state     for whoever drives it: plate(how), plates()
const COMES = 1.6, GOES = 0.5, TELLS = 0.8, ASKS = 0.45, STAYS = 2.6, PICKED = 0.75, LETTERS = [0.55, 1.5];      // seconds: out of the dark, back into it; until the words, until the plates after them; how long the last sentence stays; how long one sees what somebody else has answered; how long a sentence takes to be there
const ASIDE = 1.34;                                                          // on a phone that lies on its side: how much taller than the screen the painting is. What happens in it happens above that
const LINE = 24, TIPS = [160, 43], TALL = 0.98, BROAD = 0.52;                // css px; where the end of his fingers is on the picture of his arm (dots of it: ARM), how tall that is, in heights of the screen; a screen narrower than this for its height shows it smaller
const ARM = [320, 960], TWIG = [[139, 122], [151, -66]];                      // how large that picture is; a twig between two of his fingers: where they have it, where it ends
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), ease = (t) => t * t * (3 - 2 * t), mix = (a, b, k) => a + (b - a) * k, make = (cls) => { const e = document.createElement('div'); e.className = cls; return e; };

// The letters on the plates: as large as the longest of them allows, the same on all of them, and a plate grows a little before they shrink. each, most: how wide a plate is, and may be. [css px of a letter, css px of a plate]
const LARGE = 28, EM = 21, RIM = 34;
function letters(list, each, most = each) {
  const dots = Math.max(...list.map((q) => breaks(q.text, 1e4, 'small').wide)); let k = Math.max(1, Math.round((LARGE / EM) * grid.dpr)); while (k > 1 && (dots * k) / grid.dpr + RIM > most) k--;
  return [(k * EM) / grid.dpr, Math.max(each, Math.min(most, Math.ceil((dots * k) / grid.dpr + RIM)))];
}

// ---- his own hand ---------------------------------------------------------------------------------------------------------
// It comes from under the screen. goes(x, y, k): the end of its fingers on its way to that point of the painting. end: what of it has to get there, in dots of its picture.  to(x, y): the same for a point of the screen, in heights of it, from its middle and its top
// on([x, y]): where a point of its picture is now, like that.
const inside = ([x, y]) => [(x / ARM[0] - 0.5) * (ARM[0] / ARM[1]), y / ARM[1] - 0.5], carries = (h, p) => { const [x, y] = inside(p), c = Math.cos(h.turn), s = Math.sin(h.turn); return [(c * x - s * y) * h.tall, (s * x + c * y) * h.tall]; };
async function reaches(o, turn = 0.16, end = TIPS) {
  const { ui, scene } = o, arm = await image(`${ui.base}ui/held_hand.webp`); if (!arm) return null; const s = Math.min(1, scene.vw / scene.vh / BROAD), L = TALL * s, h = scene.holds(0, arm, { x: 0, y: 1.6, tall: L, turn, side: 1 });
  const to = (X, Y, k = 1, sink = 0) => { h.turn = turn + 0.10 * (1 - k); const [x, y] = carries(h, end); h.x = X - x - 0.05 * (1 - k); h.y = Y - y + (1.02 - Y) * (1 - k) + sink; };
  const goes = (x, y, k, sink = 0) => { const p = scene.at(x, y, 0.66); to((p.x - scene.mid) / scene.vh, p.y / scene.vh, k, sink); }, on = (p) => { const [x, y] = carries(h, p); return [h.x + x, h.y + y]; }; goes(0.5, 0.5, 0); return { h, goes, to, on };
}
// What lies there and can be taken: it stays where it was painted until his hand has it. on: which of the things that swing it lies on.
async function lies(o, on = -1, near = 0.66) {
  const { ui, scene } = o, t = scene.d.thing, img = await image(`${ui.base}ui/held_${t.name}.webp`); if (!img) return null; const [x, y] = t.at, h = scene.holds(1, img, { tall: 0, light: 1 }), high = img.height / 2 / 1024;
  const stays = () => { const p = scene.at(...scene.after(on, x, y), near); h.turn = scene.a[on]?.a || 0; h.x = (p.x - scene.mid) / scene.vh; h.y = p.y / scene.vh; h.tall = (high * scene.tall * scene.zoom) / scene.vh; }; return { h, stays, x, y, with: null };
}

// One letter after the other, with a nail in the dirt. y: where, in heights of the screen.
async function writes(o, text, y) {
  const { ui, scene, clock } = o, wide = scene.vw - (ui.flat ? 20 : 48), k = Math.max(1, Math.min(Math.round((38 / EM) * grid.dpr), Math.floor((wide * grid.dpr) / (breaks(text, 1e4, 'small').wide + 6)))), w = new Word(text, { face: 'small', size: (k * EM) / grid.dpr, width: ui.vw, seed: 11, tone: 216, worn: 0.7 }), n = text.length, all = breaks(text, 1e4, 'small').wide; w.set(1, 1);
  const s = w.el.style; Object.assign(s, { position: 'absolute', left: `${scene.mid.toFixed(1)}px`, top: `${(y * scene.vh).toFixed(1)}px`, transform: 'translate(-50%,-50%) rotate(-1.4deg)', clipPath: 'inset(0 100% 0 0)' }); o.el.append(w.el);
  for (let i = 1; i <= n; i++) { if (text[i - 1] !== ' ') { o.sound('nail', { dur: 0.10 + Math.random() * 0.06, gain: 0.30, rate: 0.55 + Math.random() * 0.25 }); if (i % 2) ui.buzz(5); } const to = i === n ? 0 : 100 * (1 - (breaks(text.slice(0, i), 1e4, 'small').wide + 3) / (all + 6)); s.clipPath = `inset(0 ${to.toFixed(2)}% 0 0)`; await clock.wait(text[i - 1] === ' ' ? 0.12 : 0.07 + Math.random() * 0.06); if (o.over()) return; }
  await clock.wait(0.35);
}

// ---- what he gives --------------------------------------------------------------------------------------------------------
// His open hand comes up a little from under the screen, and stays down there, near to him. What he gives lies on it, as large as it is beside a hand. Then both are gone: it has been taken.
// PALM: the picture of that hand, in dots of the painting it was cut out of (tools/ui_scenes.py), where its hollow is, and how many of them are a centimetre.
const PALM = { size: [580, 1388], at: [364, 478], cm: 42 }, OPEN = 0.80, LOW = 0.18;      // how tall that picture is, and how far its hollow is above the lower edge, in parts of what one sees
// How long each thing is, in centimetres, how far it is turned on his hand, how bright it is there. FRAME: how high the paper of an engraving is, for the longest side of what is on it.
const GIVEN = { portrait: [7, 0.12, 0.98], lettre_ouverte: [12.5, 0.1, 0.8], invitation: [11, 0.1, 0.8], doll: [11.5, 0.1, 0.85], horse: [9.5, 0.15, 1.45], glove: [13, -0.35, 1.35], spectacles: [11, 0.05, 2.6], letter: [10, 0.12, 0.95], de: [2.8, 0.2, 1.35], osselet: [3.4, 0, 1.1], dent_or: [2.8, 0.9, 1.15], herbs: [14, -0.3, 1.8], flask: [10.5, 0.35, 1.25], purse: [9, 0.1, 1.6] }, FRAME = 360 / 262;
const RISES = 0.95, RESTS = 1.35, FADES = 0.75;                              // seconds
export async function gives(o, id, sound = 'cloth') {
  const { ui, scene, clock } = o, [palm, img] = await Promise.all([image(`${ui.base}ui/held_palm.webp`), image(`${ui.base}ui/large/${id}.webp`)]); if (o.over() || !palm || !img) return; const [cm, turn, light] = GIVEN[id] || [8, 0.1, 1.6];
  const seen = Math.min(1, ui.vh / scene.vh), dot = (OPEN * seen * Math.min(1, scene.vw / scene.vh / BROAD)) / PALM.size[1], [w, h] = PALM.size, [x, y] = PALM.at, hand = scene.holds(1, palm, { tall: h * dot, light: 0.74, casts: 1.4 }), thing = scene.holds(0, engraved(img), { tall: cm * PALM.cm * dot * FRAME, turn, light, casts: 1.15 }), was = scene.hushed; let t = 0, up = 0;
  const lies = (dt = 0) => { t += dt; const Y = seen * (1 - LOW) + (y * dot + seen * LOW) * (1 - up) + 0.0022 * Math.sin(t * 1.7), X = 0.0014 * Math.sin(t * 1.1); thing.x = X; thing.y = Y; hand.x = X + (w / 2 - x) * dot; hand.y = Y + (h / 2 - y) * dot; thing.shines = 0.72 + 0.28 * Math.sin(t * 2.6); thing.gleam = ((t * 0.62) % 1.5) - 0.2; };
  const each = o.each; o.each = (dt) => { each?.(dt); lies(dt); }; lies(); scene.hushed = false; o.sound('cloth', { dur: 0.6, gain: 0.28, rate: 0.8 }); await clock.run(RISES, (k) => { up = 1 - (1 - k) ** 3; }); if (o.over()) return; ui.buzz(8); if (sound !== 'cloth') o.sound(sound, { dur: 0.7, gain: 0.5 });
  await clock.wait(RESTS); if (o.over()) return; ui.buzz(6); o.sound('cloth', { dur: 0.4, gain: 0.22, rate: 1.1 }); await clock.run(FADES, (k) => { hand.there = thing.there = 1 - ease(k); }); if (o.over()) return; hand.tall = thing.tall = 0; o.each = each; scene.hushed = was;
}

// ---- what is thrown on the ground -----------------------------------------------------------------------------------------
// How it is turned: [x, y, z, w]. The ground is seen from above, a little: UP is where up is for whoever looks at it.
const PITCH = 0.62, UP = [0, Math.cos(PITCH), Math.sin(PITCH)], by = ([x, y, z], a) => { const s = Math.sin(a / 2), l = Math.hypot(x, y, z) || 1; return [(x / l) * s, (y / l) * s, (z / l) * s, Math.cos(a / 2)]; };
const then = ([a, b, c, d], [x, y, z, w]) => [d * x + a * w + b * z - c * y, d * y - a * z + b * w + c * x, d * z + a * y - b * x + c * w, d * w - a * x - b * y - c * z], cross = ([a, b, c], [x, y, z]) => [b * z - c * y, c * x - a * z, a * y - b * x];
const between = (p, q, k) => { const s = p.reduce((v, x, i) => v + x * q[i], 0) < 0 ? -1 : 1, r = p.map((x, i) => x * (1 - k) + q[i] * k * s), l = Math.hypot(...r) || 1; return r.map((v) => v / l); }, FLAT = by([1, 0, 0], PITCH - Math.PI / 2), size = (y) => 0.7 + (y - 0.5) * 1.9;      // flat on the ground; what is nearer is larger
// A small bone goes from one place to the other, over and over itself, and jumps. side: which of its four sides is up in the end.  k 0..1
function rolls(m, from, to, k, { side = 0, yaw = 0, turns = 3, jumps = 3, high = 0.05, large = 0.031 }) {
  const e = 1 - (1 - k) ** 2.4, x = mix(from[0], to[0], e), y = mix(from[1], to[1], e), way = [to[0] - from[0], 0, 0].map((v, i) => v + (from[1] - to[1]) * [0, Math.sin(PITCH), -Math.cos(PITCH)][i]), last = then(then(FLAT, by([0, 0, 1], yaw)), by([1, 0, 0], (side * Math.PI) / 2));
  Object.assign(m, { x, y, size: large * size(y), high: high * (1 - k) ** 1.6 * Math.abs(Math.cos(Math.PI * jumps * e)), q: then(by(cross(UP, way), turns * 2 * Math.PI * (1 - e)), last) }); return m;
}
// A coin comes on its edge, and falls over.
function coins(m, from, to, k, large = 0.019) {
  const e = 1 - (1 - k) ** 1.7, x = mix(from[0], to[0], e), y = mix(from[1], to[1], e), way = [to[0] - from[0], (from[1] - to[1]) * Math.sin(PITCH), (to[1] - from[1]) * Math.cos(PITCH)], n = cross(UP, way), l = Math.hypot(...n) || 1, z = n.map((v) => v / l), stands = by(cross([0, 0, 1], z), Math.acos(clamp(z[2], -1, 1))), f = clamp((k - 0.55) / 0.45), s = large * size(y);
  Object.assign(m, { x, y, size: s, high: s * 0.9 * (1 - ease(f)), q: then(by(UP, 5 * (1 - e) + Math.sin(f * 24) * 0.25 * (1 - f)), between(stands, FLAT, f * f)) }); return m;
}

// ---- what happens ---------------------------------------------------------------------------------------------------------
// comes: before anybody has chosen anything. Then one for each thing one can choose: it calls tells() when the last sentence may come. o: { ui, scene, clock, over(), tells(), sound(...) }
// o.how: how it turned out.
// Of those who speak: says(o, id): what happens before he says this, he waits for it.  got(o): he has been given what he knows, and has not said anything yet.  leaves(o, id): one has left him, and this was the last thing he said.  tone: how high his voice is.  o.each(dt): every picture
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
  // Black water, and nobody. He puts his hand in it, and hers comes to it from the other side. Then he leaves his there, or he takes it back (src/game/lake.js).
  lac: {
    async yes(o) {
      const { ui, scene, clock } = o, arm = await reaches(o, 0.12), [X, Y] = scene.d.pool.by; if (o.over()) return; const h = arm?.h, mid = () => { const p = scene.at(X, Y, 0.2); return { x: (p.x - scene.mid) / scene.vh, y: p.y / scene.vh }; };
      // deep: how far his fingers are under, in heights of the screen
      const goes = (k, deep = 0) => { if (!arm) return; const p = mid(); arm.goes(X, Y + 0.02, k, deep); h.line = k > 0.6 ? p.y + 0.012 : null; h.side = -1; const s = h.tall / TALL; h.round = [p.x - h.x, (0.016 + 0.05 * clamp(-deep / 0.07)) * s]; h.wet = 0; };
      o.sound('cloth', { dur: 0.6, gain: 0.3, rate: 0.7 }); await clock.run(1.05, (k) => goes(ease(k), 0.01)); if (o.over()) return;
      ui.buzz([10, 30, 16]); scene.falls(1); o.sound('cloth', { dur: 0.5, gain: 0.4, rate: 0.5 }); await clock.run(0.8, (k) => { goes(1, mix(0.01, -0.07, ease(k))); if (h) h.light = 1 - 0.3 * k; }); if (o.over()) return;
      scene.heart = scene.d.pool.by; ui.sound('whisper', { gain: 0.16, rate: 0.8 }); await clock.run(1.0, (k) => { goes(1, -0.07); scene.come = 1 - ease(k); if (h) h.light = 0.7 * (1 - k); }); if (o.over()) return; if (h) h.tall = 0;
      const there = await scene.becomes('calm'); if (o.over() || !there) return; scene.heart = scene.d.pool.by; ui.buzz(8); scene.falls(1); clock.wait(0.7).then(() => o.tells()); await clock.run(1.7, (k) => { scene.come = ease(k); scene.glow = 1 + 0.35 * ease(k); });
    },
    async no(o) { const { scene, clock } = o; scene.falls(0.4); await clock.run(0.5, (k) => { scene.come = 1 - 0.7 * ease(k); }); },
    async stays(o) { const { ui, scene, clock } = o; ui.buzz([8, 60, 8]); scene.falls(0.7); await clock.run(0.7, (k) => { scene.glow = 1.35 + 0.4 * ease(k); }); },
    async pulls(o) { const { ui, scene, clock } = o; ui.buzz(12); scene.falls(1); o.sound('cloth', { dur: 0.5, gain: 0.4, rate: 0.6 }); o.tells(); await clock.run(1.6, (k) => { scene.come = 1 - 0.85 * ease(k); }); },
  },
  // A ring with an eye in its stone. His hand goes over it, and it is dark.
  eyering: {
    async yes(o) {
      const { ui, scene, clock } = o, arm = await reaches(o), [X, Y] = [0.5, 0.47]; if (o.over()) return; o.sound('cloth', { dur: 0.6, gain: 0.3, rate: 0.8 }); await clock.run(1.15, (k) => arm?.goes(X, Y, ease(k))); if (o.over()) return;
      ui.buzz([12, 60, 30]); o.sound('knock', { dur: 0.12, gain: 0.3, rate: 1.5 }); scene.jolts(0.5); o.tells(); await clock.run(1.3, (k) => { arm?.goes(X, Y, 1); scene.come = 1 - 0.85 * ease(k); }); if (arm) arm.h.tall = 0;
    },
    async no(o) { const { scene, clock } = o; o.tells(); await clock.run(1.4, (k) => { scene.come = 1 - 0.5 * ease(k); }); },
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
  // A woman behind a broken window. Her candle goes down whenever she has said something. When it is low she sees somebody else: she gives him what was his and puts it out, or she lights another one.
  pane: {
    tone: 1.2,
    async comes(o) { if (o.from === 'fenetre6') await o.scene.becomes('pane_low'); },
    async says(o, id) {
      const { scene, clock, ui } = o, burns = { fenetre2: 0.9, fenetre3: 0.8, fenetre4: 0.8, fenetre5: 0.7 }[id], is = scene.id, from = scene.fire;
      if (burns) { await clock.run(0.9, (k) => { scene.fire = mix(from, Math.min(from, burns), ease(k)) - 0.10 * Math.sin(k * Math.PI) * (0.6 + 0.4 * Math.sin(k * 23)); }); return; }
      const dark = async (s = 0.7) => { await clock.run(s, (k) => { scene.come = 1 - ease(k); }); }, comes = async (s) => { await clock.run(s, (k) => { scene.come = ease(k); }); };
      if (id === 'fenetre6' && is !== 'pane_low') {
        o.sound('gale', { dur: 1.4, gain: 0.07, rate: 1.5 }); await clock.run(1.3, (k) => { scene.fire = mix(from, 0.2, ease(k)) + 0.14 * Math.sin(k * 29) * (1 - k); }); if (o.over()) return; await dark(0.5); if (o.over()) return; await scene.becomes('pane_low'); if (o.over()) return; scene.fire = 0.9; await comes(1.2); return;
      }
      if (id === 'fenetre_oui') { o.sound('cloth', { dur: 0.7, gain: 0.35, rate: 0.7 }); await dark(); if (o.over()) return; await scene.becomes('pane_gives'); if (o.over()) return; scene.fire = 0.9; ui.buzz(10); await comes(1.1); return; }
      if (id === 'fenetre_non' && is !== 'pane') {
        await clock.run(0.35, (k) => { scene.fire = from * (1 - k); }); if (o.over()) return; ui.sound('light_out', { gain: 0.18, rate: 1.3 }); await dark(0.6); if (o.over()) return; await scene.becomes('pane'); if (o.over()) return; scene.fire = 0; await clock.wait(0.5); if (o.over()) return;
        o.sound('nail', { dur: 0.12, gain: 0.3, rate: 1.6 }); ui.buzz(6); await clock.run(1.3, (k) => { scene.come = Math.min(1, k * 1.6); scene.fire = ease(k); });
      }
    },
    leaves(o, id) { if (id !== 'fenetre_oui') return; o.scene.fire = 0; o.ui.sound('light_out', { gain: 0.25, rate: 1.2 }); },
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
  // A guard who leans on a wall with his head back, and tells what he has seen. After that he looks at the ground. When somebody is expected he is on duty again.
  weary: {
    tone: 0.64,
    comes(o) { if (o.from === o.page.last) { o.scene.lids = 0.8; o.scene.bows = 0.8; } },
    async says(o, id) { const { scene, clock } = o; if (id !== o.page.last || scene.lids > 0) return; o.sound('sigh', { dur: 1.3, gain: 0.30, rate: 0.72 }); await clock.run(1.5, (k) => { scene.lids = 0.8 * ease(k); scene.bows = 0.8 * ease(k); }); },
    async got(o) { const { ui, scene, clock } = o, [a, b] = [scene.lids, scene.bows]; o.sound('plate', { dur: 0.7, gain: 0.34, rate: 0.9 }); ui.buzz(8); await clock.run(0.9, (k) => { scene.lids = a * (1 - ease(k)); scene.bows = mix(b, -0.35, ease(k)); }); },
  },
  // A knight on a heap of those he has beaten. He says nothing at first, and hardly anything afterwards. He never looks at whoever is there.
  gabriel: {
    tone: 0.6,
    comes(o) { let next = 0.4; o.each = (dt) => { if (o.over() || (next -= dt) > 0) return; next = 5 + Math.random() * 3; o.sound('gale', { dur: 3.4, gain: 0.09, rate: 0.7 }); }; },
    async says(o, id) { if (id !== 'gabriel2') return; const { scene, clock } = o; o.sound('plate', { dur: 0.7, gain: 0.26, rate: 0.8 }); await clock.run(1.1, (k) => { scene.bows = 0.4 * ease(k); }); },
  },
  // One who sits against his wall and talks with his eyes shut, to nobody. He opens them to read.
  slump: {
    tone: 0.58,
    comes(o) { let next = 0.9; o.murmurs = () => { o.song = o.sound('murmur', { dur: 4.5, gain: 0.16 }); }; o.each = (dt) => { if (o.quiet || o.over() || (next -= dt) > 0) return; next = 6 + Math.random() * 4; o.murmurs(); }; },
    async got(o) {
      const { ui, scene, clock } = o; o.quiet = true; o.song?.stop?.(0.15); await clock.wait(0.7); if (o.over()) return; await clock.run(0.7, (k) => { scene.come = 1 - ease(k); }); if (o.over()) return; const there = await scene.becomes('slump_read'); if (o.over() || !there) return;
      o.sound('cloth', { dur: 0.7, gain: 0.32, rate: 1.1 }); ui.buzz(6); await clock.run(1.4, (k) => { scene.come = ease(k); });
    },
    leaves(o) { o.song?.stop?.(0.4); },
  },
  // A guard who died on his feet. Without his spear he is a heap of iron. When he has heard the word he holds his head up, and that is all he will ever do.
  guard: {
    async yes(o) {
      const { ui, scene, clock } = o, arm = await reaches(o, 0.10), X = 0.362, Y = 0.565; if (o.over()) return; o.sound('cloth', { dur: 0.6, gain: 0.3, rate: 0.8 });
      await clock.run(1.05, (k) => arm?.goes(X, Y, ease(k))); if (o.over()) return; ui.buzz(10); o.sound('knock', { dur: 0.14, gain: 0.3, rate: 1.3 }); await clock.run(0.3, () => arm?.goes(X, Y, 1)); if (o.over()) return;
      scene.moves(2, 1); o.sound('crack', { dur: 0.3, gain: 0.35, rate: 0.8 }); await clock.run(0.55, (k) => { arm?.goes(X + 0.016 * ease(k), Y + 0.004 * k, 1); scene.bows = ease(k); }); if (o.over()) return;
      ui.buzz([26, 40, 60]); scene.jolts(1.2); await clock.run(0.26, (k) => { scene.come = 1 - ease(k); if (arm) arm.h.light = 1 - k; }); if (o.over()) return; if (arm) arm.h.tall = 0;
      o.sound('drop', { dur: 0.8, gain: 0.3, rate: 0.62 }); o.audio?.play?.('body_fall', { gain: 0.7, rate: 0.85 }); o.sound('earth', { dur: 0.7, gain: 0.5, rate: 0.9 }); for (const [at, rate] of [[0.22, 1.1], [0.46, 0.8]]) clock.wait(at).then(() => { if (!o.over()) o.sound('tin', { dur: 0.3, gain: 0.22, rate }); });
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
  // A body under a cloth, among candles. One of them has just gone out: he lights it with a twig. Or he lifts the cloth.
  wake: {
    async yes(o) {
      const { ui, scene, clock } = o, arm = await reaches(o, -0.05, TWIG[1]), [x, y] = scene.d.wick; if (o.over()) return; const X = x + 0.004, Y = y - 0.004, has = (k = 1) => { if (arm) scene.twig = { a: arm.on(TWIG[0]), b: arm.on(TWIG[1]), k }; };
      o.sound('cloth', { dur: 0.6, gain: 0.28, rate: 0.8 }); await clock.run(1.35, (k) => { arm?.goes(X, Y, ease(k)); has(); }); if (o.over()) return; await clock.run(0.5, () => { arm?.goes(X, Y, 1); has(); }); if (o.over()) return;
      ui.sound('light_in', { gain: 0.24, rate: 1.15 }); ui.buzz([8, 50, 14]); await clock.run(0.7, (k) => { arm?.goes(X, Y, 1); has(); scene.wick = ease(k) * (1 + 0.25 * Math.sin(k * Math.PI)); }); if (o.over()) return; o.tells();
      await clock.run(1.1, (k) => { arm?.goes(X, Y, 1 - ease(k)); has(); }); scene.twig = null; if (arm) arm.h.tall = 0;
    },
    async no(o) {
      const { ui, scene, clock } = o, arm = await reaches(o, -0.14), at = [0.615, 0.60]; if (o.over()) return; let p = [0.05, at[1]]; const hangs = (open) => { scene.sheet = [p[0], p[1] + 0.012, open]; };
      o.sound('cloth', { dur: 0.5, gain: 0.25, rate: 0.8 }); await clock.run(1.05, (k) => arm?.goes(...at, ease(k))); if (o.over()) return; ui.buzz(10); await clock.run(0.22, () => arm?.goes(...at, 1)); if (arm) p = arm.on(TIPS); const from = p;
      o.sound('cloth', { dur: 1.2, gain: 0.5, rate: 0.62 }); const L = arm?.h.tall; await clock.run(0.95, (k) => { const e = ease(k); p = [mix(from[0], 0.02, e), mix(from[1], 0.035, e)]; if (arm) { arm.h.tall = L * (1 + 0.14 * e); arm.to(...p); } hangs(mix(2.6, 0.02, Math.min(1, k * 1.25) ** 0.7)); scene.come = 1 - clamp((k - 0.7) / 0.3); }); if (o.over()) return;
      const wick = scene.wick, there = await scene.becomes('bare'); if (o.over() || !there) return; scene.wick = wick; await clock.wait(0.18); if (o.over()) return; ui.buzz(8); o.sound('cloth', { dur: 0.7, gain: 0.38, rate: 0.9 });
      await clock.run(0.75, (k) => { const e = k * k; p = [mix(0.02, 0.10, e), mix(0.035, 1.12, e)]; arm?.to(...p); hangs(mix(0.02, 0.5, e)); scene.come = clamp(k * 4); }); scene.sheet = null; if (arm) arm.h.tall = 0; if (o.over()) return; await clock.wait(0.5); if (!o.over()) o.tells();
    },
  },
  // A dead woman, and a bird in her hands that is alive. It goes as soon as they open. Something of it stays behind, if he has opened them.
  bird: {
    async comes(o) { const { ui, scene } = o; [o.bird, o.feather] = await Promise.all(['bird', 'feather'].map((n) => image(`${ui.base}ui/held_${n}.webp`))); if (o.bird) o.flies = scene.holds(1, o.bird, { tall: 0, of: 6, casts: 0.4 }); },
    // from its place in her hands, that way: [x, y] of the painting, and how large it is there
    async off(o, way, dur, beats) {
      const { ui, scene, clock, flies } = o, [x0, y0] = [0.500, 0.4745]; o.sound('wings', { dur: 0.7, gain: 0.55, rate: 1.5 }); ui.buzz([8, 24, 8, 24, 8]); let was_ = -1;
      await clock.run(dur, (k) => {
        scene.turns = clamp(k * dur * 9); if (!flies) return; const e = k ** 1.5, [x1, y1, large] = way, p = scene.at(mix(x0, x1, e), mix(y0, y1, k ** 0.9) - 0.05 * Math.sin(k * Math.PI), 0.8), beat = k * dur * beats, n = Math.floor(beat * 6) % 6; flies.of = x1 > x0 ? -6 : 6;
        Object.assign(flies, { n, x: (p.x - scene.mid) / scene.vh, y: p.y / scene.vh + 0.010 * Math.cos(beat * 2 * Math.PI), tall: 0.135 * mix(1, large, k ** 1.8) * scene.zoom, turn: (x1 > x0 ? -1 : 1) * 0.42 * (1 - k * 0.5), light: large < 1 ? mix(0.8, 0.4, k) : 0.8 }); const b = Math.floor(beat); if (b !== was_) { was_ = b; o.sound('wings', { dur: 0.10, gain: 0.30 * (large < 1 ? 1 - k * 0.8 : 1), rate: 1.7 }); }
      }); if (flies) flies.tall = 0;
    },
    async yes(o) {
      const { ui, scene, clock } = o, arm = await reaches(o, 0.05), X = 0.475, Y = 0.553; if (o.over()) return; o.sound('cloth', { dur: 0.6, gain: 0.26, rate: 0.8 });
      await clock.run(1.3, (k) => { scene.nears = 0.62 * ease(k); arm?.goes(X, Y, ease(k)); }); if (o.over()) return; ui.buzz(8); scene.looks(1, 0.42); await clock.run(0.42, () => arm?.goes(X, Y, 1)); if (o.over()) return; scene.looks(-1, 0.6); await clock.run(0.5, () => arm?.goes(X, Y, 1)); if (o.over()) return;
      let k_ = 1; o.each = () => arm?.goes(X, Y + 0.012, k_); await ACTS.bird.off(o, [-0.12, 0.10, 4.6], 0.95, 8.5); if (o.over()) return; o.tells(); await clock.run(1.0, (k) => { k_ = 1 - ease(k); }); o.each = null; if (arm) arm.h.tall = 0; if (o.over() || !o.feather) return;
      const f = scene.holds(1, o.feather, { tall: 0, casts: 0.5 }), end = scene.at(0.49, 0.512, 0.8); await clock.run(2.6, (k) => { const s = Math.sin(k * 11) * (1 - k * 0.85), x = 0.36 + 0.13 * k, p = scene.at(x + 0.10 * s, mix(-0.10, 0.512, k), 0.8); Object.assign(f, { x: (mix(p.x, end.x, k ** 6) - scene.mid) / scene.vh, y: p.y / scene.vh, tall: 0.125, turn: 1.0 + 0.75 * Math.cos(k * 11) * (1 - k * 0.8) + 0.4 * k }); });
      const stays = () => { const p = scene.at(0.49, 0.512, 0.8); f.x = (p.x - scene.mid) / scene.vh; f.y = p.y / scene.vh; }; o.each = stays;
    },
    async no(o) {
      const { scene, clock } = o; scene.looks(-1, 0.7); await clock.wait(0.75); if (o.over()) return; scene.looks(1, 0.6); await clock.wait(0.55); if (o.over()) return; await ACTS.bird.off(o, [0.80, -0.02, 0.42], 1.35, 7.5); if (!o.over()) o.tells();
    },
  },
  // Two dead men and a game. One of the small bones has not stopped turning yet. He throws his own, or he does not sit down, and there was a third one.
  bones: {
    comes(o) {
      const { scene } = o, m = { kind: 3, x: 0.4845, y: 0.4515, size: 0.0085, q: FLAT }; scene.things[8] = m; let t = 0, a = 0; const ends = 4.4;
      o.spins = (dt) => { if (t > ends) return; t += dt; const k = clamp(t / ends); a += dt * 26 * (1 - k) ** 0.8; m.q = then(by(UP, a), then(FLAT, by([1, 0, 0], 0.55 * (1 - k) + 0.10 * Math.sin(a * 2) * k * (1 - k) * 4))); m.high = 0.002 * (1 - k); if (t > ends) o.sound('knock', { dur: 0.05, gain: 0.12, rate: 2.6 }); }; o.each = o.spins;
    },
    async yes(o) {
      const { ui, scene, clock } = o, arm = await reaches(o, 0.02); if (o.over()) return; const won = o.how !== 'lost', X = 0.50, Y = 0.72, five = [[0.335, 0.580, 0, 0.5, 0], [0.452, 0.640, 2, 2.1, 0.05], [0.585, 0.565, 1, 1.2, 0.02], [0.675, 0.625, 3, 2.7, 0.09], [0.520, 0.590, 0, 0.9, 0.12]];
      const knocks = (n, k = 1) => { for (let i = 0; i < n; i++) clock.wait(0.10 + i * 0.09 + Math.random() * 0.05).then(() => { if (!o.over()) o.sound('knock', { dur: 0.05, gain: 0.26 * k * (1 - i / (n + 3)), rate: 2.0 + Math.random() * 0.9 }); }); };
      o.sound('knock', { dur: 0.06, gain: 0.16, rate: 2.4 }); await clock.run(0.85, (k) => arm?.goes(X, Y + 0.05, ease(k))); if (o.over()) return; await clock.run(0.30, (k) => arm?.goes(X, mix(Y + 0.05, Y + 0.085, ease(k)), 1)); if (o.over()) return;
      ui.buzz(12); knocks(9); const all = five.map(() => ({ kind: 1 })); all.forEach((m, i) => { scene.things[i] = m; }); await clock.run(1.15, (k) => {
        arm?.goes(X, k < 0.12 ? mix(Y + 0.085, Y - 0.015, k / 0.12) : Y - 0.015, k < 0.3 ? 1 : 1 - ease((k - 0.3) / 0.7)); all.forEach((m, i) => { const [x, y, side, yaw, late] = five[i]; rolls(m, [0.47 + i * 0.016, 0.70], [x, y], clamp((k - 0.06 - late) / (0.94 - late)), { side: won ? side : 0, yaw, turns: 2 + (i % 3), high: 0.055 }); });
      }); if (arm) arm.h.tall = 0; if (o.over()) return;
      // Four of them lie there. The last one turns on its corner, and nothing is sure.
      const m = all[4], [x, y, side, yaw] = five[4], last = then(then(FLAT, by([0, 0, 1], yaw)), by([1, 0, 0], ((won ? side + 2 : 0) * Math.PI) / 2)), S = 0.031 * size(y); let a = 0, tick = 0; ui.buzz(6);
      await clock.run(1.75, (k) => { a += 0.75 * (1 - k) ** 0.7; const low = ease(clamp((k - 0.62) / 0.38)), up = then(by(UP, a), then(FLAT, by([0, 1, 0], 1.2))); Object.assign(m, { x: x + 0.010 * Math.sin(k * 5), y: y + 0.004 * Math.cos(k * 6), size: S, high: S * 0.42 * (1 - low), q: between(up, then(by(UP, a * 0.2 * (1 - low)), last), low) }); if (k * 14 > tick) { tick++; o.sound('knock', { dur: 0.03, gain: 0.10 + 0.10 * k, rate: 3.0 - k * 1.1 }); } }); if (o.over()) return;
      ui.buzz(10); o.sound('knock', { dur: 0.06, gain: 0.32, rate: 1.7 }); await clock.wait(0.75); if (o.over()) return;
      if (won) {
        o.tells(); const from = [[0.36, 0.500], [0.61, 0.505], [0.39, 0.505]], to = [[0.405, 0.680], [0.560, 0.690], [0.500, 0.715]]; const list = from.map(() => ({ kind: 2 })); list.forEach((c, i) => { scene.things[5 + i] = c; clock.wait(0.15 + i * 0.32).then(() => { if (!o.over()) o.sound('coin', { dur: 0.4, gain: 0.34, rate: 0.9 + i * 0.12 }); }); }); ui.buzz([8, 90, 8, 90, 8]);
        await clock.run(2.1, (k) => list.forEach((c, i) => { const f = clamp((k * 2.1 - i * 0.32) / 1.4); if (f > 0) coins(c, from[i], to[i], f); else c.size = 0; })); return;
      }
      o.sound('crack', { dur: 0.35, gain: 0.4, rate: 0.75 }); await clock.run(0.14, (k) => { scene.come = 1 - k; }); const keep = scene.things, there = await scene.becomes('stare'); if (o.over() || !there) return; scene.things = keep; await clock.wait(0.12); if (o.over()) return;
      o.audio?.play?.('bone_idle', { gain: 0.6, rate: 0.7 }); ui.buzz([40, 60, 24]); scene.jolts(0.8); await clock.run(0.22, (k) => { scene.come = ease(k); }); if (o.over()) return; await clock.run(1.6, (k) => { scene.nears = 0.30 * ease(k); }); if (!o.over()) o.tells();
    },
    // With one of his own.
    async shows(o) { await gives(o, o.page.shows); if (!o.over()) await ACTS.bones.yes(o); },
    async no(o) {
      const { ui, scene, clock } = o, who = await image(`${ui.base}ui/held_third.webp`); if (o.over()) return; for (const [at, g] of [[0, 0.16], [0.62, 0.26], [1.2, 0.36]]) clock.wait(at).then(() => { if (!o.over()) ui.sound('step_stone', { gain: g, rate: 0.62 }); });
      // His shadow comes up on the wall, between them. Then it is no shadow any more.
      const h = who && scene.holds(1, who, { light: 0, tall: 0, casts: 0 }), stands = (k, tall, x = 0.375) => { if (!h) return; const p = scene.at(x, 0.075, 0.1); h.tall = tall; h.x = (p.x - scene.mid) / scene.vh; h.y = mix(0.52, p.y / scene.vh, k) + tall / 2; h.sway = 0.004; }; scene.behind = 1;
      await clock.run(1.7, (k) => { stands(ease(k), 0.62); scene.fire = 1 - 0.35 * k + 0.10 * Math.sin(k * 30) * k; }); if (o.over()) return; await clock.run(0.35, () => stands(1, 0.62)); if (o.over()) return;
      o.audio?.play?.('flayed_attack', { gain: 0.9, rate: 0.8 }); ui.buzz([60, 30, 90]); await clock.run(0.30, (k) => { const e = k * k; scene.behind = 1 - clamp(k * 5); stands(1 + 1.4 * e, mix(0.62, 5.2, e), mix(0.375, 0.56, e)); scene.fire = 0.65 * (1 - k); }); if (o.over()) return; ui.sound('light_out', { gain: 0.3, rate: 0.9 }); scene.fire = 0; scene.come = 0; if (h) h.tall = 0;
      await clock.wait(0.35); if (!o.over()) o.tells();
    },
  },
  // An old man whom the roots of a tree have grown round. They close a little more, over and over. He is cut loose, and they were all that held him; or he is given something to drink.
  roots: {
    comes(o) { const { scene } = o, { beat } = scene.d.swings[0]; let was_ = 1; o.each = () => { const k = (scene.t / beat) % 1; if (k < was_ && !o.free) { o.sound('crack', { dur: 0.8, gain: 0.10, rate: 0.42 }); scene.jolts(0.10); } was_ = k; }; },
    async yes(o) {
      const { ui, scene, clock } = o, arm = await reaches(o, 0.20), X = 0.590, Y = 0.318; if (o.over()) return; o.sound('cloth', { dur: 0.6, gain: 0.3, rate: 0.8 }); await clock.run(1.05, (k) => arm?.goes(X, Y, ease(k))); if (o.over()) return; ui.buzz(10); o.free = true; scene.moves(0, 0); await clock.run(0.35, () => arm?.goes(X, Y, 1)); if (o.over()) return;
      // He has it in one hand, and the blade in the other.
      let gives = 0; const holds = () => arm?.goes(X - 0.030 * gives, Y + 0.040 * gives, 1); for (const [gave, rate] of [[0.12, 0.95], [0.34, 0.86], [1, 0.74]]) {
        o.audio?.play?.('swing_light', { gain: 0.35, rate }); await clock.run(0.13, holds); if (o.over()) return; o.sound('knock', { dur: 0.12, gain: 0.75, rate: rate * 0.9 }); o.sound('crack', { dur: 0.35, gain: 0.5, rate: rate * 0.8 }); ui.buzz(gave < 1 ? 22 : [30, 30, 50]); scene.jolts(1); scene.moves(2, gave); const from = gives; await clock.run(0.42, (k) => { gives = mix(from, gave, 1 - (1 - k) ** 3); holds(); }); if (o.over()) return;
      }
      o.sound('earth', { dur: 0.5, gain: 0.35, rate: 1.1 }); clock.run(0.9, (k) => arm?.goes(X - 0.030, Y + 0.040, 1 - k * k)).then(() => { if (arm) arm.h.tall = 0; });
      // He breathes as he has not for a long time. It is the last time.
      await clock.run(1.3, (k) => { scene.bows = -0.8 * Math.sin(k * Math.PI * 0.5); scene.breathes = 1 + 1.2 * Math.sin(k * Math.PI); }); if (o.over()) return; ui.sound('whisper', { gain: 0.15, rate: 0.72 }); await clock.wait(0.9); if (o.over()) return;
      await clock.run(1.5, (k) => { scene.lids = ease(k); scene.bows = mix(-0.8, 1.6, ease(k)); scene.breathes = 1 - ease(k); if (k > 0.45) scene.come = 1 - ease((k - 0.45) / 0.55); }); if (o.over()) return;
      const there = await scene.becomes('freed'); if (o.over() || !there) return; scene.lids = 0; scene.heart = [0.40, 0.475]; await clock.wait(0.35); if (o.over()) return; clock.wait(0.7).then(() => o.tells()); await clock.run(1.7, (k) => { scene.come = ease(k); scene.nears = 0.22 * ease(k); });
    },
    async no(o) {
      const { ui, scene, clock } = o; o.free = true; await gives(o, 'flask'); if (o.over()) return; await clock.run(0.7, (k) => { scene.bows = -0.9 * ease(k); }); if (o.over()) return;
      for (const wait of [0.50, 0.46, 0.62]) { o.sound('gulp', { dur: 0.24, gain: 0.42, rate: 0.72 }); await clock.run(wait, (k) => { scene.bows = -0.9 + 0.22 * Math.sin(k * Math.PI); }); if (o.over()) return; }
      await clock.run(1.05, (k) => { scene.bows = -0.9 * (1 - ease(k)); }); if (o.over()) return; o.free = false;
      await clock.wait(0.35); if (o.over()) return; ui.sound('whisper', { gain: 0.14, rate: 0.66 }); o.tells(); await clock.wait(2.4);
    },
  },
  // The curtains of a carriage, and somebody behind them who coughs. A hand comes out, and waits.
  coach: {
    comes(o) {
      const { scene, clock } = o, coughs = (o.coughs = (k = 1) => { o.sound('cough', { dur: 0.95 + Math.random() * 0.25, gain: 0.62 * k, rate: 0.92 + Math.random() * 0.12 }); for (const at of [0.04, 0.36, 0.62]) clock.wait(at).then(() => { if (!o.over()) { scene.rush = Math.max(scene.rush, 0.75 * k); scene.jolts(0.14 * k); } }); });
      let next = 1.0, n = 0; o.each = (dt) => { if (o.quiet || o.over() || (next -= dt) > 0) return; next = 5.2 + Math.random() * 2.6; coughs(); if (!n++) clock.wait(1.5).then(() => { if (o.over() || o.out !== undefined) return; o.out = 1; o.sound('cloth', { dur: 0.4, gain: 0.35, rate: 1.1 }); clock.run(0.42, (k) => { if (o.out === 1) scene.turns = ease(k); }); }); };
    },
    async back(o, dur = 0.6) { const { scene, clock } = o; o.out = 2; o.sound('cloth', { dur: 0.5, gain: 0.32, rate: 0.9 }); const from = scene.turns; await clock.run(dur, (k) => { scene.turns = from * (1 - ease(k)); scene.rush = Math.max(scene.rush, 0.5); }); },
    async yes(o) {
      const { ui, scene, clock } = o; o.quiet = true; if (o.out === undefined) { o.out = 1; clock.run(0.42, (k) => { scene.turns = ease(k); }); }
      clock.run(1.35, (k) => { scene.nears = 0.62 * ease(k); }); await gives(o, 'herbs'); if (o.over()) return;
      // He has them, and his hand goes in again.
      await ACTS.coach.back(o, 0.5); if (o.over()) return; await clock.wait(1.1); if (o.over()) return; ui.sound('whisper', { gain: 0.15, rate: 0.8 }); o.tells(); await clock.run(1.6, (k) => { scene.nears = 0.62 - 0.30 * ease(k); });
    },
    async no(o) {
      const { scene, clock } = o; o.quiet = true; await clock.wait(o.out ? 0.7 : 0.2); if (o.over()) return; if (o.out) await ACTS.coach.back(o, 0.75); else o.out = 2; if (o.over()) return; await clock.wait(0.35); if (o.over()) return; o.coughs(0.8); await clock.wait(0.5); if (o.over()) return; o.tells(); await clock.run(1.5, (k) => { scene.come = mix(1, 0.72, ease(k)); }); if (o.over()) return; o.coughs(0.45);
    },
  },
  // A black sheet over a mirror. Something breathes behind it, until it is pulled off, or taken.
  veil: {
    comes(o) { const { scene } = o; let was_ = 0; o.each = () => { const b = -(scene.breath || 0) * (scene.breathes > 0.5); if (was_ <= 0 && b > 0) o.sound('breath', { dur: 1.5, gain: 0.34, rate: 1 }); if (was_ >= 0 && b < 0) o.sound('breath', { dur: 1.7, gain: 0.26, rate: 0.72 }); if (b) was_ = b; }; },
    async takes(o, X, Y) { const { ui, clock } = o, arm = await reaches(o, 0.10); if (o.over()) return null; o.sound('cloth', { dur: 0.6, gain: 0.26, rate: 0.8 }); await clock.run(1.25, (k) => arm?.goes(X, Y, ease(k))); if (o.over()) return null; ui.buzz(10); await clock.run(0.55, () => arm?.goes(X, Y, 1)); return arm; },
    async yes(o) {
      const { ui, scene, clock } = o, X = 0.640, Y = 0.420, arm = await ACTS.veil.takes(o, X, Y); if (o.over()) return; o.sound('cloth', { dur: 1.3, gain: 0.6, rate: 0.62 }); ui.buzz(16); for (const n of [0, 1]) scene.moves(n, 0); scene.breathes = 0;
      await clock.run(0.85, (k) => { scene.turns = k ** 1.5; arm?.goes(X - 0.05 * k, Y + 0.34 * k * k, 1 - 0.5 * k * k); }); if (o.over()) return; scene.turns = 1; o.sound('earth', { dur: 0.4, gain: 0.22, rate: 0.8 }); clock.run(0.5, (k) => arm?.goes(X - 0.05, Y + 0.34, 0.5 * (1 - k))).then(() => { if (arm) arm.h.tall = 0; });
      await clock.wait(0.6); if (o.over()) return; const H = scene.d.lamp; await clock.run(2.6, (k) => { const e = ease(k); scene.heart = [mix(H[0], 0.55, e), mix(H[1], 0.535, e)]; scene.nears = 0.42 * e; if (k > 0.45) o.tells(); });
    },
    async no(o) {
      const { ui, scene, clock } = o, X = 0.640, Y = 0.420, arm = await ACTS.veil.takes(o, X, Y); if (o.over()) return; o.sound('cloth', { dur: 1.9, gain: 0.6, rate: 0.5 }); ui.buzz(14); scene.breathes = 0; clock.run(0.9, (k) => arm?.goes(X + 0.02 * k, Y + 0.10 * k, 1 - k * k)).then(() => { if (arm) arm.h.tall = 0; });
      await clock.run(1.5, (k) => { scene.cover = ease(k); }); if (o.over()) return; await clock.wait(0.45); if (!o.over()) o.tells();
    },
  },
  // Somebody has built a wall, and somebody is behind it. He knocks three times and waits. The stones are broken out; or he gets an answer.
  wall: {
    comes(o) {
      const { clock, scene, ui } = o; o.knocks = (k = 1, gap = 0.42) => { for (let i = 0; i < 3; i++) clock.wait(i * gap).then(() => { if (o.over() || o.quiet) return; o.sound('knock', { dur: 0.22, gain: 0.62 * k, rate: 0.62 }); scene.strikes(0.55 * k); ui.buzz(6); }); };
      let next = 0.9; o.each = (dt) => { if (o.quiet || o.over() || (next -= dt) > 0) return; next = 4.4 + Math.random() * 0.8; o.knocks(); };
    },
    async yes(o) {
      const { ui, scene, clock } = o; o.quiet = true; await clock.wait(0.45); if (o.over()) return;
      for (const [wait, k, rate] of [[0.62, 0.8, 0.60], [0.55, 1, 0.54], [0.30, 1.25, 0.46]]) { o.sound('knock', { dur: 0.35, gain: 0.95, rate }); o.sound('crack', { dur: 0.5, gain: 0.35 * k, rate: 0.6 }); ui.buzz([28, 20, 14]); scene.strikes(k); scene.jolts(k * 1.1); await clock.wait(wait); if (o.over()) return; }
      for (let i = 0; i < 7; i++) clock.wait(i * 0.085 + Math.random() * 0.05).then(() => { if (!o.over()) { o.sound(i % 2 ? 'knock' : 'earth', { dur: 0.4, gain: 0.75 - i * 0.07, rate: 0.55 + Math.random() * 0.35 }); scene.jolts(1.1 - i * 0.12); } }); ui.buzz([60, 20, 40, 30, 30]);
      await clock.run(0.20, (k) => { scene.come = 1 - ease(k); }); if (o.over()) return; const there = await scene.becomes('open'); if (o.over() || !there) return; await clock.wait(0.7); if (o.over()) return; clock.wait(0.9).then(() => o.tells()); await clock.run(2.4, (k) => { scene.come = ease(k); scene.nears = 0.26 * ease(k); });
    },
    async no(o) {
      const { ui, scene, clock } = o; o.quiet = true; const arm = await reaches(o, 0.04), X = 0.500, Y = 0.420, gift = o.page.gift && (await image(`${ui.base}ui/${o.page.gift}.webp`)); if (o.over()) return; const foot = scene.d.dust[3];
      await clock.run(1.0, (k) => arm?.goes(X, Y + 0.03, ease(k))); if (o.over()) return; for (let i = 0; i < 3; i++) { await clock.run(0.10, (k) => arm?.goes(X, Y + 0.03 * (1 - k * k), 1)); if (o.over()) return; o.sound('knock', { dur: 0.16, gain: 0.55, rate: 0.95 }); ui.buzz(12); scene.strikes(0.35); await clock.run(0.30, (k) => arm?.goes(X, Y + 0.03 * ease(k), 1)); if (o.over()) return; }
      await clock.run(0.8, (k) => arm?.goes(X, Y + 0.03, 1 - ease(k))); if (arm) arm.h.tall = 0; if (o.over()) return; await clock.wait(1.5); if (o.over()) return;
      // Nothing answers. Then something is pushed out from under the last row of stones.
      const h = gift && scene.holds(1, engraved(gift), { tall: 0, casts: 0.9, side: 1, round: [9, 0.01] }); o.sound('nail', { dur: 0.7, gain: 0.35, rate: 0.5 }); o.sound('claws', { dur: 0.6, gain: 0.16, rate: 0.5 }); ui.buzz([5, 50, 5, 50, 5]);
      const lies = (k) => { if (!h) return; const p = scene.at(0.485, mix(foot - 0.058, foot + 0.040, k), 0.74), e = scene.at(0.485, foot + 0.004, 0.74); h.tall = 0.140 * scene.zoom; h.x = (p.x - scene.mid) / scene.vh; h.y = p.y / scene.vh; h.line = e.y / scene.vh; h.turn = 0.5; }; await clock.run(0.95, (k) => lies(0.62 * ease(clamp(k * 1.6)) + 0.38 * ease(clamp(k * 1.9 - 0.9)))); const each = o.each; o.each = (dt) => { each?.(dt); lies(1); }; if (o.over()) return; await clock.wait(0.35); if (!o.over()) o.tells();
    },
  },
  // An old woman sews, and she does not stop because somebody is looking. Whoever sits down is the next one.
  // o.lead: 1 her hand has come down and the thread is slack, 0 she has pulled it tight.  o.end: where its other end is, in heights of the screen: his lips, unless somebody says otherwise.
  sews: {
    comes(o) {
      const { ui, scene } = o, HAND = [0.2821, 0.1855], LIPS = [0.5110, 0.4235], BEAT = 3.0, y = (scene.yarn = { a: [0, 0], b: [0, 0], slack: 0, broad: 1, k: 1, shivers: 0 }), on = ([x, v], near) => { const p = scene.at(x, v, near); return [(p.x - scene.mid) / scene.vh, p.y / scene.vh]; };
      let t = BEAT * 0.80, tight = 0; o.lead = 0; o.end = null; o.pulls = (gain = 0.3, dur = 0.85, rate = 1) => { o.sound('thread', { dur, gain, rate: rate * (0.94 + Math.random() * 0.12) }); };
      o.each = (dt) => {
        if (!o.quiet) { const was_ = (t % BEAT) / BEAT; t += dt; const u = (t % BEAT) / BEAT; o.lead = u < 0.30 ? ease(u / 0.30) : u < 0.42 ? 1 : u < 0.72 ? 1 - ease((u - 0.42) / 0.30) : 0; if (was_ < 0.44 && u >= 0.44 && !o.over()) o.pulls(0.20); }
        tight += ((o.lead < 0.06 ? 1 : 0) - tight) * Math.min(1, dt * 7); scene.leads(0, o.lead); scene.leads(1, o.end ? 0 : tight * 0.8); y.a = on(scene.after(0, ...HAND), 0.6); y.b = o.end || on(scene.after(1, ...LIPS), 0.62); y.slack = 0.012 + (o.hangs ?? 0.075) * o.lead; y.shivers = 0.0016 * tight * (1 - tight) * 4;
      };
    },
    async yes(o) {
      const { ui, scene, clock } = o, y = scene.yarn, arm = await reaches(o, 0.10), X = 0.500, Y = 0.520, CUT = [[92, 212], [139, 297]], to = (from, at, k) => [mix(from[0], at[0], k), mix(from[1], at[1], k)]; if (o.over()) return; o.quiet = true;
      const lead = o.lead; await clock.run(0.40 * lead + 0.05, (k) => { o.lead = lead * (1 - ease(k)); }); if (o.over()) return; o.sound('snap', { dur: 0.16, gain: 0.30, rate: 1.7 });
      // The end of it falls out of his lips, and he holds out his hand to her.
      let from = y.b; const hangs = (k) => { const w = Math.sin(k * 8) * 0.03 * (1 - k); return [y.a[0] + 0.014 + w, y.a[1] + 0.185]; }; await clock.run(0.75, (k) => { o.end = to(from, hangs(k), 1 - (1 - k) ** 2.2); }); if (o.over()) return;
      const s = (scene.seam = { a: [0, 9], b: [0, 9], open: 1, done: 0 }), each = o.each, here = (k, sink = 0) => arm?.goes(X, Y, k, sink), hole = (i) => { const u = (i + 0.5) / 5; return to(s.a, s.b, u); }; o.each = (dt) => { each(dt); if (arm) [s.a, s.b] = CUT.map((p) => arm.on(p)); };
      o.sound('cloth', { dur: 0.6, gain: 0.3, rate: 0.8 }); await clock.run(1.05, (k) => { here(ease(k)); scene.nears = 0.10 * ease(k); }); if (o.over()) return; o.hangs = 0.055;
      for (const [i, wait] of [1.0, 0.82, 0.68, 0.58, 0.54].entries()) {
        from = o.end; await clock.run(wait * 0.40, (k) => { o.lead = ease(k); o.end = to(from, hole(i), ease(k)); here(1); }); if (o.over()) return; ui.buzz(14); o.sound('nail', { dur: 0.05, gain: 0.16, rate: 1.5 });
        await clock.run(wait * 0.16, (k) => { here(1, 0.006 * Math.sin(k * Math.PI)); o.end = hole(i); }); if (o.over()) return; o.pulls(0.34, wait * 0.46, 1 + i * 0.04); await clock.run(wait * 0.44, (k) => { o.lead = 1 - ease(k); s.done = i + 0.05 + 0.95 * ease(k); here(1, -0.005 * ease(k) * (1 - k)); o.end = hole(i); }); if (o.over()) return;
      }
      await clock.wait(0.30); if (o.over()) return;
      // Then she comes nearer.
      from = o.end; const LIPS = [0, 1.02]; clock.run(0.7, (k) => here(1 - ease(k))).then(() => { if (arm) arm.h.tall = 0; scene.seam = null; }); o.hangs = 0.10; await clock.run(1.0, (k) => { const e = ease(k); o.end = to(from, LIPS, e); y.broad = 1 + 2.4 * e; scene.nears = 0.10 + 0.34 * e; o.lead = e; scene.heart = [mix(scene.d.lamp[0], 0.42, e), mix(scene.d.lamp[1], 0.20, e)]; }); if (o.over()) return;
      for (const [i, wait] of [0.86, 0.74, 0.66, 0.60].entries()) {
        if (i) { await clock.run(wait * 0.36, (k) => { o.lead = ease(k); }); if (o.over()) return; } ui.buzz([16, 30, 8]); o.pulls(0.44, wait * 0.5, 0.80); scene.jolts(0.22); o.end = [(i - 1.5) * 0.020, 1.02]; const lit = scene.come; await clock.run(wait * 0.5, (k) => { o.lead = 1 - ease(k); scene.come = mix(lit, [0.66, 0.50, 0.37, 0.26][i], ease(k)); }); if (o.over()) return;
      }
      o.sound('snap', { dur: 0.18, gain: 0.45, rate: 1.4 }); clock.run(0.35, (k) => { y.k = 1 - k; }); await clock.wait(0.35); if (!o.over()) o.tells(); await clock.run(1.8, (k) => { scene.nears = 0.44 - 0.20 * ease(k); scene.come = mix(0.26, 0.40, ease(k)); });
    },
    async no(o) {
      const { scene, clock } = o; await clock.wait(0.35); if (o.over()) return; for (const [low, dur] of [[1.7, 0.75], [1.0, 0.65]]) { await clock.run(dur, (k) => { scene.bows = low * Math.sin(k * Math.PI) ** 1.2; }); if (o.over()) return; } o.tells(); await clock.run(2.0, (k) => { scene.come = mix(1, 0.72, ease(k)); });
    },
  },
  // A woman who sings to a cradle, and there are stones in it. It rocks as long as she sings.
  cradle: {
    async comes(o) {
      const { scene } = o, { beat } = scene.d.swings[0], BARS = 4; o.stone = await lies(o, 0, 0.5); let next = 0.5, was_ = 0;
      o.sings = (k = 1) => { o.song = o.sound('hum', { dur: BARS * beat, gain: 0.34 * k }); };
      o.each = (dt) => { const s = o.stone; if (s) { if (s.with) { [s.h.x, s.h.y] = s.with.on([128, 142]); s.h.turn = s.with.h.turn; } else { s.stays(); s.h.light = ease(clamp((scene.come * 1.75 - 0.24) / 0.26)) * scene.glow; } } if (o.quiet || o.over()) return; if ((next -= dt) < 0) { next = BARS * beat; o.sings(); } const u = Math.sin((scene.t / beat) * 2 * Math.PI) > 0; if (u !== was_) { was_ = u; o.sound('crack', { dur: 0.22, gain: 0.05, rate: 0.40 + 0.06 * u }); } };
    },
    async yes(o) {
      const { ui, scene, clock } = o; o.sound('cloth', { dur: 0.7, gain: 0.3, rate: 0.7 }); await clock.run(1.5, (k) => { scene.nears = 0.22 * ease(k); }); if (o.over()) return;
      // His eyes shut, and she goes on. When they open there is more light than before.
      await clock.run(1.7, (k) => { scene.come = 1 - 0.95 * ease(k); }); if (o.over()) return; o.tells(); for (const at of [0.2, 1.1]) clock.wait(at).then(() => { if (!o.over()) ui.buzz([7, 110, 5]); }); await clock.wait(1.7); if (o.over()) return;
      await clock.run(2.2, (k) => { scene.come = 0.05 + 0.95 * ease(k); scene.glow = 1 + 0.42 * ease(k); });
    },
    async no(o) {
      const { ui, scene, clock, stone } = o, arm = await reaches(o, 0.06, [128, 142]), [x, y] = scene.d.thing.at, there = (k, dx = 0, dy = 0) => { const [X, Y] = scene.after(0, x, y); arm?.goes(X + dx, Y + dy, k); }; if (o.over()) return; o.sound('cloth', { dur: 0.6, gain: 0.26, rate: 0.8 });
      await clock.run(1.15, (k) => there(ease(k))); if (o.over()) return; ui.buzz(10); await clock.run(0.35, () => there(1)); if (o.over()) return; if (stone) stone.with = arm; o.sound('knock', { dur: 0.10, gain: 0.32, rate: 1.7 });
      // She stops, and so does the cradle.
      await clock.run(0.40, (k) => there(1, 0.010 * ease(k), 0.020 * ease(k))); if (o.over()) return; o.quiet = true; o.song?.stop?.(0.10); for (const n of [0, 1, 2]) scene.moves(n, 0); await clock.run(0.95, () => there(1, 0.010, 0.020)); if (o.over()) return;
      o.sound('cloth', { dur: 0.22, gain: 0.5, rate: 1.25 }); await clock.run(0.14, (k) => { scene.come = 1 - ease(k); there(1, 0.010, 0.020 + 0.2 * k); }); if (o.over()) return; for (const h of scene.held) if (h) h.tall = 0; o.stone = null; const turned = await scene.becomes('turned'); if (o.over() || !turned) return;
      scene.heart = [0.50, 0.13]; await clock.wait(0.45); if (o.over()) return; ui.buzz([50, 30, 70]); scene.jolts(0.7); o.audio?.play?.('hit_heavy', { gain: 0.28, rate: 0.55 }); o.sound('breath', { dur: 1.1, gain: 0.5, rate: 0.62 }); clock.wait(0.7).then(() => o.tells());
      await clock.run(0.22, (k) => { scene.come = 0.42 * ease(k); scene.nears = 0.30; }); if (o.over()) return; await clock.run(2.8, (k) => { scene.come = 0.42 + 0.12 * k; scene.nears = 0.30 + 0.38 * ease(k); scene.leads(0, ease(clamp(k * 1.6))); });
    },
    leaves(o) { o.song?.stop?.(0.6); },
  },
  // A dog who lies on a dead man, and pushes his hand with his nose. He looks up, waits, and does it again.
  dog: {
    comes(o) {
      const { scene } = o, EVERY = 4.6, FLICK = 0.34; let t = EVERY - 1.9, last = t, ear = 1.1; o.push = 0;
      o.each = (dt) => {
        if (!o.quiet) { last = t; t = (t + dt) % EVERY; o.push = t < 0.38 ? ease(t / 0.38) : t < 0.85 ? 1 : t < 1.65 ? 1 - ease((t - 0.85) / 0.8) : 0; if (last < 0.24 && t >= 0.24 && !o.over()) { o.sound('cloth', { dur: 0.3, gain: 0.16, rate: 1.1 }); if (scene.come > 0.6) o.ui.buzz(6); } if (last < 1.9 && t >= 1.9 && !o.over()) o.sound('whine', { dur: 0.8, gain: 0.20 }); }
        if ((ear -= dt) < -FLICK) ear = 2.2 + Math.random() * 3.6; scene.leads(0, o.push); scene.leads(1, ease(clamp((o.push - 0.35) / 0.65))); scene.leads(2, ear < 0 ? Math.sin((-ear / FLICK) * Math.PI * 3) * (1 + ear / FLICK) : 0);
      };
    },
    async yes(o) {
      const { ui, scene, clock } = o, arm = await reaches(o, 0.02), X = 0.600, Y = 0.630, there = (k, dy = 0) => arm?.goes(X, Y + dy, k); if (o.over()) return;
      // He holds his own hand out in front of him.
      o.sound('cloth', { dur: 0.6, gain: 0.28, rate: 0.8 }); await clock.run(1.15, (k) => { scene.nears = 0.30 * ease(k); there(ease(k)); }); if (o.over()) return; const from = o.push; o.quiet = true; await clock.run(0.4 * from + 0.1, (k) => { o.push = from * (1 - ease(k)); there(1); }); if (o.over()) return;
      for (const n of [0, 1, 2]) { o.sound('breath', { dur: 0.17, gain: 0.36 + 0.04 * n, rate: 1.75 }); await clock.run(0.25, (k) => { o.push = 0.10 * n + 0.14 * Math.sin(k * Math.PI); there(1); }); if (o.over()) return; }
      ui.buzz([12, 70, 18]); await clock.run(0.36, (k) => { o.push = mix(0.2, 1, ease(k)); there(1, 0.020 * ease(k)); }); if (o.over()) return; o.sound('whine', { dur: 0.6, gain: 0.30 }); await clock.run(0.5, () => there(1, 0.020)); if (o.over()) return;
      // He gets up.
      o.sound('cloth', { dur: 0.7, gain: 0.35, rate: 0.6 }); await clock.run(0.55, (k) => { scene.come = 1 - ease(k); there(1 - 0.5 * k * k, 0.020); }); if (o.over()) return; if (arm) arm.h.tall = 0; o.each = null; const up = await scene.becomes('dog_up'); if (o.over() || !up) return;
      o.sound('shake', { dur: 0.9, gain: 0.34 }); await clock.run(1.5, (k) => { scene.come = ease(k); scene.nears = 0.30 * (1 - ease(k)); if (k > 0.35) o.tells(); });
    },
    async no(o) {
      const { ui, scene, clock } = o, arm = await reaches(o, 0.20), X = 0.255, Y = 0.470, there = (k, dx = 0, dy = 0) => arm?.goes(X + dx, Y + dy, k); if (o.over()) return;
      o.sound('cloth', { dur: 0.6, gain: 0.28, rate: 0.8 }); const from = o.push; o.quiet = true; await clock.run(1.2, (k) => { there(ease(k)); o.push = from * (1 - ease(clamp(k * 2))); }); if (o.over()) return;
      // Under his coat. The dog lets him, and lays his head down.
      for (const rate of [0.9, 1.15]) { o.sound('cloth', { dur: 0.4, gain: 0.4, rate }); ui.buzz(8); await clock.run(0.42, (k) => there(1, 0.012 * Math.sin(k * 9), -0.012 * Math.sin(k * Math.PI))); if (o.over()) return; }
      o.sound('coins', { dur: 0.6, gain: 0.5 }); ui.buzz([10, 40, 10, 30, 8]); o.tells(); await clock.run(1.1, (k) => { there(1 - k * k); o.push = 0.75 * ease(k); scene.lids = ease(k); }); if (arm) arm.h.tall = 0;
    },
  },
  // An old man on his spade, and his village behind him under the mounds. Whoever has paid is looked at from head to foot, the way a carpenter looks at a board.
  graves: {
    async yes(o) {
      const { ui, scene, clock } = o, at = [...scene.d.lamp.slice(0, 2)], to = (x, y) => { scene.heart = [x, y]; }; await gives(o, 'purse', 'coins'); if (o.over()) return;
      await clock.run(0.9, (k) => { const e = ease(k); to(mix(at[0], 0.47, e), mix(at[1], 0.46, e)); scene.lids = 0.8 * e; }); if (o.over()) return; await clock.run(0.45, (k) => { scene.come = 1 - ease(k); }); if (o.over()) return; o.sound('earth', { dur: 0.5, gain: 0.5, rate: 0.9 }); o.sound('knock', { dur: 0.16, gain: 0.3, rate: 0.7, delay: 0.42 });
      const there = await scene.becomes('sized'); if (o.over() || !there) return; scene.lids = 0; to(0.50, 0.17); await clock.wait(0.35); if (o.over()) return; await clock.run(0.7, (k) => { scene.come = ease(k); }); if (o.over()) return;
      await clock.run(1.7, (k) => { to(mix(0.50, 0.36, ease(k)), mix(0.17, 0.66, ease(k))); }); if (o.over()) return; ui.buzz(8); o.tells(); await clock.run(1.3, (k) => { to(mix(0.36, 0.50, ease(k)), mix(0.66, 0.20, ease(k))); });
    },
    async no(o) {
      const { scene, clock } = o; await clock.run(0.55, (k) => { scene.bows = -0.5 * Math.sin(k * Math.PI); scene.lids = ease(k); }); if (o.over()) return; o.tells(); await clock.run(0.9, (k) => { scene.bows = 0.9 * ease(k); scene.come = mix(1, 0.62, ease(k)); }); if (o.over()) return;
      for (let i = 0; i < 2; i++) clock.wait(0.3 + i * 1.25).then(() => { if (o.over()) return; o.sound('earth', { dur: 0.6, gain: 0.42, rate: 0.85 + 0.1 * i }); o.sound('mow', { dur: 0.35, gain: 0.16, rate: 0.6, delay: 0.5 }); });
    },
  },
  // Somebody who counts the living, on the wall as long as there was room there, then on himself. He stops for the time of one line.
  chalk: {
    comes(o) {
      const { scene } = o, { beat } = scene.d.swings[0], BARS = 6; let next = 0.4, was = -1; o.counts = () => { o.song = o.sound('counts', { dur: BARS * beat, gain: 0.30 }); };
      o.each = (dt) => { if (o.quiet || o.over()) return; if ((next -= dt) < 0) { next = (BARS + 1.5) * beat; o.counts(); } const n = Math.floor(scene.t / beat + 0.82); if (n !== was) { was = n; o.sound('nail', { dur: 0.10, gain: 0.07, rate: 0.9 + Math.random() * 0.2 }); } };
    },
    async yes(o) {
      const { ui, scene, clock } = o; o.quiet = true; o.song?.stop?.(0.12); scene.moves(0, 0); await clock.wait(1.0); if (o.over()) return; await clock.run(0.5, (k) => { scene.come = 1 - ease(k); }); if (o.over()) return;
      const there = await scene.becomes('chalked'); if (o.over() || !there) return; scene.heart = [0.44, 0.56]; o.sound('nail', { dur: 0.62, gain: 0.42, rate: 0.62 }); o.sound('nail', { dur: 0.55, gain: 0.20, rate: 1.1, delay: 0.05 }); ui.buzz([30, 20, 30, 20, 40]); await clock.wait(0.95); if (o.over()) return;
      await clock.run(0.8, (k) => { scene.come = ease(k); }); if (o.over()) return; await clock.wait(0.7); if (o.over()) return; o.tells(); await clock.run(1.6, (k) => { const [x, y] = scene.d.lamp; scene.heart = [mix(0.44, x, ease(k)), mix(0.56, y, ease(k))]; });
    },
    async no(o) { const { scene, clock } = o; o.tells(); await clock.run(1.6, (k) => { scene.come = mix(1, 0.62, ease(k)); scene.lids = 0.7 * ease(k); }); },
    leaves(o) { o.song?.stop?.(0.5); },
  },
  // A scholar who has copied one line. What it has cost him is in his sleeves.
  ink: {
    comes(o) { const { scene, clock } = o; let next = 2.2; o.each = (dt) => { if (o.quiet || o.over() || (next -= dt) > 0) return; next = 5 + Math.random() * 4; o.sound('cough', { dur: 0.9, gain: 0.26, rate: 0.9 }); clock.wait(0.12).then(() => { if (!o.over()) scene.jolts(0.18); }); }; },
    async yes(o) {
      const { ui, scene, clock } = o; o.quiet = true; await clock.run(0.7, (k) => { scene.heart = [mix(scene.d.lamp[0], 0.40, ease(k)), mix(scene.d.lamp[1], 0.44, ease(k))]; }); if (o.over()) return; o.sound('cloth', { dur: 0.8, gain: 0.4, rate: 0.7 }); await clock.run(0.55, (k) => { scene.come = 1 - 0.96 * ease(k); }); if (o.over()) return;
      const there = await scene.becomes('hands'); if (o.over() || !there) return; scene.heart = [0.53, 0.43]; await clock.wait(0.3); if (o.over()) return; ui.sound('whisper', { gain: 0.20, rate: 0.62 }); ui.buzz([10, 60, 10, 60, 24]); await clock.run(1.3, (k) => { scene.come = 0.04 + 0.96 * ease(k); scene.nears = 0.34 * ease(k); }); if (o.over()) return; o.tells();
      await clock.run(2.0, (k) => { scene.heart = [mix(0.53, 0.30, ease(k)), 0.43]; });
    },
    // Whoever stays sees him stop. The flame goes a little after him.
    async no(o) {
      const { ui, scene, clock } = o; o.quiet = true; o.sound('cloth', { dur: 0.6, gain: 0.25, rate: 0.8 }); await clock.run(1.3, (k) => { scene.nears = 0.18 * ease(k); }); if (o.over()) return; o.sound('breath', { dur: 1.5, gain: 0.30, rate: 0.62 }); await clock.run(1.5, (k) => { scene.lids = ease(k); scene.bows = 0.5 * ease(k); }); if (o.over()) return;
      await clock.wait(0.9); if (o.over()) return; await clock.run(0.8, (k) => { scene.fire = Math.max(0.14, 1 - 0.86 * k + 0.10 * Math.sin(k * 21)); }); if (o.over()) return; ui.sound('light_out', { gain: 0.24, rate: 1.1 }); await clock.run(0.18, (k) => { scene.fire = 0.14 * (1 - k); }); scene.fire = 0; ui.buzz(8); await clock.wait(0.8); if (!o.over()) o.tells();
    },
  },
  // A man who has stayed at the edge, two cups beside him. When somebody sits down he lights what he had laid for the others.
  cups: {
    comes(o) { let next = 0.3; o.each = (dt) => { if (o.quiet || o.over() || (next -= dt) > 0) return; next = 4.6 + Math.random() * 3; o.sound('gale', { dur: 3.6, gain: 0.13, rate: 0.62 + Math.random() * 0.12 }); }; },
    async yes(o) {
      const { ui, scene, clock } = o; o.sound('cloth', { dur: 0.7, gain: 0.32, rate: 0.7 }); await clock.run(0.7, (k) => { scene.come = 1 - 0.97 * ease(k); }); if (o.over()) return; for (const wait of [0.30, 0.42, 0.36]) { await clock.wait(wait); if (o.over()) return; o.sound('strike', { dur: 0.3, gain: 0.45, rate: 0.95 + Math.random() * 0.12 }); ui.buzz(8); }
      const there = await scene.becomes('shared'); if (o.over() || !there) return; ui.sound('light_in', { gain: 0.26, rate: 0.9 }); scene.heart = [0.40, 0.72]; await clock.run(1.1, (k) => { scene.come = 0.03 + 0.5 * ease(k); }); if (o.over()) return; o.sound('tin', { dur: 0.6, gain: 0.26, rate: 1.05 });
      await clock.run(1.3, (k) => { scene.come = 0.53 + 0.47 * ease(k); scene.heart = [mix(0.40, scene.d.lamp[0], ease(k)), mix(0.72, scene.d.lamp[1], ease(k))]; }); if (o.over()) return; o.tells(); await clock.wait(1.5); if (o.over()) return; o.sound('rope', { dur: 0.7, gain: 0.34, rate: 1.1 }); ui.buzz([14, 50, 22]); await clock.wait(0.9);
    },
    async no(o) { const { scene, clock } = o; o.tells(); await clock.run(1.8, (k) => { scene.come = mix(1, 0.66, ease(k)); }); },
  },
  // A man who rocks an empty coat. He stops when somebody has said it, and when he says it himself.
  coat: { tone: 0.7, says(o, id) { o.scene.moves(0, id === 'manteau2' || id === 'manteau4' ? 0 : 1); } },
};

export async function meet(ui, page) {
  const { clock, audio } = ui, el = ui.open('meet', 'black'), scene = new Scene(ui, page.art), foot = make('foot3'), acts = ACTS[page.art] || {}; let over = false, answer, given = null, said = null, ways = null, t = 0, acc = 1, ends = null, last = false, said_ = 0; const done = new Promise((ok) => { answer = ok; });
  const { by, turn, picked, shared, drives } = page, mark = by && seat(by); if (mark) foot.classList.add('many');
  const o = { ui, el, page, scene, clock, audio, from: page.from, over: () => over, sound: (name, q) => audio?.stuff?.(name, q), tells: () => ends?.(), quiet: false }; let now = null;
  el.quiet = () => true; el.onclose = () => { over = true; scene.leaves(); answer(given); }; const [ok] = await Promise.all([scene.load(), ui.fonts, ui.letters]); if (over) return done; const small = page.shows || page.talk?.find((q) => q.shows)?.shows; if (small) for (const n of ['held_palm', `large/${small}`]) image(`${ui.base}ui/${n}.webp`); const lays = () => { scene.fit({ over: ASIDE, side: true }); foot.style.left = ui.flat ? `${Math.round(ui.vw * SIDE)}px` : ''; }; lays(); if (ok) await acts.comes?.(o); if (over) return done; el.append(scene.canvas, foot);
  const fit = () => { lays(); again?.(); };


  // ---- what is said, and what can be answered
  const long = (text) => clamp(worth(text) * 0.016, ...LETTERS);
  async function says(text, late = 0) {
    const old = said; if (old) { said = null; await clock.run(0.22, (k) => old.fade(k)); old.el.remove(); } if (over || !text) return; const s = (said = new Say(text, 'gothic line3', { size: ui.vh < 600 ? LINE - 3 : LINE })); foot.prepend(s.el); scene.hushed = true; await clock.run(long(text), (k) => s.set(k), { delay: late });
  }
  const room = (list) => { ways = make('pick3'); ways.style.height = `${list * 58 + (list - 1) * 10}px`; foot.append(ways); };                                       // what can be pressed has its place before it is there, and after
  let again = null;                                       // the same plates for another screen
  function offers(list, fn, twice = false) {
    const W = ui.flat ? ui.vw * (1 - SIDE) - ui.safe.r : ui.vw, side = !page.talk && list.length === 2 && list.every((q) => q.text.length < 13), [size, each] = side ? letters(list, Math.min(190, (W - 42) / 2)) : letters(list, Math.min(360, W - 40), W - 36), box = ways; let used = false; again = () => { if (!used && !over) { again = null; offers(list, fn, true); } }; box.replaceChildren(); box.className = side ? 'pick3' : 'pick3 high'; box.style.pointerEvents = '';
    for (const q of list) { const b = plate(ui, q.text, () => { if (used || over || turn) return; if (q.short) { ui.buzz([6, 40, 6]); return; } used = true; fn(q); }, { how: q.how || q.id, main: false, size, wide: each }); if (q.cost) { const c = cost(q.cost); c.classList.toggle('red', !!q.short); b.append(c); } box.append(b); } if (mark) box.append(mark.el); if (turn) { box.classList.add('theirs'); box.style.pointerEvents = 'none'; if (!twice) awaits = turn(); const mine = ++round; awaits.then((p) => { if (used || over || mine !== round) return; used = true; if (!p) { leave(); return; } picks(p, list, fn); }); } box.style.opacity = 0; clock.run(0.35, (k) => { box.style.opacity = k; });
  }
  // Somebody else answers: one sees which plate he has touched before it happens.
  let awaits = null, pick = null, round = 0;
  async function picks(p, list, fn) { pick = p; const b = [...ways.querySelectorAll('.plate3')].find((e) => e.dataset.how === p.how); if (b) { b.classList.add('lit', 'chosen3'); b.append(mark.el); ui.sound('ui_tick', { gain: 0.5 }); } await clock.wait(PICKED); if (!over) fn(list.find((q) => (q.how || q.id) === p.how) || list[0]); }
  async function clears() { ways.style.pointerEvents = 'none'; await clock.run(0.2, (k) => { ways.style.opacity = 1 - k; }); ways.replaceChildren(); }

  // ---- one thing, and two ways to answer it
  async function chooses(q) {
    given = o.how = turn ? pick.given || q.how : page.chosen?.(q.how) || q.how; picked?.(q.how, given); ui.buzz(8); const then_ = page.next?.[given], line = then_ ? then_.line : page.ends?.[given]; let told = null; ends = () => { ends = null; told = says(line).then(() => { last = true; said_ = t; }); }; const old = said; said = null; if (old) clock.run(0.25, (k) => old.fade(k)).then(() => old.el.remove()); await clears(); if (over) return; if (!then_) ways.style.height = '8px';            // nothing else will be pressed: the last sentence stands lower, and leaves him to be seen
    if (acts[q.how]) await acts[q.how](o); else if (q.how === 'shows') await gives(o, page.shows); if (over) return; if (!line) { leave(); return; } ends?.(); await told; if (over) return; if (then_) { last = false; page = then_; given = null; await clock.wait(ASKS); if (!over) offers(page.ways, chooses); return; }
    await clock.wait(Math.max(0.8, STAYS - (t - said_))); leave();
  }
  // ---- somebody who speaks
  async function speaks(id) {
    const at = page.talk.find((q) => q.id === id); if (!at || over) return leave(); if ((acts.says || at.shows) && said) await says(''); if (over) return; if (acts.says) { await acts.says(o, id); if (over) return; } if (at.shows) { page.hears?.(id); await gives(o, at.shows); if (over) return; await acts.got?.(o); if (over) return; } now = id; if (!at.shows) page.hears?.(id);
    if (at.says) ui.sound('whisper', { gain: 0.10, rate: (acts.tone || 0.8) * (0.94 + Math.random() * 0.12) }); await says(at.says); if (over) return;
    if (!at.answers.length) { given = 'heard'; last = true; await clock.wait(STAYS + worth(at.says) * 0.02); leave(); return; }
    offers(at.answers, async (q) => { given = q.id; picked?.(q.id, q.id); ui.buzz(6); await clears(); if (over) return; if (q.to === 'end') leave(); else speaks(q.to); });
  }

  room(page.talk ? Math.max(1, ...page.talk.map((q) => q.answers.length)) : page.ways.length > 2 || page.ways.some((q) => q.text.length > 12) ? page.ways.length : 1);
  clock.add((dt) => {
    if (!el.isConnected) return false; t += dt; acc += dt; if (!over && !given && t < COMES + 0.1) scene.come = ease(clamp(t / COMES)); scene.hush += ((scene.hushed && !ui.flat ? 1 : 0) - scene.hush) * Math.min(1, dt * 3); if (!shared && ui.who?.together && ui.who.sealed) leave();
    if (acc > 0.022) { o.each?.(acc); scene.draw(acc); acc = 0; }
  });
  audio?.stuff?.('cloth', { dur: 0.6, gain: 0.25, rate: 0.6 }); el.refit = fit; const done_ = () => { if (last && !turn) leave(); }; el.addEventListener('pointerup', done_); el.keys = { ok: done_ };
  el.state = { scene, leave, ends: () => { if (last) leave(); }, plates: () => [...el.querySelectorAll('.pick3 .plate3')].map((b) => b.dataset.how), plate: (how) => { const b = [...el.querySelectorAll('.pick3 .plate3')].find((q) => !how || q.dataset.how === how), r = b?.getBoundingClientRect(); return r ? [r.x + r.width / 2, r.y + r.height / 2] : null; } };
  drives?.(el.state); clock.wait(TELLS).then(async () => { if (over) return; if (page.talk) { if (!ok && page.line) { await says(page.line); await clock.wait(STAYS); if (over) return; } speaks(page.from || page.talk[0].id); } else { await says(page.line); if (over) return; await clock.wait(ASKS - 0.3); if (!over) offers(page.ways, chooses); } });

  async function leave() {
    if (over) return; over = true; el.style.pointerEvents = 'none'; acts.leaves?.(o, now); const from = scene.come; clock.run(GOES * 0.6, (k) => { foot.style.opacity = 1 - k; }); await clock.run(GOES, (k) => { scene.come = from * (1 - ease(k)) * 0.96; for (const h of scene.held) if (h) h.light = 1 - k; }); ui.close(el);
  }
  return done;
}
