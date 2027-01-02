// What ties two phones together. Nothing of the game passes through a server: our own small service (server/), or public relays, only carry the first few words, sealed with the
// code of the party, then the phones speak to each other directly. Nobody is asked for anything before somebody wants to play with somebody.
//   id                 who we are, for as long as this page lives
//   say(what, to)      words: a plain object, to everybody or to one of them. They all arrive, in the order they were said
//   show(bytes, to)    where the bodies are, many times a second
//   on.join(id) on.leave(id) on.say(what, id) on.show(bytes, id) on.trouble(kind)      set by whoever holds the link
//   close()
// Whoever cannot be reached directly is reached through the third one (mesh.js).
import { PUBLIC, SERVICE, TURN } from '../data/turn.js';
import { mesh } from './mesh.js';
const APP = 'the-veil-three-of-them', SLOW = 3000, nop = () => {}, ears = () => ({ join: nop, leave: nop, say: nop, show: nop, trouble: nop });

// Servers that stand between two phones when nothing else does. None in time: they do without.
export async function servers(at = TURN, { get = fetch, wait = SLOW } = {}) {
  const those = (l) => (Array.isArray(l) ? l : l.iceServers || []).filter((s) => s.credential); if (!at) return []; if (typeof at !== 'string') return those(at); try { const r = await get(at, { signal: AbortSignal.timeout(wait) }); return r.ok ? those(await r.json()) : []; } catch (e) { console.warn('[link] no server in between', e); return []; }
}

// The door of a party at our own service. The code itself is never told: it is what seals their words.
export async function roomOf(code) { const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`the-veil door ${code}`)); return Array.from(new Uint8Array(h, 0, 16), (b) => b.toString(16).padStart(2, '0')).join(''); }
// Only one of the ways there are, to try each of them (?path=): relay, udp, tcp, tls.
const ONLY = { relay: /^turns?:/, udp: /^turn:(?!.*transport=tcp)/, tcp: /^turn:.*transport=tcp/, tls: /^turns:/ }, only = (l, path) => l.map((s) => ({ ...s, urls: [s.urls].flat().filter((u) => ONLY[path].test(u)) })).filter((s) => s.urls.length);

// Anywhere in the world. trouble: 'relay' (nobody answers), 'path' (they have found each other, and no way leads from one to the other), 'full'. relays: other ones than the public ones (tests). service: ours, or null. path: see ONLY.
export async function far(code, { relays, service = SERVICE, path } = {}) {
  const door = service && (await roomOf(code)), ways = async () => { const l = door ? await servers(`${service}/ways/${door}`) : []; return l.length ? l : servers(); };
  const [{ joinRoom }, all] = await Promise.all([import('trystero'), ways()]), turnConfig = ONLY[path] ? only(all, path) : all, urls = relays || (door && [`${service.replace(/^http/, 'ws')}/door/${door}`, ...PUBLIC]);
  const on = ears(), room = joinRoom({ appId: APP, password: code, ...(turnConfig.length && { turnConfig }), ...(ONLY[path] && { rtcConfig: { iceTransportPolicy: 'relay' } }), relayConfig: urls ? { urls } : { redundancy: 6 } }, code);
  const say = room.makeAction('say'), show = room.makeAction('show'), late = () => {};      // somebody who has just left hears nothing any more
  room.onPeerJoin(({ peerId }) => on.join(peerId)); room.onPeerLeave(({ peerId }) => on.leave(peerId)); say.onMessage((m, { peerId }) => on.say(m, peerId)); show.onMessage((b, { peerId }) => on.show(b instanceof Uint8Array ? b : new Uint8Array(b), peerId));
  room.onError((e) => { console.warn('[link]', e.code, e.message); on.trouble(e.code === 'peer-connect-failed' ? 'path' : e.code === 'relay-failed' ? 'relay' : e.code === 'room-full' ? 'full' : 'other'); });
  return mesh({ id: (await room.getSelf()).peerId, on, say: (m, to) => { say.send(m, to ? { target: to } : undefined).catch(late); }, show: (b, to) => { show.send(b, to ? { target: to } : undefined).catch(late); }, close: () => room.leave().catch(late) });
}

// Between two pages of the same machine: tests, and pictures. lag: seconds each word takes. raw.deaf: those between whom and him there is no way.
export async function near(code, { lag = 0 } = {}) {
  const id = Math.random().toString(36).slice(2, 12), on = ears(), known = new Set(), deaf = new Set(), wire = new BroadcastChannel('veil-' + code), send = (k, d, to) => { const m = { from: id, to, k, d }; if (lag > 0) setTimeout(() => { if (!wire.shut) wire.postMessage(m); }, lag * 1000); else if (!wire.shut) wire.postMessage(m); };
  wire.onmessage = ({ data: { from, to, k, d } }) => {
    if ((to && to !== id) || deaf.has(from)) return; if (k === 'bye') { if (known.delete(from)) on.leave(from); return; }
    if (!known.has(from)) { known.add(from); send('hi', null, from); on.join(from); } if (k === 'say') on.say(d, from); else if (k === 'show') on.show(d, from);
  };
  setTimeout(() => send('hi'), 0); return mesh({ id, on, deaf, drops: (o) => { deaf.add(o); if (known.delete(o)) on.leave(o); }, say: (m, to) => send('say', m, to), show: (b, to) => send('show', b, to), close: () => { send('bye'); setTimeout(() => { wire.shut = true; wire.close(); }, lag * 1000 + 50); } });
}
