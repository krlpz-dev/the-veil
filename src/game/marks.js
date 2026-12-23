import { yawOf, clamp } from '../core/mathx.js';
import { offer, take } from './loot.js';
import { pocket } from './pockets.js';
import { better, luck, outfit, purse, remedy, used } from './start.js';
import { growing } from './nooks.js';
import { WEAPONS } from '../data/weapons.js';
import { qrot } from '../anim/flat.js';
import { BODY } from '../data/texts.en.js';
import { BARE, GEAR, ON } from '../data/wear.js';
import { thing } from './things.js';
import { tween } from './co.js';

// What can be found in a place: a chest, a fire, a page, a hand that is still closed, somebody who should not be there.
// Nothing has a button. One comes near, one stops, it happens. A chest and the dead can also be touched.
const NEAR = { loot: 1.25, page: 1.35, fire: 2.1, body: 1.25, rest: 0.9, chest: 1.45, stash: 1.15 };
const DWELL = { loot: 0.12, page: 0.2, fire: 0.3, body: 0.4, rest: 0.25, chest: 0.3, stash: 0.12 };
const SEES = { stash: 4.2 }, FAR = 12;                                         // metres: how close he has to be to see it shine
const FIGHTS = new Set(['solitude', 'meute', 'embuscade']);
const FINGER = 92, OVER = 1.5, WALKS = 3.4;                                    // css px round what is touched; metres: he stands over a dead man; he goes there by himself
const V = new Float32Array(3);
const PLAIN = new Set(['corpse_lying', 'corpse_lying_2', 'corpse_seated', 'corpse_seated_2']);
const KNEELS = 0.62, STOOPS = 0.3;                                             // seconds with both hands in somebody's pockets; and to pick up what he was holding
const MOST = 7, STILL = 2.4;                                                   // things in the air at once; seconds one leaves him alone once he is down

