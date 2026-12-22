// Every screen of the interface with a real finger (touch events of the browser), in real time: answers, delays, second thoughts.
//   npx vite --port 5204   then   node tools/ui_test_screens.mjs [http://localhost:5204] [path of Chrome]
//   STILL=1 : the same for somebody who has asked the phone for less motion
import { chromium } from 'playwright-core';
const base = process.argv[2] || 'http://localhost:5204', exe = process.argv[3] || '/usr/bin/google-chrome';
const b = await chromium.launch({ executablePath: exe, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, reducedMotion: process.env.STILL ? 'reduce' : 'no-preference' }), p = await ctx.newPage(), cdp = await ctx.newCDPSession(p);
const errors = []; p.on('pageerror', (e) => errors.push(String(e))); p.on('console', (m) => { if (/warn|error/.test(m.type()) && !/404|favicon/.test(m.text())) errors.push(m.text()); });
let bad = 0; const ok = (t, name, more = '') => { if (!t) bad++; console.log((t ? 'ok   ' : 'FAIL ') + name + (more === '' ? '' : '  ' + more)); };
const wait = (ms) => p.waitForTimeout(ms), ev = (f, a) => p.evaluate(f, a), touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
const tap = async (x, y, ms = 40) => { await touch('touchStart', x, y); await wait(ms); await touch('touchEnd'); };
const swipe = async (x0, y0, x1, y1) => { await touch('touchStart', x0, y0); for (let i = 1; i <= 5; i++) { await touch('touchMove', x0 + ((x1 - x0) * i) / 5, y0 + ((y1 - y0) * i) / 5); await wait(12); } await touch('touchEnd'); };
const spot = (sel, label) => ev(([s, l]) => { const e = [...document.querySelectorAll('.veil ' + s)].filter((n) => n.getClientRects().length && getComputedStyle(n).pointerEvents !== 'none' && (!l || (n.getAttribute('aria-label') || '').includes(l))).pop(); if (!e) return null; const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width, r.height]; }, [sel, label]);
const press = async (label, sel = 'button') => { const s = await spot(sel, label); if (!s) throw new Error('no ' + label); await tap(s[0], s[1]); return s; };
const start = (name, o) => ev(([n, o]) => { window.R = undefined; window.DONE = 0; T.ui.started = true; const t = performance.now(), r = T.ui[n](o && o.known ? { ...o, known: new Set(o.known) } : o); r?.then?.((v) => { window.R = v; window.DONE = performance.now() - t; }); }, [name, o]);
const result = async (ms = 4000) => { await p.waitForFunction('window.DONE>0', null, { timeout: ms }).catch(() => {}); return ev(() => [window.R, window.DONE]); };
const closed = (ms = 3000) => p.waitForFunction('!T.ui.busy', null, { timeout: ms }).then(() => true, () => false);

await p.goto(base + '/sandbox/ui.html'); await p.waitForFunction('window.READY===true');

// title: the whole paper is the button; it waits for what it is told to wait for
await ev(() => { window.READYGAME = new Promise((r) => { window.release = r; }); window.R = 0; T.ui.title({ deaths: 12, ready: window.READYGAME }).then(() => { window.R = 'played'; }); });
await wait(700); await tap(200, 640); await wait(1500); ok((await ev(() => window.R)) === 0, 'title: the open eye waits while the game loads');
await ev(() => window.release()); await wait(1400); ok((await ev(() => window.R)) === 'played' && (await closed()), 'title: then one falls in'); ok(await ev(() => T.audio.playing), 'title: the tap has given the sound');
await start('title', { deaths: 3 }); await wait(500); const ear = await spot('.icon', 'Son'); ok(ear && Math.min(ear[2], ear[3]) >= 44, 'title: the ear is a thumb wide'); await tap(ear[0], ear[1]); await wait(80); ok((await ev(() => [T.ui.settings.sound, T.audio.on, T.ui.busy].join())) === 'false,false,true', 'title: the ear shuts the sound and nothing else'); await tap(ear[0], ear[1]); await wait(60); ok(await ev(() => T.audio.on), 'title: and gives it back');
await ev(() => T.ui.close());

// loot
const two = { items: [{ kind: 'relic', id: 'bague' }, { kind: 'weapon', id: 'hache' }], known: ['bague'] };
await start('loot', two); await wait(500); await press('Bague', '.plate button'); await wait(420); ok(await ev(() => !!document.querySelector('.slip .text')), 'loot: the first tap looks'); await swipe(300, 300, 120, 305); await wait(450);
ok((await ev(() => document.querySelector('.slip .text')?.getAttribute('aria-label'))) === 'Vous ne savez pas encore.', 'loot: a swipe shows the other hand, inked out'); await press('Prendre'); let r = await result(); ok(r[0] === 'hache' && (await closed()), 'loot: Prendre takes what is looked at', String(r[0]));
await start('loot', two); await wait(600); await press('Laisser'); r = await result(); ok(r[0] === null && (await closed()), 'loot: Laisser leaves');
await start('loot', two); await wait(600); const q = await spot('button', 'Laisser'); await touch('touchStart', q[0], q[1]); await wait(40); await touch('touchMove', q[0], q[1] - 180); await wait(40); await touch('touchEnd'); await wait(300); ok((await ev(() => window.DONE)) === 0 && (await ev(() => T.ui.busy)), 'loot: a finger that slides away has changed its mind');
await tap(q[0], q[1], 0); r = await result(); ok(r[0] === null, 'loot: a tap without duration counts'); await closed();
await start('loot', { items: [] }); r = await result(); ok(r[0] === null, 'loot: nothing to show, nothing shown');

