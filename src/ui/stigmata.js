import { xOf, yOf } from '../core/glass.js';
import { HEART, chart, costs } from '../data/stigmata.js';
import { held } from '../data/graces.js';
import { wakes } from '../data/survivors.js';
import { profile as mine } from '../game/profile.js';
import { CHARTED, clears, level, raise, ranks, stops, worth } from '../game/stigmata.js';
import { plate } from './closer.js';
import { company } from './company.js';
import { COLD, Sheet, grid, image, level as shade, tones } from './press.js';
import { Say } from './say.js';
import { REST, Steles } from './steles.js';
import { Word } from './word.js';

// The marks of each survivor, over the first screen or over the one that says he is dead: he stands there in the dark, and his chart is drawn over him, as in the old books that showed which star rules which part of a man. One touches a mark to read it, and pays to have it engraved.
//   await stigmata(ui, { host, leave })      over host, until he goes back. leave: what the way out is called, the first screen by default
//   who: this one at once, without the choice, and only one way out (sleepers.js). -> whoever was there last
//   He chooses one of them first (company.js), and then goes from one to the next with the arrows or a finger: the statue is pushed aside, the next one comes (steles.js). The left plate always leads back to the choice. The other one leads out, unless there is something to be done with the mark he reads: a touch beside the marks lets go of it.
//   A mark is a small round picture, those of the gates are lozenges, and those halfway between two lines are square. Its ring is in as many parts as it can be raised, and each of them lights up in turn. Nothing blinks.
//   Upright: his name and what the White Lady holds are above, what a mark does under it. On its side: the chart lies down on the left, the words are on the right.
const COMES = 0.4, EACH = 0.09, RUNS = 0.34, BURNS = 0.7;          // seconds: a ring of marks comes out of the dark, from one ring to the next; the light runs along the line, and the mark burns
const LIT = { far: 0.34, near: 0.7, had: 1.1, on: 0.24 }, SWIPE = 46, LEAVES = 0.22;
const HAND = -1;          // which way a finger goes: -1, the statue follows it, and to the left comes the next one. 1: to the left is the same as the left arrow
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), soft = (t) => t * t * (3 - 2 * t), make = (cls, css = '', tag = 'div') => { const e = document.createElement(tag); e.className = cls; e.style.cssText = css; return e; };
const arrow = (d) => `<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="${d < 0 ? 'M15 4 7 12l8 8' : 'M9 4l8 8-8 8'}"/></svg>`;

// One mark. n: dots across. of: in how many parts its ring is.
class Seal extends Sheet {
  constructor(img, n, of, shape = '') {
    const gate = shape === 'lozenge', square = shape === 'square';
    super(n, n); const c = (n - 1) / 2, r = c - 2.2, m = Math.round(r * 2) - 3, t = img ? tones(img, m, m, 22, 40, 244, 244, 0.7) : null, o = Math.round(c - m / 2 + 0.5); this.of = of; this.was = ''; this.pic = new Uint8Array(n * n); this.ring = new Int8Array(n * n).fill(-1); this.halo = new Uint8Array(n * n);
    for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++) {
      const dx = x - c, dy = y - c, d = gate ? (Math.abs(dx) + Math.abs(dy)) * 0.98 : square ? Math.max(Math.abs(dx), Math.abs(dy)) : Math.hypot(dx, dy), u = x - o, v = y - o; if (d < r - 2 && u >= 0 && v >= 0 && u < m && v < m) this.pic[i] = t ? Math.min(255, t[v * m + u] * clamp((r - 2 - d) / 3 + 0.35)) : 0;
      if (Math.abs(d - r + 0.5) < (gate ? 0.85 : 0.58)) { const a = (Math.atan2(dx, -dy) / (Math.PI * 2) + 1) % 1, k = Math.floor(a * of), edge = Math.min(a * of - k, k + 1 - a * of) / of; this.ring[i] = of > 1 && edge * 2 * Math.PI * r < 1.4 ? -1 : k; } if (d < r - 0.4) this.halo[i] = 1; if (Math.abs(d - r - 1.7) < 0.6) this.halo[i] = 2;
    }
  }
  // k: how much light falls on it. had: how many parts of its ring are lit. on: it is the one he reads.
  draw(k, had, on) {
    k = Math.round(k * 24) / 24; const key = `${k}|${had}|${on}`; if (key === this.was) return; this.was = key; const { px, w, h, pic, ring, halo } = this, open = k > LIT.near - 0.14;
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) px[i] = ring[i] >= 0 ? (k < 0.05 ? 0 : ring[i] < had ? COLD[3] : COLD[open ? 2 : 1]) : halo[i] === 2 ? (on && k > 0.05 ? COLD[3] : 0) : halo[i] ? COLD[shade(x, y, Math.min(255, pic[i] * k * 1.15) | 0)] || (k < 0.05 ? 0 : 0xff0d0c0c) : 0; this.put();
  }
}

