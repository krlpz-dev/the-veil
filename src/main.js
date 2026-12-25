import './essai/plain.js';
import * as texts from './data/texts.js';
import { AudioBox } from './audio/audio.js';
import { makeKit } from './game/kit.js';
import { Game } from './game/game.js';
import { Profile } from './game/profile.js';
import { makeT } from './game/testapi.js';
import { freshMeta } from './game/meta.js';
import { Beat } from './gfx/pace.js';
import { LOOK } from './gfx/fineflag.js';
import { PLACES, bare } from './essai/places.js';
import { Quiet } from './essai/quiet.js';
import { Apparition } from './essai/lady.js';

// The graphic trial. No title, no account, nobody else, nothing to find: three places that lead to one another, to look at the picture and to walk in it.
// ?lieu=0..2 (where one begins) ?avant ?brume ?complet (which picture: gfx/fineflag.js) ?perf=1 (one line of numbers) ?mute=1 ?width=540 ?still=1 (nothing moves by itself, window.T drives)
const q = new URLSearchParams(location.search), flag = (k) => q.has(k) && q.get(k) !== '0', num = (k, d) => (q.has(k) ? Number(q.get(k)) : d), el = (id) => document.getElementById(id);
const still = flag('still'), canvas = el('game'); let at = Math.min(Math.max((/^#(?:avant|brume|complet)-(\d)$/.exec(location.hash)?.[1] ?? num('lieu', 0)) | 0, 0), PLACES.length - 1);
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));

async function load() {
  const ui = new Quiet(texts), audio = new AudioBox('assets/audio/', { muted: flag('mute'), loud: 0.7, music: 0 }), kit = await makeKit({ canvas, ui, audio, quality: num('width', 540), adaptive: !still && !q.has('width') });
  const blank = { ...freshMeta(), runs: 3 }; blank.hints = { ...blank.hints, dodge: true };
  audio.music = () => {};                                                                                                        // the wind, the drops and the blades only: no music is even asked for
  Object.assign(kit, { profile: new Profile(null), meta: { ...kit.meta, loadMeta: () => blank, saveMeta() {} } });          // nothing is read from the phone, nothing is left on it
  const makes = kit.generateZone; kit.generateZone = (node, m) => bare(makes(node, m), (PLACES.find((p) => p.node.id === node.id) || PLACES[0]).who);
  const next = () => PLACES[(at + 1) % PLACES.length].node; kit.ahead = () => { setTimeout(() => { kit.stage.prepare(next().biome); audio.prepare?.(BREATH[(at + 1) % 3]); }, 1200); };          // only what comes next
  const game = (window.GAME = new Game(kit)), { run } = game; let now = []; const size = () => { const to = [innerWidth, innerHeight, Math.min(devicePixelRatio || 1, 3)]; if (to.some((v, i) => v !== now[i])) kit.stage.resize(...(now = to)); };
  size(); addEventListener('resize', size); addEventListener('orientationchange', () => setTimeout(size, 250));
  run.lake = new Apparition(run); run.nodeAt = () => PLACES[at].node; run.onward = () => { at = (at + 1) % PLACES.length; tells(); return { followers: [], next: PLACES[at].node, pack: [], near: undefined }; };
  const enters = run.build.bind(run); run.build = (...a) => { enters(...a); run.eyeAt = 1e9; };                                    // the Eye does not open there
  await kit.loader.first((v) => { el('line').style.transform = `scaleX(${v * 0.8})`; }); await Promise.all(['frais', 'gueux'].map((id) => kit.loader.char(id)));
  window.T = makeT(game, still); await run.prepareAsync({ seed: 11, step: PLACES[at].node.step, weapon: 'epee' }); el('line').style.transform = 'scaleX(.9)'; await kit.stage.warm(); await game.warm(); el('line').style.transform = 'scaleX(1)';
  return game;
}
const BREATH = ['amb_forest', 'amb_crypt', 'amb_ruins'];

// Sixty pictures a second whatever the screen; nothing at all while nobody looks.
function loop(game) {
  const { stage } = game.ctx, beat = new Beat(), meter = flag('perf') ? perf(stage, beat) : null; let last = performance.now(), id = 0, told = false;
  const tick = (now) => {
    id = requestAnimationFrame(tick); if (!beat.due(now) || now - last < 4) return; const ms = now - last; last = now; stage.follow(ms); const from = performance.now();
    try { game.frame(ms / 1000); } catch (e) { if (!told) { told = true; console.error(e); } } meter?.(ms, performance.now() - from);
  };
  id = requestAnimationFrame(tick); document.addEventListener('visibilitychange', () => { cancelAnimationFrame(id); if (!document.hidden) { last = performance.now(); stage.pace.rest(1000); id = requestAnimationFrame(tick); } });
}
function perf(stage, beat) {
  const box = el('perf'); box.style.display = 'block'; let n = 0, sum = 0, work = 0, worst = 0;
  return (ms, js) => { n++; sum += ms; work += js; worst = Math.max(worst, ms); if (sum < 500) return; box.textContent = `${(sum / n).toFixed(1)} ms  js ${(work / n).toFixed(1)}  max ${worst.toFixed(0)}  ${Math.round(beat.hz || 60)} Hz  niveau ${stage.pace.level}  ${stage.w}>${stage.canvas.width}\n${stage.count.calls} appels  ${Math.round(stage.count.tris / 1000)}k tri  ${(stage.ledger.textures / 1048576).toFixed(0)} Mo`; n = sum = work = worst = 0; };
}

// The words at the top: the same place in another picture (the page comes again, and the end of its address says which), and the next one, by the same way as on foot.
const goes = (how) => { const u = new URL(location.href); for (const k of ['avant', 'brume', 'complet']) u.searchParams.delete(k); u.searchParams.delete('lieu'); if (u.search !== location.search) { u.hash = how; location.replace(u); return; } location.hash = how; location.reload(); };
function tells() { el('where').textContent = PLACES[at].name; }
async function boot() {
  tells(); for (const k of ['avant', 'brume', 'complet']) { el(k).setAttribute('aria-pressed', k === LOOK); el(k).onclick = () => { if (k !== LOOK) goes(`${k}-${at}`); }; }
  el('next').onclick = () => { const run = game?.run; if (run?.playing && run.state === 'place') run.leave(game.ctx.build.exits[0]); };
  let game; try { game = await load(); } catch (e) { console.error(e); el('say').textContent = "L'image n'a pas pu se charger. Rechargez la page."; return; }
  if (still) { el('door').remove(); el('foot').style.display = 'none'; game.run.open(); window.READY = true; return; }
  el('say').textContent = 'Toucher pour entrer'; el('line').style.opacity = 0; window.READY = true; await new Promise((ok) => el('door').addEventListener('pointerup', ok, { once: true }));
  game.ctx.audio.unlock?.(); el('door').style.opacity = 0; el('door').style.pointerEvents = 'none'; game.run.open(); loop(game); await wait(1400); el('door').remove();
}
boot();
