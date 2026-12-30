import { SEG, SEG_CHILD, isArm, isLimb } from '../anim/skeleton.js';
import { clamp } from '../core/mathx.js';

// What one contact does. Pure: numbers in, numbers out.
//
// contact: { seg, t (0 guard .. 1 tip), speed (m/s of the edge against the skin), along (0..1 along the limb), edge: 'blade'|'haft'|'fist'|'body'|'ground', weapon: true when it met a weapon }
// ctx: { move, weapon (or null), mods, hero (the target is the player), hp, least (what no blow can take now), light, back (angle between the facing of the target and the attacker, rad),
//        cloth (what his clothes, or his iron, keep of it there), closing (m/s towards the attacker), shell (his iron keeps its share of a true one too, and where there is none a blow is worth more), again (wounds already received from this weapon), reply, seg (wounds on this segment), energy (what is left in the blade, 1 = whole),
//        most (all that can be taken from it now: the great ones never lose much at once),
//        parry, open (thrown back by a parry), flesh: 'red'|'black', missing, power (loaded heavy), pinned (metres of nothing behind it), low (it is on the ground), row (how many others this blow has gone through), met (this blow has already touched it) }

// Share of the damage a segment takes. pelvis, torso, head, upper arm, forearm, ... thigh, shin.
const TAKES = [0.95, 1, 2, 0.75, 0.6, 0.75, 0.6, 0.8, 0.65, 0.8, 0.65, 1];
// Speed of the edge (m/s) that gives the nominal damage, by weapon class.
const PACE = { sword: 17, dagger: 7, spear: 10, axe: 16, hand: 6 };
const OPEN = 1.3;                                                                // thrown open by a parry: everything goes in
const MOWS = 0.1;                                                                // what a body takes from a sweep that is made to go on
export const NOTHING = Object.freeze({ dmg: 0, crit: false, truth: null, sever: -1, kill: false, stop: 0, bite: 0, kind: 'none', through: true, cost: 0, heavy: false, power: 0, void: false });

// Is this blow a true one for this weapon?
export function truthOf(contact, ctx) {
  if (ctx.mods?.forceTrue) return 'force';
  const w = ctx.weapon; if (!w || !w.truth || contact.edge !== 'blade') return null;
  const { type, from } = w.truth;
  const ok = type === 'tip' ? contact.t >= from : type === 'back' || type === 'side' ? ctx.back >= from : type === 'come' ? ctx.closing >= from : type === 'again' ? ctx.again >= from : type === 'reply' ? !!ctx.reply
    : type === 'pinned' ? ctx.low || ctx.pinned <= from : type === 'head' ? contact.seg === SEG.head : type === 'root' ? contact.t <= from : type === 'low' ? !!ctx.low : type === 'row' ? (ctx.row || 0) >= from : false;
  return ok ? type : null;
}

// Wood, or the flat of the iron: it breaks what it meets and cuts nothing off.
const FLAT = new Set(['light1', 'light2', 'rise']);
export const dullOf = (w, move) => !!w?.dull && (w.dull === true || FLAT.has(move?.clip));
// Whether this blow leaves nobody on his feet.
export const fellsOf = (w, move) => !!w?.fells && (!!move?.heavy || (w.fells === 'side' && FLAT.has(move?.clip) && (move.wide ?? 0.5) >= 0.4));

