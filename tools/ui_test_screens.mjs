// Every screen of the interface with a real finger (touch events of the browser), in real time: answers, delays, second thoughts.
//   npx vite --port 5204   then   node tools/ui_test_screens.mjs [http://localhost:5204] [path of Chrome]
//   STILL=1 : the same for somebody who has asked the phone for less motion.   ONLY=tomb,loot : only these screens
import { chromium } from 'playwright-core';
const base = process.argv[2] || 'http://localhost:5204', exe = process.argv[3] || '/usr/bin/google-chrome';
const b = await chromium.launch({ executablePath: exe, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, reducedMotion: process.env.STILL ? 'reduce' : 'no-preference' }), p = await ctx.newPage(), cdp = await ctx.newCDPSession(p);
const errors = []; p.on('pageerror', (e) => errors.push(String(e))); p.on('console', (m) => { if (/warn|error/.test(m.type()) && !/404|favicon/.test(m.text())) errors.push(m.text()); });
const only = process.env.ONLY?.split(','), want = (n) => !only || only.includes(n); let bad = 0; const ok = (t, name, more = '') => { if (!t) bad++; console.log((t ? 'ok   ' : 'FAIL ') + name + (more === '' ? '' : '  ' + more)); };
const wait = (ms) => p.waitForTimeout(ms), ev = (f, a) => p.evaluate(f, a), touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
const tap = async (x, y, ms = 40) => { await touch('touchStart', x, y); await wait(ms); await touch('touchEnd'); };
const swipe = async (x0, y0, x1, y1) => { await touch('touchStart', x0, y0); for (let i = 1; i <= 5; i++) { await touch('touchMove', x0 + ((x1 - x0) * i) / 5, y0 + ((y1 - y0) * i) / 5); await wait(12); } await touch('touchEnd'); };
const spot = (sel, label) => ev(([s, l]) => { const e = [...document.querySelectorAll('.veil ' + s)].filter((n) => n.getClientRects().length && getComputedStyle(n).pointerEvents !== 'none' && (!l || (n.getAttribute('aria-label') || '').includes(l))).pop(); if (!e) return null; const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width, r.height]; }, [sel, label]);
const press = async (label, sel = 'button') => { const s = await spot(sel, label); if (!s) throw new Error('no ' + label); await tap(s[0], s[1]); return s; };
const start = (name, o) => ev(([n, o]) => { window.R = undefined; window.DONE = 0; T.ui.started = true; const t = performance.now(), r = T.ui[n](o && o.known ? { ...o, known: new Set(o.known) } : o); r?.then?.((v) => { window.R = v; window.DONE = performance.now() - t; }); }, [name, o]);
const result = async (ms = 4000) => { await p.waitForFunction('window.DONE>0', null, { timeout: ms }).catch(() => {}); return ev(() => [window.R, window.DONE]); };
const closed = (ms = 3000) => p.waitForFunction('!T.ui.busy', null, { timeout: ms }).then(() => true, () => false);

await p.goto(base + '/sandbox/ui.html'); await p.waitForFunction('window.READY===true');

const two = { items: [{ kind: 'relic', id: 'bague' }, { kind: 'weapon', id: 'hache' }], known: ['bague'] };
let r;

// title: the whole paper is the button; it waits for what it is told to wait for
if (want('title')) {
  await ev(() => { window.READYGAME = new Promise((r) => { window.release = r; }); window.R = 0; T.ui.title({ deaths: 12, ready: window.READYGAME }).then(() => { window.R = 'played'; }); });
  await wait(700); await tap(200, 640); await wait(6500); ok((await ev(() => window.R)) === 0, 'title: the open eye waits while the game loads');
  await ev(() => window.release()); await wait(4800); ok((await ev(() => window.R)) === 'played' && (await closed()), 'title: then one falls in'); ok(await ev(() => T.audio.playing), 'title: the tap has given the sound');
  await start('title', { deaths: 3 }); await wait(500); const ear = await spot('.icon', 'Sound'); ok(ear && Math.min(ear[2], ear[3]) >= 44, 'title: the ear is a thumb wide'); await tap(ear[0], ear[1]); await wait(80); ok((await ev(() => [T.ui.settings.sound, T.audio.on, T.ui.busy].join())) === 'false,false,true', 'title: the ear shuts the sound and nothing else'); await tap(ear[0], ear[1]); await wait(60); ok(await ev(() => T.audio.on), 'title: and gives it back');
  await ev(() => T.ui.close());
}

