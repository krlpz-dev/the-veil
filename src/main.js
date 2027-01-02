import { watches } from './core/glass.js';
import * as texts from './data/texts.js';
import { Cloud } from './game/cloud.js';
import { Hidden } from './game/hidden.js';
import { agreed, rules } from './ui/rules.js';
import { Profile, profile } from './game/profile.js';
import { Roads } from './game/roads.js';
import { LOUD, loadMeta, saveMeta, hintsAgain, setSetting } from './game/meta.js';
import { AudioBox } from './audio/audio.js';
import { UI } from './ui/ui.js';
import { readies } from './ui/title.js';
import { patient } from './game/net.js';
import { Beat, remember, remembered } from './gfx/pace.js';
import { GEAR } from './data/wear.js';
import { Shelf, Sill } from './game/kept.js';
import { shop } from './game/shop.js';
import { turns } from './turns.js';
import { HASTE } from './data/seldom.js';
import { APP, SHELL, STORE, goesBack } from './app.js';
import { holds } from './back.js';
import { DAWNS } from './ui/dawn.js';

let ui = null; turns(); if (SHELL) goesBack(() => ui); else holds();

// The life he has left without meaning to, if there is one (src/game/kept.js). ?keep=b: another shelf, for two pages of one phone (tests).
// ?dawn=cage: a life that begins there, with the pictures of the White Lady each time (one of DAWNS, src/ui/dawn.js). It touches neither the life he has left nor his grimoire.
const dawn = Object.entries(DAWNS).find(([, v]) => v === new URLSearchParams(location.search).get('dawn'))?.[0].split('_'), shelf = new Shelf(new URLSearchParams(location.search).get('keep') || (dawn ? 'essai' : '')), left = dawn || shop?.shut ? null : shelf.read();

// The door. The title needs almost nothing and shows at once; the game itself arrives behind it.
// ?perf=1 (one line of numbers: worth a screenshot) ?seed= ?node=1..9 ?kind=meute (boss: the noble, fin: those who keep the Eye) ?biome=ruines ?depart=grotte ?weapon=hache ?at=ruines_ronde (this place, by its land and its name in src/world/scenes.<land>.js) ?know=tear,noon (what the black pages have taught him) ?who=chevalier (one of src/data/survivors.js, with his things) ?rift=1 (the ground gives way wherever he goes) ?trader=1 (somebody sells wherever he can sit down, and he has coins; 4: with what he has the fourth time) ?dealer=1 (the same for the burnt knight, who sells black bones) ?meet=dague (this one is wherever he could be) ?lake=1 (the lake of the White Lady) ?foe=assise (this kind of enemy, and nobody else; chevalier: the dead knight in his nave; creuseur, rampant: those of the crypts; ramasseuse: those of the strand) ?sign=passant|fresque (what one may notice on the way) ?rare=<name>, ?rare=<name>.3 (this place that is an event by itself: PLACES, src/data/seldom.js; and how deep he already is in it) ?ledge=flame|mist (the ledge from where one sees the castle of the scholars, with what it takes or without it) ?view=oeil (this painting of src/data/views.js, as soon as he can look) ?coins=60 ?give=log,kindling,flint (what he already has on him) ?width=540 ?skip=1 (no title) ?tale=1 (what happened before, even with ?skip) ?mute=1 ?debug=1 ?pack=1 (squeeze the pictures even without a graphics card) ?film=3 (the film of the first screen after three seconds without a touch; 0: never) ?lang=fr (the language, this time only) ?still=1 (nothing moves by itself, window.T drives)
const q = new URLSearchParams(location.search), flag = (k) => q.has(k) && q.get(k) !== '0', num = (k, d) => (q.has(k) ? Number(q.get(k)) : d);
HASTE.meet = __EARLY__;
const canvas = document.getElementById('game'), root = document.getElementById('ui'), still = flag('still'), door = !flag('skip') && !q.has('node') && !q.has('at'), eye = window.EYE;       // eye: the stone that shows while all this comes (eye.js, inside the page)
watches(root);

