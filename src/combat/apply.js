import { bus } from '../core/bus.js';
import { clamp, wrapPi, yawOf } from '../core/mathx.js';
import { SEG } from '../anim/skeleton.js';
import { NOTHING, fellsOf, resolve } from './resolve.js';

const DODGED = Object.freeze({ ...NOTHING, kind: 'dodge' }), TURNED = Object.freeze({ ...NOTHING, kind: 'parry', stop: 0.09 });

const COMES = 1.3;                                                               // m/s: who strikes at you is coming to you, whatever its feet do

const DRIVEN = -0.45;                                                            // a loaded blow that is a true one does not send anybody away: it drives him into the ground

// The only door through which anybody gets hurt, in both directions.
export function applyHit(attacker, target, contact, move, weapon = null, mods = {}) {
  const strike = contact.strike || null;
  if (strike && (strike.stopped || strike.over(target))) return NOTHING; // the blade is already stuck in something, or two places were touched at once by a blow that is settled
  if (contact.seg >= 0 && target.body?.missing & (1 << contact.seg)) return NOTHING; // it fell a moment ago, with what carried it
  if (target.team === 'hero' && target.deflect?.(attacker, contact, move)) return deflected(attacker, target, contact, move, weapon, strike);
  if (target.def?.friend && attacker?.team !== 'dead') return NOTHING;                      // whoever stands with them (enemies.js)
  if (target.iframe) {
    strike?.forget(target);
    if (target.team === 'hero') bus.emit('dodge', { hero: target, perfect: true, attacker });
    return DODGED;
  }
  if (target.team === 'hero' && target.wrapped?.(attacker, contact, move)) { if (strike) strike.stopped = true; return TURNED; }      // it has gone into what he wears (game/works.js, cloth)
  if (target.iron?.(attacker, contact, move)) return TURNED;                              // there is iron on all of him (game/welded.js)
  target.claim?.();                                                                       // another phone was moving it
  const body = target.body, hero = target.team === 'hero', dead = !target.alive;
  const ctx = context(attacker, target, contact, move, weapon, mods, strike); if (hero && !dead && target.spares?.(ctx.back)) ctx.mods = { ...mods, bite: 0 };
  if (!dead && !hero && !contact.weapon && target.parries?.(attacker, contact, move, weapon)) ctx.parry = true;
  const r = resolve(contact, ctx);
  strike?.spend(r, target);
  const v = contact.vel, sp = contact.speed || Math.hypot(v.x, v.y, v.z) || 1, dir = { x: v.x / sp, y: v.y / sp, z: v.z / sp }, p = contact.point, at = { x: p.x, y: p.y, z: p.z, dy: dir.y };

  if (r.kind === 'clash') return clash(attacker, target, contact, r, dir, move);
  if (dead) return corpse(attacker, target, contact, r, dir, at);

  // ---- wounds and life
  const w = target.wounds || (target.wounds = { total: 0, seg: {} });
  w.total++; if (contact.seg >= 0) w.seg[contact.seg] = (w.seg[contact.seg] || 0) + 1;
  if (weapon?.mesh && (!strike || w.strike !== strike)) { w.by ||= {}; w.before = w.by[weapon.mesh] || 0; w.by[weapon.mesh] = w.before + 1; w.strike = strike; } // one blow is one wound, however much it opens
  if (body.gore && contact.seg >= 0) body.gore[contact.seg] = clamp(body.gore[contact.seg] + 0.25 + r.dmg * 0.35 + r.bite * 0.5);
  if (hero) { target.light = Math.max(0, target.light - r.bite); strike?.forget(target); }
  else { target.bleeds?.(r.dmg); target.hp = Math.max(target.least || 0, target.hp - r.dmg); }

  // ---- the body answers
  attacker.body?.anim?.bite?.(r.stop * (r.sever >= 0 ? 0.55 : r.through ? 0.8 : 1.35), r.sever >= 0 ? 0.6 : r.through ? 0.78 : 0.92);
  if (!r.void) body.flash?.();                                          // what takes gives no light
  if (weapon && r.kind !== 'blunt') attacker.body?.stain?.((ctx.flesh === 'black' ? 0.02 : 0.1) * (r.crit ? 2 : 1));
  const push = r.power * (target.firm ? 0.2 : 1);
  if (r.great) dir.y = Math.min(dir.y, DRIVEN);
  if (r.sever >= 0 && !r.kill && target.holds?.(r, contact, attacker)) r.sever = -1; // some do not come apart before the last blow
  if (r.sever === SEG.head) r.kill = true;                              // nobody lives without a head...
  if (r.kill && !hero) {
    r.cling = !!target.clings?.(r, contact, attacker);                  // ...but some go on for a while
    if (!r.cling) { target.alive = false; target.hp = Math.min(0, target.hp); target.phase = 'down'; } else r.kill = false;
  }
  body.shove?.(dir.x, dir.z, push, Math.max(contact.seg, 0), at);
  if (r.sever >= 0) body.sever?.(r.sever, p, dir, push, r);
  if (r.burst) r.burst = !!body.burst?.(contact.seg);
  if (r.kill && !hero) body.die?.(dir, push, p, r);
  r.push = weapon?.push ?? mods.push; r.knock = hero && !!move.knock; r.grips = hero && !!move.grips; r.fells = !hero && !r.kill && r.sever < 0 && (contact.edge === 'blade' || contact.edge === 'haft') && fellsOf(weapon, move);

  target.onHit?.(r, contact, attacker);
  bus.emit('hit', { attacker, target, contact, result: r });
  if (r.sever >= 0) bus.emit('sever', { target, seg: r.sever, point: p, dir, result: r });
  if (r.burst) bus.emit('burst', { target, seg: contact.seg, point: p, dir, result: r });
  if (hero) bus.emit('hurt', { hero: target, bite: r.bite, attacker, contact, result: r });
  if (r.kill && !hero) bus.emit('kill', { target, attacker, result: r, contact });
  return r;
}

