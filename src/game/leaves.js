import { has, LEAVES, nextLeaf } from '../data/leaves.js';
import { hash, makeRng } from '../core/rng.js';
import { yawOf } from '../core/mathx.js';
import { nook } from './nooks.js';
import { kneels, rises } from './reach.js';
import { lying } from '../gfx/small.js';

// A leaf in his hand, off the way, under a stone (src/data/leaves.js). Whoever picks it up reads it there, and it is in the grimoire from then on, even if he dies in the next breath.
// The plan says where one lies (node.leaf). Which one it is depends on whoever picks it up: when they are several, each of them finds his own.
export class Leaves {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.mesh = null; }
  dispose() { this.mesh?.removeFromParent(); this.mesh = null; }
  // What the plan has to know is in what the game remembers; what he has read is in his profile, which may have come from another phone, or have been begun again (profile.forgets): they lie on the way again.
  counts() {
    const { ctx } = this, { profile, kit } = ctx; if (!profile) return; const n = LEAVES.filter((id) => profile.knows('leaves.' + id)).length; if (n > ctx.meta.leaves.n || (profile.p.anew && n < ctx.meta.leaves.n)) { ctx.meta = n > ctx.meta.leaves.n ? kit.meta.reads(ctx.meta, n) : { ...ctx.meta, leaves: { n, at: ctx.meta.runs } }; kit.meta.saveMeta(ctx.meta); }
  }
  has(part) { return has(this.run.world, part); }
  enter(build, node) {
    this.dispose(); const { ctx, run } = this, { profile } = ctx; if (!node.leaf || !profile || !nextLeaf(profile)) return;
    const p = nook(ctx, makeRng(hash(node.seed ?? 0, 881)), run.marks.list); if (!p) return; const m = run.marks.add('leaf', p); m.waits = ctx.director.alive > 0; m.far = 7;
    const by = ctx.hero.body?.weapons?.small; if (by?.shape && ctx.stage.scene) { this.mesh = lying(by, 'letter', p.x, p.z, p.x * 3 + p.z, 1.9); ctx.stage.scene.add(this.mesh); }
  }
  *takes(m) {
    const { run, ctx } = this, { hero, profile, kit, ui, audio, bus } = ctx, id = nextLeaf(profile); if (!id) return; m.done = true;
    run.hold(); hero.gaze = yawOf(m.x - hero.x, m.z - hero.z); kneels(hero); audio.stuff?.('page', { dur: 0.6, gain: 0.5, rate: 1.15 }); yield 0.7; this.dispose();
    bus.emit('deed', { of: 'leaf', id }); ctx.meta = kit.meta.reads(ctx.meta, LEAVES.indexOf(id) + 1); kit.meta.saveMeta(ctx.meta);          // first of all, what must not be lost
    const alone = !run.shared; if (alone) run.pause(); yield ui.leaf(id); if (alone) run.resume(); rises(hero); hero.gaze = null; yield 0.2; run.release();
  }
}
