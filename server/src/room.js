// The words said at a door. It speaks the little of nostr (NIP-01) that trystero needs, so that the phones speak to it exactly as they do to the public relays.
//   ["REQ", id, {"#x": [topics]}]   I listen to these        ["EVENT", {tags: [["x", topic]], ...}]   for whoever listens to it        ["CLOSE", id]
// Nothing is kept: who is not there hears nothing, and the phones say again what has to be known.
// peers: what the door knows of each one of them. { subs: { id: [topics] }, send(text) }
export const MOST = { peers: 8, size: 65536, subs: 4, topics: 8, id: 80 };
const text = (v, n) => typeof v === 'string' && v.length > 0 && v.length <= n;
// True: what he listens to has changed. Null: this is not something that is said here.
export function hears(peer, raw, peers) {
  if (typeof raw !== 'string' || raw.length > MOST.size) return null; let m; try { m = JSON.parse(raw); } catch { return null; } if (!Array.isArray(m)) return null; const [k, a, b] = m;
  if (k === 'REQ') {
    const x = b?.['#x']; if (!text(a, MOST.id) || !Array.isArray(x) || x.length > MOST.topics || !x.every((t) => text(t, MOST.id)) || (!peer.subs[a] && Object.keys(peer.subs).length >= MOST.subs)) return null;
    peer.subs = { ...peer.subs, [a]: x }; peer.send(JSON.stringify(['EOSE', a])); return true;
  }
  if (k === 'CLOSE') { const { [a]: gone, ...subs } = peer.subs; peer.subs = subs; return !!gone; }
  if (k !== 'EVENT' || !a || typeof a !== 'object' || !text(a.content, MOST.size) || !Array.isArray(a.tags)) return null;
  const t = a.tags.find((q) => Array.isArray(q) && q[0] === 'x')?.[1]; if (!text(t, MOST.id)) return null;
  for (const p of peers) for (const id in p.subs) if (p.subs[id].includes(t)) p.send(JSON.stringify(['EVENT', id, a])); peer.send(JSON.stringify(['OK', a.id ?? '', true, ''])); return false;
}
