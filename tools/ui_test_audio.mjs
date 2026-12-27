// The sound box, in a real browser, without ears: it runs, it never throws, it stays under full scale, silence is silence.
//   npx vite --port 5204   then   node tools/ui_test_audio.mjs [http://localhost:5204] [path of Chrome]
import { chromium } from 'playwright-core';
const base = process.argv[2] || 'http://localhost:5204', exe = process.argv[3] || '/usr/bin/google-chrome';
const b = await chromium.launch({ executablePath: exe, args: ['--no-sandbox'] }), p = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
const errors = []; p.on('pageerror', (e) => errors.push(String(e))); p.on('console', (m) => { if (/warn|error/.test(m.type()) && !/404|favicon/.test(m.text())) errors.push(m.text()); });
let bad = 0; const ok = (t, name, more = '') => { if (!t) bad++; console.log((t ? 'ok   ' : 'FAIL ') + name + (more === '' ? '' : '  ' + more)); };
await p.goto(base + '/sandbox/ui.html?still=1'); await p.waitForFunction('window.READY===true');

// before any tap
ok(await p.evaluate(() => { const a = T.audio; a.play('hit_flesh'); a.loop('amb_foret_1', { fade: 0.2 }); a.music('combat'); a.duck(); a.hush(); a.muffle(0.5); a.muffle(0); a.stop('amb_foret_1'); a.loop('amb_foret_1', { fade: 0.2 }); return a.ctx === null; }), 'silent and calm before the first tap');

// the tap
await p.touchscreen.tap(200, 500);
const first = await p.evaluate(async () => { const t = performance.now(), r = await T.audio.unlock(), a = performance.now() - t; await T.audio.load(); window.AN = T.audio.ctx.createAnalyser(); AN.fftSize = 2048; T.audio.out.connect(AN); const d = new Float32Array(2048); window.peak = () => { AN.getFloatTimeDomainData(d); let m = 0, s = 0; for (const v of d) { m = Math.max(m, Math.abs(v)); s += v * v; } return [m, Math.sqrt(s / d.length)]; }; window.listen = (ms) => new Promise((res) => { let m = 0, low = 9, s = 0, n = 0; const t0 = performance.now(), f = () => { const [a, r] = peak(); m = Math.max(m, a); low = Math.min(low, a); s += r; n++; if (performance.now() - t0 > ms) res({ max: m, min: low, rms: s / n }); else setTimeout(f, 15); }; f(); }); return { r, a, decoded: performance.now() - t, state: T.audio.ctx.state, groups: T.audio.groups.size, shift: T.audio.shift, len: T.audio.sprite.duration }; });
ok(first.r && first.state === 'running', 'runs after the tap', `${first.a.toFixed(0)} ms, sprite decoded after ${first.decoded.toFixed(0)} ms, ${first.groups} families, decoder off by ${(first.shift * 1000).toFixed(1)} ms`);
await p.waitForTimeout(900);
const amb = await p.evaluate(() => listen(500)); ok(amb.max > 0.002, 'what was asked before the tap plays now', `peak ${amb.max.toFixed(3)}`);

// every name
const all = await p.evaluate(() => { const a = T.audio, miss = []; for (const n of [...a.groups.keys(), ...Object.keys(a.table).filter((k) => k !== '_sync')]) if (!a.play(n, { gain: 0.2 })) miss.push(n); return { miss, busy: a.voices.filter((v) => v.src).length, all: a.voices.length }; });
ok(!all.miss.length, 'every sound plays', all.miss.join(' ')); ok(all.busy <= all.all, 'voices are counted', `${all.busy} of ${all.all}`);
ok(await p.evaluate(() => { let last = '', same = 0; for (let i = 0; i < 60; i++) { const v = T.audio.play('hit_flesh'); if (v.name === last) same++; last = v.name; } return same === 0; }), 'never twice the same variant');
ok(await p.evaluate(() => T.audio.voices.filter((v) => v.src && v.group === 'hit_flesh').length <= 5), 'a family keeps to its share of voices');
ok(await p.evaluate(() => T.audio.play('nothing') === null && T.audio.play('hit_flesh', { x: 60, z: 60 }) === null), 'unknown or far away: nothing');

