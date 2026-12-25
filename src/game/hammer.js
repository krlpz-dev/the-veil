import { Errand } from './errand.js';

// The hammer of the master (src/data/quests.js: marteau). His apprentice went off with it, and with something black he had picked up. Every wall he has passed has been struck, and always higher.
// What he has become still has it in its hand. The master (src/game/smith.js) takes it back, and works once more for it; or one keeps it, and learns how long it takes to lift.
export const HAMMER = 'masse_apprenti';
export class Hammer extends Errand {
  constructor(quests) { super(quests, 'hammer'); this.him = null; this.off = this.ctx.bus.on('kill', (e) => { if (this.him && e.target === this.him) this.falls(); }); }
  dispose() { this.off(); }
  reset() { this.him = null; }
  enter({ marks = {} }) { this.him = marks.apprentice ? this.ctx.enemies.find((e) => e.type === 'apprenti') || null : null; if (marks.blows) this.put('blows', marks.blows, { high: 1.6 }); }
  *touched(m) { yield* this.asks(m, 'blows', 'smith', ['leave']); this.quests.begins('marteau'); this.quests.sets('hammer', this.facts.get('hammer') || 'known'); }
  falls() { const { him } = this; this.him = null; this.quests.begins('marteau'); this.quests.sets('hammer', 'fallen'); this.run.marks.spoils(him, { on: this.ctx.things.has(HAMMER) ? [] : [HAMMER] }); this.ctx.bus.emit('deed', { of: 'forges_apprentice' }); }
}
