import { grid, inkOrder, hash } from './press.js';
import { Stone, smooth } from './stone.js';
import { Paper } from './paper.js';
import { Word } from './word.js';
import { switches } from './pause.js';
import { sheet as lady, figure, stand, STAND, COMES } from './white.js';

// Black, and in the black a stone, and in the stone a lid. A light goes where the thumb goes, and before the lid somebody in white stands and looks at us.
// One touch: it opens, and it is hard, it has not opened for so long. It looks elsewhere. It turns, slowly. Then it stops, on us, and nothing moves any more but her:
// she comes. What was in the eye covers everything behind her, and we fall in.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const CLOSER = (deaths) => 1 + 0.5 * (1 - Math.exp(-deaths / 9)); // one does not notice it from one life to the next
// How the lid gives way: when, for how long, then where the plate, the strip and the side piece are at the end of it, the slope of the side piece,
// how hard it shakes, how much falls. Between two of them nothing moves, and it strains.
const GIVE = [
  [0.00, 0.40, 0, 0.012, 0, 0, 0.6, 4], [0.44, 0.07, 0, 0.06, 0.02, 0.05, 2, 16], [0.96, 0.10, 0.02, 0.18, 0.05, 0.10, 2, 12],
  [1.34, 0.46, 0.09, 0.33, 0.14, 0.09, 1, 18], [2.04, 0.11, 0.12, 0.35, 0.37, -0.02, 2, 16], [2.42, 1.02, 1, 1, 1, 0, 1, 44],
];