// a fight
const fight = await p.evaluate(async () => { const a = T.audio; a.music('combat', { fade: 0.2 }); const set = ['swing_sword', 'hit_flesh', 'blood_splat', 'hit_crit', 'sever', 'flayed_alert', 'flayed_attack', 'step_grass', 'dodge', 'hurt', 'body_fall', 'clang']; let i = 0; const id = setInterval(() => { for (let k = 0; k < 3; k++) a.play(set[(i++ * 7) % set.length], { x: Math.random() * 8 - 4 }); }, 90); const r = await listen(3500); clearInterval(id); return r; });
ok(fight.max < 1 && fight.max > 0.25, 'a dense fight stays under full scale', `peak ${fight.max.toFixed(2)}, mean ${fight.rms.toFixed(3)}`);

// silence
const hush = await p.evaluate(async () => { const a = T.audio; a.hush(0.9, 0.3); await new Promise((r) => setTimeout(r, 160)); const h = await listen(450); await new Promise((r) => setTimeout(r, 1100)); return [h.max, (await listen(600)).max]; });
ok(hush[0] === 0, 'hush is digital silence', String(hush[0])); ok(hush[1] > 0.001, 'and the world comes back', hush[1].toFixed(3));
const eye = await p.evaluate(async () => { const a = T.audio, at = a.eye(1.2), t0 = a.ctx.currentTime, wait = (t) => new Promise((r) => setTimeout(r, Math.max(0, (t - (a.ctx.currentTime - t0)) * 1000))); await wait(3.6); const before = (await listen(500)).max; await wait(at + 0.12); const cut = (await listen(700)).max; await wait(at + 2.6); return { at, before, cut, after: (await listen(600)).max }; });
ok(eye.at === 4.62 && eye.before > 0.01 && eye.cut === 0 && eye.after > 0, 'the Eye: breath, cut, nothing, world', `before ${eye.before.toFixed(3)}, cut ${eye.cut}, after ${eye.after.toFixed(3)}`);

// music on the bar
const tune = await p.evaluate(async () => { const a = T.audio, wait = (ms) => new Promise((r) => setTimeout(r, ms)); await a.prepare('music_boss', 'music_combat'); for (let i = 0; i < 40 && a.tune?.kind !== 'combat'; i++) await wait(100); const c0 = a.tune.t0; a.music('boss', { fade: 1 }); await wait(200); const b0 = a.tune.t0, bars = (b0 - c0) / 3; a.music('combat', { fade: 1 }); await wait(200); const e = a.tune.kind; a.music('combat'); a.music('combat'); a.music(null, { fade: 0.2 }); await wait(400); return { bars, e, end: a.tune }; });
ok(Math.abs(tune.bars - Math.round(tune.bars)) < 0.002 && tune.e === 'combat' && !tune.end, 'music changes on the bar', `boss came after ${tune.bars.toFixed(3)} bars`);

// one music at a time
const airs = await p.evaluate(async () => {
  const a = T.audio, w = (ms) => new Promise((r) => setTimeout(r, ms)), amb = () => [...a.running.keys()].filter((n) => n.startsWith('amb_')), v = () => +a.airs.gain.value.toFixed(2), o = {}; a.music(null, { fade: 0.2 }); await w(4600);
  await a.prepare('amb_foret_1', 'amb_crypte_1'); a.loop('amb_foret_1', { fade: 0.4 }); await w(300); const old = a.running.get('amb_foret_1'); a.loop('amb_crypte_1', { fade: 0.4 }); await w(80); const now = a.running.get('amb_crypte_1'); o.one = amb().join(); o.gap = +(now.t0 - a.ctx.currentTime).toFixed(2); await w(1500); o.gone = old.g.gain.value < 0.001;
  a.distant('far_foret', 3); await w(1500); o.far = a.distant('far_foret', 3); a.music('combat', { fade: 0.4 }); await w(1300); o.fight = v(); a.music(null, { fade: 0.4 }); await w(200); o.still = v(); await w(5000); o.after = v(); let bytes = 0; for (const e of a.buffers.values()) if (e.buf) bytes += e.buf.length * e.buf.numberOfChannels * 4; o.mb = +(bytes / 1e6).toFixed(1); return o;
});
ok(airs.one === 'amb_crypte_1' && airs.gap > 0.5 && airs.gone && airs.far > 2 && airs.fight === 0 && airs.still === 0 && airs.after === 1, 'one air after the other, none under a fight', JSON.stringify(airs));

