import { clamp, smooth } from '../core/mathx.js';
import { kneels, rises } from './reach.js';

// The door of the castle of the scholars (src/world/chateau.js). It has neither lock nor guard. It opens for a flame held out to it, and not while there is anything of the Void in his pockets:
// he goes down on one knee and leaves his black bones in the snow. Without the flame it is a wall like any other.
// When there are several of them it is for whoever carries the flame to open it, and it is open for all of them. If he is not there any more, it opens for the others: it has seen them come with him.
// Behind it is the great hall (hall.js).
const NEAR = 2.5, STANDS = 1.75, WALKS = 1.8, LATE = 4;                             // metres from the door: where it begins, where he stands; metres a second; seconds he has to get there
const LEAF = 1.5, FRAMES = 4, OPENS = 3.4, PALE = 0.72;                             // how large the leaves are drawn (tools/env_gate.py); seconds; how much colour the snow leaves
const FLAME = { radius: 3.6, intensity: 1.6, color: [1, 0.62, 0.3] }, DAY = { radius: 9, intensity: 3.2, color: [1, 0.95, 0.84] };

export class Gate {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.at = null; this.list = []; }
  dispose() { this.leaves(); }
  leaves() { if (this.at) this.ctx.stage.post.desat = 0; for (const o of this.list) o.remove?.(); this.list = []; this.at = this.left = this.right = this.glow = this.flame = this.day = null; this.k = 0; this.open = this.goes = this.begun = false; }
  enter(build) {
    this.leaves(); const at = build.marks?.gate; if (!at) return; const { stage } = this.ctx, leaf = (x, flip) => stage.sprite?.('gate_0', x, at.z - 0.1, { s: LEAF, flip, wall: 0 }); this.at = at; stage.post.desat = PALE;
    this.glow = stage.sprite?.('gate_light', at.x, at.z - 0.3, { s: at.h / (80 / 90), wall: 0, own: 1, alpha: 0 }); this.left = leaf(at.x - at.w / 2, false); this.right = leaf(at.x + at.w / 2, true); this.list = [this.glow, this.left, this.right].filter(Boolean);
  }
  get bones() { const { things } = this.ctx; return ['quick0', 'quick1', 'quick2', ...Object.keys(things.at)].map((p) => things.get(p)).filter((t, i, l) => t?.kind === 'bone' && l.indexOf(t) === i); }
  get his() { const { run } = this; return run.boons.warm > 0 || (!!run.shared && !(run.ledge.flame(false) > 0)); }
  // The leaves begin to move, for everybody. k: how far they are already, for whoever comes in later.
  begins(k = 0) {
    if (this.begun) return; this.begun = this.open = this.goes = true; this.k = k; const { at } = this, { stage, audio } = this.ctx; this.day = stage.pale?.(at.x, 1.8, at.z + 0.5, { ...DAY, intensity: 0 }) || null; if (this.day) this.list.push(this.day); if (k) return;
    audio.stuff?.('knock', { dur: 0.6, gain: 0.8, rate: 0.35 }); stage.cam?.shake?.(0.05, 0.6); stage.fx?.dust?.({ x: at.x, y: 0.3, z: at.z + 0.7 }, 1, 10);
  }
  told({ o }) { if (this.at) this.begins(o); }
  welcomes(seat) { const { net } = this.ctx; if (this.at && this.begun && net.leads) net.say('gate', { o: Math.max(this.k, 0.01) }, seat); }
  still() { const { hero } = this.ctx; return hero.alive && hero.phase === 'free'; }

  update(dt) {
    const { at, run } = this; if (!at) return; run.eyeAt = 1e9; if (this.goes) this.swings(dt); if (this.open) return; const { hero, ui, director } = this.ctx;
    if (!run.playing || ui.busy || run.co.busy || !this.still() || director.engaged > 0 || Math.hypot(at.x - hero.x, at.z - hero.z) > NEAR || !this.his) return; this.open = true; run.script(this.opens());
  }
  // The leaves go inwards, and the light comes out.
  swings(dt) {
    const { stage, world } = this.ctx, was = this.k, k = this.k = Math.min(1, was + dt / OPENS), q = smooth(k), id = 'gate_' + Math.min(FRAMES - 1, Math.floor(q * FRAMES)); if (this.left) this.left.id = this.right.id = id;
    if (this.glow) this.glow.alpha = clamp(q * 4); if (this.day) this.day.intensity = DAY.intensity * q; stage.post.desat = PALE * (1 - 0.6 * q); if (k < 1) return; this.goes = false; const s = world?.solids?.[this.at.solid]; if (s) s.off = true;
  }
  *opens() {
    const { run, at } = this, { hero, stage, audio, things } = this.ctx, from = run.g.time, late = () => run.g.time - from > LATE, x = at.x, z = at.z + STANDS, back = () => { this.open = this.begun; this.flame?.remove?.(); this.flame = null; hero.gaze = null; run.look(null); run.release(); };
    run.hold(); run.look(at.x, at.z + 0.4, 0.7, 1.15); hero.auto = { x, z, speed: WALKS }; yield () => !this.still() || late() || Math.hypot(x - hero.x, z - hero.z) < 0.25; hero.auto = null; hero.gaze = Math.PI; if (!this.still()) { back(); return; } yield 0.6;
    const bones = this.bones; if (bones.length) { kneels(hero); yield 0.7; for (const t of bones) things.lose(t); run.marks.left(bones); audio.play('limb_drop', { gain: 0.3, rate: 1.2 }); yield 0.9; rises(hero); yield 0.7; }
    if (!this.still()) { back(); return; }
    // his left hand, open, and what the scholar put in it
    const { anim } = hero.body, name = `cast_throw_${hero.ready ? hero.kit : hero.kit === 'spear' ? 'easy' : 'free'}`; if (anim.clips.has?.(name)) anim.pose(name, { from: 0, loop: false, blend: 0.25 });
    this.flame = stage.pale?.(hero.x - 0.1, 1.3, hero.z - 0.7, FLAME) || null; if (this.flame) this.list.push(this.flame); audio.stuff?.('strike', { dur: 0.3, gain: 0.3, rate: 0.8 }); yield 0.5;
    if (!this.begun) { this.begins(); if (this.ctx.net?.busy) this.ctx.net.say('gate', { o: 0 }); }
    yield 0.9; anim.pose(null, { blend: 0.5 }); yield () => !this.goes; this.flame?.remove?.(); this.flame = null; hero.gaze = null; run.look(null); run.release();
  }
}
