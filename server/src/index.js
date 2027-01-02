// What two phones need to find each other, and nothing of the game: it goes from one to the other, sealed, and never through here in clear.
//   /door/<room>     where they say the first words to each other (door.js). room: 32 letters made from the code of the party, which is not sent
//   /ways/<room>     the servers that stand between two phones when nothing else does, with a pass that is good for half a day
//   /usage?key=...   how much of what is free has been used (watch.js)
//   POST /report     somebody is reported (told.js): a mail says it within half an hour
export { Door } from './door.js';
export { Watch } from './watch.js';
import { LONGEST, reads } from './told.js';
const ROOM = /^\/(door|ways)\/([0-9a-f]{32})$/, TTL = 43200, FAST = 300000;       // seconds a pass is good for; ms: how long what the watch has said is believed
const HEAD = { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' }, none = (why) => Response.json({ iceServers: [], why }, { headers: HEAD });
let brake = { at: -FAST, on: false };

// No browser opens port 53, and some of them wait for it.
export const usable = (list) => list.map((s) => ({ ...s, urls: [s.urls].flat().filter((u) => !/:53(\?|$)/.test(u)) })).filter((s) => s.urls.length);

async function ways(env) {
  const now = Date.now(); if (now - brake.at > FAST) { try { brake = { at: now, on: await env.WATCH.getByName('one').full() }; } catch (e) { console.error('[watch]', e); brake.at = now; } }
  if (brake.on) return none('full'); if (!env.TURN_KEY || !env.TURN_SECRET) return none('none');
  const r = await fetch(`${env.TURN_API}/${env.TURN_KEY}/credentials/generate-ice-servers`, { method: 'POST', headers: { Authorization: `Bearer ${env.TURN_SECRET}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ ttl: TTL }) });
  if (!r.ok) { console.error('[ways]', r.status); return none('error'); } return Response.json({ iceServers: usable((await r.json()).iceServers) }, { headers: HEAD });
}

// The same address says it five times in a minute at most, and all of them together a hundred times in a day.
async function report(req, env) {
  const is = (status) => new Response(null, { status, headers: HEAD }); if (+(req.headers.get('Content-Length') || 0) > LONGEST * 4) return is(413);
  if (env.TELL && !(await env.TELL.limit({ key: req.headers.get('CF-Connecting-IP') || '' })).success) return is(429);
  const r = reads(await req.text()); if (!r) return is(400); return is((await env.WATCH.getByName('one').reported(r)) ? 204 : 429);
}

export default {
  async fetch(req, env) {
    const u = new URL(req.url), m = ROOM.exec(u.pathname); if (req.method === 'POST' && u.pathname === '/report') return report(req, env); if (req.method !== 'GET') return new Response(null, { status: 405, headers: HEAD });
    if (u.pathname === '/usage') return env.WATCH.getByName('one').page(u.searchParams.get('key') || '');
    if (!m) return new Response('The Veil', { status: u.pathname === '/' ? 200 : 404, headers: HEAD });
    if (env.PACE && !(await env.PACE.limit({ key: req.headers.get('CF-Connecting-IP') || '' })).success) return new Response(null, { status: 429, headers: HEAD });
    if (m[1] === 'ways') { try { return await ways(env); } catch (e) { console.error('[ways]', e); return none('error'); } }
    if (req.headers.get('Upgrade') !== 'websocket') return new Response(null, { status: 426, headers: HEAD }); return env.DOOR.getByName(m[2]).fetch(req);
  },
  async scheduled(_, env, ctx) { ctx.waitUntil(env.WATCH.getByName('one').looks()); },
};
