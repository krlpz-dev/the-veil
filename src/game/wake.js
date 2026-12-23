import { clamp, smooth } from '../core/mathx.js';
import { SCENES } from '../world/scenes.js';

// A life begins where somebody was hidden while it happened. He is there before the stone opens; then he comes out, and takes his time. A finger on the glass only makes him quicker.
//   heard: [when, what] along his movement. 'left', 'right': that foot lands.  beside: where she bends over him, see lady.js
// The picture is close to him at first, and draws back while he gets up.
const FAST = 2.8, FIRST = 1.5;                                                 // how much quicker; how long one looks at the place before he moves, in seconds
const CLOSE = 1.5, AHEAD = 0.8;                                                 // how close, and how far in front of him it looks, in metres
const WAYS = {
  cellar: { clip: 'wake_cellar', beside: { x: 0.95, z: -0.7 }, heard: [[0.32, 'hand'], [0.62, 'hand'], [2.75, 'cloth'], [3.32, 'right'], [3.7, 'cloth'], [4.02, 'left'], [4.38, 'right']] },
  cave: { clip: 'wake_cave', beside: { x: 0.9, z: -1.1 }, inside: true, heard: [[0.16, 'left'], [0.35, 'hand'], [0.62, 'right'], [1.06, 'left'], [1.25, 'hand'], [1.5, 'right'], [1.98, 'left'], [2.1, 'cloth'], [2.42, 'right'], [2.9, 'left'], [3.36, 'right'], [3.7, 'left'], [4.0, 'right']] },
  camp: { clip: 'wake_camp', beside: { x: 0.95, z: -0.25 }, heard: [[1.05, 'gasp'], [1.12, 'cloth'], [3.9, 'cloth'], [4.95, 'left'], [5.2, 'right']] },
};

// Puts him where he hides, before anything is seen. Null when nobody hides here.
export function hide(run) {
  const { hero, build, stage } = run.ctx, way = WAYS[SCENES[build.biome]?.[build.scene]?.wake], body = hero.body; if (build.kind !== 'depart' || !way || !body.anim.clips.has(way.clip)) return null;
  body.anim.pose(way.clip, { from: 0, rate: 0 }); body.feet.on = false; stage.hide = !way.inside;                 // inside: the stone he comes out of does not open in front of him
  run.look(hero.x, hero.z - AHEAD, 1, CLOSE); run.g.aim(hero.x, hero.z - AHEAD); return way;
}
export function* rise(run, way) {
  const { hero, stage, audio } = run.ctx, { anim, feet } = hero.body, end = anim.clips.get(way.clip).def.marks.end; let i = 0;
  const hear = (what) => {
    if (what === 'left' || what === 'right') hero.body.onStep?.(what === 'right' ? 1 : 0, 1);
    else if (what === 'hand') audio.play('step_stone', { gain: 0.3, rate: 1.35 }); else if (what === 'gasp') audio.play('dodge', { gain: 0.35, rate: 0.62 }); else audio.stuff?.(what, { dur: 0.42, gain: 0.3 });
  };
  run.hurry = false; run.asleep = true; let t = 0; yield (dt) => (t += dt) > FIRST || run.hurry; run.asleep = false;
  yield () => {
    if (!anim.still || hero.body.rag) return true; anim.still.rate = run.hurry ? FAST : 1; run.zoom = 1 + (CLOSE - 1) * (1 - smooth(clamp(anim.still.t / end * 1.7 - 0.65))); while (i < way.heard.length && way.heard[i][0] <= anim.still.t) hear(way.heard[i++][1]); return anim.still.t >= end - 0.03;
  };
  up(run);
}
// On his feet, however far he was in his sleep.
export function up(run) { const { hero, stage } = run.ctx; run.asleep = false; hero.body.anim.pose(null, { blend: 0.12 }); hero.body.feet.on = true; stage.hide = true; run.look(null); }
