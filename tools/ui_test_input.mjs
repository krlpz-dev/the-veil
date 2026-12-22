// Gestures of src/core/input.js played by simulated thumbs, with their clumsiness. Run: node tools/ui_test_input.mjs [path of another input.js]
// Every kind is drawn many times: other lengths, speeds, directions, tremors, rates of the glass (60 or 120 touches a second) and of the picture.
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
const { Input } = await import(process.argv[2] ? pathToFileURL(resolve(process.argv[2])).href : '../src/core/input.js');

let seed = 20261222; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }, rr = (a, b) => a + (b - a) * rnd(), pick = (a) => a[(rnd() * a.length) | 0];
let T = 0; const el = { addEventListener() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: W, height: H }) }; let W = 390, H = 844;
const make = () => { [W, H] = pick([[390, 844], [360, 740], [430, 932]]); T = 5000; return new Input(el, { ring: false, clock: () => T }); };
const DEG = 180 / Math.PI, off = (a, b) => Math.abs(((a - b) * DEG + 540) % 360 - 180);

// ---- a finger: a path (points [x, y, ms] of its real way) seen by a glass that samples, with noise.
// shake: tremor px. hz: touches per second.
function finger(id, t0, way, { shake = 0.6, hz = pick([60, 120]) } = {}) {
  const out = [], total = way.at(-1)[2], step = 1000 / hz, ph = rr(0, 6), f = rr(7, 12) / 1000; let phase = rr(0.2, 1) * step;
  const at = (t) => { let i = 1; while (i < way.length - 1 && way[i][2] < t) i++; const a = way[i - 1], b = way[i], k = b[2] > a[2] ? Math.min(1, Math.max(0, (t - a[2]) / (b[2] - a[2]))) : 1; return [a[0] + (b[0] - a[0]) * k + Math.sin(t * f * 6.28 + ph) * shake + rr(-0.4, 0.4), a[1] + (b[1] - a[1]) * k + Math.cos(t * f * 5.1 + ph) * shake + rr(-0.4, 0.4)]; };
  const s = at(0); out.push([t0, 'down', id, ...s]); let last = s;
  for (let t = phase; t < total; t += step) { const p = at(t); if (Math.hypot(p[0] - last[0], p[1] - last[1]) > 0.9) { out.push([t0 + t, 'move', id, ...p]); last = p; } }      // a glass says nothing when nothing moves
  const e = at(total); out.push([t0 + total, 'up', id, ...e]); return out;
}
// Plays several fingers together, asks the input at every picture, and returns what it understood.
function play(i, fingers, tail = 450) {
  const ev = fingers.flat().sort((a, b) => a[0] - b[0]), t0 = T, end = ev.at(-1)[0] + tail, frame = 1000 / 60, got = []; let n = 0; const moves = [];
  for (let t = 0; t <= end; t += frame) {
    while (n < ev.length && ev[n][0] <= t) { const [at, what, id, x, y] = ev[n++]; T = t0 + at; if (what === 'down') i.sim.down(id, x, y, T); else { i.sim.move(id, x, y, T); if (what === 'up') i.sim.up(id, T); } }
    T = t0 + t; for (const e of i.poll()) if (e.type !== 'any') got.push({ ...e, at: t }); moves.push([t, i.move.x, i.move.y]);
  }
  T = t0 + end + 2000; i.poll(); got.moves = moves; return got;
}
const names = (l) => l.filter((e) => e.type !== 'grow').map((e) => e.type).join(',');
const cuts = (l) => l.filter((e) => e.type === 'cut');