// loot
if (want('loot')) {
  await start('loot', two); await wait(500); await press('Black Bone Ring', '.plate button'); await wait(420); ok(await ev(() => !!document.querySelector('.slip .text')), 'loot: the first tap looks'); await swipe(300, 300, 120, 305); await wait(450);
  ok((await ev(() => document.querySelector('.slip .text')?.getAttribute('aria-label'))) === 'You do not know yet.', 'loot: a swipe shows the other hand, inked out'); await press('Take'); r = await result(); ok(r[0] === 'hache' && (await closed()), 'loot: Take takes what is looked at', String(r[0]));
  await start('loot', two); await wait(600); await press('Leave'); r = await result(); ok(r[0] === null && (await closed()), 'loot: Leave leaves');
  await start('loot', two); await wait(600); const q = await spot('button', 'Leave'); await touch('touchStart', q[0], q[1]); await wait(40); await touch('touchMove', q[0], q[1] - 180); await wait(40); await touch('touchEnd'); await wait(300); ok((await ev(() => window.DONE)) === 0 && (await ev(() => T.ui.busy)), 'loot: a finger that slides away has changed its mind');
  await tap(q[0], q[1], 0); r = await result(); ok(r[0] === null, 'loot: a tap without duration counts'); await closed();
  await start('loot', { items: [] }); r = await result(); ok(r[0] === null, 'loot: nothing to show, nothing shown');
}

// the black page
if (want('page')) {
  await start('page'); await wait(900); await press('Yes'); r = await result(); ok(r[0] === true, 'page: Yes'); for (const k of ['won', 'lost', 'spent']) { if (k !== 'won') { await start('page'); await wait(900); await press('Yes'); await result(); } await start('pageResult', k); await wait(500); ok(await ev(() => T.ui.busy), `page: ${k} is told in the same place`); r = await result(5000); ok(r[1] > 1500 && r[1] < 4200 && (await closed()), `page: ${k} closes by itself`, `${Math.round(r[1])} ms`); }
  await start('page'); await wait(900); await press('No'); r = await result(); ok(r[0] === false, 'page: No'); await start('pageResult', 'refused'); r = await result(5000); ok(r[1] > 0 && (await closed()), 'page: refused');
  await start('page'); await wait(900); await press('Yes'); await result(); ok(await closed(4500), 'page: closes even if nobody gives the result');
}

// death
if (want('death')) {
  const dead = { uncovered: [5, 12, 8, 4], fresh: 4, step: 3, kills: 5 };
  await start('death', dead); await wait(330); await press('Again'); r = await result(); ok(r[1] > 0 && r[1] < 900, 'death: Again at once', `${Math.round(r[1])} ms after the eyelid`); ok(await closed(700), 'death: and the page is gone');
  await start('death', dead); await wait(1500); ok((await ev(() => document.querySelectorAll('.death .text span[aria-hidden]').length)) === 11, 'death: the new fragment has come out by itself');
  const w = await ev(() => { const s = document.querySelector('.death .text p:last-child span').getBoundingClientRect(); return [s.left + 30, s.top + s.height / 2]; }), n0 = await ev(() => document.querySelectorAll('.death canvas').length); for (let i = 0; i < 3; i++) { await tap(w[0] + i * 25, w[1]); await wait(90); } await wait(160);
  ok((await ev(() => document.querySelectorAll('.death canvas').length)) > n0, 'death: who insists on the last word is seen'); await press('Again'); r = await result(); ok(r[1] > 0 && (await closed(700)), 'death: Again afterwards');
  for (let i = 0; i < 30; i++) { await ev((i) => { window.X = T.ui.death({ uncovered: T.order.slice(0, i % 16), fresh: i % 16 ? T.order[(i % 16) - 1] : null, step: i % 10 }); }, i); await wait(60); await ev(() => T.ui.close()); } await wait(300); ok((await ev(() => document.querySelectorAll('.veil *').length)) < 60, 'death: thirty in a row leave nothing behind', `${await ev(() => document.querySelectorAll('.veil *').length)} nodes`);
}

// ending, pause
if (want('end')) {
  await start('ending', {}); await wait(2300); await press('Look'); r = await result(); ok(r[0] === 'look' && (await closed()), 'ending: Look'); await start('ending', {}); await wait(2300); await press('Turn away'); r = await result(); ok(r[0] === 'turn' && (await closed()), 'ending: Turn away');
  await ev(() => { T.ui.close(); T.ui.who = null; }); await tap(195, 14); await wait(120); await tap(195, 14); await wait(600); ok(await ev(() => T.ui.pause && T.ui.busy), 'pause: two taps at the very top'); await tap(200, 500); await wait(700); ok(await ev(() => !T.ui.pause && !T.ui.busy), 'pause: one tap gives the game back');
  await p.keyboard.press('Escape'); await wait(500); ok(await ev(() => T.ui.pause), 'pause: Escape'); await p.keyboard.press('Escape'); await wait(500); ok(await ev(() => !T.ui.pause), 'pause: Escape again');
}

