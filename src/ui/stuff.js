import { voidOf } from '../data/taint.js';
import { cutOf } from '../data/wear.js';
import { makeOf, soundOf } from '../data/weapons.js';

// What a thing is made of, how it sounds when a hand takes it, and its words.
const STUFF = { haubert: 'iron', plastron: 'iron', demi: 'iron', guet: 'iron', brigandine: 'iron', genoux: 'iron', cuissots: 'iron', acier: 'iron', noye: 'iron', mille: 'iron', cerveliere: 'iron', barbute: 'iron', salade: 'iron', armet: 'iron', gorgerin: 'iron', gantelet: 'iron', clef: 'iron', masque: 'ring', resille: 'ring', creole: 'ring', plomb: 'ring', dents: 'bone', sifflet: 'bone', grenats: 'glass', perle: 'glass', reliquaire: 'ring', saphir: 'glass', osselets: 'bone', fer: 'ring', emeraude: 'ring', rubis: 'ring', jais: 'ring', argentier: 'ring', chatelaine: 'ring', affiloir: 'flint', glacial: 'ring', braise: 'flint', profondeurs: 'flint', sablier: 'glass', doigt: 'bone', casque: 'iron', chapel: 'iron', heaume: 'iron', boucle: 'iron', mail: 'iron', scales: 'iron', cuirass: 'iron', chausses: 'iron', greaves: 'iron', coif: 'iron', blackmail: 'iron', harnois: 'iron', epaule: 'iron', jambieres: 'iron', bassinet: 'iron', croc: 'bone', larme: 'glass', diademe: 'ring', cercle_or: 'ring', noces: 'ring', medaille: 'ring', torque: 'ring', chevaliere: 'ring', cuivre: 'ring', argent: 'ring', jonc: 'ring', oeil: 'ring', bandeau: 'ring', pendant: 'ring', epingle: 'ring', perles: 'ring', medaillon: 'ring', pendentif: 'glass', camee: 'glass', sceau: 'ring', bracelet: 'ring', fibule: 'ring', chapelet: 'ring', coupe: 'ring', collier: 'bone', clou: 'iron', cle: 'iron', cloche: 'bell', dent: 'bone', os_noir: 'bone', bague: 'bone', aiguille: 'bone', log: 'wood', kindling: 'twigs', flint: 'flint', campfire: 'wood', horse: 'bone', whistle: 'bone', tally: 'bone', alliance: 'ring', de: 'ring', fiole: 'glass', flask: 'glass', vial: 'glass', salve: 'glass', spectacles: 'glass' };   // what is not in the list is soft
export const stuffOf = (t) => (t.kind === 'weapon' ? 'iron' : t.kind === 'bone' ? 'bone' : STUFF[t.id] || 'cloth');

// { name, line, effect }, whatever it is. A weapon whose name says how bad it is has another one when it is better made (`made` in the texts). A tool that is about to give way has another line, and nothing else tells it. lie: what he reads there when he is not himself any more (game/mind.js). black: a cape that has been in a breach (game/rift.js); it has its name still, and nothing else of what it was.
const TIRED = 0.4, HIDE = new Set(['jerkin', 'boots']);
// What comes out of the Void says what it costs, whatever it is.
const costs = (texts, t, w) => (voidOf(t.id) && t.kind !== 'item' && texts.TAINT ? { ...w, effect: [w.effect, texts.TAINT[t.kind === 'weapon' ? 'held' : t.id === 'bandeau' ? 'drawn' : 'worn']].filter(Boolean).join(' ') } : w);
export function wordsOf(texts, t) {
  let w = costs(texts, t, (({ weapon: texts.WEAPONS, relic: texts.RELICS, wear: texts.GEAR, item: texts.ITEMS, vessel: texts.ITEMS, trinket: texts.TRINKETS, piece: texts.PIECES, fire: texts.PIECES, spell: texts.SPELLS, bone: texts.BONES, purse: texts.BEHIND })[t.kind] || {})[t.id] || { name: t.id, line: '' }); if (t.kind === 'spell' && t.with) { const o = texts.SPELLS[t.with]; w = { ...w, name: texts.fill(texts.MAGIC.two, { one: w.name, other: o.name }), effect: `${w.effect} ${o.effect}` }; } const b = t.black && texts.RIFT?.black;
  if (t.kind === 'weapon' && w.made && makeOf(t) > 1) w = { ...w, ...w.made }; if (b) return { ...w, line: t.lie || b.line, effect: b.effect }; return t.lie ? { ...w, line: t.lie } : w.worn && soundOf(t) < TIRED ? { ...w, line: w.worn } : w;
}

export function handled(ui, t, gain = 1) {
  const s = stuffOf(t), { audio } = ui;
  if (s === 'iron') audio?.stuff?.('iron', { dur: 0.3, gain: 0.28 * gain, rate: t.kind === 'weapon' ? 1.05 : 1.5 }); else if (s === 'ring' || s === 'bell') audio?.stuff?.('jewel', { dur: 0.3, gain: 0.18 * gain, rate: 2.6 }); else if (s === 'glass') audio?.stuff?.('glass', { dur: 0.4, gain: 0.5 * gain, rate: 1.9 }); else if (s === 'bone') ui.sound('hit_bone', { gain: 0.16 * gain, rate: 1.7 });
  else if (s === 'wood') audio?.stuff?.('knock', { dur: 0.16, gain: 0.42 * gain, rate: 1.25 }); else if (s === 'twigs') audio?.stuff?.('snap', { dur: 0.16, gain: 0.3 * gain, rate: 1.7 }); else if (s === 'flint') audio?.stuff?.('strike', { dur: 0.3, gain: 0.34 * gain, rate: 0.9 });
  else { const hide = HIDE.has(cutOf(t.id)) || t.id === 'breeches'; audio?.stuff?.(hide ? 'hide' : 'cloth', { dur: 0.4, gain: 0.42 * gain, rate: hide ? 0.8 : 1 }); }
}
