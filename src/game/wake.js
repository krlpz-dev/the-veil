import { clamp, smooth } from '../core/mathx.js';
import { SCENES } from '../world/scenes.js';
import { climbs } from '../anim/well.js';
import { digs, GRAVE } from '../anim/grave.js';
import { creeps, lifted } from '../anim/hull.js';
import { pushes, swung } from '../anim/pen.js';
import { comes, rocks } from '../anim/cart.js';
import { emerges } from '../anim/closet.js';
import { COS } from '../gfx/camera.js';
import { J } from '../anim/skeleton.js';

// A life begins where somebody was hidden while it happened. He is there before the stone opens; then he comes out, and takes his time. A finger on the glass only makes him quicker.
//   heard: [when, what] along his movement. 'left', 'right': that foot lands.  beside: where she bends over him, see lady.js.  sees: where the picture looks at first, from him (both are turned round with a boat that lies the other way).  first: how long one looks at the place before he moves, when it is not as long as elsewhere
// The clothes of a woman may come while she gets up, and she is given another body then (reborn, game.js): nothing here keeps the one she had, hero.body is asked for each time.
// The picture is close to him at first, and draws back while he gets up.
const LATE = 4;                                                                // whatever happens, he is on his feet that many seconds after he should have been
const FAST = 2.8, FIRST = 1.5;                                                 // how much quicker; how long one looks at the place before he moves, in seconds
const CLOSE = 1.5, AHEAD = 0.8;                                                 // how close, and how far in front of him it looks, in metres
const WAYS = {
  cellar: { clip: 'wake_cellar', beside: { x: 0.95, z: -0.7 }, heard: [[0.32, 'hand'], [0.62, 'hand'], [2.75, 'cloth'], [3.32, 'right'], [3.7, 'cloth'], [4.02, 'left'], [4.38, 'right']] },
  cave: { clip: 'wake_cave', beside: { x: 0.9, z: -1.1 }, inside: true, heard: [[0.16, 'left'], [0.35, 'hand'], [0.62, 'right'], [1.06, 'left'], [1.25, 'hand'], [1.5, 'right'], [1.98, 'left'], [2.1, 'cloth'], [2.42, 'right'], [2.9, 'left'], [3.36, 'right'], [3.7, 'left'], [4.0, 'right']] },
  camp: { clip: 'wake_camp', beside: { x: 0.95, z: -0.25 }, heard: [[1.05, 'gasp'], [1.12, 'cloth'], [3.9, 'cloth'], [4.95, 'left'], [5.2, 'right']] },
  well: { clip: 'wake_well', made: climbs, beside: { x: 1.12, z: -0.78 }, inside: true, heard: [[0.06, 'rope'], [0.52, 'hand'], [0.98, 'hand'], [2.72, 'rope'], [3.02, 'water'], [3.5, 'hand'], [4.02, 'hand'], [4.04, 'water'], [4.6, 'gasp'], [5.02, 'gasp'], [5.9, 'left'], [6.25, 'right']],
    wet: { first: 0.5, lands: 4.02, runs: [[0.52, 'R', 5, 0.7], [0.98, 'L', 5, 0.7], [3.05, 'hips', 16, 0.6], [3.3, 'chest', 12, 0.6], [3.7, 'hips', 10, 0.8], [4.02, 'chest', 34, 2.2], [4.62, 'head', 8, 0.9], [5.04, 'head', 6, 0.8]] } },
  grave: { clip: 'wake_grave', made: digs, first: 0.8, beside: { x: -0.35, z: -0.2, flip: true }, sees: { x: 0.45, z: 0.1 }, inside: true, heard: [[0.12, 'earth'], [0.58, 'earth'], [1.24, 'hand'], [1.46, 'earth'], [1.96, 'hand'], [2.3, 'earth'], [2.58, 'gasp'], [2.96, 'gasp'], [3.36, 'gasp'], [3.82, 'earth'], [4.36, 'cloth'], [4.98, 'cloth'], [6.4, 'hand'], [6.84, 'right'], [7.12, 'left']],
    soil: { gives: 2.44, runs: [[0.2, 'grave', 3, 0.35], [0.4, 'grave', 4, 0.4], [0.6, 'R', 10, 0.75], [1.24, 'R', 4, 0.3], [1.48, 'L', 10, 0.75], [1.96, 'L', 4, 0.3], [2.2, 'chest', 10, 0.5], [2.5, 'chest', 30, 1], [2.96, 'head', 8, 0.5], [3.36, 'head', 8, 0.5], [3.9, 'hips', 16, 0.6], [4.38, 'legR', 8, 0.4], [5.1, 'head', 4, 0.25], [5.42, 'head', 5, 0.25]] } },
  hull: { clip: 'wake_hull', made: creeps, first: 0.9, beside: { x: 1.05, z: -0.45 }, sees: { x: -0.5, z: -0.9 }, inside: true, boat: true, heard: [[0.24, 'strain'], [1.0, 'strain'], [1.34, 'cloth'], [2.5, 'strain'], [2.96, 'earth'], [3.3, 'earth'], [3.5, 'cloth'], [3.86, 'cloth'], [4.14, 'earth'], [4.5, 'cloth'], [5.0, 'gasp'], [5.66, 'gasp'], [6.02, 'cloth'], [7.06, 'left'], [7.28, 'right']] },
  cage: { clip: 'wake_cage', made: pushes, first: 0.5, beside: { x: 1.3, z: -0.95 }, sees: { x: 0, z: -1.3 }, inside: true, pen: true, heard: [[0.7, 'cloth'], [1.7, 'cloth'], [1.88, 'hand'], [2.2, 'cloth'], [2.54, 'links'], [4.3, 'cloth'], [4.5, 'left'], [5.3, 'right'], [5.72, 'left'], [6.4, 'cloth']] },
  cart: { clip: 'wake_cart', made: comes, first: 0.7, beside: { x: -0.9, z: 0.35, flip: true }, sees: { x: 0.8, z: -0.9 }, inside: true, hearse: true, heard: [[0.25, 'strain'], [0.78, 'cloth'], [1.16, 'cloth'], [1.64, 'hand'], [2.05, 'cloth'], [2.42, 'strain'], [2.87, 'right'], [3.24, 'left'], [3.89, 'cloth'], [4.96, 'cloth'], [5.7, 'left'], [5.76, 'right'], [6.31, 'left'], [6.6, 'right']] },
  wardrobe: { clip: 'wake_wardrobe', made: emerges, first: 1, beside: { x: 1.1, z: 0.1 }, sees: { x: 0, z: -0.95 }, inside: true, closet: true, heard: [[0.6, 'cloth'], [2.5, 'gasp'], [3.1, 'cloth'], [3.6, 'cloth'], [4.6, 'left'], [4.95, 'right'], [5.4, 'left'], [5.65, 'right'], [7.75, 'left'], [8.1, 'right'], [8.5, 'left']] },
};
const LASTS = { cloth: 0.42, links: 0.4, rope: 0.8, water: 0.95, drops: 1.7, earth: 0.6, strain: 0.75 };

