import { FACE } from '../data/avatars.js';
import { nameable } from './profile.js';

// The list of all those who have tried the road of the day: what each of them goes by, how far he went, how many fell. It is kept in the base (tools/firestore.rules), one line for each player and each day, and only his account can write his.
// The line is there from the moment he leaves, and it grows as he goes: whoever leaves the road, or loses it, has had his try. Nothing but the name and the picture he has chosen goes there.
//   await top(day)             -> { rows: [{ name, face, m, n, uid, mine }], mine: { name, face, m, n, rank } | null }, or throws: it could not be reached
//   await begins(day)          -> 'goes', 'had' (he has left already, from another phone perhaps), or 'lost' (no network, no account)
//   tells(day, { m, n, over }) as he goes. Without a network it waits here, and goes the next time.
const KEY = 'the-veil-road', FIRST = 20, SLOW = 9000, whole = (v) => Math.max(0, Math.floor(Number.isFinite(v) ? v : 0)), box = () => { try { return globalThis.localStorage ?? null; } catch { return null; } };
const soon = (p, ms = SLOW) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(new Error('slow')), ms); t.unref?.(); })]).finally(() => clearTimeout(t)); };
export class Roads {
  constructor(cloud, profile, { store = box() } = {}) { Object.assign(this, { cloud, profile, store }); this.owes = null; this.going = null; try { this.owes = JSON.parse(store.getItem(KEY)); } catch { /* it owes nothing */ } if (!this.owes?.day) this.owes = null; cloud.on((s) => { if (s === 'in') this.sends(); }); }
  get on() { return this.cloud.state !== 'off'; }
  // Is he known to the base, and has he a name to go by?
  get signed() { return this.on && !!this.cloud.held.in; }
  get named() { return !!nameable(this.profile.p.name) && FACE.test(this.profile.p.face || ''); }
  async kit() { const k = await this.cloud.ready(); return k; }
  async top(day) {
    for (let i = 0; i < 2 && this.owes; i++) await this.sends();          // what he has just done is in it
    const k = await soon(this.kit()), me = this.signed ? k.uid : null, [rows, own] = await soon(Promise.all([k.rows(day, FIRST), me ? k.row(day, me) : null])), line = (r) => ({ name: nameable(r.name) || '…', face: FACE.test(r.face) ? r.face : null, m: whole(r.m), n: whole(r.n) });
    const all = rows.map((r) => ({ ...line(r), uid: r.uid, mine: r.uid === me })).sort((a, b) => b.m - a.m || b.n - a.n), at = all.findIndex((r) => r.mine); if (own && at < 0) return { rows: all, mine: { ...line(own), rank: 1 + (await soon(k.above(day, whole(own.m)))) } }; return { rows: all, mine: own ? { ...all[at], rank: at + 1 } : null };
  }
  async begins(day) {
    if (!this.signed || !this.named) return 'lost'; const { name, face } = this.profile.p;
    try { const k = await soon(this.kit()); if (!k.uid) return 'lost'; if (await soon(k.row(day, k.uid))) return 'had'; await soon(k.begins(day, k.uid, { name: nameable(name), face })); this.owes = null; this.writes(); return 'goes'; } catch (e) { console.warn('[roads]', e?.code || e); return 'lost'; }
  }
  tells(day, { m, n, over = false }) { if (!this.signed) return; const o = this.owes?.day === day ? this.owes : { day, m: 0, n: 0, over: false }; if (o.over) return; this.owes = { day, m: Math.max(o.m, whole(m)), n: Math.max(o.n, whole(n)), over: !!over }; this.writes(); this.sends(); }
  writes() { try { if (this.owes) this.store.setItem(KEY, JSON.stringify(this.owes)); else this.store.removeItem(KEY); } catch { /* it will be told again */ } }
  // One at a time, the last word wins. Refused (it is too late, or it is shut): it is not asked again.
  sends() {
    if (this.going || !this.owes || !this.signed) return this.going; const o = this.owes;
    this.going = (async () => { try { const k = await soon(this.kit()); if (!k.uid) return; await soon(k.adds(o.day, k.uid, { m: o.m, n: o.n, over: o.over })); if (this.owes === o) { this.owes = null; this.writes(); } } catch (e) { if (/permission-denied|not-found/.test(e?.code || '') && this.owes === o) { this.owes = null; this.writes(); } else this.late = true; } })().finally(() => { this.going = null; if (this.owes && this.owes !== o && !this.late) this.sends(); this.late = false; }); return this.going;
  }
}
