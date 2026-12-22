import { yawOf, clamp } from '../core/mathx.js';
import { offer, take } from './loot.js';
import { BODY } from '../data/texts.en.js';
import { tween } from './co.js';

// What can be found in a place: a fire, a page, a hand that is still closed, somebody who should not be there.
// Nothing has a button. One comes near, one stops, it happens.
const NEAR = { loot: 1.25, page: 1.35, fire: 2.1, body: 1.25, rest: 0.9 };
const DWELL = { loot: 0.12, page: 0.2, fire: 0.3, body: 0.12, rest: 0.25 };
const FIGHTS = new Set(['solitude', 'meute', 'embuscade']);

export class Marks {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.list = []; this.lady = null; }

  enter(build, node) {
    this.list.length = 0; this.lady?.sprite?.remove(); this.lady = null;
    const m = build.marks || {}, run = this.run, r = run.rng;
    if (m.fire) this.add('fire', m.fire);
    if (m.page) this.add('page', m.page);
    if (m.loot) {
      const fight = FIGHTS.has(build.kind);
      // The first place always gives something from the second life on: two lives never start the same way.
      const p = !fight ? 0.6 : node.step <= 1 ? (this.ctx.meta.deaths > 0 ? 1 : 0) : node.step === 2 ? 0.45 : node.step === 7 ? 1 : 0.42;
      if (r.chance(p)) this.add('loot', m.loot, fight);
    }
    if (m.lady && !run.ladySeen) this.lady = { x: m.lady.x, z: m.lady.z, t: 0, sprite: null };
  }
  add(kind, p, afterFight = false) { const m = { kind, x: p.x, z: p.z, waits: afterFight, near: 0, away: true, done: false, glint: 0.8 }; this.list.push(m); return m; }
  // The former body, or something larger, falls with its hands full.
  drop(target, items) { const m = this.add('body', target); m.items = items; m.waits = true; m.body = target.body; return m; }
  cleared() { for (const m of this.list) m.waits = false; }
  // What he has put down stays where he stood. He has to walk away before he can want it again.
  left(items) {
    if (!items.length) return; const { hero } = this.ctx, old = this.list.find((m) => m.kind === 'rest' && !m.done && Math.hypot(m.x - hero.x, m.z - hero.z) < 1);
    if (old) { old.items.push(...items); old.away = false; return; }
    const m = this.add('rest', hero); m.items = items; m.away = false; this.ctx.audio.play('step_grass', { gain: 0.3, rate: 0.6 });
  }

  update(dt) {
    const { hero, director, stage } = this.ctx, busy = director.engaged > 0;
    for (const m of this.list) {
      if (m.done || m.waits) continue;
      if (m.body) { m.x = m.body.x; m.z = m.body.z; }                          // it may still be sliding
      const d = Math.hypot(hero.x - m.x, hero.z - m.z);
      if (m.kind !== 'page' && m.kind !== 'fire') {
        m.glint -= dt;
        if (m.glint <= 0 && d < 12) { m.glint = 1.5 + Math.random() * 0.7; m.hand = !m.hand; stage.fx.glint({ x: m.x + (m.hand ? 0.26 : -0.24), y: 0.26, z: m.z + 0.12 }, 0.9, 'load'); }
      }
      if (d > NEAR[m.kind] + 1.1) m.away = true;
      const calm = !busy && hero.alive && hero.phase === 'free' && m.away && d < NEAR[m.kind] && (hero.speed < 0.3 || hero.steer.mag < 0.5);
      m.near = calm ? m.near + dt * (hero.speed < 0.3 ? 2 : 1) : 0;
      if (m.near > DWELL[m.kind]) { m.near = 0; m.away = false; this.run.script(this[m.kind](m)); return; }
    }
    if (this.lady) this.watchLady(dt);
  }

  // ---- a hand still closed on something -----------------------------------------------------------------------------
  *loot(m) {
    const { hero, ui, meta, kit, audio } = this.ctx, run = this.run;
    run.hold(); hero.gaze = yawOf(m.x - hero.x, m.z - hero.z);
    hero.body.anim.pose('kneel');
    audio.play('step_grass', { gain: 0.25, rate: 0.8 });
    run.look(m.x, m.z, 0.5, 1.1);
    yield 0.38;
    if (!m.items) m.items = offer(run, 2);
    m.seen = true; run.pause();
    const id = yield ui.loot({ items: m.items, known: kit.meta.knownIds(meta), single: m.items.length < 2 });
    run.resume();
    const got = m.items.find((i) => i.id === id);
    if (got) { m.done = true; yield* this.keep(got); }
    hero.body.anim.pose(null); hero.gaze = null; run.look(null);
    yield 0.12;
    run.release();
  }
  body(m) { return this.loot(m); }
  // It goes where it is worn, or in the bag, and one line says so. With no room left he has to look at himself and choose.
  *keep(item) {
    const { things, ui } = this.ctx, run = this.run, place = take(run, item);
    if (things.ground.length) { run.pause(); yield ui.tomb(); run.resume(); return; }
    run.lines.say(BODY[place.replace(/\d$/, '')].goes, 1.8, 'low', 2);
  }
  // What he had put down himself: it is at his feet again, and he looks for a place for it.
  *rest(m) {
    const { hero, ui, things } = this.ctx, run = this.run;
    run.hold(); hero.gaze = yawOf(m.x - hero.x, m.z - hero.z); hero.body.anim.pose('kneel'); yield 0.3;
    m.items.splice(0, 2).forEach((t, i) => { things.at['ground' + i] = t; }); m.done = !m.items.length; run.pause(); yield ui.tomb(); run.resume();
    hero.body.anim.pose(null); hero.gaze = null; yield 0.12; run.release();
  }

  // ---- the fire -----------------------------------------------------------------------------------------------------
  *fire(m) {
    const { hero, ui, meta, kit, audio, stage } = this.ctx, run = this.run;
    run.hold(); m.done = true;
    hero.gaze = yawOf(m.x - hero.x, m.z - hero.z);
    hero.body.anim.pose('kneel');
    run.look(m.x, m.z, 0.55, 1.16);
    audio.play('fire_ignite', { gain: 0.5, rate: 0.9 }); audio.loop('fire', { gain: 1, fade: 1.5 });
    yield 0.7;
    run.lines.fire();
    stage.fx.embers({ x: m.x, y: 0.5, z: m.z }, 14);
    run.g.juice.souls({ x: m.x, z: m.z }, 0.4, 9);                    // the fire gives back what the night took
    yield 2.3;
    if (!m.items) m.items = offer(run, 2, { weapon: 0.35 });
    if (m.items.length) {
      run.pause();
      const id = yield ui.loot({ items: m.items, known: kit.meta.knownIds(meta), fire: true });
      run.resume();
      const got = m.items.find((i) => i.id === id); if (got) yield* this.keep(got);
    }
    hero.body.anim.pose(null); hero.gaze = null; run.look(null);
    audio.loop('fire', { gain: 0.45, fade: 2 });
    yield 0.2;
    run.release();
  }

  // ---- the page -----------------------------------------------------------------------------------------------------
  *page(m) {
    const { hero, ui, audio, stage } = this.ctx, run = this.run;
    run.hold(); hero.gaze = yawOf(m.x - hero.x, m.z - hero.z);
    run.look(m.x, m.z, 0.5, 1.14);
    audio.play('page_touch', { gain: 0.9 });
    yield* tween(0.45, (k) => { stage.lights.dark = k * 0.75; });
    run.pause();
    const yes = yield ui.page();
    let what = 'refused';
    if (yes) { what = run.gaze(); }
    if (what === 'won') audio.play('void_open', { gain: 0.8, delay: -0.9 });
    else if (what === 'lost') audio.play('whisper', { gain: 0.9 });
    yield ui.pageResult(what);                                        // the same page answers, then closes by itself
    run.resume();
    yield* tween(0.6, (k) => { stage.lights.dark = (1 - k) * 0.75; });
    hero.gaze = null; run.look(null); run.release();
    if (what === 'spent') m.done = true;
  }

  // ---- her ----------------------------------------------------------------------------------------------------------
  // At the edge of the light, for two seconds. When one looks properly there is nobody.
  watchLady(dt) {
    const { hero, stage, audio } = this.ctx, l = this.lady, d = Math.hypot(hero.x - l.x, hero.z - l.z), r = stage.lights.gaze.radius || 6;
    if (!l.sprite) {
      if (d > r * 1.55 + 1.5 || d < r * 0.7) return;
      l.sprite = stage.sprite?.('lady', l.x, l.z, { s: 1 }) || { alpha: 0, remove() {} };
      l.sprite.alpha = 0; this.run.ladySeen = true;
      audio.play('whisper', { gain: 0.28, x: l.x - hero.x, rate: 0.85 });
    }
    l.t += dt;
    if (!l.gone && (l.t > 2.1 || d < r * 0.72)) { l.gone = true; l.t = 0; stage.lights.dark = 1; audio.play('light_out', { gain: 0.25, rate: 1.3 }); }
    if (l.gone) { l.sprite.alpha = 0; stage.lights.dark = clamp(1 - l.t / 0.5); if (l.t > 0.5) { stage.lights.dark = 0; l.sprite.remove(); this.lady = null; } } else l.sprite.alpha = clamp(l.t / 0.35);
  }

  dispose() { this.lady?.sprite?.remove(); this.lady = null; this.list.length = 0; }
}
