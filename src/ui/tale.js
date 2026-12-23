import { Vapour } from './vapour.js';

// What happened, before every life: words, large, on nothing. They come out of the light the Lady left, stay for as long as it takes to read them, and make room for the next ones.
// A touch and the next ones come; a touch on Skip, that breathes at the bottom, and it is over.
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const COME = (n) => clamp(0.9 + n * 0.021, 1.4, 3.4), STAY = (n) => 0.9 + n * 0.012, GO = 1.15, NEXT = 0.72;        // for n letters, in seconds; the next ones come when so much of this has gone

export async function tale(ui) {
  const { clock, texts, audio } = ui, all = Object.values(texts.PROLOGUE).filter(Boolean), white = ui.screen?.dataset.name === 'title', el = ui.open('tale', 'black'), air = (ui.vapour ||= new Vapour());
  let over; const done = new Promise((ok) => { over = ok; }); el.onclose = () => over();
  const heard = []; let left = false, hurry = false; const leave = () => { left = true; for (const s of heard) s?.stop?.(0.5); };
  const next = document.createElement('button'); next.type = 'button'; next.tabIndex = -1; next.setAttribute('aria-hidden', 'true'); next.style.cssText = 'position:absolute;inset:0'; ui.tap(next, () => { hurry = true; }, { sound: null, after: 0.3 });
  const skip = ui.choice(texts.UI.skip, leave, { size: 38, seed: 6, worn: 0.35, fast: true }); skip.style.cssText = 'position:absolute;left:50%;bottom:calc(26px + var(--b));transform:translateX(-50%);padding:14px 60px'; el.keys = { ok: leave, no: leave };
  el.append(air.canvas, next, skip); air.canvas.style.display = ''; air.canvas.style.opacity = 1; air.fit(ui.vw, ui.vh); air.said.length = 0; if (white) air.say({ t: 0, white: 1 }); const live = document.createElement('p'); live.className = 'spoken'; live.setAttribute('role', 'status'); el.append(live);
  await Promise.race([ui.fonts, clock.wait(1.6)]); if (ui.screen !== el) return done;

  // Without a graphics card that knows how, the words are ink, as everywhere else.
  const plain = air.on ? null : all.map(() => null), say = (i) => { live.textContent = all[i]; if (plain) return; air.write(i & 1, all[i]); }, two = [[0, 0], [0, 0]]; let t = 0, light = white ? 1 : 0, i = -1, age = 0, phase = 'dark', shown = 0;
  el.refit = () => { air.fit(ui.vw, ui.vh); }; audio?.loop?.('amb_ruins', { gain: 0.42, fade: 2.2 });
  const breath = () => heard.push(audio?.stuff?.('halo', { dur: 3.4, gain: 0.11, rate: 0.5 }));
  await new Promise((ok) => {
    clock.add((dt) => {
      if (ui.screen !== el) { ok(); return false; } t += dt; age += dt; light = Math.max(0, light - dt / 1.7);
      const n = i < 0 ? 0 : all[i].length, me = two[i & 1], quick = left ? 4 : hurry ? 2.6 : 1;
      if (phase === 'dark') { if (age > (white ? 0.55 : 0.35) || left) { if (left) { ok(); return false; } i = 0; say(0); two[0] = [0, 0]; phase = 'come'; breath(); } }
      else if (phase === 'come') { me[0] = Math.min(1, me[0] + (dt * quick) / COME(n)); if (left) phase = 'go'; else if (me[0] >= 1) { phase = 'stay'; age = 0; hurry = false; } }
      else if (phase === 'stay') { if (age > STAY(n) || hurry || left) { phase = 'go'; hurry = false; } }
      else { me[1] = Math.min(1, me[1] + (dt * (left ? 2.4 : 1)) / GO); if (!left && me[1] >= NEXT && i < all.length - 1) { i++; two[i & 1] = [0, 0]; say(i); phase = 'come'; breath(); } else if (me[1] >= 1) { ok(); return false; } }
      const old = two[(i + 1) & 1]; if (i > 0 && phase !== 'dark' && old[1] < 1) old[1] = Math.min(1, old[1] + dt / GO);
      shown = left ? Math.max(0, shown - dt * 5) : Math.min(1, shown + dt / 0.9 * (light < 0.4 ? 1 : 0)); skip.word.set(shown, 1.05); skip.style.opacity = 0.66 - 0.34 * Math.cos(t * 2.7);          // softly
      air.say({ t, one: two[0], two: two[1], white: light });
    });
  });
  if (ui.screen === el) { air.say({ t }); ui.close(el); } return done;
}
