// Somebody is reported from the game, for what he has written or for his name: what is taken of it, how many in a day, and the mail that says it. Nothing here speaks to anybody: watch.js does. Who has reported him is not kept.
export const DAILY = 100, LONGEST = 2000;                                        // in one day, for everybody: beyond that somebody is playing with it. Letters in one of them, as it comes
const one = (s, n) => (typeof s === 'string' ? Array.from(s.replace(/[\u0000-\u001f\u007f-\u009f\u200e\u200f\u2028-\u202e\u2066-\u2069]/g, ' ').trim()).slice(0, n).join('') : '');
export function reads(raw) {
  if (typeof raw !== 'string' || raw.length > LONGEST) return null; let o; try { o = JSON.parse(raw); } catch { return null; } if (!o || (o.kind !== 'chat' && o.kind !== 'name')) return null;
  const r = { kind: o.kind, name: one(o.name, 24), text: one(o.text, 120), uid: /^[\w-]{1,128}$/.test(o.uid) ? o.uid : '' }; return r.name && (r.kind === 'name' || r.text) ? r : null;
}
// was: { day, n, list } or nothing. null: there have been enough today.
export function adds(was, r, now) { const day = new Date(now).toISOString().slice(0, 10), n = was?.day === day ? was.n : 0, list = was?.list || []; return n >= DAILY || list.length >= DAILY ? null : { day, n: n + 1, list: [...list, { ...r, at: now }] }; }
const when = (t) => new Date(t).toLocaleString('fr-FR', { timeZone: 'Europe/Paris', dateStyle: 'short', timeStyle: 'short' });
export const tells = (list) => ({ subject: list.length === 1 ? 'The Veil : un joueur signalé' : `The Veil : ${list.length} signalements`, text: [...list.map((r) => `${when(r.at)}, ${r.kind === 'chat' ? 'message' : 'nom au classement'}\nJoueur : ${r.name}${r.text ? `\nMessage : ${r.text}` : ''}${r.uid ? `\nCompte : ${r.uid}` : ''}`), 'Ces textes sont écrits par des joueurs. N’ouvrez aucun lien qui s’y trouve.'].join('\n\n') });
