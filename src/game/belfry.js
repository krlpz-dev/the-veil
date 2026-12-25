import { FLOORS } from '../data/dungeons.js';
import { QUEST } from '../data/texts.js';
import { offer } from './loot.js';
import { Errand } from './errand.js';

// Up in the tower of the abbey (src/world/belfry.js, src/game/donjon.js). Each floor is held, and each has a chest that is better than the one below. The first that somebody opens is the only one: what was holding the way up falls shut.
// Nobody goes on before the floor is quiet. One can always go down again, and one is outside at once.
export class Belfry extends Errand {
  constructor(quests) { super(quests, 'belfry'); this.leaves(); }
  leaves() { this.at = this.chest = this.up = null; this.said = this.shut = false; }
  reset() { this.leaves(); }
  enter(build) {
    this.leaves(); const { marks = {} } = build; if (marks.tower) this.ctx.ui.brings?.('belfry'); const at = marks.belfry; if (!at) return; this.at = at; const i = build.exits.findIndex((e) => e.trail); if (i >= 0) [this.up] = build.exits.splice(i, 1);
    const F = FLOORS[at.floor - 1], s = 1 + 0.06 * at.floor; if (at.floor > 1) this.ctx.bus.emit('deed', { of: 'abbaye_tower' });
    this.chest = this.run.marks.trunk(at.chest, { uid: 'belfry', who: 'belfry', s, waits: true, fill: () => { this.takes(); return { items: offer(this.run, F.n, { weapon: F.weapon, least: F.least }), coins: F.coins }; }, sprite: this.ctx.stage.sprite?.('chest', at.chest.x, at.chest.z, { s }) || null });
  }
  takes(told = false) {
    if (!this.at || this.shut) return; this.shut = true; const { build, audio, bus } = this.ctx, i = build.exits.findIndex((e) => e.trail); if (i >= 0) build.exits.splice(i, 1); this.up = null; if (!told) this.say({ s: 'took' }); if (this.at.last) { if (!told) bus.emit('deed', { of: 'abbaye_top' }); return; }
    audio.stuff?.('lid', { dur: 0.8, gain: 0.9, rate: 0.4 }); this.run.lines.say(QUEST.belfry.shut, 3, 'low', 5);
  }
  update() {
    if (!this.at || this.shut || this.said) return; const { director, build, audio } = this.ctx; if (director.waits || director.alive > 0) return; this.said = true; if (this.up) { build.exits.push(this.up); this.up = null; } audio.stuff?.('beam', { dur: 0.6, gain: 0.5, rate: 0.6 }); this.run.lines.say(this.at.last ? QUEST.belfry.top : QUEST.belfry.clear, 3.4, 'low', 4);
  }
  told({ s }) { if (s === 'took') this.takes(true); }
}