// ---- ways
const eased = (n, f) => Array.from({ length: n + 1 }, (_, k) => f(k / n));
const line = (x, y, a, len, ms, { bow = 0, hook = 0, delay = 0 } = {}) => {       // a: angle, y up. bow: how far it bends, share of its length
  const c = Math.cos(a), s = -Math.sin(a), P = eased(14, (k) => { const e = k < 0.5 ? 2 * k * k : 1 - 2 * (1 - k) * (1 - k), u = e * 0.6 + k * 0.4, b = Math.sin(u * Math.PI) * bow * len; return [x + c * len * u - s * b, y + s * len * u + c * b, delay + ms * k]; });
  if (delay) P.unshift([x, y, 0]); if (hook) { const e = P.at(-1); P.push([e[0] - c * hook, e[1] - s * hook, e[2] + 30]); } return P;
};
const right = () => [rr(0.62, 0.86) * W, rr(0.55, 0.78) * H], left = () => [rr(0.14, 0.34) * W, rr(0.66, 0.84) * H];
const inside = (x, y, a, len) => { const ex = x + Math.cos(a) * len, ey = y - Math.sin(a) * len; return [x + Math.min(0, W - 4 - ex) + Math.max(0, 4 - ex) * 0, y + Math.min(0, H - 6 - ey) + Math.max(0, 40 - ey)]; };
const zig = (x, y, a, len, ms, n, { gap = 0, wild = 0.2 } = {}) => { const P = [[x, y, 0]]; let t = 0, k = 1; for (let i = 0; i < n; i++, k = -k) { const b = a + rr(-wild, wild), l = len * rr(0.8, 1.2), [px, py] = P.at(-1), d = ms * rr(0.85, 1.15); for (let q = 1; q <= 6; q++) { const u = q / 6, e = u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) ** 2, v = 0.5 * e + 0.5 * u; P.push([px + Math.cos(b) * l * v * k, py - Math.sin(b) * l * v * k, t + d * u]); } t += d + gap; } return P; };
const walk = ({ dur = rr(500, 2600), start = rr(50, 160), end = 0 } = {}) => { const [x, y] = left(), P = [[x, y, 0]]; let a = rr(0, 6.28), t = start; P.push([x + Math.cos(a) * rr(38, 70), y + Math.sin(a) * rr(38, 70), t]); while (t < dur) { t += rr(160, 600); a += rr(-1.2, 1.2); P.push([x + Math.cos(a) * rr(30, 75), y + Math.sin(a) * rr(30, 75), t]); if (rnd() < 0.4) { t += rr(100, 500); P.push([P.at(-1)[0], P.at(-1)[1], t]); } } P.push([P.at(-1)[0] + rr(-3, 3), P.at(-1)[1] + rr(-3, 3), t + rr(70, 260) + end]); return P; };