// Everything `resolve` wants to know, read from the two fighters.
export function context(attacker, target, contact, move, weapon, mods, strike) {
  const dx = attacker.x - target.x, dz = attacker.z - target.z, d = Math.hypot(dx, dz) || 1, truth = weapon?.truth?.type, back = Math.abs(wrapPi(yawOf(dx, dz) - target.yaw));
  return {
    low: !!target.low, row: truth === 'row' ? strike?.others(target) || 0 : 0, met: !!strike?.met?.has(target), pinned: truth === 'pinned' && attacker.behind ? attacker.behind(target, -dx / d, -dz / d) : 9,
    move, weapon, mods, hero: target.team === 'hero', hp: target.hp ?? 1, least: target.least || 0, most: target.room, light: target.light, energy: strike ? strike.energy : 1, power: strike?.power || move.power || 0, parry: false,
    back, closing: ((target.vx || 0) * dx + (target.vz || 0) * dz) / d + (target.blow && target.phase !== 'recover' ? COMES : 0), reply: (attacker.reply || 0) > 0 || target.phase === 'recover',
    open: target.opened > 0, again: weapon?.mesh ? (strike && target.wounds?.strike === strike ? target.wounds.before : target.wounds?.by?.[weapon.mesh]) || 0 : 0, seg: target.wounds?.seg?.[contact.seg] || 0, flesh: target.body?.asset?.flesh || 'red', missing: target.body?.missing || 0, shell: !!target.brain?.shell, cloth: (target.cloth?.(contact.seg, back, attacker) || 0) * (1 - (weapon?.pierces || 0)),
  };
}

// Steel on steel, or a guard that holds: both arms are thrown back.
function clash(attacker, target, contact, r, dir, move) {
  attacker.body?.anim?.recoil?.(1); attacker.body?.shove?.(-dir.x, -dir.z, 0.55, SEG.foreR);
  if (contact.weapon) { if (target.strike) target.strike.stopped = true; if (target.phase === 'hit') target.body?.anim?.recoil?.(1); }
  target.body?.shove?.(dir.x, dir.z, 0.6, contact.board ? contact.seg : SEG.foreR);
  target.onHit?.(r, contact, attacker); attacker.onClash?.(target, contact);
  bus.emit('clash', { a: attacker, b: target, point: contact.point, contact, move, result: r });
  return r;
}

// The blade came up at the right moment: the blow stops dead, and the arm that struck is thrown behind.
function deflected(attacker, hero, contact, move, weapon, strike) {
  if (strike) strike.stopped = true;
  const p = contact.point, v = contact.vel, l = Math.hypot(v?.x || 0, v?.z || 0) || 1;
  attacker.thrown?.(hero, move, hero.weaponDef?.class === 'dagger');
  bus.emit('parry', { hero, attacker, point: p, x: (v?.x || 0) / l, z: (v?.z || 0) / l, heavy: !!move.crush });
  return TURNED;
}

// What lies on the ground can still be cut and pushed.
function corpse(attacker, target, contact, r, dir, at) {
  const body = target.body; r.kill = false; r.crit = false; r.corpse = true; r.stop *= 0.4;
  if (r.sever >= 0 && (body.missing & (1 << r.sever))) r.sever = -1;
  if (target.husk) target.topples(dir, r.power, contact.point);                             // it was only sitting there
  body.shove?.(dir.x, dir.z, r.power * 0.8, Math.max(contact.seg, 0), at);
  if (r.sever >= 0) body.sever?.(r.sever, contact.point, dir, r.power, r);
  bus.emit('hit', { attacker, target, contact, result: r });
  if (r.sever >= 0) bus.emit('sever', { target, seg: r.sever, point: contact.point, dir, result: r });
  return r;
}
