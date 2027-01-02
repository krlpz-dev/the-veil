// Those he does not want to read any more: by the name they go by, where they write to each other (src/ui/chat.js), by their account in the list of the day (src/ui/daily.js). It stays on his phone, and they are not told.
const KEY = 'the-veil-hidden', MOST = 200, box = () => { try { return globalThis.localStorage ?? null; } catch { return null; } };
export class Hidden {
  constructor(store = box()) { this.store = store; this.all = []; try { const l = JSON.parse(store.getItem(KEY)); if (Array.isArray(l)) this.all = l.filter((s) => typeof s === 'string').slice(-MOST); } catch { /* nobody */ } }
  has(who) { return !!who && this.all.includes(who); }
  set(who, on) { if (!who || this.has(who) === on) return; this.all = on ? [...this.all, who].slice(-MOST) : this.all.filter((w) => w !== who); try { this.store.setItem(KEY, JSON.stringify(this.all)); } catch { /* until the game is closed */ } }
}
export const named = (n) => (n ? `name ${n}` : null), known = (uid) => (uid ? `uid ${uid}` : null);
