import { Mesh } from 'three';
import { again } from './things.js';

// The grave of whoever was there before him, and had paid for it (burier.js). It is where the old man buries all of them (src/world/meets.js, marks.tomb). Nobody sits there and nobody has to be fought:
// everything he had lies on the earth in his bag, and what he held stands at his head. Once it has been opened nobody will find it any more.
const NEAR = 3.6, DEEP = 0.16, LEANS = [0.09, 0.5, -0.12], AT = [-0.42, 0.34];                      // metres: from there one is told whose it is; how far his weapon is in the ground; radians; metres from the middle of the mound to the bag

export class Tomb {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.at = this.mark = this.iron = null; }
  leaves() { this.iron?.remove(); this.at = this.mark = this.iron = null; this.said = this.known = false; }
  dispose() { this.leaves(); }
  enter(build) {
    this.leaves(); const { run, ctx } = this, at = build.marks?.tomb, who = run.node?.precedent; if (!at || !who?.buried) return; this.at = at; const { on = [], bag = [] } = who, items = [...on, ...bag].map((id) => again(id, who)).filter(Boolean), k = at.flip ? -1 : 1;
    const c = (this.mark = run.marks.add('chest', { x: at.x + AT[0] * k, z: at.z + AT[1] })); Object.assign(c, { id: 'bag', flip: at.flip, uid: 'his grave', coins: who.coins || 0, items: [...items.filter((t) => t.kind === 'weapon'), ...items.filter((t) => t.kind !== 'weapon')] });
    c.sprite = ctx.stage.sprite?.('bag', c.x, c.z, { flip: at.flip }) || null; this.all = c.items.length; run.marks.hears(c); for (const t of c.items) if (t.kind !== 'item') run.offered.add(t.id); this.plants(who.weapon, at.head, at.flip);
  }
  // Point down in the earth. Whoever held nothing has a rod like the others.
  plants(id, { x, z }, flip) {
    const { hero, stage } = this.ctx, arms = hero.body?.weapons, mesh = id && arms?.meshes?.[id]; if (!mesh || !stage.scene) { if (!id) this.iron = stage.sprite?.('peg', x, z, { flip }) || null; return; } const { material: mat } = arms, [, tip] = arms.defs?.[id]?.blade || [0, 0.9];
    const o = new Mesh(mesh, typeof mat === 'function' ? mat(id) : mat); o.name = 'small'; o.rotation.set(Math.PI + LEANS[0], LEANS[1], LEANS[2]); o.position.set(x, tip - DEEP, z); stage.scene.add(o); this.iron = { id, remove: () => o.removeFromParent() };
  }
  update() {
    const { at, mark: m, run } = this, { hero, kit } = this.ctx; if (!at) return; if (!this.said && run.playing && hero.alive && Math.hypot(hero.x - at.x, hero.z - at.z) < NEAR) this.said = !!run.lines.former({ spawn: { buried: true } });
    if (this.iron?.id && !m.items.some((t) => t.id === this.iron.id)) { this.iron.remove(); this.iron = null; }
    if (!this.known && (m.open || m.done || m.items.length < this.all)) { this.known = true; const who = run.node.precedent; if (!run.shared || run.shared.own) run.g.remember(kit.meta.forgetLast, who.n); this.ctx.bus.emit('deed', { of: 'heir', id: who.t }); }
  }
}