// his own tomb. The real rules of what he carries, a finger that drags, pushes and draws
if (want('tomb')) {
  const drag = async (a, b, { steps = 8, hold = 60, ms = 16 } = {}) => { await touch('touchStart', a[0], a[1]); await wait(hold); for (let i = 1; i <= steps; i++) { await touch('touchMove', a[0] + ((b[0] - a[0]) * i) / steps, a[1] + ((b[1] - a[1]) * i) / steps); await wait(ms); } await wait(120); await touch('touchEnd'); };
  const lies = (where) => ev((w) => T.ui.who.things.at[w]?.id ?? null, where), place = (w) => ev((w) => T.ui.screen.state.spot(w), w), said = () => ev(() => [...document.querySelectorAll('.tomb .say')].map((e) => e.textContent).join(' ')), risen = () => p.waitForFunction('T.ui.screen?.state', null, { timeout: 5000 }).then(() => wait(420), () => {});
  await ev(async () => { T.ui.started = true; await T.ui.gate.load(); T.ui.gate.pose(1); T.show('tomb'); }); await risen(); ok(await ev(() => T.ui.pause && !!T.ui.screen?.state), 'tomb: the stone shuts, the slab comes up');
  await tap(...(await place('throat'))); await wait(420); ok(/kept it/.test(await said()) && (await lies('throat')) === 'dent', 'tomb: a touch tells what it is, and leaves it there', await said());
  await drag(await place('bag0'), await place('throat')); await wait(700); ok((await lies('throat')) === 'cloche' && (await lies('bag0')) === 'dent', 'tomb: from the bag to the neck, and they change places');
  await drag(await place('throat'), await place('brow')); await wait(500); ok((await lies('throat')) === 'cloche' && (await lies('brow')) === 'casque', 'tomb: a bell does not go on a head: it goes back');
  await tap(...(await place('brow'))); await wait(260); await tap(...(await place('brow'))); await wait(600); ok((await lies('brow')) === null && /bag/.test(await ev(() => T.ui.who.things.where(T.ui.who.things.of('casque')))), 'tomb: touched twice, it goes to the bag'); { const w = await ev(() => T.ui.who.things.where(T.ui.who.things.of('casque'))); await tap(...(await place(w))); await wait(120); await tap(...(await place(w))); await wait(600); } ok((await lies('brow')) === 'casque', 'tomb: and twice again, back on his head');
  await drag(await place('held'), await place('rest'), { steps: 12 }); await wait(700); ok((await lies('held')) === 'epee' && (await lies('rest')) === 'hache', 'tomb: one weapon for the other');
  { const l0 = await ev(() => T.ui.who.light), n0 = await ev(() => T.ui.who.things.weight); await drag(await place('bag1'), [195, 44], { steps: 14 }); await wait(1300); ok((await lies('bag1')) === null && (await ev(() => T.ui.who.light)) > l0 + 0.2 && (await ev(() => T.ui.who.things.weight)) < n0, 'tomb: the eye keeps what it is given, and gives some light'); }
  await wait(2400); await drag([60, 560], [330, 566]); await wait(900); ok(await ev(() => { const { lid } = T.ui.screen.state; return lid.x > 50 && lid.x === lid.to; }), 'tomb: the lid is pushed aside with a finger');
  { const id = await ev(() => T.ui.who.offer()[0]), line = (u) => ev(([id, u]) => T.ui.screen.state.line(id, u), [id, u]); await touch('touchStart', ...(await line(0.02))); await wait(60); for (let u = 0.1; u <= 0.5; u += 0.1) { await touch('touchMove', ...(await line(u))); await wait(16); } await touch('touchEnd'); await wait(500); ok(!(await ev((id) => T.ui.who.growth.has(id), id)), 'tomb: half a scar closes again');
    await touch('touchStart', ...(await line(0.98))); await wait(60); for (let u = 0.9; u >= 0; u -= 0.1) { await touch('touchMove', ...(await line(u))); await wait(16); } await touch('touchEnd'); await wait(300); ok(await ev((id) => T.ui.who.growth.has(id) && T.ui.who.growth.owed === 0, id), 'tomb: drawn to the end, from either end, it is his', id); }
  await wait(400); await tap(195, 40); await wait(900); ok(await ev(() => !T.ui.pause && !T.ui.busy && T.ui.gate.k > 0), 'tomb: a touch on the eye, and he gets up');
  await ev(() => { T.show('tomb', { sealed: true }); }); await risen(); await drag(await place('bag0'), await place('throat')); await wait(500); ok((await lies('throat')) === 'dent' && /too close/.test(await said()), 'tomb: with somebody near one can look, not touch', await said()); await p.keyboard.press('Escape'); await wait(900); ok(await ev(() => !T.ui.pause && !T.ui.busy), 'tomb: Escape');
  await ev(() => { T.last = null; T.show('scar'); }); await risen(); { const id = await ev(() => T.ui.who.offer()[1]); await tap(195, 40); await wait(300); ok(await ev(() => T.ui.busy), 'scar: one does not leave without it'); const line = (u) => ev(([id, u]) => T.ui.screen.state.line(id, u), [id, u]); await touch('touchStart', ...(await line(0))); await wait(50); for (let u = 0.1; u <= 1.001; u += 0.1) { await touch('touchMove', ...(await line(u))); await wait(16); } await touch('touchEnd'); await p.waitForFunction('!T.ui.busy', null, { timeout: 5000 }).catch(() => {}); await wait(60); ok((await ev(() => T.last)) === id, 'scar: the one that was drawn is the one that is told', id); await ev(() => { T.ui.gate.pose(1); }); }
  for (let i = 0; i < 12; i++) { await ev(() => { T.show('tomb'); }); await wait(i % 3 ? 90 : 900); await ev(() => T.ui.close()); await wait(30); } await wait(500); ok((await ev(() => document.querySelectorAll('.veil *').length)) < 60 && (await ev(() => !T.ui.pause)), 'tomb: cut short twelve times, it leaves nothing behind', `${await ev(() => document.querySelectorAll('.veil *').length)} nodes`); await ev(() => { T.ui.gate.pose(1); T.ui.who = null; });
}

