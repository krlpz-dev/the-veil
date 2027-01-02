import { DurableObject } from 'cloudflare:workers';
import { MOST, hears } from './room.js';

// One door for each party. It sleeps while nobody says anything, and costs nothing then: whom it knows is written on the line of each one of them.
const WORDS = 400, WHILE = 60000;                                                // a phone that says more than that in a minute is not one of ours
export class Door extends DurableObject {
  fetch() {
    const all = this.ctx.getWebSockets(); if (all.length >= MOST.peers) return new Response(null, { status: 503 });
    const { 0: his, 1: ours } = new WebSocketPair(); this.ctx.acceptWebSocket(ours); ours.serializeAttachment({}); return new Response(null, { status: 101, webSocket: his });
  }
  peer(ws) { return { ws, subs: ws.deserializeAttachment() || {}, send: (t) => { try { ws.send(t); } catch { /* he has just gone */ } } }; }
  webSocketMessage(ws, raw) {
    const now = Date.now(), c = (this.pace ||= new WeakMap()).get(ws); if (!c || now - c.at > WHILE) this.pace.set(ws, { at: now, n: 1 }); else if (++c.n > WORDS) { ws.close(1008, 'too much'); return; }
    const all = this.ctx.getWebSockets().map((w) => this.peer(w)), me = all.find((p) => p.ws === ws) || this.peer(ws), r = hears(me, raw, all); if (r === null) { ws.close(1008, 'not understood'); return; } if (r) ws.serializeAttachment(me.subs);
  }
  webSocketClose(ws, code) { try { ws.close(code === 1005 || code === 1006 ? 1000 : code); } catch { /* it is closed */ } }
  webSocketError() {}
}
