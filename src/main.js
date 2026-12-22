import * as texts from './data/texts.fr.js';
import { loadMeta, saveMeta, setSetting } from './game/meta.js';
import { AudioBox } from './audio/audio.js';
import { UI } from './ui/ui.js';
import { patient } from './game/net.js';

// The door. The title needs almost nothing and shows at once; the game itself arrives behind it.
// ?seed= ?node=1..9 ?kind=meute ?weapon=hache ?width=540 ?skip=1 (no title) ?mute=1 ?debug=1 ?still=1 (nothing moves by itself, window.T drives)
const q = new URLSearchParams(location.search), flag = (k) => q.has(k) && q.get(k) !== '0', num = (k, d) => (q.has(k) ? Number(q.get(k)) : d);
const canvas = document.getElementById('game'), root = document.getElementById('ui'), still = flag('still');

async function load(ui, audio) {
  const [{ makeKit }, { Game }, { makeT }] = await Promise.all([import('./game/kit.js'), import('./game/game.js'), import('./game/testapi.js')]);
  const kit = await makeKit({ canvas, ui, audio, quality: num('width', 540), adaptive: !still });
  const game = (window.GAME = new Game(kit)), size = () => kit.stage.resize(innerWidth, innerHeight, Math.min(devicePixelRatio || 1, 3));
  size(); addEventListener('resize', size); addEventListener('orientationchange', () => setTimeout(size, 250));
  await kit.loader.first((v) => { ui.progress = v; });                       // the pupil of the title widens with it
  window.T = makeT(game, still);
  await game.run.prepareAsync({ seed: q.has('seed') ? num('seed', 1) : undefined, step: num('node', 1), kind: q.get('kind'), weapon: q.get('weapon') || 'epee' });
  if (flag('debug')) (await import('./game/debug.js')).attach(game);
  await game.warm();
  if (!still) loop(game);
  window.READY = true;
  return game;
}

// One picture per refresh, one in two on the screens that refresh 120 times a second (they would only heat the phone); nothing at all while nobody looks.
function loop(game) {
  let last = performance.now(), id = 0, broken = 0, saved = 0;
  // An error that comes back forty pictures in a row will not go away by itself: another night, three times at most.
  const frame = (dt) => { try { game.frame(dt); broken = 0; } catch (e) { if (!broken++) console.error(e); if (broken > 40 && saved < 3) { broken = 0; saved++; game.run.rescue(); } } };
  const tick = (now) => { id = requestAnimationFrame(tick); const dt = (now - last) / 1000; if (dt < 0.01) return; last = now; frame(dt); };
  id = requestAnimationFrame(tick);
  document.addEventListener('visibilitychange', () => { cancelAnimationFrame(id); if (!document.hidden) { last = performance.now(); id = requestAnimationFrame(tick); } });
}

// On a slow network the eye comes first: the ten megabytes of the game wait until it is there (three seconds at most).
function eye(ui) {
  const picture = (n) => new Promise((ok) => { const i = new Image(); i.onload = i.onerror = ok; i.src = `assets/ui/${n}.webp`; });
  return Promise.race([Promise.all([ui.letters, picture('eye_open'), picture('eye_lid')]), new Promise((ok) => setTimeout(ok, 3000))]);
}

// The code itself was lost on the way: begin again when the network is back, three times at most.
function lost(e) {
  let n = 9; try { n = +sessionStorage.getItem('veil.lost') || 0; sessionStorage.setItem('veil.lost', n + 1); } catch { /* no memory, no second try */ }
  if (n > 2 || !/module/i.test(e?.message || '')) return false;
  const go = () => location.reload(); if (navigator.onLine === false) addEventListener('online', go); else setTimeout(go, 1500 * (n + 1));
  return true;
}

async function boot() {
  window.fetch = patient();
  const meta = loadMeta(), audio = new AudioBox('assets/audio/', { muted: flag('mute') || !meta.settings.sound });
  const ui = new UI(root, { texts, audio, settings: { ...meta.settings, sound: audio.on }, onSetting: (k, v) => (window.GAME ? window.GAME.remember(setSetting, k, v) : saveMeta(setSetting(loadMeta(), k, v))) });
  const door = !flag('skip') && !q.has('node'), ready = (door ? eye(ui) : Promise.resolve()).then(() => load(ui, audio)), failed = ready.then(() => { try { sessionStorage.removeItem('veil.lost'); } catch { /* nothing to forget */ } return false; }, (e) => { console.error(e); return lost(e) ? new Promise(() => {}) : true; });
  if (door) await ui.title({ deaths: meta.deaths, depth: meta.depth, ready: failed });
  if (await failed) { document.getElementById('sorry').style.display = 'flex'; return; }
  (await ready).run.open();
}
boot();
