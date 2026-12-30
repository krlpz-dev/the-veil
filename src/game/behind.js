import { shown } from '../core/glass.js';
import { clamp, yawOf } from '../core/mathx.js';
import { looks, lying } from '../gfx/small.js';
import { camps } from '../anim/camp.js';
import { BEHIND } from '../data/texts.js';
import { HOODED } from '../data/wear.js';
import { air, nearestFloor, onFloor } from '../world/collide.js';
import { PACE } from './ai/suiveur.js';
import { offer } from './loot.js';

// The one who walks behind (scene `derriere`, src/world/scenes.ruines.js). A dead man in a hood sits beside the road with an open purse on his knees. Whoever walks past has nothing to fear from him.
// Whoever takes it is followed. He never runs and nobody can kill him, his hand takes nearly everything, and he comes into every place a little after whoever has his gold: as long after as he was behind when he left it.
// He does that for three places at the most. At the next fire he comes and sits down on the other side of it, and whoever has not let himself be touched gets what he still had.
//   none   sits   he is there with his purse   walks   he is after him   owes   he has stopped, and there has been no fire yet   comes   he walks to the fire   over   he sits there
// Several of them: he goes after all of them, whoever has the gold, and one touch is enough for nobody to get anything. The first of them who is there lets him in.
const PLACES = 3, GOLD = [46, 15];                                                      // how many places he follows him for; coins in that purse: at least, and how many more
const SOON = 4, LATE = 40, AWAY = 26;                                                   // seconds until he is there, at the least and at the most; metres: how far behind somebody is who has gone over an edge
const LAP = 0.3, SEAT = 1.3, BODY = 0.26, WAITS = 2.2, GIVES = 1.6;                     // metres: how high the purse lies; from the fire to where he sits; how large he is; seconds until he comes to the fire, until he lets go of what he had
const SAFE = new Set(['depart', 'boss']), TURNS = 2.4;

export class Behind {
  constructor(run) {
    this.run = run; this.ctx = run.ctx; this.reset(); const { bus } = this.ctx;
    this.off = [bus.on('hurt', (e) => { if (e.attacker?.type === 'suiveur') { this.felt(); this.say({ s: 'touch' }); } })];
  }
  dispose() { for (const f of this.off) f(); this.leaves(); }
  reset() { this.leaves(); this.asked = false; this.state = 'none'; this.left = 0; this.touched = false; this.gap = 0; this.due = 0; }
  leaves() { this.purse?.removeFromParent(); this.body?.dispose(); this.purse = this.body = this.mark = this.to = this.way = this.sat = null; this.given = false; }
  get leads() { const { net } = this.ctx; return !net?.busy || net.leads; }
  get him() { return this.ctx.enemies.find((e) => e.type === 'suiveur') || null; }
  say(m, seat) { const { net } = this.ctx; if (net?.busy) net.say('behind', m, seat); }
  felt() { this.touched = true; }

  // ---- from one place to the next ---------------------------------------------------------------------------------------
  enter(build) {
    this.leaves(); this.said = false; const at = build.marks?.behind, rare = !!this.run.node?.rare; if (this.state === 'comes' || this.state === 'over' || this.state === 'sits') this.state = 'none';
    if (at) { this.sits(at); return; } if (this.state === 'none' || rare || SAFE.has(build.kind)) { if (build.kind === 'boss') this.state = 'none'; return; }              // a place that is an event by itself: he waits until it is over
    if (build.kind === 'feu') { this.state = this.touched ? 'none' : 'comes'; this.t = 0; return; } if (this.state !== 'walks') return;
    if (--this.left < 0) { this.state = this.touched ? 'none' : 'owes'; this.line = BEHIND.gone; return; } this.due = clamp(this.gap / PACE, SOON, LATE); this.line = this.left === PLACES - 1 ? BEHIND.walks : null;
  }
  sits(at) {
    const h = this.him; if (!h) return; const { stage, hero } = this.ctx, by = hero.body?.weapons?.small; this.state = 'sits'; this.left = PLACES; this.touched = false; this.at = at; h.sleep('plays_out');
    this.mark = this.run.marks.add('purse', at.to); this.mark.uid = 'purse'; if (by?.shape && stage.scene) { const x = at.x + Math.sin(at.yaw) * 0.3, z = at.z + Math.cos(at.yaw) * 0.3; this.purse = lying(by, looks({ coins: 1 }), x, z, at.yaw); this.purse.matrix.elements[13] += LAP; this.purse.matrixWorld.copy(this.purse.matrix); stage.scene.add(this.purse); }
  }

