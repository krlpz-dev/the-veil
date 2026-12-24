import { clamp, smooth } from '../core/mathx.js';
import { SCENES } from '../world/scenes.js';
import { climbs } from '../anim/well.js';
import { J } from '../anim/skeleton.js';

// A life begins where somebody was hidden while it happened. He is there before the stone opens; then he comes out, and takes his time. A finger on the glass only makes him quicker.
//   heard: [when, what] along his movement. 'left', 'right': that foot lands.  beside: where she bends over him, see lady.js
// The picture is close to him at first, and draws back while he gets up.
const FAST = 2.8, FIRST = 1.5;                                                 // how much quicker; how long one looks at the place before he moves, in seconds
const CLOSE = 1.5, AHEAD = 0.8;                                                 // how close, and how far in front of him it looks, in metres
const WAYS = {
  cellar: { clip: 'wake_cellar', beside: { x: 0.95, z: -0.7 }, heard: [[0.32, 'hand'], [0.62, 'hand'], [2.75, 'cloth'], [3.32, 'right'], [3.7, 'cloth'], [4.02, 'left'], [4.38, 'right']] },
  cave: { clip: 'wake_cave', beside: { x: 0.9, z: -1.1 }, inside: true, heard: [[0.16, 'left'], [0.35, 'hand'], [0.62, 'right'], [1.06, 'left'], [1.25, 'hand'], [1.5, 'right'], [1.98, 'left'], [2.1, 'cloth'], [2.42, 'right'], [2.9, 'left'], [3.36, 'right'], [3.7, 'left'], [4.0, 'right']] },
  camp: { clip: 'wake_camp', beside: { x: 0.95, z: -0.25 }, heard: [[1.05, 'gasp'], [1.12, 'cloth'], [3.9, 'cloth'], [4.95, 'left'], [5.2, 'right']] },
  well: { clip: 'wake_well', made: climbs, beside: { x: 1.12, z: -0.78 }, inside: true, heard: [[0.06, 'rope'], [0.52, 'hand'], [0.98, 'hand'], [2.72, 'rope'], [3.02, 'water'], [3.5, 'hand'], [4.02, 'hand'], [4.04, 'water'], [4.6, 'gasp'], [5.02, 'gasp'], [5.9, 'left'], [6.25, 'right']],
    wet: { first: 0.5, lands: 4.02, runs: [[0.52, 'R', 5, 0.7], [0.98, 'L', 5, 0.7], [3.05, 'hips', 16, 0.6], [3.3, 'chest', 12, 0.6], [3.7, 'hips', 10, 0.8], [4.02, 'chest', 34, 2.2], [4.62, 'head', 8, 0.9], [5.04, 'head', 6, 0.8]] } },
};
const LASTS = { cloth: 0.42, rope: 0.8, water: 0.95, drops: 1.7 };

// Puts him where he hides, before anything is seen. Null when nobody hides here.
export function hide(run) {
  const { hero, build, stage } = run.ctx, way = WAYS[SCENES[build.biome]?.[build.scene]?.wake], body = hero.body; way?.made?.(body.asset); if (build.kind !== 'depart' || !way || !body.anim.clips.has(way.clip)) return null;
  body.anim.pose(way.clip, { from: 0, rate: 0 }); body.feet.on = false; stage.hide = !way.inside;                 // inside: the stone he comes out of does not open in front of him
  run.look(hero.x, hero.z - AHEAD, 1, CLOSE); run.g.aim(hero.x, hero.z - AHEAD); return way;
}
export function* rise(run, way) {
  const { hero, stage, audio } = run.ctx, { anim, feet } = hero.body, end = anim.clips.get(way.clip).def.marks.end; let i = 0;
  const hear = (what) => {
    if (what === 'left' || what === 'right') hero.body.onStep?.(what === 'right' ? 1 : 0, 1);
    else if (what === 'hand') audio.play('step_stone', { gain: 0.3, rate: 1.35 }); else if (what === 'gasp') audio.play('dodge', { gain: 0.35, rate: 0.62 }); else audio.stuff?.(what, { dur: LASTS[what] || 0.42, gain: 0.3 });
  };
  if (way.wet) run.co.run(drips(run, way.wet)); run.hurry = false; run.asleep = true; let t = 0; yield (dt) => (t += dt) > FIRST || run.hurry; run.asleep = false;
  yield () => {
    if (!anim.still || hero.body.rag) return true; anim.still.rate = run.hurry ? FAST : 1; run.zoom = 1 + (CLOSE - 1) * (1 - smooth(clamp(anim.still.t / end * 1.7 - 0.65))); while (i < way.heard.length && way.heard[i][0] <= anim.still.t) hear(way.heard[i++][1]); return anim.still.t >= end - 0.03;
  };
  up(run);
}
// He comes out of the water: it runs from him, less and less, and stays on the ground where he fell.
//   first: from then on.  lands: when he falls.  runs: [when, from where, how many drops, how far they jump]
const RUNS = 26, DRIES = 13, FROM = ['L', 'R', 'hips', 'chest', 'legL', 'legR', 'hips'], POOL = { size: 1.7, alpha: 0.62 };                                                                       // drops a second; seconds
function* drips(run, { first, lands, runs }) {
  const { hero, stage, audio, build } = run.ctx, { body } = hero, { fx } = stage, p = { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } }, here = () => run.ctx.build === build && hero.alive && !body.rag; let i = 0, t = 0, owed = 0, wet = 0, pool = null, last = 0;
  const from = (w) => (w === 'L' || w === 'R' ? body.hand(p, w) : w === 'head' ? body.head(p) : body.at(p, w === 'chest' ? J.Spine : w === 'legL' ? J.LeftLeg : w === 'legR' ? J.RightLeg : J.Hips));
  audio.stuff?.('drops', { dur: LASTS.drops, gain: 0.34 });
  yield (dt) => {
    const s = body.anim.still?.t; t = s === undefined ? t + dt : s < last ? t : s; last = s ?? last; if (t < first) return !here(); while (i < runs.length && runs[i][0] <= t) { const [, w, n, far] = runs[i++]; fx?.water?.(from(w), n, far); }
    const k = t < lands ? 0.7 : Math.max(0, 1 - (t - lands) / DRIES); owed += dt * RUNS * k * k; while (owed > 1) { owed--; const q = from(FROM[(Math.random() * FROM.length) | 0]); if (q.y > 0.15) fx?.water?.(q, 1); }
    if (t > lands) { pool ||= stage.stain?.('puddle', hero.x - 0.05, hero.z + 0.12, { size: POOL.size, alpha: 0 }) || { dims() {} }; wet = Math.min(1, wet + dt / 1.4); if (wet < 1 || !pool.full) { pool.dims(POOL.alpha * smooth(wet)); pool.full = wet === 1; } }
    return t > lands + DRIES || !here();
  };
}
// On his feet, however far he was in his sleep.
export function up(run) { const { hero, stage } = run.ctx; run.asleep = false; hero.body.anim.pose(null, { blend: 0.12 }); hero.body.feet.on = true; stage.hide = true; run.look(null); }
