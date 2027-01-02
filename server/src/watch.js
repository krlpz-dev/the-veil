import { DurableObject } from 'cloudflare:workers';
import { GAUGES, YEAR, ages, html, letter, line, period, rings } from './gauges.js';
import { adds, tells } from './told.js';

// Twice an hour it reads how much has been used, writes a mail when something is at 75 % or at its end, and stops the servers in between before they cost anything.
//   reported(r)   somebody has been reported from the game (told.js): false when there have been too many today
//   looks()   reads, and tells        full()   nothing more is carried this month        page(key)   the same thing, to be looked at
const DAY = 86400000, FS = 'https://monitoring.googleapis.com/v3/projects', b64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), iso = (t) => new Date(t).toISOString().replace(/\.\d+Z$/, 'Z');

export class Watch extends DurableObject {
  async full() { const u = await this.ctx.storage.get('last'), g = GAUGES[0]; return !!u && u.month === period(g, Date.now()).key && (u.used.relay ?? 0) >= +this.env.STOP_GB; }
  async page(key) { if (!this.env.USAGE_KEY || !(await same(key, this.env.USAGE_KEY))) return new Response(null, { status: 404 }); const { used = {}, at = 0, note = '' } = (await this.ctx.storage.get('last')) || {}; return new Response(html({ used, at, note }), { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } }); }

  async reported(r) { const s = adds(await this.ctx.storage.get('reports'), r, Date.now()); if (!s) return false; await this.ctx.storage.put('reports', s); return true; }
  // They stay until the mail has gone. Others may come meanwhile.
  async posts() { const { list = [] } = (await this.ctx.storage.get('reports')) || {}; if (!list.length) return; await this.mail(tells(list)); const now = await this.ctx.storage.get('reports'); await this.ctx.storage.put('reports', { ...now, list: now.list.slice(list.length) }); }

  async looks() {
    try { await this.posts(); } catch (e) { console.error('[reports]', e.message); }
    const now = Date.now(), { storage } = this.ctx, last = (await storage.get('last')) || { used: {} }, told = (await storage.get('told')) || {}, seen = (await storage.get('seen')) || {}, used = {}, wrong = [];
    for (const g of GAUGES) { const f = this[g.id === 'reads' || g.id === 'writes' ? 'fires' : 'clouds']; if (f === this.fires && !this.env.GOOGLE_KEY) continue; seen[g.id] ||= now; try { used[g.id] = await f.call(this, g, now); seen[g.id] = now; } catch (e) { console.error('[watch]', g.id, e.message); used[g.id] = null; wrong.push(g); } }
    // What could not be read this time is still at least what it was, as long as the month is the same.
    const month = period(GAUGES[0], now).key; if (used.relay === null && last.month === month) used.relay = last.used.relay ?? null;
    let note = ''; const sends = async (m, marks) => { try { await this.mail(m); Object.assign(told, marks); } catch (e) { console.error('[mail]', e.message); note = 'Le dernier mail n’est pas parti.'; } };
    // The first time: he knows that it works, where to look, and who writes to him.
    if (!told.hello) await sends({ subject: 'The Veil : le suivi de l’usage est en marche', text: ['Vous recevrez un mail quand un compteur atteint 75 % de ce qui est gratuit, et un résumé chaque mois.', ...GAUGES.filter((g) => used[g.id] !== undefined).map((g) => line(g, used[g.id]))].join('\n\n') }, { hello: '1' });
    const l = rings(used, told, now); if (l.length) await sends(letter(l, used), Object.fromEntries(l.map((r) => [r.g.id, r.mark])));
    // Nobody would know that nothing is watched any more.
    const blind = wrong.filter((g) => now - seen[g.id] > DAY); if (blind.length && told.blind !== month) await sends({ subject: 'The Veil : le suivi de l’usage ne répond plus', text: `Ces compteurs n’ont pas pu être lus depuis plus d’un jour : ${blind.map((g) => g.name).join(', ')}.` }, { blind: month });
    // Once a month, how the month before has ended.
    if (last.month && last.month !== month && told.month !== month) await sends({ subject: `The Veil : usage de ${new Date(`${last.month}-15`).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}`, text: `${line(GAUGES[0], last.used.relay).replace(' ce mois-ci', '')}.` }, { month });
    // The key that sends these mails may end after a year: a new one is asked for while the old one still works.
    const { known, soon } = ages(await storage.get('key'), await print(this.env.MAIL_KEY || ''), now); if (soon && told.key !== known.id) await sends({ subject: 'The Veil : clé des alertes à renouveler', text: `La clé Brevo qui envoie ces mails aura un an le ${new Date(known.since + YEAR).toLocaleDateString('fr-FR', { dateStyle: 'long', timeZone: 'Europe/Paris' })}. Si elle a été créée pour un an, il faut en créer une autre dans Brevo avant cette date et la mettre dans GitHub à la place de BREVO_API_KEY, puis relancer « Service » dans l’onglet Actions. Sans cela, les alertes ne partiront plus.` }, { key: known.id });
    await storage.put({ key: known, last: { used, at: now, month, note }, told, seen }); return used;
  }

  async clouds(g, now) {
    const from = iso(period(g, now).from), to = iso(now), at = `datetime_geq: "${from}", datetime_leq: "${to}"`, set = { relay: ['callsTurnUsageAdaptiveGroups', 'sum { egressBytes }', 'egressBytes'], calls: ['workersInvocationsAdaptive', 'sum { requests }', 'requests'], doors: ['durableObjectsInvocationsAdaptiveGroups', 'sum { requests }', 'requests'] }[g.id];
    const r = await fetch(this.env.GRAPH_API, { method: 'POST', headers: { Authorization: `Bearer ${this.env.ANALYTICS}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ query: `query($a: string!) { viewer { accounts(filter: { accountTag: $a }) { ${set[0]}(limit: 9999, filter: { ${at} }) { ${set[1]} } } } }`, variables: { a: this.env.ACCOUNT } }) });
    const j = await r.json(), l = j.data?.viewer?.accounts?.[0]?.[set[0]]; if (j.errors?.length || !l) throw new Error(j.errors?.[0]?.message || `HTTP ${r.status}`); const n = l.reduce((s, q) => s + (q.sum[set[2]] || 0), 0); return g.id === 'relay' ? n / 1e9 : n;
  }

  // Firebase counts at Google: a key of its own, which can only read how much has been used.
  async fires(g, now) {
    const key = JSON.parse(this.env.GOOGLE_KEY), t = await this.pass(key, now), kind = g.id === 'reads' ? 'read_count' : 'write_count', q = new URLSearchParams({ filter: `metric.type="firestore.googleapis.com/document/${kind}"`, 'interval.startTime': iso(period(g, now).from), 'interval.endTime': iso(now), 'aggregation.alignmentPeriod': '86400s', 'aggregation.perSeriesAligner': 'ALIGN_SUM', 'aggregation.crossSeriesReducer': 'REDUCE_SUM' });
    const r = await fetch(`${FS}/${key.project_id}/timeSeries?${q}`, { headers: { Authorization: `Bearer ${t}` } }); if (!r.ok) throw new Error(`HTTP ${r.status}`); return ((await r.json()).timeSeries || []).reduce((s, l) => s + l.points.reduce((p, v) => p + +(v.value.int64Value ?? v.value.doubleValue ?? 0), 0), 0);
  }
  async pass(key, now) {
    if (this.token?.until > now) return this.token.t; const enc = (o) => b64(new TextEncoder().encode(JSON.stringify(o))), s = Math.floor(now / 1000), body = `${enc({ alg: 'RS256', typ: 'JWT' })}.${enc({ iss: key.client_email, scope: 'https://www.googleapis.com/auth/monitoring.read', aud: key.token_uri, iat: s, exp: s + 3600 })}`;
    const der = Uint8Array.from(atob(key.private_key.replace(/-----[^-]+-----|\s/g, '')), (c) => c.charCodeAt(0)), k = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']), sig = b64(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', k, new TextEncoder().encode(body)));
    const r = await fetch(key.token_uri, { method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${body}.${sig}` }) }); if (!r.ok) throw new Error(`Google: HTTP ${r.status}`); const { access_token: t } = await r.json(); this.token = { t, until: now + 3000000 }; return t;
  }

  async mail({ subject, text }) {
    const { MAIL_TO: to, MAIL_KEY, MAIL_API } = this.env; if (!to || !MAIL_KEY) throw new Error('nobody to write to');
    const r = await fetch(MAIL_API, { method: 'POST', headers: { 'api-key': MAIL_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ sender: { name: 'The Veil', email: to }, to: [{ email: to }], subject, textContent: this.env.HOME ? `${text}\n\nTous les compteurs en direct : ${this.env.HOME}/usage?key=${this.env.USAGE_KEY}` : text }) }); if (!r.ok) throw new Error(`HTTP ${r.status}`);
  }
}
// Takes as long whether the first letter is wrong or the last one.
async function same(a, b) { const h = async (s) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))), [x, y] = [await h(a), await h(b)]; return x.reduce((d, v, i) => d | (v ^ y[i]), 0) === 0; }
// Enough to know that a key is another one, and nothing of it.
async function print(s) { return b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))).slice(0, 12); }