// the black page
await start('page'); await wait(900); await press('Oui'); r = await result(); ok(r[0] === true, 'page: Oui'); for (const k of ['won', 'lost', 'spent']) { if (k !== 'won') { await start('page'); await wait(900); await press('Oui'); await result(); } await start('pageResult', k); await wait(500); ok(await ev(() => T.ui.busy), `page: ${k} is told in the same place`); r = await result(5000); ok(r[1] > 1500 && r[1] < 3600 && (await closed()), `page: ${k} closes by itself`, `${Math.round(r[1])} ms`); }
await start('page'); await wait(900); await press('Non'); r = await result(); ok(r[0] === false, 'page: Non'); await start('pageResult', 'refused'); r = await result(5000); ok(r[1] > 0 && (await closed()), 'page: refused');
await start('page'); await wait(900); await press('Oui'); await result(); ok(await closed(4500), 'page: closes even if nobody gives the result');

// death
const dead = { uncovered: [5, 12, 8, 4], fresh: 4, step: 3, kills: 5 };
await start('death', dead); await wait(330); await press('Encore'); r = await result(); ok(r[1] > 0 && r[1] < 900, 'death: Encore at once', `${Math.round(r[1])} ms after the eyelid`); ok(await closed(700), 'death: and the page is gone');
await start('death', dead); await wait(1500); ok((await ev(() => document.querySelectorAll('.death .text span[aria-hidden]').length)) === 11, 'death: the new fragment has come out by itself');
const w = await ev(() => { const s = document.querySelector('.death .text p:last-child span').getBoundingClientRect(); return [s.left + 30, s.top + s.height / 2]; }), n0 = await ev(() => document.querySelectorAll('.death canvas').length); for (let i = 0; i < 3; i++) { await tap(w[0] + i * 25, w[1]); await wait(90); } await wait(160);
ok((await ev(() => document.querySelectorAll('.death canvas').length)) > n0, 'death: who insists on the last word is seen'); await press('Encore'); r = await result(); ok(r[1] > 0 && (await closed(700)), 'death: Encore afterwards');
for (let i = 0; i < 30; i++) { await ev((i) => { window.X = T.ui.death({ uncovered: T.order.slice(0, i % 16), fresh: i % 16 ? T.order[(i % 16) - 1] : null, step: i % 10 }); }, i); await wait(60); await ev(() => T.ui.close()); } await wait(300); ok((await ev(() => document.querySelectorAll('.veil *').length)) < 60, 'death: thirty in a row leave nothing behind', `${await ev(() => document.querySelectorAll('.veil *').length)} nodes`);

// ending, pause
await start('ending', {}); await wait(2300); await press('Regarder'); r = await result(); ok(r[0] === 'look' && (await closed()), 'ending: Regarder'); await start('ending', {}); await wait(2300); await press('Détourner'); r = await result(); ok(r[0] === 'turn' && (await closed()), 'ending: Détourner');
await ev(() => { T.ui.close(); }); await tap(195, 14); await wait(120); await tap(195, 14); await wait(600); ok(await ev(() => T.ui.pause && T.ui.busy), 'pause: two taps at the very top'); await tap(200, 500); await wait(700); ok(await ev(() => !T.ui.pause && !T.ui.busy), 'pause: one tap gives the game back');
await p.keyboard.press('Escape'); await wait(500); ok(await ev(() => T.ui.pause), 'pause: Escape'); await p.keyboard.press('Escape'); await wait(500); ok(await ev(() => !T.ui.pause), 'pause: Escape again');

// a keyboard
await start('loot', two); await wait(600); await p.keyboard.press('ArrowRight'); await wait(350); await p.keyboard.press('Enter'); r = await result(); ok(r[0] === 'hache', 'keyboard: arrow, Enter', String(r[0])); await closed(); await start('page'); await wait(900); await p.keyboard.press('ArrowRight'); await wait(60); await p.keyboard.press('Space'); r = await result(); ok(r[0] === false, 'keyboard: the mark on Non, Space'); await ev(() => T.ui.close());

// what lies under the interface still belongs to the game
ok(await ev(() => { T.ui.whisper('Rien.', { dur: 5 }); T.ui.hint('move'); return [[100, 600], [300, 600], [195, 700]].every(([x, y]) => document.elementFromPoint(x, y).id === 'game'); }), 'whispers and hints let the thumbs through'); await ev(() => { T.ui.whisper(null); T.ui.hint(null); }); await wait(500); ok((await ev(() => document.querySelectorAll('.veil .whisper, .veil .thumb').length)) === 0, 'and leave no trace');
await ev(() => { T.ui.base = '/nowhere/'; }); await start('loot', { items: [{ kind: 'relic', id: 'zzz' }, { kind: 'weapon', id: 'or' }] }); await wait(600); await press('Laisser'); r = await result(); ok(r[0] === null, 'a missing picture stops nothing');
const left = errors.filter((e) => !/\[ui\]|Unexpected token/.test(e)); ok(!left.length, 'no error in the page', left.slice(0, 3).join(' | ').slice(0, 400));
await b.close(); console.log(bad ? `${bad} failed` : 'all good'); process.exit(bad ? 1 : 0);