export async function stigmata(ui, { host = ui.screen, profile = ui.profile || mine, leave = ui.texts.DAILY.home, who = null } = {}) {
  const was = { keys: host.keys, refit: host.refit }, all = CHARTED.filter((id) => wakes(profile, id)), last = all.reduce((a, b) => (profile.top('up_at.' + b) > profile.top('up_at.' + a) ? b : a), all[0]), el = make('marks8', 'opacity:0'), at = { who: who && all.includes(who) ? who : last, on: null, only: !!who }; await ui.fonts; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', ui.texts.STIGMATA.title); host.append(el);
  // The keys and the turning of the screen go to whichever page is there.
  host.keys = { left: () => el.keys?.left?.(), right: () => el.keys?.right?.(), up: () => el.keys?.up?.(), down: () => el.keys?.down?.(), ok: () => el.keys?.ok?.(), no: () => el.keys?.no?.() }; host.refit = () => el.refit?.(); ui.clock.run(ui.still ? 0.02 : 0.25, (k) => { el.style.opacity = k; });
  let how = null, still = false; if (who) await stands(ui, el, profile, all, at, leave); else for (;;) {
    how = await company(ui, el, { profile, last: at.who, leave, still }); still = how === 'again'; if (still) continue; if (!how || !el.isConnected) break; if (how !== at.who) at.on = null; at.who = how;
    how = await stands(ui, el, profile, all, at, leave); if (how !== 'choose' || !el.isConnected) break;
  }
  host.keys = was.keys; host.refit = was.refit; el.style.pointerEvents = 'none'; await ui.clock.run(ui.still ? 0.02 : 0.25, (k) => { el.style.opacity = 1 - k; }); el.remove(); return at.who;
}

// Where everything is, for this screen.
function measures(ui) {
  const { flat, safe } = ui, tight = ui.vh < 720, side = flat ? Math.min(310, ui.vw * 0.36) : 0, W = flat ? ui.vw - safe.l - safe.r - side - 20 : ui.vw, X = flat ? safe.l : 0, px = flat ? ui.vw - safe.r - side - 6 : (ui.vw - Math.min(ui.vw - 28, 440)) / 2, pw = flat ? side : Math.min(ui.vw - 28, 440), low = safe.b + (flat ? 12 : tight ? 12 : 26), says = tight ? 98 : 118, head = safe.t + (flat ? 14 : tight ? 70 : 96);
  const top = flat ? safe.t + 4 : head, foot = flat ? safe.b + 4 : low + 68 + says, high = ui.vh - top - foot, cx = X + W / 2, cy = top + high / 2; return { tight, W, X, px, pw, low, says, top, high, cx, cy };
}