  // ---- his hand in it ---------------------------------------------------------------------------------------------------
  *takes(m) {
    const { run, at } = this, { hero, ui, stage, things, growth } = this.ctx; if (this.state !== 'sits' || !run.marks.reaches('purse')) return; let got = false; const waits = !this.ctx.net?.busy;
    run.hold(); hero.gaze = yawOf(at.x - hero.x, at.z - hero.z); run.look((at.x + hero.x) / 2, at.z - 1.2, 0.8, 1.4); yield 0.6;
    if (hero.alive && hero.phase === 'free' && this.state === 'sits' && run.marks.has('purse')) {
      if (waits) run.pause(); yield ui.take({ items: [{ kind: 'purse', id: 'purse' }], from: () => shown(stage.toScreen({ x: at.x, y: 0.5, z: at.z })), to: () => shown(stage.toScreen({ x: hero.x, y: 0.9, z: hero.z })), finds: () => ({ place: 'bag' }), keep: () => { got = true; return true; }, leave: () => {} }); if (waits) run.resume();
    }
    hero.gaze = null; run.look(null); run.release(); m.away = false; m.asked = !got; if (!got) { run.marks.lets('purse'); return; }
    run.marks.empties('purse'); const n = Math.round((GOLD[0] + Math.floor(run.rng.next() * GOLD[1])) * (growth?.m?.coins ?? 1)); things.earn(n); ui.coins?.(n, shown(stage.toScreen({ x: at.x, y: 0.3, z: at.z }))); this.ctx.bus.emit('deed', { of: 'purse' }); this.rises();
  }
  // told: one of the others has said it.
  rises(told = false) {
    if (this.state !== 'sits') return; this.state = 'walks'; this.left = PLACES; if (this.mark) this.mark.done = true; this.purse?.removeFromParent(); this.purse = null; if (!told) this.say({ s: 'up' }); const h = this.him; if (this.leads) h?.getUp(); this.run.lines.say(BEHIND.up, 2.8, 'low', 4);
  }

  // Whoever joined on the way has never seen him: his body and his clothes may still have to be fetched.
  ready() {
    const { assets, kit } = this.ctx, L = assets?.char ? assets : null; if (!L || this.asked) return !this.asked; const wait = L.chars.gueux ? kit.clothes?.(HOODED) : L.bodies([{ type: 'suiveur', look: HOODED }]); if (!wait) return true;
    this.asked = true; Promise.resolve(wait).catch(() => {}).then(() => { this.asked = false; }); return false;
  }

  // ---- he comes ---------------------------------------------------------------------------------------------------------
  update(dt) {
    if (this.state === 'none' || this.state === 'over' || !(dt > 0)) return; const { hero, build, director, world, bus } = this.ctx, h = this.him;
    if (this.line && this.run.lines.say(this.line, 2.8, 'low', 4)) this.line = null;
    if (this.state === 'sits') { if (h && (h.aware || h.hp < h.maxHp || h.wounds.total)) this.rises(); return; } if (this.state === 'comes') { this.arrives(dt); return; } if (this.state !== 'walks') return;
    if (this.due > 0) { this.gap = this.due * PACE; if ((this.due -= dt) > 0 || !this.leads) return; if (!hero.alive || h || !this.ready()) return; const e = build.entry, p = nearestFloor(e.x, e.z, world, 0.4, {}); director.add({ type: 'suiveur', look: HOODED, x: p.x, z: p.z, yaw: e.yaw, trigger: 'hunt', group: 'behind' }).emerge?.(); bus.emit('behind', {}); return; }
    this.gap = !h || !h.alive ? AWAY : h.d;
  }