async function load(ui, audio) {
  const [{ makeKit }, { Game }, { makeT }] = await Promise.all([import('./game/kit.js'), import('./game/game.js'), import('./game/testapi.js')]);
  const kit = await makeKit({ canvas, ui, audio, quality: num('width', 540), adaptive: !still && !q.has('width'), level: remembered(), pack: flag('pack') });
  let now = []; const game = (window.GAME = new Game(kit)), size = () => { const to = [innerWidth, innerHeight, Math.min(devicePixelRatio || 1, 3)]; if (to.some((v, i) => v !== now[i])) kit.stage.resize(...(now = to)); };
  size(); addEventListener('resize', size); addEventListener('orientationchange', () => setTimeout(size, 250));
  await kit.loader.first((v) => { ui.progress = v; });
  window.T = makeT(game, still);
  game.run.rift.sure = flag('rift'); game.run.trader.sure = flag('trader') && Math.max(1, num('trader') || 1); game.run.dealer.sure = flag('dealer'); game.run.meets.sure = q.get('meet'); game.run.casket.sure = q.get('casket'); game.run.foe = q.get('foe'); game.run.sign = q.get('sign'); game.run.rare = q.get('rare'); game.run.at = q.get('at'); game.run.dawned = !!dawn; game.run.ledge.sure = q.get('ledge'); game.run.lake.sure = flag('lake'); game.run.views.sure = q.get('view');
  await game.run.prepareAsync({ seed: q.has('seed') ? num('seed', 1) : undefined, step: num('node', q.has('at') ? 5 : 1), kind: q.get('kind'), weapon: q.get('weapon') || (q.has('node') || q.has('kind') || q.has('at') ? 'epee' : null), wear: q.has('wear') ? dressed(q.get('wear')) : null, biome: dawn?.[0] || q.get('biome'), depart: dawn?.[1] || q.get('depart') });
  if (q.has('who')) window.T.is(q.get('who'));
  if (q.has('know')) window.T.knows(...q.get('know').split(','));
  for (const id of q.get('give')?.split(',') || []) window.T.give(id);
  if (flag('trader') || flag('dealer') || q.has('coins')) game.ctx.things.earn(num('coins', flag('dealer') ? 120 : 45));
  if (door) game.run.shelf = shelf;
  game.run.tells = flag('tale') || (!flag('skip') && !q.has('node') && !q.has('at'));
  if (flag('debug')) (await import('./game/debug.js')).attach(game);
  await kit.stage.warm(); await game.warm();
  if (!still) loop(game);
  window.READY = true;
  return game;
}

// ?wear=hood,coat,boots for whoever wants to see him in something.
const dressed = (l) => Object.fromEntries(l.split(',').filter((id) => GEAR[id]).map((id) => [GEAR[id].on, id]));

// Sixty pictures a second whatever the screen (see gfx/pace.js); nothing at all while nobody looks.
function loop(game) {
  const stage = game.ctx.stage, beat = new Beat(), meter = flag('perf') ? perf(stage, beat) : null;
  let last = performance.now(), id = 0, broken = 0, saved = 0, kept = stage.pace.level, held = 0;
  // An error that comes back forty pictures in a row will not go away by itself: another night, three times at most.
  const frame = (dt) => { try { game.frame(dt); broken = 0; } catch (e) { if (!broken++) console.error(e); if (broken > 40 && saved < 3) { broken = 0; saved++; game.run.rescue(); } } };
  const tick = (now) => {
    id = requestAnimationFrame(tick);
    if (!beat.due(now) || now - last < 4) return;
    const ms = now - last; last = now; if (/idle|waiting|ready/.test(game.run.state)) stage.pace.rest(600); else stage.follow(ms);     // before a life the title and the words have the screen: how long they take says nothing about this picture
    if (stage.pace.level === kept || stage.pace.trial) held = 0; else if ((held += ms) > 8000) remember(kept = stage.pace.level);     // for the next visit
    const from = meter ? performance.now() : 0; frame(ms / 1000); if (meter) meter(ms, performance.now() - from);
  };
  id = requestAnimationFrame(tick);
  document.addEventListener('visibilitychange', () => { cancelAnimationFrame(id); if (!document.hidden) { last = performance.now(); stage.pace.rest(1000); id = requestAnimationFrame(tick); } });
}

