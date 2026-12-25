import { ENCOUNTERS } from '../data/texts.js';
import { Errand } from './errand.js';
import { Someone } from './someone.js';
import { thing } from './things.js';

// The woman who sews up the soldiers. Her beds are empty and her instruments are laid out in a row, and there are fewer of them than there were: an aide has gone with the best ones (src/data/quests.js: trousse).
//   case   'known' she has said so        'has' somebody has them, and they are for her        'back' she has them again, and has used them        'kept' somebody has only wanted the saw
// She closes the worst of what is open on him, once, for herbs or for an empty vial.
const APRON = { hair: 'hair_tied', beard: null, top: 'skirts', legs: 'rags', cape: null, dyes: { hair: [0.5, 0.42, 0.36], skin: [0.96, 0.9, 0.86], top: [0.62, 0.58, 0.54], shirt: [1.05, 0.98, 0.9], feet: [0.4, 0.36, 0.33] } };
export const CASE = 'trousse', SAW = 'scie', MORE = 0.25;                         // what she adds to his light, until the end
const PAID = ['herbs', 'vial'];

export class Surgeon extends Someone {
  constructor(me) { super(me, APRON, null, 'aligns_out'); this.high = 1.45; this.kneels = false; }
  get makes() { return 'aligns'; }
  lives() { this.watches(); }
  get facts() { return this.me.run.quests.facts; }
  get pays() { const { things } = this.me.ctx; return PAID.find((id) => things.has(id)) || null; }
  page() {
    const { ctx } = this.me, { facts } = this, T = ENCOUNTERS.chirurgienne, has = ctx.things.has(CASE), open = !!ctx.wounds?.worst && !this.closed, ways = [...(has ? ['back'] : []), ...(open && this.pays ? ['heal'] : []), ...(!has && !facts.get('case') ? ['ask'] : []), 'no'];
    return { ways, line: has ? T.has : facts.get('case') === 'back' ? T.after : T.line, ends: { heal: T.healed, ask: T.told, back: T.returned, no: T.left }, ...(open && !this.pays && !has && { line: T.dear }) };
  }
  // Her hands do it behind the page.
  plays(way) {
    const { ctx, run } = this.me, { quests } = run;
    if (way === 'heal') { const o = ctx.wounds.worst, id = this.pays; if (o && id) { ctx.things.lose(id); ctx.wounds.closes(o); this.closed = true; ctx.bus.emit('deed', { of: 'camp_surgeon' }); } }
    if (way === 'ask') { quests.begins('trousse'); quests.sets('case', 'known'); }
    if (way === 'back') { ctx.things.lose(CASE); quests.sets('case', 'back'); ctx.relics.more = Math.max(ctx.relics.more || 0, MORE); ctx.relics.apply(); ctx.hero.light = Math.max(ctx.hero.light, ctx.relics.maxLight); ctx.bus.emit('deed', { of: 'camp_case' }); }
    return way;
  }
  stays() { return true; }
  turns() {}
}

// Whoever ran, and what he had on him.
export class Aide extends Errand {
  constructor(quests) { super(quests, 'aide'); this.him = null; this.off = this.ctx.bus.on('kill', (e) => { if (this.him && e.target === this.him) this.falls(); }); }
  dispose() { this.off(); }
  reset() { this.him = null; }
  enter({ marks = {} }) { this.him = marks.aide ? this.ctx.enemies.find((e) => e.spawn.aide) || null : null; this.down = false; }
  falls() { this.down = true; const { him } = this; this.run.marks.searched.add(him); this.mark = this.put('case', { x: him.x, z: him.z }, { body: him.body, after: 0.9, high: 0.3 }); }
  update() { if (this.him && !this.down && !this.him.alive) this.falls(); }
  *touched(m) {
    const how = yield* this.asks(m, 'case', 'things', ['take', 'saw', 'leave'], { low: true }); if (!how || how === 'leave') return; m.done = true; this.run.marks.empties(m.uid); this.quests.begins('trousse'); let got = false;
    yield* this.hands([thing(how === 'saw' ? SAW : CASE)], m, () => { got = true; }); if (got) this.quests.sets('case', how === 'saw' ? 'kept' : 'has'); if (got && how === 'saw') this.ctx.bus.emit('deed', { of: 'camp_saw' });
  }
}