// a notch: told low on the screen, through which the thumbs go
if (want('notch')) {
  await ev(() => T.ui.notch({ path: 'breath', n: 6, line: 'You remember counting to a hundred.', scar: true })); await wait(1500); ok(await ev(() => document.elementFromPoint(195, 720).id === 'game' && [...document.querySelectorAll('.veil .ink')].some((e) => /hundred/.test(e.textContent))), 'notch: it is told, and the thumbs go through it'); await wait(3600); ok(await ev(() => ![...document.querySelectorAll('.veil .ink')].some((e) => /hundred/.test(e.textContent))), 'notch: then it is gone');
}

// a keyboard
if (want('keys')) {
  await start('loot', two); await wait(600); await p.keyboard.press('ArrowRight'); await wait(350); await p.keyboard.press('Enter'); r = await result(); ok(r[0] === 'hache', 'keyboard: arrow, Enter', String(r[0])); await closed(); await start('page'); await wait(900); await p.keyboard.press('ArrowRight'); await wait(60); await p.keyboard.press('Space'); r = await result(); ok(r[0] === false, 'keyboard: the mark on No, Space'); await ev(() => T.ui.close());
}

// what lies under the interface still belongs to the game
if (want('under')) {
  ok(await ev(() => { T.ui.whisper('Nothing.', { dur: 5 }); T.ui.hint('move'); return [[100, 600], [300, 600], [195, 700]].every(([x, y]) => document.elementFromPoint(x, y).id === 'game'); }), 'whispers and hints let the thumbs through'); await ev(() => { T.ui.whisper(null); T.ui.hint(null); }); await wait(500); ok((await ev(() => document.querySelectorAll('.veil .whisper, .veil .thumb').length)) === 0, 'and leave no trace');
  await ev(() => { T.ui.base = '/nowhere/'; }); await start('loot', { items: [{ kind: 'relic', id: 'zzz' }, { kind: 'weapon', id: 'or' }] }); await wait(600); await press('Leave'); r = await result(); ok(r[0] === null, 'a missing picture stops nothing');
}

const left = errors.filter((e) => !/\[ui\]|Unexpected token/.test(e)); ok(!left.length, 'no error in the page', left.slice(0, 3).join(' | ').slice(0, 400));
await b.close(); console.log(bad ? `${bad} failed` : 'all good'); process.exit(bad ? 1 : 0);