export async function title(ui, { deaths = 0, open = false, ready = null } = {}) {
  const { clock, texts, ease } = ui, el = ui.open('title', 'black'), eye = new Stone(ui.base + 'ui/');
  const nails = () => deaths > 0 && { n: deaths, y: ui.vh - ui.safe.b - 40, x0: Math.max(86, ui.vw / 2 - 170), x1: Math.min(ui.vw - 86, ui.vw / 2 + 170), rows: ui.vh < 600 ? 1 : ui.vh < 720 ? 2 : 4 }, paper = new Paper(ui.vw, ui.vh, { seed: 14, dust: 0.5, tally: nails() }); el.append(paper.canvas);
  let kept = !ready; if (ready) Promise.resolve(ready).catch(() => {}).then(() => { kept = true; });
  await Promise.all([eye.load(), ui.letters]); if (ui.screen !== el) return;

  let W, H, ox, oy, order, name = null, call = null, sw = [], dirty = true, white = null; const she = { here: 0, comes: 0, tall: 0, x: 0, y: 0 }; lady(ui.base).then((i) => { white = i; });
  const lay = () => {
    const { vw, vh } = ui, tall = vh / vw > 1.9, size = Math.min(vw * 0.262, 118), k = Math.max(1, Math.round((size / 43) * grid.dpr)) / grid.dpr, top = Math.round(vh * (tall ? 0.066 : 0.036) + ui.safe.t * 0.6), low = top + 50 * k, ask = Math.round(vh * (tall ? 0.862 : 0.85));
    W = paper.w; H = paper.h; eye.fit(Math.min(W * 1.3, 620 / grid.dot, (((ask - low + 96) / grid.dot) * 1.02) / eye.ratio)); // the block is larger than the light that falls on it
    ox = Math.round(W / 2 - eye.bx - 3 * eye.f); oy = Math.round((low + ask) / 2 / grid.dot - eye.by - 4 * eye.f); order = inkOrder(eye.w, eye.h, 12, 2);
    { const near = CLOSER(deaths); she.tall = eye.h * 0.172 * near; she.x = ox + eye.bx; she.y = Math.min(oy + eye.h * (0.836 + 0.05 * (near - 1)), (ask - 24) / grid.dot); she.still = null; } // at the foot of it; closer, then lower
    name?.el.parentElement?.remove(); call?.remove(); sw.forEach((s) => s.remove());
    const head = document.createElement('div'); head.className = 'mid'; name = new Word(texts.TITLE || 'The Veil', { face: 'big', size, worn: 0.7, tone: 255, seed: 29, dir: 1, width: vw }); head.style.top = `${top}px`; head.append(name.el); el.append(head);
    call = ui.choice(open ? texts.UI.again : texts.UI.open, null, { size: 44, seed: 4 }); call.style.position = 'absolute'; call.style.left = '50%'; call.style.transform = 'translate(-50%,-50%)'; call.style.top = `${ask}px`; el.append(call);
    sw = switches(ui, el);
  };
  lay(); if (open) { eye.sink = 1; eye.lift = [1, 1, 1]; }
  el.refit = () => { paper.o.tally = nails(); paper.refit(ui.vw, ui.vh); lay(); name.set(1); call.word.set(1); dirty = true; };
  ui.audio?.load?.();

  let phase = 'sleep', haste = 1, t = 0, acc = 0, ink = 0, flow = 0.055, still = false, held = false, touchAt = -9, tx = 0, ty = 0, next = 2.6, tries = 3.2, strain = 0, pull = 0, shake = 0, gx = open ? 0 : -0.86, gy = open ? 0 : 0.42, vx = 0, vy = 0;
  const lamp = { x: 0, y: 0, r: 1, low: 0.2, k: 1.14 }, home = () => ({ x: eye.bx - 62 * eye.f, y: eye.by - 48 * eye.f }); Object.assign(lamp, home());
  eye.gx = gx; eye.gy = gy; let aim = { ...home() };
  const point = (e) => { touchAt = t; const x = e.clientX / grid.dot - ox, y = e.clientY / grid.dot - oy, h = home(); aim = { x: h.x + clamp(x - h.x, -0.3 * eye.w, 0.34 * eye.w), y: h.y + clamp(y - h.y, -0.26 * eye.h, 0.3 * eye.h) }; tx = clamp((x - eye.bx) / (eye.R * 0.9), -0.8, 0.8); ty = clamp((y - eye.by) / (eye.R * 0.9), -0.7, 0.7); };
  el.addEventListener('pointermove', point); el.addEventListener('pointerdown', (e) => { held = true; point(e); }); for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, () => { held = false; });
  const drag = (n) => { if (!ui.still) shake = Math.max(shake, n); };

  // A step of the wake, that a hurried thumb can shorten.
  const go = (dur, fn = () => {}) => new Promise((ok) => { let q = 0; clock.add((dt) => { if (ui.screen !== el) { ok(); return false; } q += (dt * haste) / Math.max(0.001, dur); fn(Math.min(1, q), dt * haste); if (q >= 1) { ok(); return false; } }); });
  // Her. comes 0: she stands there. 1: there would be nothing else to see.
  const her = () => {
    if (!white || she.here <= 0) { eye.her = null; return null; }
    const big = H * 0.7, u = she.comes ** 1.2, h = she.tall * (big / she.tall) ** u, p = (h - she.tall) / (big - she.tall), f = u > 0 ? figure(white, COMES, h) : (she.still ||= figure(white, STAND, h)), glow = she.here * (1 + 0.05 * Math.sin(t * 1.9) + 0.03 * Math.sin(t * 5.3));
    const x = she.x + (u > 0 ? Math.sin(t * 5.2) * h * 0.008 : 0), y = she.y + (H * 0.97 - she.y) * p + (u > 0 ? Math.abs(Math.sin(t * 2.6)) * h * 0.006 : 0); eye.her = { x: x - ox, y: y - oy - h * 0.46, r: h * 2, k: 0.52 * glow }; return { f, x, y, gain: u > 0 ? 1.12 : 1.4 };
  };
  const paint = () => { const w = her(); eye.print(paper.px, paper.base, W, H, ox, oy, { time: t, ink, order }); if (w) stand(paper.px, W, H, w.f, w.x, w.y, { t, solid: she.here, gain: w.gain }); paper.put(); };

  const stop = clock.add((dt, age) => {
    if (ui.screen !== el) return false; if (phase === 'fall') return;
    t += dt; if (age < 0.8) paper.canvas.style.opacity = Math.min(1, age / 0.5);
    if (ink < 1) ink = clamp((age - 0.1) / 1.5, 0, 1); if (white && she.here < 1 && age > 1.7) she.here = Math.min(1, she.here + dt / 1.6); // she was not there a moment ago
    if (phase === 'sleep') { name.set(clamp((age - 0.7) / 0.9, 0, 1)); call.word.set(clamp((age - 1.25) / 0.7, 0, 1), 0.88 + 0.12 * Math.sin(age * 2.1)); for (const s of sw) s.ink(clamp((age - 1.7) / 0.5, 0, 1)); }
    if (!ui.still) {
      const mine = held || t - touchAt < 2.6, h = mine ? aim : home(), k = 1 - Math.exp(-dt * (mine ? 3.4 : 1.1)); lamp.x += (h.x - lamp.x) * k; lamp.y += (h.y - lamp.y) * k;
      if (phase === 'sleep' && !open) { // something under there tries, now and then; a thumb, and it tries harder
        pull += ((held ? 1 : 0) - pull) * Math.min(1, dt * (held ? 5 : 9)); if ((tries -= dt) < 0) { tries = 4.5 + Math.random() * 5; strain = 1; eye.crumble(5, { wide: 0.7 }); }
        strain = Math.max(0, strain - dt / 0.9); const p = Math.max(pull * (0.8 + 0.2 * Math.sin(t * 31)), Math.sin(strain * Math.PI) ** 2 * 0.62); eye.sink = p * 0.7; eye.lift[1] = p * 0.045; eye.lift[2] = p * 0.022; eye.tilt[2] = p * 0.05; if (held && Math.random() < dt * 9) { eye.crumble(1, { wide: 0.7 }); drag(1); }
      } else if (phase === 'sleep' || phase === 'wait') { // open: it turns like a millstone, stops, turns again
        if (open && t - touchAt < 2.6) next = 0.8; else if ((next -= dt) < 0) { next = 1.6 + Math.random() * 2.6; const a = Math.random() * 6.283, r = 0.25 + Math.random() * 0.6; tx = Math.cos(a) * r; ty = Math.sin(a) * r * 0.55; }
        const far = Math.hypot(tx - gx, ty - gy), v = Math.min(far * 1.7, 0.42) * (0.55 + 0.45 * Math.sin(t * 23) ** 2); if (far > 0.004) { gx += ((tx - gx) / far) * v * dt; gy += ((ty - gy) / far) * v * dt; }
      }
      eye.gx = gx; eye.gy = gy; if (!still) { eye.turn += flow * dt; eye.fall(dt); }
      shake = Math.max(0, shake - dt * 9); eye.sx = shake > 0.05 ? Math.round((hash((t * 27) | 0, 1, 5) - 0.5) * 2.4 * shake) : 0; eye.sy = shake > 0.05 ? Math.round((hash((t * 27) | 0, 2, 5) - 0.5) * 1.8 * shake) : 0;
    }
    eye.light = { ...lamp, r: eye.w * 0.6 * lamp.r * (1 + 0.025 * Math.sin(t * 1.3) + 0.012 * Math.sin(t * 7.1)) };
    if ((acc += dt) < (phase === 'sleep' ? 1 / 25 : 1 / 31) && !dirty) return; acc = 0; dirty = false; paint(); if (!eye.polar && age > 1.9) eye.table(W, H);
  });

  // While it sleeps, the pointer is enough to be followed; the whole paper is the button.
  await new Promise((yes) => {
    const hit = document.createElement('button'); hit.type = 'button'; hit.setAttribute('aria-label', open ? texts.UI.again : texts.UI.open); hit.style.cssText = 'position:absolute;inset:0'; el.append(hit); for (const s of sw) el.append(s);
    hit.onlit = (on) => { call.word.set(1, on ? 1.5 : 1); }; el.keys = { ok: () => hit.click() };
    const begin = (el.begin = () => { if (phase !== 'sleep' || !hit.isConnected) return; yes(); hit.remove(); ui.party?.leaves?.(); }); ui.party?.mount?.(el, { call });            // begin: also said by the first of them, on another phone
    ui.tap(hit, () => { if (phase !== 'sleep') return; ui.audio?.unlock?.(); begin(); ui.party?.begins?.(); }, { sound: null });
  });

  // ---- it wakes
  phase = 'wake'; held = false; ink = 1; touchAt = -9; haste = ui.still ? 4 : ui.started || deaths > 0 ? 1.45 : 1; el.keys = { ok: () => { haste = 3; } }; el.addEventListener('pointerdown', () => { haste = 3; });
  const snd = (kind, o) => ui.audio?.stone?.(kind, o); ui.sound('ui_confirm', { gain: 0.7 }); ui.buzz(14); for (const s of sw) s.remove();
  clock.run(0.28, (k) => call.word.set(1 - k)); clock.run(0.8, (k) => name.set(1 - k), { delay: 0.25 });
  let gone = 0; clock.run(0.95, (k) => { const b = paper.base; for (let i = Math.floor(gone * 97), n = Math.floor(k * 97); i < n; i++) for (let j = (i * 37) % 97; j < b.length; j += 97) b[j] = 0xff000000; gone = k; }, { delay: 0.1 }); // the paper goes out, grain by grain
  if (!open) {
    ui.sound('eye_open', { gain: 0.6 }); let at = 0; const s0 = eye.sink;
    for (const [when, dur, a, b, c, slope, hard, falls] of GIVE) {
      if (when > at) { const l = [...eye.lift]; await go(when - at, (k) => { const back = 0.012 * smooth(0, 0.3, k); for (let p = 0; p < 3; p++) if (l[p] > 0) eye.lift[p] = l[p] - back * (p === 2 ? 1.4 : 1) + 0.004 * Math.sin(t * 47 + p); if (k > 0.55) drag(0.7); }); } // stuck, it slips back, it strains
      const l = [...eye.lift], s = eye.tilt[2], last = a === 1; snd('grind', { dur: dur * 0.9 + 0.12, gain: 0.35 + 0.3 * Math.min(1, hard / 2) }); ui.buzz(hard > 1 ? 16 : [8, 24, 8]); drag(hard); eye.crumble(falls >> 1, { wide: 0.8 }); let shed = 0;
      await go(dur, (k) => { const q = last ? ease.inout(k) : ease.out(k), r = last ? ease.inout(clamp((k - 0.1) / 0.9, 0, 1)) : q; eye.sink = Math.max(s0, clamp(at === 0 ? k : 1, 0, 1)); eye.lift[0] = l[0] + (a - l[0]) * q; eye.lift[1] = l[1] + (b - l[1]) * q; eye.lift[2] = l[2] + (c - l[2]) * r; eye.tilt[2] = s + (slope - s) * q; if (last && k < 0.9) { drag(0.9); const n = Math.floor(k * falls * 0.5); if (n > shed) { eye.crumble(n - shed, { wide: 0.9 }); shed = n; } } });
      if (hard > 1 || last) { snd('thud', { dur: 0.05, gain: last ? 0.8 : 0.45 }); drag(last ? 2.4 : 1.6); if (last) { eye.crumble(26, { at: 'rim' }); snd('crumbs', { dur: 0.9, gain: 0.5 }); ui.buzz([22, 40, 10]); } }
      at = when + dur;
    }
    await go(0.5);
  }
  // It was looking elsewhere. While the game arrives it goes on, and the oil gains on the stone (ui.progress, 0..1).
  const wander = async (x, y, dur) => { const x0 = gx, y0 = gy; snd('grind', { dur: dur * 0.8, gain: 0.16, rate: 0.8 }); await go(dur, (k) => { const q = k + Math.sin(k * Math.PI * 6) * 0.018; gx = x0 + (x - x0) * ease.smooth(clamp(q, 0, 1)); gy = y0 + (y - y0) * ease.smooth(clamp(q, 0, 1)); if (Math.random() < 0.1) drag(0.6); }); };
  if (!open && !(deaths > 0 && kept)) { await wander(0.46, 0.05, 1.5); await go(0.35); }
  if (!kept) { phase = 'wait'; tx = gx; ty = gy; next = 0.3; while (!kept && ui.screen === el) { eye.oil += (1 + 0.22 * Math.min(1, ui.progress || 0) - eye.oil) * 0.05; await clock.wait(0.04); } phase = 'wake'; }

  // ---- it stops, on us. Nothing moves any more, not even the dust. But she does
  { const x0 = gx, y0 = gy, dur = 0.42 + 0.5 * Math.hypot(gx, gy); snd('grind', { dur: dur * 0.85, gain: 0.3 }); await go(dur, (k) => { const q = k ** 1.7; gx = x0 * (1 - q); gy = y0 * (1 - q); }); }
  gx = gy = 0; drag(1.8); eye.crumble(10, { at: 'rim', wide: 0.6 }); snd('thud', { dur: 0.05, gain: 0.9 }); ui.buzz(26); haste = Math.min(haste, 1.6);
  const f0 = flow, r0 = lamp.r; await go(0.16, (k) => { flow = f0 * (1 - k); }); still = !ui.still; const p0 = { x: lamp.x, y: lamp.y }; ui.gate.load().catch(() => {}); // nothing moves: the moment to cut the large one
  const cloth = (gain) => ui.audio?.stuff?.('cloth', { dur: 0.7, gain }), comes = !ui.still && white; if (comes) { cloth(0.16); ui.audio?.play?.('light_in', { gain: 0.3, rate: 0.7 }); }
  await go(open ? 0.9 : 1.5, (k) => { if (comes) she.comes = 0.002 + 0.4 * k; const q = ease.smooth(clamp(k * 2.4, 0, 1)); lamp.r = r0 + (0.62 - r0) * q; lamp.low = 0.2 - 0.17 * q; aim = { x: p0.x + (eye.bx - p0.x) * q * 0.7, y: p0.y + (eye.by - p0.y) * q * 0.7 }; touchAt = t; });

  // ---- and we fall
  phase = 'fall'; stop(); if (!eye.polar) eye.table(W, H); const x0 = ox + eye.bx, y0 = oy + eye.by, far = Stone.far(W, H, W / 2, H / 2), hub = eye.R * 0.5 * eye.oil, front = new Uint32Array(W * H); front.set(paper.px); eye.sx = eye.sy = 0; let last = 0;
  ui.buzz([0, 120, 18, 90, 26, 60, 40]); if (comes) cloth(0.24);
  const long = ui.still ? 0.25 : comes ? 1.7 : 1.25; await clock.run(long, (k) => {
    const c = ease.smooth(Math.min(1, k * 1.2)), dt = k - last; last = k; eye.turn -= dt * (0.12 + 2.1 * k * k);
    const spread = hub * 1.12 * ((far * 2.4) / hub) ** (ease.smooth(clamp(k / 0.74, 0, 1)) ** 1.35), hole = Math.max(1, hub * 0.15) * ((far * 1.02) / (hub * 0.15)) ** (clamp((k - 0.3) / 0.7, 0, 1) ** 1.9);
    eye.plunge(paper.px, W, H, x0 + (W / 2 - x0) * c, y0 + (H / 2 - y0) * c, { zoom: 1 + 2.3 * k ** 2.4, spread, hole, gain: 1.05 }); if (comes) { t += dt * long; she.comes = 0.402 + 0.56 * k; }
    if (k < 0.16) { const m = (k / 0.16) * 255; for (let i = 0, p = paper.px; i < p.length; i++) if (order8(i, W) > m) p[i] = front[i]; } // what we were looking at melts into it
    const w = comes && her(); if (w) stand(paper.px, W, H, w.f, w.x, w.y, { t, solid: 1 - clamp((k - 0.78) / 0.2, 0, 1), gain: w.gain });
    paper.put();
  });
  paper.px.fill(0xff000000); paper.put(); ui.audio?.stop?.('eye_open', { fade: 0.25 }); ui.gate.gain = 0; // from this black the other stone comes, and it is shut
  ui.started = true;
  el.style.pointerEvents = 'none';
  clock.run(0.12, () => {}).then(() => { if (ui.screen === el) ui.close(el); });
}

const order8 = (i, w) => hash(i % w, (i / w) | 0, 3) * 255;