// One of them after the other, until he goes back to the choice or out. The statues stay while the marks change.
async function stands(ui, el, profile, all, at, leave) {
  const { clock, texts, flat, safe } = ui; let how = 'again', first = true;
  while (how === 'again' && el.isConnected) {
    const m = measures(ui), room = make('room8'), steles = new Steles(ui, room, { cx: m.cx, top: flat ? safe.t + 2 : m.top - 20, foot: m.top + m.high + (flat ? -4 : 4), wide: Math.min(flat ? m.high * 0.92 : ui.vw, 440) }), bars = make('turns8', flat ? `left:${m.px}px;width:${m.pw}px;top:${safe.t + 14}px` : `left:0;width:${ui.vw}px;top:${safe.t + (m.tight ? 10 : 24)}px`); let page = null, moving = false, next = 0, over = false; el.append(room);
    const beside = (n) => all[(all.indexOf(at.who) + n + all.length) % all.length], calls = () => { for (const b of bars.children) b.setAttribute('aria-label', texts.SURVIVORS[beside(+b.dataset.n)].name); };
    // Asked for once more while they move: it goes on in the same way as soon as he has stopped.
    const turn = (n) => { if (over || all.length < 2 || page?.busy || (!moving && !page?.ends)) return; ui.sound('ui_tick', { gain: 0.5 }); if (moving) { next = n; return; } page.ends({ turn: n }); };
    if (all.length > 1) { for (const n of [-1, 1]) { const b = make('turn8', n < 0 ? 'left:2px' : 'right:2px', 'button'); b.type = 'button'; b.dataset.n = n; b.innerHTML = arrow(n); ui.tap(b, () => turn(n), { sound: null }); bars.append(b); } calls(); room.append(bars); }
    let from = null; room.addEventListener('pointerdown', (e) => { from = [xOf(e), yOf(e)]; }); room.addEventListener('pointerup', (e) => { if (!from) return; const dx = xOf(e) - from[0], dy = yOf(e) - from[1]; from = null; if (Math.abs(dx) > SWIPE && Math.abs(dx) > 2 * Math.abs(dy)) turn(Math.sign(dx) * HAND); else if (Math.hypot(dx, dy) < 12 && !e.target.closest?.('button') && !moving) page?.lets(); });
    el.refit = () => { over = true; answer(); }; el.keys = {}; let answer; const turned = new Promise((ok) => { answer = ok; });
    clock.add((dt) => { if (!room.isConnected) return false; steles.step(dt); });
    // He is there, and his marks come over him.
    const slow = first && !ui.still; page = lies(ui, el, room, profile, at, m, leave, !first); first = false; steles.stands(at.who, slow ? 0 : REST).then(() => slow && clock.run(0.5, (k) => { if (!moving) steles.lit(soft(k) * REST); })).catch(() => {});
    for (;;) {
      page = await page; const cuts = setTimeout(() => { for (const n of [1, -1]) steles.ready(beside(n)).catch(() => {}); }, 900); page.shows(); how = await Promise.race([page.done, turned.then(() => 'again')]); clearTimeout(cuts); if (!how?.turn) break; moving = true;
      for (let n = how.turn; n; n = next) { next = 0; at.who = beside(n); at.on = null; calls(); const said = lies(ui, el, room, profile, at, m, leave); page = null; 
        await Promise.race([steles.slides(at.who, -n, async () => { const p = await said; if (!next && !over) { page = p; p.shows(); } }).catch(() => steles.stands(at.who).catch(() => {})), turned]); if (over) break;
        if (!next) page = await said; else if (page) { page.ends({ turn: next }); await page.done; } else (await said).drops();
      }
      moving = false; if (over) { how = 'again'; break; }
    }
    over = true; room.remove();
  }
  el.keys = null; el.refit = null; return how;
}