// What a phone says about itself, twice a second.
function perf(stage, beat) {
  const el = document.createElement('div'), gl = stage.renderer.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info'), gpu = String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)).replace(/ANGLE \(|\)$/g, '').slice(0, 34);
  el.style.cssText = 'position:fixed;left:4px;top:calc(env(safe-area-inset-top, 0px) + 3px);z-index:99;padding:1px 4px;font:10px/1.35 ui-monospace,Menlo,Consolas,monospace;color:#d8d0ba;background:rgba(0,0,0,.72);pointer-events:none;white-space:pre'; document.body.append(el);
  let n = 0, sum = 0, work = 0, worst = 0;
  return (ms, cpu) => {
    n++; sum += ms; work += cpu; worst = Math.max(worst, ms); if (sum < 500) return;
    el.textContent = `${(sum / n).toFixed(1)} ms  js ${(work / n).toFixed(1)}  max ${worst.toFixed(0)}  ${Math.round(beat.hz || 60)} Hz  level ${stage.pace.level}  ${stage.w}>${stage.canvas.width}\n${stage.count.calls} calls  ${Math.round(stage.count.tris / 1000)}k tri  ${(stage.ledger.textures / 1048576).toFixed(0)} MB${stage.packer.on ? ' etc2' : ''}  ${gpu}`;
    n = sum = work = worst = 0;
  };
}

// On a slow network the Lady comes first: the ten megabytes of the game wait until she is there (three seconds at most). The stone stays as long as something is on its way, LONG at most: what has not come then comes behind her.
const LONG = 30000, after = (ms) => new Promise((ok) => setTimeout(ok, ms)), her = (ui) => { ui.here = readies(ui).catch(() => {}); return Promise.race([ui.here, after(3000)]); };

// The code itself was lost on the way: begin again when the network is back, three times at most.
function lost(e) {
  let n = 9; try { n = +sessionStorage.getItem('veil.lost') || 0; sessionStorage.setItem('veil.lost', n + 1); } catch { /* no memory, no second try */ }
  if (n > 2 || !/module/i.test(e?.message || '')) return false;
  const go = () => location.reload(); if (navigator.onLine === false) addEventListener('online', go); else setTimeout(go, 1500 * (n + 1));
  return true;
}

// Somebody has a newer game: this page is loaded again, past what the phone and the network remember of it. Twice for the same one, and then he is told.
function renew(version, code, host) {
  if (SHELL) return false;          // the application only gets a newer game from the store: loading it again changes nothing
  const k = 'veil.renewed'; try { const [v, n] = (sessionStorage.getItem(k) || '').split(' '); if (v === version && +n >= 2) return false; sessionStorage.setItem(k, `${version} ${v === version ? +n + 1 : 1}`); } catch { if (q.has('new')) return false; }
  const u = new URL(location.href); u.searchParams.set('new', `${version}-${Date.now().toString(36)}`); u.hash = `${host ? 'h' : 'j'}=${code}`; location.replace(u); return true;
}

// Playing with somebody: nothing of it is loaded, and nobody is spoken to, before he asks for it or has been asked (src/net). #j=code: he is invited. ?wire=near: two pages of the same phone (tests).
async function company(ui, game) {
  const [{ Party, codeOf }, { PartyView }, link] = await Promise.all([import('./net/party.js'), import('./ui/party.js'), import('./net/link.js')]), to = codeOf(location.hash), waits = STORE && to && !to.host && (shop.shut || !agreed()), at = shop?.shut || waits ? null : to, local = q.get('wire') === 'near';
  const party = new Party({ tie: (code) => (local ? link.near(code, { lag: num('lag', 0) }) : link.far(code, { relays: q.get('relay')?.split(','), service: (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && q.get('service')) || undefined, path: q.get('path') })), game, version: __SAME__, made: __MADE__, renew }), view = (ui.party = new PartyView(ui, party)); window.PARTY = party;
  party.on(() => { const h = party.state === 'open' && party.code ? `#h=${party.code}` : null; if (h && location.hash !== h) history.replaceState(history.state, '', h); });      // loaded again, the page finds its friends again
  const writes = () => window.GAME?.run.writes(); document.addEventListener('visibilitychange', () => { if (document.hidden) { writes(); party.away(); } else party.back(); }); addEventListener('pagehide', () => { writes(); party.link?.close(); });
  view.offers = door && left && (!at || at.code === left.party?.code);                       // whoever comes by an invitation to other people has not come back for that life
  if (waits) view.called = to;                                                               // the first screen asks him what has to be asked, then he goes (ui/party.js, comes)
  if (at) party.join(at.code, at.host);                                                      // he is at their door before he has chosen anything: the one who has invited him sees him come in
  addEventListener('hashchange', () => { const to = codeOf(location.hash); if (to && to.code !== party.code) location.reload(); }); return view;          // another invitation, touched while the game was open: the phone only changes the end of the address
}

