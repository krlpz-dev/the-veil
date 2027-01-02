// What is free, how much of it has been used, and when somebody has to be told. Nothing here speaks to anybody: watch.js does.
// What is free is free for the whole account: everything in it is counted, our service and whatever else lives there.
//   free       as much as that costs nothing (read at Cloudflare and Firebase on 02/01/2027)       per: the month, or the day, and where the day begins
export const GAUGES = [
  { id: 'relay', name: 'Parties relayées', unit: 'Go', free: 1000, per: 'month', zone: 'UTC', last: 95, ends: 'relais arrêté jusqu’à la fin du mois', then: 'À 95 %, le service arrête de relayer de nouvelles parties pour que rien ne soit facturé. Cloudflare demande 0,05 $ par Go au-delà de la limite.' },
  { id: 'calls', name: 'Appels du service', unit: 'appels', free: 100000, per: 'day', zone: 'UTC', then: 'Au-delà, les joueurs passent par les relais publics jusqu’au lendemain. L’offre payante coûte 5 $ par mois.' },
  { id: 'doors', name: 'Mises en relation', unit: 'requêtes', free: 100000, per: 'day', zone: 'UTC', then: 'Au-delà, les joueurs passent par les relais publics jusqu’au lendemain. L’offre payante coûte 5 $ par mois.' },
  { id: 'reads', name: 'Lectures Firebase', unit: 'lectures', free: 50000, per: 'day', zone: 'America/Los_Angeles', then: 'Au-delà, les comptes et le classement ne répondent plus jusqu’au lendemain, sauf avec l’offre à l’usage.' },
  { id: 'writes', name: 'Écritures Firebase', unit: 'écritures', free: 20000, per: 'day', zone: 'America/Los_Angeles', then: 'Au-delà, les comptes et le classement ne s’enregistrent plus jusqu’au lendemain, sauf avec l’offre à l’usage.' },
];
export const stepsOf = (g) => [75, g.last || 100];           // last: where it stops by itself (STOP_GB in wrangler.jsonc)
// The day or the month it is over there, and the instant it began.
export function period({ per, zone }, now) {
  const at = (t) => Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date(t)).map((p) => [p.type, p.value]));
  const { year, month, day, hour, minute, second } = at(now), key = per === 'month' ? `${year}-${month}` : `${year}-${month}-${day}`, off = Date.UTC(year, month - 1, day, hour, minute, second) - Math.floor(now / 1000) * 1000;
  return { key, from: Date.UTC(year, month - 1, per === 'month' ? 1 : day) - off };
}
export const part = (g, used) => (used === null || used === undefined ? null : (used / g.free) * 100);
// used: { id: how much, or null when it could not be read }. told: { id: 'period step' }, what has been said already. Only the highest step is said, and once.
export function rings(used, told, now) {
  const l = []; for (const g of GAUGES) { const p = part(g, used[g.id]), step = p === null ? null : stepsOf(g).findLast((s) => p >= s); if (!step) continue; const { key } = period(g, now), [k, s] = (told[g.id] || '').split(' '); if (k !== key || +s < step) l.push({ g, step, used: used[g.id], mark: `${key} ${step}` }); } return l;
}
const num = (v) => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: v < 10 ? 1 : 0 }).format(v);
export const line = (g, used) => (part(g, used) === null ? `${g.name} : mesure indisponible` : `${g.name} : ${num(used)} sur ${num(g.free)} ${g.unit} ${g.per === 'month' ? 'ce mois-ci' : 'aujourd’hui'}, soit ${num(part(g, used))} %`);
export const letter = (l, used) => ({ subject: l.length === 1 ? `The Veil : ${l[0].step > 75 ? l[0].g.ends || 'limite gratuite atteinte' : '75 % de la limite gratuite'} (${l[0].g.name})` : `The Veil : ${l.length} limites gratuites à surveiller`, text: [...l.map((r) => `${line(r.g, r.used)}.\n${r.g.then}`), 'Tous les compteurs', ...GAUGES.filter((g) => used[g.id] !== undefined).map((g) => line(g, used[g.id]))].join('\n\n') });
const safe = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
export const html = ({ used, at, note }) => `<!DOCTYPE html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex"><title>The Veil, usage</title><style>body{margin:0;padding:24px;max-width:560px;background:#0b0b0b;color:#ddd6c4;font:16px/1.5 Georgia,serif}h1{font-size:22px;font-weight:400}section{margin:26px 0}i{display:block;height:8px;margin-top:8px;background:#2b2926;position:relative}b{position:absolute;inset:0 auto 0 0;background:#ddd6c4}b.hot{background:#a3271f}s{position:absolute;left:75%;top:-3px;bottom:-3px;width:1px;background:#8d8674}small{color:#8d8674}</style><h1>Usage de The Veil</h1>${GAUGES.filter((g) => used[g.id] !== undefined).map((g) => { const p = part(g, used[g.id]) ?? 0; return `<section>${safe(line(g, used[g.id]))}<i><b class="${p >= 75 ? 'hot' : ''}" style="width:${Math.min(100, p).toFixed(1)}%"></b><s></s></i></section>`; }).join('')}<small>${at ? `Relevé le ${new Date(at).toLocaleString('fr-FR', { timeZone: 'Europe/Paris', dateStyle: 'long', timeStyle: 'short' })}, heure de Paris. ` : 'Aucun relevé pour l’instant. '}Les compteurs Cloudflare couvrent tous les projets du compte. Un mail part à 75 %, puis quand la limite est atteinte.${note ? `<br>${safe(note)}` : ''}</small></html>`;
// The key of the mails may end after a year, and then nobody is told anything any more. known: { id, since }, the key that was there last time. soon: a month is left, or less.
export const YEAR = 365 * 86400000, ages = (known, id, now) => { const k = known?.id === id ? known : { id, since: now }; return { known: k, soon: now - k.since > YEAR - 30 * 86400000 }; };