// The marks of one of them, over his statue. shows(): they come, once, however often it is asked for. done: { turn }, 'choose', 'back', 'again'.
async function lies(ui, el, room, profile, at, m, leave, turned = false) {
  const { clock, texts, flat, safe } = ui, T = texts.STIGMATA, { who } = at, c = chart(who), { tight, W, X, px, pw, low, says, top, high, cx, cy } = m, d = grid.dot, page = make('page8 shut8', 'opacity:0');
  let had = ranks(profile, who), open = true, seen = false, answer, busy = false, asks = false; const done = new Promise((ok) => { answer = ok; }), ends = (how) => { if (!open) return; open = false; page.classList.add('shut8'); el.keys = {}; const all = how.turn ? page : room, from = +all.style.opacity || +!how.turn; clock.run(ui.still ? 0.02 : LEAVES, (k) => { all.style.opacity = from * (1 - k); }).then(() => { page.remove(); answer(how); }); };
  // ---- where everything is
  const ry0 = (flat ? W : high) / 2 - 30, rx0 = (flat ? high : W) / 2 - 27, rx = Math.min(rx0, 188), ry = Math.min(ry0, rx * 1.62), put = (s) => (flat ? [cx - s.y * ry, cy + s.x * rx] : [cx + s.x * rx, cy + s.y * ry]);
  const spots = Object.values(c.at), place = Object.fromEntries(spots.map((s) => [s.id, put(s)])); let gap = 99; for (const a of spots) for (const b of spots) if (a !== b) gap = Math.min(gap, Math.hypot(place[a.id][0] - place[b.id][0], place[a.id][1] - place[b.id][1])); const unit = Math.min(46, gap * 0.94), big = (s) => unit * (s.ring === 5 ? 1.32 : s.bridge ? 0.74 : s.ring === 4 ? 1.12 : s.mark.card ? 1.02 : 0.86);
  // ---- the lines
  const pics = await Promise.all(c.ids.map((id) => image(`${ui.base}ui/cards/${c.at[id].mark.art}.webp`)));
  const lines = new Sheet(Math.round(W / d), Math.round(high / d)); lines.canvas.classList.add('at'); lines.canvas.style.left = `${X}px`; lines.canvas.style.top = `${top}px`; page.append(lines.canvas);
  // Each line: { a, b, dots }. It is bright between two marks he has, pale where he can go, and hardly there elsewhere.
  const segs = c.lines.map(([a, b]) => { const [ax, ay] = place[a], [bx, by] = place[b], n = Math.round(Math.hypot(bx - ax, by - ay) / d), dots = []; for (let i = 0; i <= n; i++) dots.push([Math.round((ax + ((bx - ax) * i) / n - X) / d), Math.round((ay + ((by - ay) * i) / n - top) / d)]); return { a, b, dots }; }), has = (id) => id === HEART || had[id] > 0; let drawn = '';
  const draws = (come, run = null) => {
    const key = `${come.toFixed(2)}|${run ? run.k.toFixed(2) : ''}|${level(had)}`; if (key === drawn) return; drawn = key; const { px: p, w, h } = lines; p.fill(0); const dot = (x, y, c2) => { if (x >= 0 && y >= 0 && x < w && y < h) p[y * w + x] = c2; };
    for (const { a, b, dots } of segs) { const A = has(a), B = has(b), both = A && B, one = A || B, r = Math.max(c.at[a].ring ?? -1, c.at[b].ring ?? -1), k = soft(clamp((come - r * EACH) / COMES)); dots.forEach(([x, y], i) => { if (i > dots.length * k) return; if (both) { dot(x, y, COLD[3]); dot(x + 1, y, COLD[2]); } else if (one ? i % 3 < 2 : i % 6 === 0) dot(x, y, COLD[2]); }); }
    if (run) for (const s of run.from) { const { dots } = s, n = dots.length, to = run.k * n; dots.forEach(([x, y], i) => { const q = s.b === run.id ? i : n - 1 - i; if (q <= to) { dot(x, y, COLD[3]); dot(x + 1, y, COLD[3]); if (to - q < 7) { dot(x, y + 1, COLD[3]); dot(x + 1, y + 1, COLD[3]); } } }); } lines.put();
  };
  // ---- the marks
  const touch = Math.min(46, gap), cells = []; for (const [i, id] of c.ids.entries()) {
    if (i % 4 === 3) await clock.wait(0.001);          // a few of them in each picture: nothing stops while they are made
    const s = c.at[id], n = Math.round(big(s) / d) | 1, seal = new Seal(pics[i], n, s.mark.tiers.length, s.ring === 5 ? 'lozenge' : s.bridge ? 'square' : ''), [x, y] = place[id], b = make('mark8', `left:${x - touch / 2}px;top:${y - touch / 2}px;width:${touch}px;height:${touch}px`, 'button'); b.type = 'button'; b.append(seal.canvas); page.append(b); const q = { id, s, b, seal, v: 0, burn: 0, on: false }; b.onlit = (on) => { q.on = on; }; ui.tap(b, () => reads(id), { sound: 'ui_tick' }); cells.push(q);
  }
  const cell = Object.fromEntries(cells.map((q) => [q.id, q]));
  const heart = make('mark8 heart8', `left:${place[HEART][0] - 26}px;top:${place[HEART][1] - 26}px;width:52px;height:52px`, 'button'), core = new Seal(null, Math.round((unit * 1.12) / d) | 1, 1); heart.type = 'button'; heart.append(core.canvas); let count = null; page.append(heart); ui.tap(heart, () => reads(HEART), { sound: 'ui_tick' });
  // ---- who he is, and what there is to spend
  const names = texts.SURVIVORS[who].name, title = new Word(names, { face: 'small', size: flat || tight ? 32 : 38, seed: names.length + 3, width: pw, worn: 0.2 }).set(1, 1.2), bank = make('bank8'), box = make('head8', flat ? `left:${px}px;width:${pw}px;top:${safe.t + 14}px` : `left:0;width:${ui.vw}px;top:${safe.t + (tight ? 10 : 24)}px`); box.append(title.el, bank); page.append(box);
  // ---- what the one he has touched does
  const about = make('about about8', `left:${px}px;width:${pw}px;height:${flat ? ui.vh - safe.t - low - 52 - 98 : says}px;${flat ? `top:${safe.t + 92}px` : `bottom:${low + 68}px`}`), ways = make('ways3', flat ? `left:${px}px;right:auto;width:${pw}px;bottom:${low}px` : `bottom:${low}px`); page.append(about, ways);
  const words = (s, n) => { const { mark } = s; if (mark.card) return texts.CARDS[mark.card].effects?.[n - 1] || texts.CARDS[mark.card].line; const { line } = T.marks[s.id]; return texts.fill(Array.isArray(line) ? line[n - 1] : line, { n: mark.n?.[n - 1] ?? '' }); }, called = (s) => (s.mark.card ? texts.CARDS[s.mark.card].name : T.marks[s.id].name), sum = (n, a, b) => texts.fill(n === 1 ? b : a, { n });
  const tells = (name, l) => { const w = name && new Word(name, { face: 'small', size: flat || tight ? 25 : 28, width: pw, seed: name.length + 2, worn: 0.2 }).set(1, 1.15), s = l.filter(([t]) => t).map(([t, cls = '']) => new Say(t, cls)); about.replaceChildren(...(w ? [w.el] : []), ...s.map((q) => q.el)); for (const q of s) q.set(1); };
  const outs = () => [...(at.only ? [] : [[T.choose, () => { ui.sound('ui_tick', { gain: 0.5 }); ends('choose'); }]]), [leave, () => { ui.sound('ui_tick', { gain: 0.5 }); ends('back'); }]], press = (l) => ways.replaceChildren(...l.map(([text, fn, main, off]) => { const b = plate(ui, text, fn, { main, size: flat ? 21 : 24, wide: main ? Math.min(226, pw - 146) : Math.min(166, (pw - 10) / 2 + (l.length > 1 && l[1][2] ? -40 : 0)) }); b.classList.toggle('off', !!off); return b; })), back = outs()[0];
  function reads(id) {
    if (busy) return; asks = false; at.on = id; if (!id) { tells(null, [[held(profile) || level(had) ? T.touch : T.first]]); press(outs()); return; }
    if (id === HEART) { const n = worth(profile, who); tells(texts.fill(T.level, { n: level(had) }), [[texts.SURVIVORS[who].gift], [texts.SURVIVORS[who].lack, 'dim']]); press(n ? [back, [T.clear, erases, true]] : outs()); return; }
    const s = c.at[id], n = had[id] || 0, no = stops(profile, who, id, had), price = costs(s, n), more = n && no !== 'full' ? (s.mark.n ? texts.fill(T.then, { n: s.mark.n[n] }) : s.mark.card || Array.isArray(T.marks[id].line) ? texts.fill(T.next, { line: words(s, n + 1) }) : '') : ''; tells(called(s), [[words(s, n || 1)], [more, 'dim'], no === 'far' ? [T.far, 'red'] : no === 'dear' ? [texts.fill(T.dear, { n: price - held(profile) }), 'red'] : no === 'full' ? [T.full, 'dim'] : ['']]); press(no === 'full' || no === 'far' ? outs() : [back, [texts.fill(T.raise, { n: price }), () => raises(id), true, no === 'dear']]);
  }
  function erases() { if (busy) return; const n = worth(profile, who); asks = true; tells(null, [[texts.fill(T.clears, { n })]]); press([[T.no, () => reads(HEART)], [T.yes, () => { clears(profile, who); had = {}; ui.sound('ui_confirm', { gain: 0.5, rate: 0.6 }); ui.audio?.play?.('light_out', { gain: 0.35, rate: 0.7 }); ui.buzz([20, 40, 12]); shows(); reads(HEART); }, true]]); }
  // Paid at once. The light leaves the marks beside it that he has already, and goes into this one.
  async function raises(id) {
    if (busy) return; const first = !had[id], froms = segs.filter((s) => (s.a === id && has(s.b)) || (s.b === id && has(s.a))); if (!raise(profile, who, id)) { ui.sound('ui_tick', { gain: 0.4, rate: 0.5 }); ui.buzz(8); return; }
    busy = true; ui.sound('ui_confirm', { gain: 0.5, rate: 0.8 }); ui.buzz([10, 30, 10]); shows(true); if (first) await clock.run(ui.still ? 0.02 : RUNS, (k) => draws(99, { id, from: froms, k })); if (!page.isConnected) return; had = ranks(profile, who); busy = false; cell[id].burn = 1; ui.audio?.stuff?.('nail', { dur: 0.3, gain: 0.3, rate: 0.7 }); ui.audio?.play?.('light_in', { gain: 0.3, rate: 0.95 }); ui.buzz([24, 30, 14]); shows(); reads(id);
  }
  function shows(paid = false) { const n = held(profile); const s = new Say(sum(n, T.bank, T.bank1), 'gothic', { size: 21 }); s.set(1); bank.replaceChildren(s.el); if (paid) return; const k = String(level(had)); if (count?.text !== k) { count?.el.remove(); count = new Word(k, { face: 'small', size: 30, width: 80, seed: 6, worn: 0.1 }).set(1, 1.3); heart.append(count.el); } for (const q of cells) q.b.setAttribute('aria-label', `${called(q.s)}. ${had[q.id] || 0} / ${q.s.mark.tiers.length}`); heart.setAttribute('aria-label', texts.fill(T.level, { n: k })); }
  shows(); reads(at.on);
  // ---- it comes out of the dark from the middle
  let t = turned && at.on ? 99 : 0; const lives = () => clock.add((dt) => {
    if (!page.isConnected) return false; t += dt; const T0 = ui.still ? 99 : t; if (!busy) draws(T0); core.draw(soft(clamp(T0 / COMES)), 1, at.on === HEART);
    for (const q of cells) { const n = had[q.id] || 0, reach = n || stops(profile, who, q.id, had) !== 'far', to = (n ? LIT.had : reach ? LIT.near : LIT.far) + (q.on || at.on === q.id ? LIT.on : 0), a = soft(clamp((T0 - q.s.ring * EACH) / COMES)); if (q.burn > 0) q.burn = Math.max(0, q.burn - dt / BURNS); q.v += (to * a - q.v) * (ui.still ? 1 : Math.min(1, dt * 10)); q.seal.draw(q.v + soft(q.burn) * 1.4, a > 0.5 ? n : 0, at.on === q.id); }
  });
  // With keys: the nearest mark in that direction.
  const goes = (dx, dy) => { const [x, y] = place[at.on || HEART]; let best = null, far = 1e9; for (const s of spots) { if (s.id === (at.on || HEART)) continue; const [u, v] = place[s.id], a = (u - x) * dx + (v - y) * dy, b = Math.abs((u - x) * dy) + Math.abs((v - y) * dx); if (a > 4 && a + b * 2 < far) { far = a + b * 2; best = s.id; } } if (best) reads(best); };
  room.append(page); return {
    done, ends, get busy() { return busy; }, lets: () => { if (open && !busy && at.on) { ui.sound('ui_tick', { gain: 0.4 }); reads(null); } }, drops: () => { open = false; page.remove(); },
    shows() { if (!open || seen) return; seen = true; page.classList.remove('shut8'); el.keys = { left: () => goes(-1, 0), right: () => goes(1, 0), up: () => goes(0, -1), down: () => goes(0, 1), ok: () => ways.lastChild?.click(), no: () => (asks ? reads(HEART) : at.on ? reads(null) : ends('choose')) }; lives(); clock.run(ui.still || turned ? 0.02 : 0.3, (k) => { if (open) page.style.opacity = k; }); },
  };
}