const KINDS = [], kind = (name, n, f) => KINDS.push({ name, n, f });
const oneLine = (o) => () => {
  const i = make(), a = rr(0, 6.28), len = rr(...o.len), ms = rr(...o.ms), [x, y] = inside(...right(), a, len), bow = o.bow ? rr(...o.bow) * pick([-1, 1]) : 0;
  const g = play(i, [finger(1, 20, line(Math.max(x, W * 0.52), y, a, len, ms, { bow, hook: o.hook ? rr(4, o.hook) : 0 }), { shake: o.shake || 0.6 })]), c = cuts(g)[0];
  if (names(g) !== 'line,cut') return names(g) || 'nothing'; const wrong = off(Math.atan2(c.y, c.x), a); if (wrong > (o.angle || 16)) return `${wrong.toFixed(0)} deg off`; if (Math.abs(c.len - len) > 10 + len * 0.16) return `len ${c.len.toFixed(0)} for ${len.toFixed(0)}`; return true;
};
kind('line, straight', 24, oneLine({ len: [60, 190], ms: [90, 260] }));
kind('line, short (26 to 45 px)', 20, oneLine({ len: [26, 45], ms: [40, 160], angle: 24 }));
kind('line, very fast (40 to 70 ms)', 20, oneLine({ len: [70, 200], ms: [40, 70] }));
kind('line, slow (450 to 700 ms)', 20, oneLine({ len: [60, 190], ms: [450, 700] }));
kind('line, curved', 24, oneLine({ len: [80, 190], ms: [90, 350], bow: [0.12, 0.42], angle: 20 }));
kind('line, shaky', 20, oneLine({ len: [70, 180], ms: [150, 500], shake: 3.2, angle: 20 }));
kind('line, with a hook where the finger leaves', 16, oneLine({ len: [80, 180], ms: [80, 200], hook: 16 }));
kind('zigzag without lifting, 2 to 6 lines', 24, () => {
  const i = make(), n = 2 + ((rnd() * 5) | 0), a = pick([Math.PI, Math.PI, 2.6, 3.7, 1.57, 2.2]), g = play(i, [finger(1, 20, zig(W * rr(0.75, 0.92), H * 0.62, a, rr(70, 160), rr(90, 260), n, { gap: pick([0, 0, 30, 60]) }))]), c = cuts(g);
  if (c.length !== n) return `${c.length} lines for ${n}`; for (let k = 1; k < n; k++) if (c[k].x * c[k - 1].x + c[k].y * c[k - 1].y > -0.5) return 'not one side then the other'; return names(g) === Array(n).fill('line,cut').join(',') || names(g);
});
kind('one side then the other, lifting each time', 20, () => {
  const i = make(), n = 2 + ((rnd() * 4) | 0), F = []; let t = 20, x = W * rr(0.78, 0.92), y = H * 0.62, k = -1; for (let q = 0; q < n; q++) { const len = rr(90, 190), ms = rr(70, 190); F.push(finger(q + 1, t, line(x, y, k < 0 ? Math.PI + rr(-0.25, 0.25) : rr(-0.25, 0.25), Math.min(len, k < 0 ? x - W * 0.3 : W - 12 - x), ms))); const e = F.at(-1).at(-1); x = e[3] + rr(-18, 18); y = e[4] + rr(-18, 18); t += ms + rr(70, 320); k = -k; }
  const g = play(i, F); return names(g) === Array(n).fill('line,cut').join(',') || names(g);
});
kind('finger at rest, then a line: loaded', 16, () => { const i = make(), a = rr(0, 6.28), len = rr(70, 180), [x, y] = inside(...right(), a, len), g = play(i, [finger(1, 20, line(Math.max(x, W * 0.52), y, a, len, rr(70, 260), { delay: rr(280, 1500) }), { shake: rr(0.4, 1.8) })]), c = cuts(g)[0]; return names(g) === 'load,line,cut' ? off(Math.atan2(c.y, c.x), a) < 18 || 'direction' : names(g); });
kind('finger at rest that drifts, then leaves: lowered', 12, () => { const i = make(), [x, y] = right(), d = rr(0, 14), a = rr(0, 6.28), g = play(i, [finger(1, 20, [[x, y, 0], [x + Math.cos(a) * d, y + Math.sin(a) * d, rr(900, 2500)]], { shake: 1.2 })]); return names(g) === 'load,lower' || names(g); });
kind('tap on the right: nothing', 14, () => { const i = make(), [x, y] = right(), g = play(i, [finger(1, 20, [[x, y, 0], [x + rr(-9, 9), y + rr(-9, 9), rr(30, 170)]])]); return names(g) === '' || names(g); });
kind('double tap on the left: parry', 30, () => { const i = make(), [x, y] = left(), d = rr(40, 130), gap = rr(35, 170), b = rr(40, 160), F = [finger(1, 20, [[x, y, 0], [x + rr(-7, 7), y + rr(-7, 7), d]]), finger(2, 20 + d + gap, [[x + rr(-20, 20), y + rr(-20, 20), 0], [x + rr(-22, 22), y + rr(-22, 22), b]])], g = play(i, F); if (names(g) !== 'parry') return names(g) || 'nothing'; return g[0].at - (20 + d + gap) < 18 || 'late'; });
kind('walk, lift, double tap at once, walk on', 14, () => { const i = make(), w = walk({ dur: 700 }), [x, y] = left(), e = w.at(-1)[2], d = rr(50, 110), g1 = rr(50, 140), g = play(i, [finger(1, 0, w), finger(2, e + rr(60, 200), [[x, y, 0], [x + 3, y + 2, d]])].concat([finger(3, e + 200 + d + g1, [[x + rr(-14, 14), y + rr(-14, 14), 0], [x + 4, y, 120], [x + 50, y - 20, 240], [x + 52, y - 22, 900]])])); return names(g) === 'parry' || names(g) || 'nothing'; });
kind('walk about: neither parry nor dodge', 30, () => { const i = make(), F = []; let t = 0; for (let k = 0, n = 1 + ((rnd() * 4) | 0); k < n; k++) { const w = walk(); F.push(finger(k + 1, t, w)); t += w.at(-1)[2] + rr(60, 700); } const g = play(i, F); return names(g) === '' || names(g); });
kind('a run that starts very fast and lasts', 16, () => { const i = make(), [x, y] = left(), a = rr(0, 6.28), l = rr(60, 130), s = rr(35, 90), g = play(i, [finger(1, 10, [[x, y, 0], [x + Math.cos(a) * l, y + Math.sin(a) * l, s], [x + Math.cos(a) * l, y + Math.sin(a) * l, s + rr(120, 1500)]])]), m = g.moves.find(([q]) => q > s + 30); if (names(g)) return names(g); return Math.hypot(m[1], m[2]) > 0.85 || 'does not run'; });
kind('small steps: pushes that stop before they leave', 14, () => { const i = make(), F = []; let t = 0; for (let k = 0; k < 3; k++) { const [x, y] = left(), a = rr(0, 6.28), l = rr(24, 50), s = rr(110, 220), e = s + rr(70, 200); F.push(finger(k + 1, t, [[x, y, 0], [x + Math.cos(a) * l, y + Math.sin(a) * l, s], [x + Math.cos(a) * l, y + Math.sin(a) * l, e]])); t += e + rr(120, 500); } const g = play(i, F); return names(g) === '' || names(g); });
kind('swipe on the left: dodge', 26, () => { const i = make(), a = rr(0, 6.28), l = rr(48, 140), x = Math.max(20 - Math.min(0, Math.cos(a) * l), left()[0]), y = left()[1], g = play(i, [finger(1, 20, [[x, y, 0], [x + Math.cos(a) * l * 0.35, y - Math.sin(a) * l * 0.35, 30], [x + Math.cos(a) * l, y - Math.sin(a) * l, rr(65, 170)]])]); if (names(g) !== 'dodge') return names(g) || 'nothing'; return off(Math.atan2(g[0].y, g[0].x), a) < 20 || 'direction'; });
kind('a swipe thrown while running: dodge', 14, () => { const i = make(), [x, y] = left(), a = rr(0, 6.28), b = a + rr(1.2, 5), l = rr(70, 130), r = rr(700, 1800), x1 = x + Math.cos(a) * 50, y1 = y + Math.sin(a) * 50, g = play(i, [finger(1, 20, [[x, y, 0], [x1, y1, 110], [x1, y1, r], [x1 + Math.cos(b) * l, y1 + Math.sin(b) * l, r + rr(70, 120)]])]); return names(g) === 'dodge' || names(g) || 'nothing'; });
kind('both thumbs: walks while it draws', 20, () => { const i = make(), n = 1 + ((rnd() * 4) | 0), g = play(i, [finger(1, 0, walk({ dur: 1800 })), finger(2, rr(200, 700), zig(W * 0.85, H * 0.62, Math.PI, rr(80, 140), rr(110, 220), n))]); if (names(g) !== Array(n).fill('line,cut').join(',')) return names(g); const m = g.moves.filter(([q]) => q > 200 && q < 1700).some((q) => Math.hypot(q[1], q[2]) > 0.4); return m || 'does not walk'; });
kind('both thumbs: parry just after a line, line just after a parry', 14, () => { const i = make(), [x, y] = left(), t = rr(120, 320), g = play(i, [finger(1, 20, line(W * 0.88, H * 0.6, Math.PI, 130, 120)), finger(2, t, [[x, y, 0], [x + 2, y, 70]]), finger(3, t + rr(110, 260), [[x + 9, y - 7, 0], [x + 9, y - 7, 80]]), finger(4, t + 340, line(W * 0.6, H * 0.6, 0, 120, 120))]); return names(g) === 'line,cut,parry,line,cut' || names(g); });
kind('a thumb against the edge still leads both ways', 12, () => { const i = make(), side = pick([-1, 1]), x = rr(6, 26), y = H * 0.75, to = side < 0 ? 1 : x + 60, g = play(i, [finger(1, 10, [[x, y, 0], [to, y, 160], [to, y, 900]])]), m = g.moves.find(([q]) => q > 500); return names(g) ? names(g) : Math.sign(m[1]) === side && Math.abs(m[1]) > 0.3 || 'does not lead: ' + m[1].toFixed(2); });
kind('a palm that rests, a thumb that draws', 10, () => { const i = make(), g = play(i, [finger(1, 0, [[W - 8, H * 0.8, 0], [W - 9, H * 0.8 + 3, 2200]], { shake: 0.5 }), finger(2, 900, line(W * 0.85, H * 0.6, Math.PI, 120, 140))]); return names(g.filter((e) => e.at > 850)).replace(/^lower,/, '') === 'line,cut' || names(g); });
kind('five taps in a panic: two parries, no more', 8, () => { const i = make(), [x, y] = left(), F = []; let t = 10; for (let k = 0; k < 5; k++) { const d = rr(40, 80); F.push(finger(k + 1, t, [[x + rr(-9, 9), y + rr(-9, 9), 0], [x + rr(-9, 9), y + rr(-9, 9), d]])); t += d + rr(50, 110); } return names(play(i, F)) === 'parry,parry' || 'other'; });