export function resolve(contact, ctx) {
  const { move, weapon } = ctx, mods = ctx.mods || {}, seg = contact.seg, energy = ctx.energy ?? 1;
  if (contact.weapon || ctx.parry) return { ...NOTHING, kind: 'clash', stop: 0.085, through: false, cost: 1, power: 0.8 };

  // A corpse strikes the player: light goes away, nothing is cut.
  if (ctx.hero) {
    const where = seg === SEG.head ? 1.15 : isLimb(seg) ? 0.85 : 1, near = contact.edge === 'blade' ? 0.85 + 0.15 * clamp(contact.t * 1.6) : contact.edge === 'haft' ? 0.45 : 1;
    const bite = (move.bite ?? 0.3) * where * near * (contact.falloff ?? 1) * (mods.bite ?? 1) * (1 - (ctx.cloth || 0));
    return { ...NOTHING, bite, kill: (ctx.light ?? 1) - bite <= 0, stop: 0.09 + bite * 0.08, kind: 'flesh', through: false, cost: 1, power: 0.7 + bite * 1.6 };
  }

  const kind = ctx.flesh === 'black' ? 'bone' : 'flesh', heavy = (move.sever ?? 1) >= 1.5, blunt = contact.edge === 'haft' || contact.edge === 'fist', dull = !blunt && dullOf(weapon, move);
  // Corpse against corpse, or bare hands: a plain number.
  if (!weapon) {
    const dmg = Math.min(ctx.most ?? Infinity, (move.dmg ?? 0.4) * (contact.falloff ?? 1) * energy * (mods.dmg ?? 1)), kill = ctx.hp - dmg <= 0 && !ctx.least, big = dmg >= 1.1, taken = !!mods.void && dmg > 0;      // taken: by black magic (game/magic.js), which is true by itself
    const sever = big && isLimb(seg) && dmg > 0 ? seg : big && kill && seg === SEG.head ? seg : -1;
    return { ...NOTHING, dmg, kill, sever, void: taken, crit: taken, truth: taken ? 'void' : null, spell: mods.spell, stop: dmg > 0 ? 0.05 : 0, kind, through: sever >= 0, cost: 0.6, heavy: big, power: Math.min(0.8 + dmg * 0.6, 2.4) };
  }

  const truth = blunt ? null : truthOf(contact, ctx), crit = !!truth;
  const pace = PACE[weapon.class] || 16, speed = clamp(0.62 + 0.38 * (contact.speed / pace), 0.62, 1.15);
  let dmg = weapon.dmg * (move.dmg ?? 1) * speed * TAKES[seg] * energy * (mods.dmg ?? 1);
  if (crit) dmg = Math.max(dmg / speed, dmg) * weapon.crit * (mods.crit ?? 1);          // a true blow does not depend on luck
  if (blunt) dmg *= 0.38;
  const iron = (!crit || ctx.shell) && ctx.cloth > 0; if (iron || ctx.shell) dmg *= 1 - ctx.cloth;                       // what is left of an armour keeps its share of what is not true
  if (ctx.power) dmg *= ctx.power;
  if (ctx.open) dmg *= OPEN;
  dmg = Math.min(dmg, ctx.most ?? Infinity);
  const kill = ctx.hp - dmg <= 0 && !ctx.least;

  // What comes off. A blade near the elbow or the knee takes the next bone instead.
  let sever = -1; const edge = energy * (move.sever ?? 1) * (weapon.weight ?? 1), burst = dull && seg === SEG.head && kill && crit && !(mods.void && crit);          // what does not cut a head off leaves nothing of it
  if (dull || weapon.tines) { /* it stays on: in pieces, or with holes in it */ } else if (!blunt && isLimb(seg)) {
    const second = (ctx.seg ?? 0) >= 1;
    if ((crit && edge > 0.2) || (heavy && edge > 0.55) || (second && edge > 0.3) || (weapon.saws && edge > 0.35)) { const child = SEG_CHILD[seg]; sever = contact.along > 0.68 && child >= 0 && !((ctx.missing ?? 0) & (1 << child)) ? child : seg; }
  } else if (!blunt && seg === SEG.head && (kill || crit) && edge > 0.3) sever = SEG.head;
  else if (!blunt && kill && heavy && crit && contact.waist && Math.abs(contact.level ?? 0) > 0.55 && edge > 1.2) sever = SEG.torso; // cut in two at the waist
  if (mods.void && crit) sever = sever >= 0 ? sever : seg === SEG.torso || seg === SEG.pelvis ? -1 : seg;

  // How much of the blow is left afterwards.
  const thrust = move.thrust || weapon.class === 'spear' || (weapon.class === 'dagger');
  let through, cost;
  if (sever >= 0) { through = true; cost = sever === SEG.torso ? 0.85 : sever === SEG.head ? 0.4 : isArm(sever) ? 0.3 : 0.45; }
  else if (isLimb(seg)) { through = energy > 0.35 && !blunt; cost = 0.55; }
  else if (thrust) { through = false; cost = 1; }
  else { through = (kill || contact.t >= 0.62) && energy > 0.3 && !blunt; cost = kill ? 0.4 : 0.6; } // the tip opens the ribs and passes, the middle of the blade stays in
  if (dull && FLAT.has(move.clip) && energy > 0.3) through = true;                                      // what is swung flat goes on to the next one
  if (weapon.mows && FLAT.has(move.clip) && energy > 0.15) { through = true; cost = ctx.met ? MOWS * 0.3 : MOWS; }       // and some were made to go through a whole row: who stands too close is pushed aside by the wood
  if (heavy) cost *= 0.7;
  const bone = kind === 'bone' ? 1.25 : 1, stop = (move.stop ?? 0.055) * (crit ? 1.5 : 1) * (kill ? 1.2 : 1) * (isLimb(seg) && sever < 0 ? 0.8 : 1) * (through && !crit ? 0.8 : 1) * bone * (energy < 0.6 ? 0.5 : 1);
  return { dmg, crit, truth, sever, kill, burst, dull, iron, void: !!mods.void && crit, great: crit && !!move.heavy, stop: Math.min(stop, 0.16), bite: 0, kind: blunt || (dull && kind === 'flesh') ? 'blunt' : kind, through, cost, heavy, power: clamp((0.65 + 0.45 * dmg) * (weapon.weight ?? 1) * (heavy ? 1.35 : 1), 0.3, 2.6) };
}