  // ---- the fire ---------------------------------------------------------------------------------------------------------
  // On the other side of it, so that one sees his face, where nobody sits yet.
  seat(f) {
    const { world, hero, net } = this.ctx, us = [hero, ...(net?.there || [])], free = (x, z) => onFloor(x, z, world) && air(x, z, x, z, world, 0) > BODY; let best = null, bv = -1e9;
    for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2, x = f.x + Math.sin(a) * SEAT, z = f.z + Math.cos(a) * SEAT; if (!free(x, z)) continue; const v = Math.min(...us.map((h) => Math.hypot(h.x - x, h.z - z))) - Math.cos(a) * 0.7; if (v > bv) { bv = v; best = { x, z }; } } return best;
  }
  arrives(dt) {
    const { ctx, run } = this, { hero, build, kit, world } = ctx, f = run.fires.list[0]; if (!f || !hero.alive) return; this.t += dt; if (!this.body) {
      if (this.t < WAITS || !this.ready()) return; const b = (this.body = ctx.makeBody('gueux', null, { look: HOODED })), e = build.entry, p = nearestFloor(e.x, e.z, world, BODY, {}); b.x = p.x; b.y = 0; b.z = p.z; b.yaw = e.yaw; camps(b.asset); b.fade?.(1); this.seen = 0; this.pace = 0; this.o = {};
    }
    const b = this.body; if (this.seen < 1) { this.seen = Math.min(1, this.seen + dt / 1.2); b.fade?.(1 - this.seen); }
    if (this.sat === null) {
      this.to ||= this.seat(f); if (!this.to) { this.state = 'over'; return; } if (!this.way) { this.way = new kit.Flow(world); this.way.target(this.to.x, this.to.z); }
      const dx = this.to.x - b.x, dz = this.to.z - b.z, d = Math.hypot(dx, dz), o = this.o; o.x = o.z = 0; if (d > 1.6) this.way.dir(b.x, b.z, o); const want = o.x || o.z ? Math.atan2(o.x, o.z) : Math.atan2(dx, dz), turn = Math.atan2(Math.sin(want - b.yaw), Math.cos(want - b.yaw));
      if (d > 0.12) { b.yaw += clamp(turn, -TURNS * dt, TURNS * dt); this.pace += (PACE * Math.max(0.25, Math.cos(turn)) - this.pace) * Math.min(1, dt * 3); const v = Math.min(this.pace, d * 3); b.x += Math.sin(b.yaw) * v * dt; b.z += Math.cos(b.yaw) * v * dt; if (d < 0.5) { b.x += dx * dt * 2; b.z += dz * dt * 2; } b.anim.loco(this.pace, b.yaw); }
      else { const to = yawOf(f.x - b.x, f.z - b.z), off = Math.atan2(Math.sin(to - b.yaw), Math.cos(to - b.yaw)); b.anim.loco(0, b.yaw); b.yaw += clamp(off, -TURNS * dt, TURNS * dt); if (Math.abs(off) < 0.05) { this.sat = 0; b.anim.pose('camp_down', { from: 0, loop: false, blend: 0.2, next: 'camp_rest' }); run.lines.say(BEHIND.sits, 3, 'low', 4); } }
    } else if (this.sat < GIVES) { if ((this.sat += dt) >= GIVES) this.gives(f); }
    b.update(dt);
  }
  // What he still had lies beside him, one that has never been seen before if there is one, and he does not look at it any more.
  gives(f) {
    const { run } = this, { marks } = run, { bus, profile } = this.ctx, known = (t) => +!!profile?.knows?.('relics.' + t.id), b = this.body, a = yawOf(f.x - b.x, f.z - b.z) + 1.35, l = offer(run, 3, { weapon: 0 }).filter((t) => t.kind === 'relic').sort((p, q) => known(p) - known(q)); if (!l.length) return;
    const p = nearestFloor(b.x + Math.sin(a) * 0.5, b.z + Math.cos(a) * 0.5, this.ctx.world, 0.12, {}), m = marks.add('stash', p); m.uid = 'behind'; m.found = l[0]; run.offered.add(l[0].id); marks.hears(m); marks.shows(m); this.given = true; bus.emit('deed', { of: 'purse_kept' });
  }

  // ---- the others -------------------------------------------------------------------------------------------------------
  told({ s, st, l, t, g }) { if (s === 'up') this.rises(true); else if (s === 'touch') this.felt(); else if (s === 'is' && this.state === 'none') { this.state = st; this.left = l; this.touched = !!t; this.gap = g; } }
  welcomes(seat) { if (this.state === 'walks' || this.state === 'owes') this.say({ s: 'is', st: this.state, l: this.left, t: this.touched ? 1 : 0, g: Math.round(this.gap) }, seat); }
}