const plain = (t) => Object.fromEntries(Object.entries(t).filter(([, v]) => v === null || typeof v !== 'object' && typeof v !== 'function'));
export class Marks {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.list = []; this.laid = []; this.searched = new WeakSet(); this.lady = null; }

  enter(build, node) {
    this.list.length = 0; this.lady?.sprite?.remove(); this.lady?.light?.remove(); this.lady = this.seat = null;
    const m = build.marks || {}, run = this.run, r = run.rng;
    this.laid = (build.props || []).filter((p) => PLAIN.has(p.id)); this.shine = 0;
    if (m.chest) this.closed(m.chest, m.stash); if (m.grave && node.precedent) this.hoard(m.grave);
    if (m.fire) this.add('fire', m.fire);
    if (m.page) this.add('page', m.page);
    if (m.loot) {
      const fight = FIGHTS.has(build.kind);
      // The first place always gives something from the second life on: two lives never start the same way.
      const p = !fight ? 0.6 : node.step <= 1 ? (this.ctx.meta.deaths > 0 ? 1 : 0) : node.step === 2 ? 0.45 : node.step === 7 ? 1 : 0.42;
      if (r.chance(p)) this.add('loot', m.loot, fight);
    }
    for (const p of growing(this.ctx, r, this.list)) Object.assign(this.add('stash', p), { found: p.found });
    if (m.lady && !run.ladySeen) this.lady = { x: m.lady.x, z: m.lady.z, t: 0, sprite: null };
  }
  add(kind, p, afterFight = false) { const m = { kind, x: p.x, z: p.z, waits: afterFight, near: 0, away: true, done: false, glint: 0.8 }; this.list.push(m); return m; }
  // Where he was hidden: his things, or somebody's, in the first thing that could be shut. And what only those find who look for it.
  closed(at, hidden = []) {
    const { run, ctx } = this, { stage, hero, kit, meta } = ctx, rng = run.rng, c = this.add('chest', at); c.id = at.id; c.flip = at.flip; c.sprite = stage.sprite?.(at.id, at.x, at.z, { flip: at.flip }) || null;
    c.items = outfit(rng, meta.deaths === 0 && run.firstLife); const more = rng.shuffle([...hidden]), stash = (o, p) => { if (!p) return; const m = this.add('stash', p); Object.assign(m, o); };
    stash({ coins: purse(rng) }, more[0]); const good = rng.chance(luck(c.items)) ? better(rng, c.items) : null; if (good) stash({ found: good }, more[1]); stash({ found: remedy(rng) }, more[2]); if (rng.chance(0.3)) stash({ coins: purse(rng, 4) }, more[3]);
    const cloth = [...c.items, good].filter((t) => t?.kind === 'wear'); kit.clothes?.({ ...hero.look, ...Object.fromEntries(cloth.map((t) => [this.on(t), t.id])) })?.catch?.(() => {});      // they are on their way before the lid is lifted
  }
  on(t) { return ON.find((p) => this.ctx.things.fits(t)[0] === p); }
  // The bag of somebody one has been: he sits on it.
  hoard({ x, z, yaw }) { const s = Math.sin(yaw), c = Math.cos(yaw), at = { x: x - s * 0.5 + c * 0.2, z: z - c * 0.5 - s * 0.2 }; this.seat = { ...at, sprite: this.ctx.stage.sprite?.('bag', at.x, at.z, { flip: c < 0 }) || null }; }
  // He is down. What he had on him comes off him piece by piece, what he had put aside is where he sat. on, bag: ids. Nobody gives twice what one has already.
  spoils(e, { on = [], bag = [], coins = 0, left = {} }) {
    const m = this.add('body', e), all = (l) => l.map((id) => thing(id, left[id])).filter(Boolean), arms = (l) => [...l.filter((t) => t.kind === 'weapon'), ...l.filter((t) => t.kind !== 'weapon')]; m.items = arms(all(on)); m.him = e; m.body = e.body; m.after = STILL; this.searched.add(e);
    for (const t of m.items) this.run.offered.add(t.id); if (!this.seat || !(bag.length || coins)) return;
    const c = this.add('chest', this.seat); c.id = 'bag'; c.items = arms(all(bag)); c.coins = coins; c.sprite = this.seat.sprite; c.after = STILL; for (const t of c.items) if (t.kind !== 'item') this.run.offered.add(t.id);
  }
  cleared() { for (const m of this.list) m.waits = false; }
  // What he has put down stays where he stood. He has to walk away before he can want it again.
  left(items) {
    if (!items.length) return; const { hero } = this.ctx, old = this.list.find((m) => m.kind === 'rest' && !m.done && Math.hypot(m.x - hero.x, m.z - hero.z) < 1);
    if (old) { old.items.push(...items); old.away = false; this.share(old); return; }
    const m = this.add('rest', hero); m.items = items; m.away = false; this.share(m); this.ctx.audio.play('step_grass', { gain: 0.3, rate: 0.6 });
  }

  // What one of them lays down, any of them can take (src/net/net.js).
  share(m) { const { net } = this.ctx; if (!net?.busy) return; m.uid ||= net.seat * 1000 + (this.uid = (this.uid || 0) + 1); net.say('left', { i: m.uid, x: m.x, z: m.z, l: m.items.map(plain) }); }
  lay(uid, x, z, items) { let m = this.list.find((q) => q.uid === uid); if (!m) { m = this.add('rest', { x, z }); m.uid = uid; } m.items = items; m.done = !items.length; }
  taken(uid, items) { const m = this.list.find((q) => q.uid === uid); if (m) { m.items = items; m.done = !items.length; } }

  update(dt) {
    const { hero, director, stage } = this.ctx, busy = director.engaged > 0;
    for (const m of this.list) {
      if (m.done || m.waits || (m.after > 0 && (m.after -= dt) > 0)) continue;
      if (m.body) { m.x = m.body.x; m.z = m.body.z; }                          // it may still be sliding
      const d = Math.hypot(hero.x - m.x, hero.z - m.z);
      if (m.kind !== 'page' && m.kind !== 'fire') {
        m.glint -= dt;
        if (m.glint <= 0 && d < (SEES[m.kind] || FAR)) { m.glint = 1.5 + Math.random() * 0.7; m.hand = !m.hand; stage.fx.glint({ x: m.x + (m.hand ? 0.26 : -0.24), y: 0.26, z: m.z + 0.12 }, 0.9, 'load'); }
      }
      if (d > NEAR[m.kind] + 1.1) m.away = true;
      const calm = !busy && hero.alive && hero.phase === 'free' && m.away && d < NEAR[m.kind] && (hero.speed < 0.3 || hero.steer.mag < 0.5);
      m.near = calm ? m.near + dt * (hero.speed < 0.3 ? 2 : 1) : 0;
      if (m.near > DWELL[m.kind]) { m.near = 0; m.away = false; this.run.script(this[m.kind](m)); return; }
    }
    if (!busy) this.gleam(dt);
    if (this.lady) this.watchLady(dt);
  }

  // ---- a finger -----------------------------------------------------------------------------------------------------
  // The dead one can go through, and where each of them lies.
  *dead() { for (const e of this.ctx.enemies) if (!e.alive && e.body && !this.searched.has(e) && e.body.group?.visible !== false) yield e; for (const p of this.laid) if (!this.searched.has(p)) yield p; }
  lies(o) { return o.body || o; }
  // What they were holding, and what he has laid down himself: { l, e, at } with three places along it, from the hand to the iron. What was his alone is given back with the rest of it.
  *arms() {
    const { enemies, hero, kit } = this.ctx, of = (e) => e.body?.loose || [];
    for (const e of [...enemies, hero]) if (!e.voided && e.type !== 'precedent') for (const l of of(e)) {
      if (!WEAPONS[l.weapon] || l.piece.gone || l.mesh?.visible === false) continue; const { pos: p, quat: q } = l.piece, d = e.body.weapons?.defs?.[l.weapon]?.blade || [0.2, 0.8]; if (p[1] < -1) continue;
      yield { l, e, at: [0, d[1] * 0.5, d[1]].map((y) => { qrot(V, 0, q, 0, 0, y, 0); return { x: p[0] + V[0], y: p[1] + V[1], z: p[2] + V[2] }; }) };
    }
  }
  // The nearest of them, from its nearest end.
  arm(reach) { const { hero } = this.ctx; let best = null, bd = reach; for (const a of this.arms()) { const p = this.end(a), d = Math.hypot(p.x - hero.x, p.z - hero.z); if (d < bd) { bd = d; best = a; } } return best; }
  end(a) { const { hero } = this.ctx, d = (p) => Math.hypot(p.x - hero.x, p.z - hero.z); return a.at.reduce((p, q) => (d(q) < d(p) ? q : p)); }
  // Under his feet, somebody who still has his pockets shut, or the iron he was holding.
  gleam(dt) {
    if ((this.shine -= dt) > 0) return; const { stage } = this.ctx; this.shine = 0.7; this.turn = !this.turn; const a = this.arm(2.6), best = this.under(2.4);
    if (a && (this.turn || !best)) stage.fx.glint({ x: a.at[2].x, y: a.at[2].y + 0.06, z: a.at[2].z }, 0.7, 'load');
    else if (best) stage.fx.glint({ x: best.x + (Math.random() - 0.5) * 0.5, y: 0.24, z: best.z + 0.1 }, 0.5, 'load');
  }
  under(reach) { const { hero } = this.ctx; let best = null, bd = reach; for (const o of this.dead()) { const p = this.lies(o), d = Math.hypot(p.x - hero.x, p.z - hero.z); if (d < bd) { bd = d; best = p; } } return best; }
  // Touched: the chest, somebody he stands over, a weapon on the ground. From a little further he walks there first. Nobody searches pockets with one of them near; with nothing in his hands he picks up what he can.
  touch(e) {
    const { hero, stage, director } = this.ctx, run = this.run, busy = director.engaged > 0; if (run.state !== 'place' || !run.playing || !hero.alive || hero.phase !== 'free' || (busy && hero.weapon)) return false;
    const seen = (p, y = 0.25) => { const q = stage.toScreen({ x: p.x, y, z: p.z }); return Math.hypot(q.x - e.px, q.y - e.py); }, him = seen(hero, 0.8), far = (p) => Math.hypot(p.x - hero.x, p.z - hero.z);
    let best = null, bd = FINGER; for (const m of this.list) if (!busy && (m.kind === 'chest' || m.kind === 'body') && !m.done && !(m.after > 0) && far(m) < WALKS) { const d = seen(m, 0.4); if (d < bd) { bd = d; best = { m }; } }
    if (!busy) for (const o of this.dead()) { const p = this.lies(o), r = far(p); if (r > WALKS) continue; const d = Math.min(seen(p), r < OVER ? him + 20 : 1e9); if (d < bd) { bd = d; best = { o, p }; } }
    for (const a of this.arms()) { const p = this.end(a), r = far(p); if (r > WALKS) continue; const d = Math.min(...a.at.map((q) => seen(q, q.y)), r < OVER ? him + 26 : 1e9) + 10; if (d < bd) { bd = d; best = { a, p }; } }      // when the finger is not sure, the pockets come first
    if (!best) return false; const { a } = best; if (a) { if (far(best.p) < 0.9) run.script(this.picks(a)); else this.go(best.p, 0.5, () => { if (run.playing && hero.phase === 'free' && far(this.end(a)) < 1.3) run.script(this.picks(a)); }); return true; }
    if (best.m) { best.m.away = true; if (far(best.m) > NEAR[best.m.kind] * 0.9) this.go(best.m, NEAR[best.m.kind] * 0.72); else best.m.near = 9; return true; }
    if (far(best.p) < OVER) run.script(this.search(best.o)); else this.go(best.p, 0.55, () => { if (run.playing && director.engaged === 0 && far(best.p) < OVER + 0.3) run.script(this.search(best.o)); }); return true;
  }
  go(p, stop, done) { const { hero } = this.ctx, a = Math.atan2(hero.x - p.x, hero.z - p.z); hero.auto = { x: p.x + Math.sin(a) * stop, z: p.z + Math.cos(a) * stop, speed: hero.pace, done }; }

  // Both hands in his pockets. The world does not wait.
  *search(o) {
    const { hero, audio, stage } = this.ctx, run = this.run, p = this.lies(o), still = () => hero.alive && hero.phase === 'free'; let t = 0; this.searched.add(o); this.ctx.bus.emit('search', { hero, x: p.x, z: p.z });
    run.hold(); hero.gaze = yawOf(p.x - hero.x, p.z - hero.z); hero.body.anim.pose('kneel'); audio.stuff?.('cloth', { dur: 0.55, gain: 0.32 }); stage.fx.dust({ x: p.x, y: 0.05, z: p.z }, 0.25, 2);
    yield (dt) => (t += dt) > KNEELS || !still(); if (!still()) { this.searched.delete(o); hero.gaze = null; run.release(); return; }
    const got = pocket(run, o.body ? o.type : 'laid'), at = stage.toScreen({ x: p.x, y: 0.3, z: p.z }); yield* this.gives(got, at); if (!got) run.lines.say(BODY.none, 0.9);
    hero.body.anim.pose(null); hero.gaze = null; yield 0.08; run.release();
  }
  // What one of them was holding. It has served, and nobody made it for this. Of two that are the same he keeps the better one.
  *picks({ l, e, at: ends }) {
    const { hero, stage, things } = this.ctx, run = this.run, p = this.end({ at: ends }), still = () => hero.alive && hero.phase === 'free'; let t = 0;
    run.hold(); hero.gaze = yawOf(p.x - hero.x, p.z - hero.z); hero.body.anim.pose('kneel'); yield (dt) => (t += dt) > STOOPS || !still(); hero.gaze = null; if (!still() || l.piece.gone || !l.weapon) { hero.body.anim.pose(null); run.release(); return; }
    const id = l.weapon, w = WEAPONS[id], had = things.of(id), at = stage.toScreen({ x: p.x, y: 0.3, z: p.z }); if (w.lasts) l.left ??= used(run.rng, id, 0.35, 0.8).left; this.ctx.bus.emit('pick', { hero, id });
    if (had) { const n = had.left ?? w.lasts; if (w.lasts && l.left > n) { had.left = l.left; l.left = n; } if (things.where(had) === 'rest') things.move('rest', 'held'); this.ctx.ui.found?.(had, at); }
    else { if (l.mesh) l.mesh.visible = false; l.piece.remove(); l.weapon = null; yield* this.gives({ kind: 'weapon', id, left: l.left }, at); }
    hero.body.anim.pose(null); yield 0.05; run.release();
  }
  // Coins, or a thing: it comes up from where it was, and it is his.
  *gives(got, at) {
    if (!got) return; const { ui, audio, things } = this.ctx, run = this.run;
    if (got.coins) { things.earn(got.coins); audio.stuff?.('coins', { dur: 0.3 + got.coins * 0.03, gain: 0.45 }); ui.found?.(got, at); return; }
    ui.found?.(got, at); take(run, got); if (got.kind !== 'weapon') audio.stuff?.('cloth', { dur: 0.35, gain: 0.3 }); if (things.ground.length) { yield 0.7; run.pause(); yield ui.tomb(); run.resume(); }
  }

  // ---- where his things are ---------------------------------------------------------------------------------------------
  // The lid goes up, and what is inside comes up with it. Each thing he touches is on him at once. What he leaves stays there.
  *chest(m) {
    const { hero, ui, audio, stage } = this.ctx, run = this.run;
    run.hold(); hero.gaze = yawOf(m.x - hero.x, m.z - hero.z); hero.body.anim.pose('kneel'); run.look((m.x + hero.x) / 2, m.z - 3.1, 1, 1.5); yield 0.42;
    if (!m.open) {
      m.open = true; const box = m.id !== 'bag'; audio.stuff?.(box ? 'lid' : 'cloth', box ? { dur: m.id === 'barrel' ? 0.45 : 0.75, gain: 0.5, rate: m.id === 'barrel' ? 1.2 : 1 } : { dur: 0.6, gain: 0.45, rate: 0.8 }); yield box ? 0.4 : 0.3;
      if (box) { const was = m.sprite, now = stage.sprite?.(m.id + '_open', m.x, m.z, { flip: m.flip }); if (now) { m.sprite = now; was?.remove(); } } stage.fx.dust({ x: m.x, y: 0.5, z: m.z + 0.1 }, 0.4, 5); ui.buzz(12); yield 0.22;
    }
    if (m.coins) { yield* this.gives({ coins: m.coins }, stage.toScreen({ x: m.x, y: 0.45, z: m.z })); m.coins = 0; if (m.items.length) yield 0.4; }
    yield* this.lays(m); run.lines.busy = Math.max(run.lines.busy, 2.7); run.lines.weight = 1;
    hero.body.anim.pose(null); hero.gaze = null; run.look(null); yield 0.15; run.release();
  }
  // What was in there comes up, and waits in the air. The world does too, except where nobody has found him yet. gone(t): this one is not there any more.
  *lays(m, gone = null) {
    const { hero, ui, stage, things } = this.ctx, run = this.run, waits = this.ctx.build.kind !== 'depart'; m.items = m.items.filter((t) => t.kind === 'item' || !things.has(t.id)); if (waits) run.pause();
    while (m.items.length) {
      const some = m.items.slice(0, MOST), n = m.items.length; let full = false;
      yield ui.spread({ items: some, from: () => stage.toScreen({ x: m.x, y: 0.45, z: m.z }), to: () => stage.toScreen({ x: hero.x, y: 0.75, z: hero.z }), take: (t) => { m.items.splice(m.items.findIndex((q) => q.id === t.id), 1); this.puts(t); gone?.(t); return !(full = things.ground.length > 1); } });
      if (things.ground.length) yield ui.tomb(); if (!full && m.items.length > n - some.length) break;                                                  // no room left: he looks at himself, and goes on. Something left there: that was his choice
    }
    if (waits) run.resume(); m.done = !m.items.length; m.away = false;
  }
  // Somebody who had his hands. He takes his own things off him, and what he takes is not on him any more.
  *body(m) {
    const { hero, audio, stage } = this.ctx, run = this.run;
    run.hold(); hero.gaze = yawOf(m.x - hero.x, m.z - hero.z); hero.body.anim.pose('kneel'); run.look((m.x + hero.x) / 2, Math.min(m.z, hero.z) - 2.6, 1, 1.45); yield 0.4;
    audio.stuff?.('cloth', { dur: 0.8, gain: 0.42, rate: 0.82 }); stage.fx.dust({ x: m.x, y: 0.05, z: m.z }, 0.3, 3); yield 0.35;
    yield* this.lays(m, (t) => this.bares(m.him, t)); run.lines.busy = Math.max(run.lines.busy, 2.7); run.lines.weight = 1;
    hero.body.anim.pose(null); hero.gaze = null; run.look(null); yield 0.15; run.release();
  }
  bares(e, t) {
    const b = e.body, { kit } = this.ctx, on = t.kind === 'wear' && this.on(t); if (!b || b.gone) return;
    if (t.kind === 'weapon') { if (b.second === t.id) { b.bear(null); return; } const l = b.loose.find((q) => q.weapon === t.id); if (l) { if (l.mesh) l.mesh.visible = false; l.piece.remove(); } return; }
    if (!on || e.look?.[on] !== t.id) return; const look = (e.look = { ...e.look, [on]: BARE[on] }), put = () => { if (!b.gone && e.look === look) b.wear(kit.shape(e.def.char, look, e.back)); }, wait = kit.clothes?.(look); if (wait) wait.then(put, () => {}); else put();
  }
  // It is on him: over what he had, if it is better. The wool settles, some dust comes out of it.
  puts(t) {
    const { hero, stage, things } = this.ctx, p = take(this.run, t), on = t.kind === 'wear' && this.on(t); if (on && p && p !== on && GEAR[t.id].worth > (GEAR[things.get(on)?.id]?.worth || 0)) things.move(p, on);
    stage.fx.dust({ x: hero.x, y: t.kind === 'wear' && this.on(t) === 'legs' ? 0.3 : 0.9, z: hero.z + 0.15 }, 0.28, 3); hero.body.shrug?.(t.kind === 'weapon' ? 0.6 : 1);
  }
  // Behind a stone, under a plank. Worn at once when it is better than what he has.
  *stash(m) {
    const { hero, audio, stage, things } = this.ctx, run = this.run; m.done = true;
    run.hold(); hero.gaze = yawOf(m.x - hero.x, m.z - hero.z); hero.body.anim.pose('kneel'); audio.play('step_grass', { gain: 0.25, rate: 0.8 }); yield 0.5;
    const at = stage.toScreen({ x: m.x, y: 0.3, z: m.z }); yield* this.gives(m.coins ? { coins: m.coins } : m.found, at);
    if (m.found?.kind === 'wear') { const p = things.where(things.of(m.found.id)), on = this.on(m.found); if (p && p !== on && !p.startsWith('ground')) things.move(p, on); hero.body.shrug?.(1); }
    hero.body.anim.pose(null); hero.gaze = null; yield 0.1; run.release();
  }

  // ---- a hand still closed on something -----------------------------------------------------------------------------
  *loot(m) {
    const { hero, ui, audio } = this.ctx, run = this.run;
    run.hold(); hero.gaze = yawOf(m.x - hero.x, m.z - hero.z);
    hero.body.anim.pose('kneel');
    audio.play('step_grass', { gain: 0.25, rate: 0.8 });
    run.look(m.x, m.z, 0.5, 1.1);
    yield 0.38;
    if (!m.items) m.items = offer(run, 2);
    m.seen = true; run.pause();
    const his = yield ui.loot({ items: m.items }), got = his && m.items.find((i) => i.id === his.id);
    run.resume();
    if (got) { m.done = true; yield* this.keep(got, his.how); }
    hero.body.anim.pose(null); hero.gaze = null; run.look(null);
    yield 0.12;
    run.release();
  }
  // It goes where it is worn, or in the bag, and one line says so. With no room left he has to look at himself and choose.
  *keep(item, how) {
    const { things, ui } = this.ctx, run = this.run, place = take(run, item, how);
    if (things.ground.length) { run.pause(); yield ui.tomb(); run.resume(); return; }
    run.lines.say(BODY[place.replace(/\d$/, '')].goes, 1.8, 'low', 2);
  }
  // What he had put down himself: it is at his feet again, and he looks for a place for it.
  *rest(m) {
    const { hero, ui, things } = this.ctx, run = this.run;
    run.hold(); hero.gaze = yawOf(m.x - hero.x, m.z - hero.z); hero.body.anim.pose('kneel'); yield 0.3;
    m.items.splice(0, 2).forEach((t, i) => { things.at['ground' + i] = t; }); m.done = !m.items.length; if (m.uid) this.ctx.net?.say('took', { i: m.uid, l: m.items.map(plain) }); run.pause(); yield ui.tomb(); run.resume();
    hero.body.anim.pose(null); hero.gaze = null; yield 0.12; run.release();
  }

  // ---- the fire -----------------------------------------------------------------------------------------------------
  *fire(m) {
    const { hero, ui, audio, stage } = this.ctx, run = this.run;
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
      const his = yield ui.loot({ items: m.items, fire: true }), got = his && m.items.find((i) => i.id === his.id);
      run.resume(); if (got) yield* this.keep(got, his.how);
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
      l.sprite = stage.sprite?.('lady', l.x, l.z, { own: 0.75, flip: l.x > hero.x }) || { alpha: 0, remove() {} }; l.light = stage.pale?.(l.x, 1.2, l.z + 0.4, { radius: 3.4, intensity: 0.5 });
      l.sprite.alpha = 0; this.run.ladySeen = true;
      audio.play('whisper', { gain: 0.28, x: l.x - hero.x, rate: 0.85 });
    }
    l.t += dt;
    if (!l.gone && (l.t > 2.1 || d < r * 0.72)) { l.gone = true; l.t = 0; stage.lights.dark = 1; audio.play('light_out', { gain: 0.25, rate: 1.3 }); }
    if (l.gone) { l.sprite.alpha = 0; stage.lights.dark = clamp(1 - l.t / 0.5); if (l.t > 0.5) { stage.lights.dark = 0; l.sprite.remove(); this.lady = null; } } else l.sprite.alpha = clamp(l.t / 0.35);
    if (l.light) { l.light.lit = l.gone ? 0 : clamp(l.t / 0.6); if (!this.lady) l.light.remove(); }
  }

  dispose() { this.lady?.sprite?.remove(); this.lady?.light?.remove(); this.lady = null; this.list.length = 0; this.laid = []; }
}