const other = (q) => q && { ...q, x: -q.x, flip: !q.flip }, turned = (way, flip) => (way && flip ? { ...way, beside: other(way.beside), sees: other(way.sees) } : way);
// Puts him where he hides, before anything is seen. Null when nobody hides here.
export function hide(run) {
  const { hero, build, stage } = run.ctx, way = turned(WAYS[SCENES[build.biome]?.[build.scene]?.wake], build.marks.hull?.flip), body = hero.body; way?.made?.(body.asset); if (build.kind !== 'depart' || !way || !body.anim.clips.has(way.clip)) return null;
  body.anim.pose(way.clip, { from: 0, rate: 0 }); body.feet.on = false; stage.hide = !way.inside;                 // inside: the stone he comes out of does not open in front of him
  const { x = 0, z = -AHEAD } = way.sees || {}, g = build.marks.grave; if (way.soil && g) run.soil = stage.sprite?.('pit_full', g.x, g.z, { s: g.s, y: 0.015 }); if (way.pen && run.cover) run.cover.turn = swung(0); run.look(hero.x + x, hero.z + z, 1, CLOSE); run.g.aim(hero.x + x, hero.z + z); return way;
}
export function* rise(run, way) {
  const { hero, stage, audio } = run.ctx, end = hero.body.anim.clips.get(way.clip).def.marks.end; let i = 0;
  const hear = (what) => {
    if (what === 'left' || what === 'right') hero.body.onStep?.(what === 'right' ? 1 : 0, 1);
    else if (what === 'hand') audio.play('step_stone', { gain: 0.3, rate: 1.35 }); else if (what === 'gasp') audio.play('dodge', { gain: 0.35, rate: 0.62 }); else audio.stuff?.(what, { dur: LASTS[what] || 0.42, gain: 0.3 });
  };
  if (way.wet) run.co.run(drips(run, way.wet)); if (way.soil) run.co.run(crumbles(run, way.soil)); if (way.boat) run.co.run(heaves(run)); if (way.pen) run.co.run(opens(run)); if (way.hearse) run.co.run(stirs(run)); if (way.closet) run.co.run(shuts(run)); run.hurry = false; run.asleep = true; let t = 0; yield (dt) => (t += dt) > (way.first ?? FIRST) || run.hurry; run.asleep = false;
  let late = 0; yield (dt) => {
    const { anim } = hero.body; if (!anim.still || hero.body.rag || (late += dt) > end + LATE) return true; anim.still.rate = run.hurry ? FAST : 1; run.zoom = 1 + (CLOSE - 1) * (1 - smooth(clamp(anim.still.t / end * 1.7 - 0.65))); while (i < way.heard.length && way.heard[i][0] <= anim.still.t) hear(way.heard[i++][1]); return anim.still.t >= end - 0.03;
  };
  up(run);
}
// He comes out of the water: it runs from him, less and less, and stays on the ground where he fell.
//   first: from then on.  lands: when he falls.  runs: [when, from where, how many drops, how far they jump]
const from = (body, w) => (w === 'L' || w === 'R' ? body.hand(p, w) : w === 'head' ? body.head(p) : body.at(p, w === 'chest' ? J.Spine : w === 'legL' ? J.LeftLeg : w === 'legR' ? J.RightLeg : J.Hips));
const p = { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } };
const RUNS = 26, DRIES = 13, FROM = ['L', 'R', 'hips', 'chest', 'legL', 'legR', 'hips'], POOL = { size: 1.7, alpha: 0.62 };                                                                       // drops a second; seconds
function* drips(run, { first, lands, runs }) {
  const { hero, stage, audio, build } = run.ctx, { fx } = stage, here = () => run.ctx.build === build && hero.alive && !hero.body.rag; let i = 0, t = 0, owed = 0, wet = 0, pool = null, last = 0;
  audio.stuff?.('drops', { dur: LASTS.drops, gain: 0.34 });
  yield (dt) => {
    const s = hero.body.anim.still?.t; t = s === undefined ? t + dt : s < last ? t : s; last = s ?? last; if (t < first) return !here(); while (i < runs.length && runs[i][0] <= t) { const [, w, n, far] = runs[i++]; fx?.water?.(from(hero.body, w), n, far); }
    const k = t < lands ? 0.7 : Math.max(0, 1 - (t - lands) / DRIES); owed += dt * RUNS * k * k; while (owed > 1) { owed--; const q = from(hero.body, FROM[(Math.random() * FROM.length) | 0]); if (q.y > 0.15) fx?.water?.(q, 1); }
    if (t > lands) { pool ||= stage.stain?.('puddle', hero.x - 0.05, hero.z + 0.12, { size: POOL.size, alpha: 0 }) || { dims() {} }; wet = Math.min(1, wet + dt / 1.4); if (wet < 1 || !pool.full) { pool.dims(POOL.alpha * smooth(wet)); pool.full = wet === 1; } }
    return t > lands + DRIES || !here();
  };
}
// The earth over him moves, gives way, and runs from his shoulders. What is left of it stays in the hole.
//   gives: when it sinks round him.  runs: [when, from where, how many clods, how far they jump]
const CLODS = 16, SINKS = 0.4;                                                 // clods a second from his back, at first; how long the hole takes to show, in seconds
function* crumbles(run, { gives, runs }) {
  const { hero, stage, build } = run.ctx, { fx } = stage, g = build.marks.grave, over = run.soil, end = runs.at(-1)[0], here = () => run.ctx.build === build && hero.alive && !hero.body.rag; let i = 0, t = 0, owed = 0; run.soil = null; if (!g) return;
  const falls = (w, n, far) => { const q = w === 'grave' ? p.set(g.x + (Math.random() - 0.5) * 0.7, 0.03, g.z + (Math.random() - 0.5) * 0.4) : from(hero.body, w); if (q.y < 0.03) q.y = 0.03; fx?.chips?.(q, { x: 0, y: far, z: 0 }, n, 'earth'); if (n > 2) fx?.dust?.({ x: q.x, y: q.y * 0.5, z: q.z }, 0.2 + far * 0.3, Math.min(6, 1 + (n >> 2))); };
  yield (dt) => {
    const at = hero.body.anim.still?.t; if (at !== undefined) t = at; else t += dt; while (i < runs.length && runs[i][0] <= t) falls(...runs[i++].slice(1));
    if (t > gives && t < end) { owed += (dt * CLODS * (end - t)) / (end - gives); while (owed > 1) { owed--; falls(Math.random() < 0.5 ? 'head' : 'chest', 1, 0.05); } } if (over && t > gives) over.alpha = clamp(1 - (t - gives) / SINKS);
    return t > end || !here();
  };
  over?.remove();
}
// A boat that lies on its face (marks.hull). It goes up by its stern as far as he holds it, and comes down at once. It is there whether somebody comes out of it or not.
//   STEM: the point of its picture that stays on the sand.  ARM: from there to where he is, in metres.  HARD: how hard it comes down, each time
const STEM = [-1.6, -0.31], ARM = 2.45, HARD = [0.35, 0.65, 1];
// The cage, too, is there for whoever comes back or joins the others: its door is wide open then (marks.pen).
export const covers = (run) => { const { stage, build } = run.ctx, { hull: h, pen, hearse, wardrobe: w } = build.marks || {}, c = (h && stage.lid?.('boat_down', h.x, h.z, { s: h.s, flip: h.flip, at: STEM })) || (pen && stage.pen?.(pen, build.seed)) || (hearse && carries(stage, hearse)) || (w && stage.lid?.('wardrobe_shut', w.x, w.z, { s: w.s })) || null; run.cover?.remove(); if (pen && c) c.turn = swung(Infinity); return c; };
function* heaves(run) {
  const { hero, stage, audio, build } = run.ctx, { fx } = stage, lid = run.cover, h = build.marks.hull; if (!lid || !h) return;
  const { falls, presses, end } = hero.body.anim.clips.get('wake_hull').def.marks, side = h.flip ? -1 : 1; let i = 0, k = 0, t = 0;
  yield () => {
    t = hero.body.anim.still?.t ?? end; lid.turn = side * Math.asin(Math.min(1, (lifted(t) * COS) / (ARM * h.s)));
    while (i < falls.length && falls[i] <= t) {
      const q = HARD[i++]; audio.stuff?.('hull', { dur: 0.8, gain: 0.25 + 0.5 * q, rate: 1.12 - 0.14 * q }); stage.cam?.kick?.(0, 1, 0.07 * q);
      for (const u of [0.25, 0.85, 1.45]) p.set(h.x + side * u, 0.04, h.z + 0.1 - u * 0.78), fx?.dust?.(p, 0.2 + 0.15 * q, 2), fx?.chips?.(p, { x: 0, y: 0.35 * q, z: 0.5 * q }, 1 + Math.round(4 * q), 'earth');
    }
    while (k < presses.length && presses[k][0] <= t) { const [, x, z] = presses[k++]; stage.prints?.add?.(hero.x + x, hero.z + z, 0, { w: 0.075, l: 0.1, deep: 0.8, soak: 0.7 }); }
    return t >= end || run.ctx.build !== build || !hero.alive || !!hero.body.rag;
  };
  lid.turn = 0;
}
// The door of the cage: the wind moves it, then he does.
function* opens(run) {
  const { hero, audio, build } = run.ctx, door = run.cover, { creaks, opens: at, end } = hero.body.anim.clips.get('wake_cage').def.marks; let i = 0, open = false, t = 0; if (!door) return;
  yield () => {
    t = hero.body.anim.still?.t ?? end; door.turn = swung(t); while (i < creaks.length && creaks[i] <= t) audio.stuff?.('hinge', { dur: 0.42, gain: 0.13, rate: 1.1 + 0.12 * i++ });
    if (!open && t >= at) { open = true; audio.stuff?.('hinge', { dur: 0.86, gain: 0.34, rate: 0.92 }); audio.stuff?.('tin', { dur: 0.35, gain: 0.3, rate: 0.55, delay: 0.72 }); }
    return t >= end || run.ctx.build !== build || !hero.alive || !!hero.body.rag;
  };
  door.turn = swung(Infinity);
}
// The cart of the dead: its canvas hangs over the front of it. Somebody moves in there; he draws the canvas aside, and when he is out he draws it back over the others.
const FRONT = [-1.0, 1.72, -0.06], ASIDE = 0.28;                                // where the canvas hangs, from the foot of the cart: x, y, z; how long it takes to be out of the way, in seconds
function carries(stage, { x, z, s }) { const cart = stage.lid?.('cart_dead', x, z, { s }), flap = stage.sprite?.('cart_flap', x + FRONT[0] * s, z + FRONT[2] * s, { s, y: FRONT[1] * s }); return cart ? { cart, flap, remove() { cart.remove(); flap?.remove(); } } : null; }
function* stirs(run) {
  const { hero, stage, build } = run.ctx, { cart, flap } = run.cover || {}, { opens: at, shuts, falls, end } = hero.body.anim.clips.get('wake_cart').def.marks; if (!cart || !flap) return; let fell = false, t = 0;
  yield () => {
    t = hero.body.anim.still?.t ?? end; const k = rocks(t); cart.turn = 0.006 * k; flap.turn = 0.075 * k + 0.05 * Math.sin(t * 9) * clamp((t - shuts) * 4) * clamp(1.6 - (t - shuts)); flap.alpha = t < shuts ? 1 - smooth(clamp((t - at) / ASIDE)) : smooth(clamp((t - shuts) / ASIDE));
    if (!fell && t >= falls) { fell = true; stage.cam?.kick?.(0, 1, 0.03); p.set(hero.x + 0.1, 0.04, hero.z - 0.5); stage.fx?.dust?.(p, 0.25, 3); }
    return t >= end || run.ctx.build !== build || !hero.alive || !!hero.body.rag;
  };
  cart.turn = 0; flap.turn = 0; flap.alpha = 1;
}
// The wardrobe: a hand's breadth, and somebody looks; then both doors, and he shuts them after him.
const EYE = [0.27, 1.42];                                                       // where he looks out, from the foot of it, metres
function* shuts(run) {
  const { hero, stage, audio, build } = run.ctx, box = run.cover, at = build.marks.wardrobe, { ajar, opens: wide, half, shuts: shut, end } = hero.body.anim.clips.get('wake_wardrobe').def.marks; if (!box || !at) return; let was = null, seen = false, t = 0;
  yield () => {
    t = hero.body.anim.still?.t ?? end; const id = t < ajar ? 'wardrobe_shut' : t < wide ? 'wardrobe_ajar' : t < half ? 'wardrobe_open' : t < shut ? 'wardrobe_ajar' : 'wardrobe_shut'; if (id !== was) { if (was) audio.stuff?.('hinge', { dur: 0.5, gain: 0.2, rate: id === 'wardrobe_shut' ? 1.25 : 1 }); if (was && id === 'wardrobe_shut') audio.stuff?.('knock', { dur: 0.09, gain: 0.35, rate: 0.6 }); box.id = was = id; }
    if (!seen && t > ajar + 0.35 && t < wide) { seen = true; p.set(at.x + EYE[0], EYE[1], at.z + 0.05); stage.fx?.glint?.(p, 0.35, 'load'); } hero.body.group.visible = t >= wide; return t >= end || run.ctx.build !== build || !hero.alive || !!hero.body.rag;
  };
  hero.body.group.visible = true; box.id = 'wardrobe_shut';
}
// On his feet, however far he was in his sleep.
export function up(run) { const { hero, stage } = run.ctx; run.asleep = false; hero.body.anim.pose(null, { blend: 0.12 }); hero.body.feet.on = true; stage.hide = true; run.look(null); }