// dying, settings
const die = await p.evaluate(async () => { const a = T.audio, w = (ms) => new Promise((r) => setTimeout(r, ms)); a.muffle(0.9); await w(900); const f = a.low.frequency.value, h = a.running.has('heartbeat') && !!a.running.get('heartbeat').src; a.muffle(0); await w(700); return { f, h, back: a.low.frequency.value, gone: !a.running.has('heartbeat') }; });
ok(die.f < 900 && die.h && die.back > 15000 && die.gone, 'a dying light muffles the world and lets the heart through', `${die.f.toFixed(0)} Hz, then ${die.back.toFixed(0)} Hz`);
const off = await p.evaluate(async () => { const a = T.audio, w = (ms) => new Promise((r) => setTimeout(r, ms)); T.ui.setSetting('sound', false); await w(350); const s = a.ctx.state, n = a.play('hit_flesh'); T.ui.setSetting('sound', true); await w(350); return { s, n, back: a.ctx.state, v: !!a.play('hit_flesh') }; });
ok(off.s === 'suspended' && off.n === null && off.back === 'running' && off.v, 'the switch: off rests, on comes back');

// long life
const long = await p.evaluate(async () => { const a = T.audio; for (let i = 0; i < 4000; i++) a.play('step_grass', { gain: 0.05 }); for (let i = 0; i < 40; i++) { a.loop('fire', { fade: 0.05 }); a.stop('fire', { fade: 0.05 }); a.music(['combat', 'boss', null][i % 3]); a.duck(0.8, 0.1); a.muffle((i % 5) / 5); } a.muffle(0); a.music(null, { fade: 0.1 }); a.stop(); await new Promise((r) => setTimeout(r, 500)); let sec = 0; for (const e of a.buffers.values()) sec += e.dur; return { voices: a.voices.length, loops: a.running.size, sec }; });
ok(long.voices === 24 && long.loops === 0 && long.sec <= 220, 'four thousand steps and forty changes of mind', `${long.sec.toFixed(0)} s of loops in memory`);

// worse worlds
const none = await p.evaluate(async () => { const { AudioBox } = await import('/src/audio/audio.js'), A = window.AudioContext, W = window.webkitAudioContext; window.AudioContext = window.webkitAudioContext = undefined; const a = new AudioBox('/assets/audio/'); const r = await a.unlock(); a.play('ui_tick'); a.loop('fire'); a.stop('fire'); a.stop(); a.music('boss'); a.duck(1, 1); a.hush(1); a.muffle(1); a.on = false; a.on = true; const e = a.eye(); window.AudioContext = A; window.webkitAudioContext = W; const n = new AudioBox('/nowhere/'); const l = await n.load(); await n.unlock(); n.play('ui_tick'); n.play('death'); n.loop('fire'); n.music('combat'); n.muffle(1); n.hush(1); n.ctx.close(); return { r, e, l }; });
ok(none.r === false && none.e === 4.62 && none.l === false, 'no WebAudio, no files: nothing breaks');
const left = errors.filter((e) => !/\[audio\] .*(json|JSON)|Failed to load/.test(e)); ok(!left.length, 'no error in the page', left.slice(0, 3).join(' | '));
await b.close(); console.log(bad ? `${bad} failed` : 'all good'); process.exit(bad ? 1 : 0);
