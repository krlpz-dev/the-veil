import { ironOf, metalOf } from '../data/wear.js';
import { F, Strings } from './strings.js';

// Somebody who walks with him, on another phone. No blade of ours can touch him; the dead can, and he answers for himself.
// What is here is only his picture: where he was a tenth of a second ago, how much light he has left, what he wears and what he holds.
export class Ally {
  constructor(net, seat, id) {
    this.net = net; this.ctx = net.ctx; this.seat = seat; this.id = id; this.team = 'hero'; this.ally = true; this.radius = 0.32; this.mods = {}; this.firm = false;
    this.x = 0; this.z = 0; this.yaw = 0; this.vx = 0; this.vz = 0; this.light = 1; this.alive = true; this.waking = true; this.phase = 'free'; this.iframe = this.busy = this.hidden = false; this.dark = 1; this.raised = 0;
    this.strings = new Strings(); this.epoch = 0; this.heard = net.now; this.off = null; this.away = false; this.body = null; this.dress = this.worn = '';          // worn: what his body here has on, which may still be what he wore a moment ago
    this.turn = 0;
  }
  // Is he in this place, with us?
  get here() { return this.epoch === this.net.epoch && !this.away && !!this.body && this.strings.n > 0; }
  get speed() { return Math.hypot(this.vx, this.vz); }

  // His clock and ours. The quickest packet of all tells how far they are from each other.
  tick(ms) { const d = this.net.now - ms / 1000; this.off = this.off === null || Math.abs(d - this.off) > 2 ? d : Math.min(this.off + 0.0002, d); this.heard = this.net.now; this.away = false; }
  time(delay) { return this.net.now - (this.off ?? 0) - delay; }

  // What he looks like. A phone that has never seen this coat has to fetch it first.
  wear({ look, weapon, second, arm = 0 }) {
    this.arm = arm; this.body?.blacken?.(arm);
    const key = JSON.stringify([look, weapon, second]); if (key === this.dress) return; const { kit } = this.ctx, as = JSON.stringify(look); this.dress = key; this.look = look; this.weapon = weapon; this.second = second;
    if (this.body && this.worn === as) { this.hold(); return; }
    const make = () => { if (this.gone || this.dress !== key) return; const b = this.net.game.makeBody('hero', null, { hero: true, look }); this.body?.dispose(); this.body = b; this.worn = as; b.owner = this; b.strings = this.strings; b.straps?.(ironOf(look)); b.plates?.(...metalOf(look)); b.group.visible = false; b.blacken?.(this.arm); this.hold(); this.dark = Math.max(this.dark, 0.02); };
    const wait = kit.clothes?.(look); if (wait) wait.then(make, make); else make();
  }
  hold() { const b = this.body; b.equip(this.weapon || null); b.bear?.(this.second || null); b.sheath?.sleep?.(); this.put = true; }

  step(dt, delay) {
    const b = this.body; if (!b) return; if (!this.here) { b.group.visible = false; this.seen = false; return; }
    const o = this.strings.at(this.time(delay)), x = this.x, z = this.z; if (!o) return; const f = o.flags, was = this.alive; this.x = o.x; this.z = o.z; this.yaw = o.yaw; this.light = o.hp; this.alive = !(f & F.dead); this.waking = !!(f & F.waking); this.iframe = !!(f & F.safe); this.busy = !!(f & F.busy); this.hidden = !!(f & F.hidden);
    if (this.seen && Math.hypot(this.x - x, this.z - z) < 1.5) { const k = 1 - Math.exp(-14 * dt); this.vx += ((this.x - x) / dt - this.vx) * k; this.vz += ((this.z - z) / dt - this.vz) * k; } else { this.vx = this.vz = 0; b.ready = false; }
    this.seen = true; const swings = (f & 7) === 2; if (swings && !this.swings) this.net.whistle(this); this.swings = swings;
    if (!this.waking && this.dark > 0) this.dark = Math.max(0, this.dark - dt / 1.25);                       // he comes out of the black, like all that comes
    if (this.dark !== this.shown) { this.shown = this.dark; b.veil?.(this.dark > 0 ? 0.95 * this.dark ** 0.8 : 0); }
    b.group.visible = !this.waking; const s = b.sheath, put = !!(f & F.away); if (s?.at && put !== !!this.put) { this.put = put; if (put) s.sleep(); else s.snap(); }
    b.lies = !!(f & F.lying); if (was && !this.alive) this.net.fell(this);
    b.x = this.x; b.y = 0; b.z = this.z; b.yaw = this.yaw; b.update(dt);
  }
  dispose() { this.gone = true; this.body?.dispose(); this.body = null; }
}