let all = 0, good = 0; const rows = []; for (const k of KINDS) { let ok = 0; const bad = {}; for (let n = 0; n < k.n; n++) { const r = k.f(); if (r === true) ok++; else bad[r] = (bad[r] || 0) + 1; } all += k.n; good += ok; rows.push([k.name, ok, k.n, Object.entries(bad).map(([a, b]) => `${a}${b > 1 ? ' x' + b : ''}`).join('; ')]); }
for (const [a, b, c, d] of rows) console.log(`${a.padEnd(62)} ${String(b).padStart(3)} / ${String(c).padEnd(3)} ${d}`); console.log(`${good} gestures of ${all} understood as they were meant: ${((100 * good) / all).toFixed(1)} %`);

// ---- what is exact
const t = (name, f) => { f(); console.log('ok', name); }, fresh = () => { W = 390; H = 844; T = 5000; return new Input(el, { ring: false, clock: () => T }); };
t('the blow is said at the twentieth pixel, not when the finger leaves', () => { const i = fresh(); i.sim.down(1, 300, 600, T); i.sim.move(1, 285, 600, T += 10); assert.equal(names(i.poll().filter((e) => e.type !== 'any')), ''); i.sim.move(1, 279, 600, T += 6); const e = i.poll()[0]; assert.equal(e.type, 'line'); assert.ok(e.x < -0.99 && e.len >= 20 && e.id > 0); });
t('up the screen is y > 0', () => { const i = fresh(); i.sim.play(1, [[300, 600, T], [300, 520, T + 60]]); assert.ok(cuts(i.poll())[0].y > 0.99); i.sim.down(2, 90, 650, T); i.sim.move(2, 90, 600, T += 200); i.poll(); assert.ok(i.move.y > 0.8); });
t('the stick follows a thumb that goes too far, and turns at once; nothing moves in the dead zone', () => { const i = fresh(); i.sim.down(1, 60, 650, T); i.sim.move(1, 64, 650, T += 40); i.poll(); assert.equal(i.move.x, 0); i.sim.move(1, 190, 650, T += 400); i.poll(); assert.ok(Math.abs(i.move.x - 1) < 1e-6); i.sim.move(1, 120, 650, T += 100); i.poll(); assert.ok(i.move.x < -0.1); });
t('a finger taken away by the phone: no blow it did not want, nothing stays up', () => { const i = fresh(); i.sim.down(1, 300, 600, T); T += 300; i.poll(); i.lift(1, T, true); assert.equal(names(i.poll()), 'lower'); i.sim.down(2, 90, 600, T); T += 30; i.lift(2, T, true); i.sim.down(2, 90, 600, T += 60); assert.equal(names(i.poll().filter((e) => e.type !== 'any')), ''); });
t('switched off: nothing; on again: clean', () => { const i = fresh(); i.sim.down(1, 90, 650, T); i.sim.move(1, 140, 650, T += 100); i.enabled = false; assert.equal(i.poll().length, 0); assert.equal(i.move.x, 0); i.enabled = true; assert.equal(i.poll().length, 0); });
t('bots: stick, line, load, lower, parry, flick', () => { const i = fresh(); i.sim.stick(0.5, -0.5); i.poll(); assert.equal(i.move.y, -0.5); i.sim.line(-3, 0, 120, 100); let o = i.poll(); assert.equal(names(o), 'line'); assert.equal(o[0].x, -1); T += 50; o = i.poll(); assert.equal(o[0].type, 'grow'); T += 60; o = i.poll(); assert.equal(names(o), 'cut'); assert.equal(o[0].len, 120); i.sim.load(); i.sim.lower(); i.sim.parry(); i.sim.flick(3, 4); o = i.poll(); assert.equal(names(o), 'load,lower,parry,dodge'); assert.ok(Math.abs(o[3].x - 0.6) < 1e-9); i.sim.stick(); i.poll(); assert.equal(i.move.y, 0); });
t('nothing is allocated when nothing happens', () => { const i = fresh(); assert.equal(i.poll(), i.poll()); });
assert.ok(all >= 300 && good / all >= 0.98, 'under 98 %');