async function boot() {
  window.fetch = patient(); const long = after(Math.max(0, LONG - performance.now())).then(() => false); long.then(() => eye?.done());
  const meta = loadMeta(), asked = q.get('lang') || meta.settings.tongue || texts.spoken(navigator.languages); await texts.brings(asked); const own = texts.speak(asked), audio = new AudioBox('assets/audio/', { muted: flag('mute') || !meta.settings.sound, loud: meta.settings.loud / LOUD, music: meta.settings.music / LOUD });
  ui = new UI(root, { texts, audio, settings: { ...meta.settings, sound: audio.on }, onSetting: (k, v) => (window.GAME ? window.GAME.remember(setSetting, k, v) : saveMeta(setSetting(loadMeta(), k, v))), onAgain: () => (window.GAME ? window.GAME.remember(hintsAgain) : saveMeta(hintsAgain(loadMeta()))) });
  ui.shop = shop; if (shop) { ui.sill = new Sill(); shop.on(() => { profile.settles(); profile.rouses(); profile.save(); }); }          // whoever was only waiting for it gets up at once
  ui.profile = profile; const cloud = (ui.cloud = new Cloud(profile, APP ? { config: null } : {})); ui.roads = new Roads(cloud, profile); ui.hidden = new Hidden(); if (STORE) { ui.agrees = (host) => rules(ui, host); cloud.on((s) => { if (s === 'out') shop.lends(false); }); } ui.version = __VERSION__; after(4000).then(() => cloud.wakes()); if (flag('skip') || q.has('node') || dawn) { ui.profile = new Profile(null); ui.profile.joins(profile.p); }                    // a life somebody tries by its address: it sees what he has, and writes nothing in his grimoire
  document.documentElement.lang = texts.codeOf(own); document.getElementById('sorry').textContent = texts.UI.refuses;
  const ready = (door ? her(ui) : Promise.resolve()).then(() => load(ui, audio)), met = company(ui, ready.catch(() => null)).catch((e) => { console.error(e); }), failed = ready.then(() => { try { sessionStorage.removeItem('veil.lost'); } catch { /* nothing to forget */ } return false; }, (e) => { console.error(e); return lost(e) ? new Promise(() => {}) : true; });
  // asks: once the game is here, his account keeps him three seconds at most, and the stone is still there meanwhile.
  if (door) ui.stone = eye?.gone; if (!door) failed.then(() => eye?.off()); if (door) { const guest = /[#&]j=/.test(location.hash), asks = !guest && cloud.asks && Promise.race([cloud.ready().then(() => true, () => false), failed.then(() => after(3000)), long]); Promise.all([ui.here, failed, met, asks]).then(() => eye?.done()); await met; await eye?.gone; if (window.GAME?.run.life) return; if (await asks) { await ui.gate(); if (window.GAME?.run.life) return; }
    if (!guest && ui.roads.signed && !ui.roads.named) { await ui.persona(); if (window.GAME?.run.life) return; }          // what the others will read of him (ui/persona.js): once, right after his account. Whoever has been invited is not kept waiting
    if (q.has('anew') && !guest) { const { anew } = await import('./ui/anew.js'); await anew(ui); const u = new URL(location.href); u.searchParams.delete('anew'); history.replaceState(history.state, '', u); if (window.GAME?.run.life) return; }          // ?anew: he begins his grimoire again (ui/anew.js)
    const offers = ui.party ? ui.party.offers : left, waits = !dawn && shop && !shop.shut && ui.sill.read(), how = waits ? { sill: waits } : await ui.title({ ready: failed, kept: offers ? () => (left.party && ui.party ? (ui.party.party.returns(left), true) : false) : null }); if (window.GAME?.run.life) return;
    if (offers && how === 'back' && !(await failed)) { (await ready).run.comesBack(left); return; }
    if ((how?.day || how?.sill) && !(await failed)) { const { run } = await ready; run.co.run(run.again(how)); return; }
  }          // life: the first of them has begun, and the game knows what to do
  if (await failed) { ui.close(); document.getElementById('sorry').style.display = 'flex'; return; }
  (await ready).run.open();
}
boot();
