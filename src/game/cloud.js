import { STORE } from '../app.js';
import { CLOUD } from '../data/cloud.js';
import { SERVICE } from '../data/turn.js';

// His profile, kept with his Google account too: the same grimoire on every phone he signs in on. Without it, or without a network, the game is the same, and everything is on this phone.
// Only the profile goes there (what he has found, done, and the name he gave himself), never his address nor the name of his account.
//   state    'off' (nothing to sign in to), 'out', 'busy', 'in', 'lost' (it could not be reached: what he does is kept here, and goes there the next time)
//   erases() everything that is kept of him there, and the account itself (ui/erase.js, web/suppression): call it from a touch too, he shows once more who he is.   reports(o)  somebody else, by a name or by what he has written
//   enter()  a window of Google opens: call it from a touch, once ready() has been kept.   leave()   on(fn)   sync()
const KEY = 'the-veil-account', APART = 45, LENT = 'review@theveilrpg.com';                                    // whose profile this phone holds, and whether he is signed in. Seconds between two visits. The one account that is not Google's: ours, for those who judge the game (src/ui/lent.js). Its password is never written here, and it is shut in the console of Firebase
// In the application that is sold, no window can open: the phone asks him, and gives a proof of who he is (android, Account.java). { what } when there is none.
export const phone = (page = globalThis) => ({ enter: () => new Promise((ok, no) => { page.VEIL_ACCOUNT = (o) => { page.VEIL_ACCOUNT = null; if (o.token) ok(o.token); else no(Object.assign(new Error(o.what), { code: o.what === 'closed' ? 'phone/popup-closed' : 'phone/lost' })); }; page.Shell.enters(); }), leave: () => page.Shell.leaves() });
// The days somebody may have had a try, from the one he first came: 'YYYY-MM-DD', one more at each end for the other side of the world.
export const daysFrom = (from, now) => { const out = []; for (let t = from - 864e5; t < now + 2 * 864e5; t += 864e5) { const d = new Date(Math.min(t, now + 864e5)).toISOString().slice(0, 10); if (out.at(-1) !== d) out.push(d); } return out; };
export const google = async (config) => {
  const [app, auth, base] = await Promise.all([import('firebase/app'), import('firebase/auth'), import('firebase/firestore/lite')]), a = app.initializeApp(config), his = STORE && phone(), who = his ? auth.initializeAuth(a, { persistence: [auth.indexedDBLocalPersistence, auth.browserLocalPersistence] }) : auth.getAuth(a), db = base.getFirestore(a), at = (uid) => base.doc(db, 'profiles', uid), runs = (day) => base.collection(db, 'roads', day, 'runs'); await who.authStateReady();
  return {
    get uid() { return who.currentUser?.uid || null; }, get since() { return Date.parse(who.currentUser?.metadata.lastSignInTime) || 0; }, enter: () => (his ? his.enter().then((proof) => auth.signInWithCredential(who, auth.GoogleAuthProvider.credential(proof))) : auth.signInWithPopup(who, new auth.GoogleAuthProvider())).then((r) => r.user.uid), leave: () => { his?.leave(); return auth.signOut(who); },
    lent: (code) => auth.signInWithEmailAndPassword(who, LENT, code).then((r) => r.user.uid),
    // He shows once more who he is: an account is only erased for whoever has just done it.
    again: async () => (who.currentUser.email === LENT ? null : his ? his.enter().then((proof) => auth.reauthenticateWithCredential(who.currentUser, auth.GoogleAuthProvider.credential(proof))) : auth.reauthenticateWithPopup(who.currentUser, new auth.GoogleAuthProvider())),
    // First it is written that this account is going, which nothing can undo: it cannot begin anything again, not even the road of today, and his lines there can be taken away (tools/firestore.rules). The account last: until then he can ask again.
    erases: async () => {
      const u = who.currentUser, ours = u.email === LENT, all = daysFrom(Date.parse(u.metadata.creationTime) || Date.now(), Date.now()); if (!ours) await base.setDoc(base.doc(db, 'gone', u.uid), { at: base.serverTimestamp() }).catch((e) => { if (e?.code !== 'permission-denied') throw e; }); await base.deleteDoc(at(u.uid));
      for (let i = 0; i < all.length; i += 20) await Promise.all(all.slice(i, i + 20).map(async (day) => { const d = base.doc(runs(day), u.uid); if ((await base.getDoc(d)).exists()) await base.deleteDoc(d); })); if (ours) { await auth.signOut(who); return; } await auth.deleteUser(u); his?.leave();          // ours is emptied, and can be lent again
    },
    // fn(what is there, or null) -> what has to be there
    write: (uid, fn) => base.runTransaction(db, async (t) => { const d = await t.get(at(uid)); t.set(at(uid), { data: fn(d.exists() ? d.data().data : null), at: Date.now() }); }),
    // The road of the day (roads.js).
    rows: (day, n) => base.getDocs(base.query(runs(day), base.orderBy('m', 'desc'), base.limit(n))).then((s) => s.docs.map((d) => ({ ...d.data(), uid: d.id }))), row: (day, uid) => base.getDoc(base.doc(runs(day), uid)).then((d) => (d.exists() ? d.data() : null)),
    above: (day, m) => base.getCount(base.query(runs(day), base.where('m', '>', m), base.limit(999))).then((s) => s.data().count),
    begins: (day, uid, o) => base.setDoc(base.doc(runs(day), uid), { ...o, m: 0, n: 0, over: false, at: base.serverTimestamp() }), adds: (day, uid, o) => base.updateDoc(base.doc(runs(day), uid), o),
  };
};
const box = () => { try { return globalThis.localStorage ?? null; } catch { return null; } };

export class Cloud {
  constructor(profile, { config = CLOUD, make = google, store = box(), clock = () => Date.now(), ask = (...a) => fetch(...a) } = {}) {
    Object.assign(this, { profile, config, make, store, clock, ask }); this.ears = new Set(); this.state = config ? 'out' : 'off'; this.last = -Infinity; this.held = {}; try { this.held = JSON.parse(store.getItem(KEY)) || {}; } catch { /* never signed in */ }
    if (config) profile.on((e) => { if (e.what === 'saved') this.soon(); });
  }
  on(fn) { this.ears.add(fn); return () => this.ears.delete(fn); }
  is(state) { if (this.state !== state) { this.state = state; for (const f of this.ears) f(state); } }
  keeps(o) { this.held = o; try { this.store.setItem(KEY, JSON.stringify(o)); } catch { /* it will ask again */ } }
  // Everything that is needed to open the window, fetched beforehand: a browser only lets it open at once after a touch.
  ready() { return this.config ? (this.kit ||= this.make(this.config).catch((e) => { this.kit = null; throw e; })) : Promise.reject(new Error('no cloud')); }
  // Nobody has ever signed in here, and he has not said that he would rather not: he is asked once, before the title (ui/gate.js).
  get asks() { return this.state === 'out' && !this.held.uid && !this.held.later; }
  later() { this.keeps({ ...this.held, later: true }); }
  // At the start of the game: whoever was signed in still is.
  async wakes() { if (!this.config || !this.held.in) return; this.is('busy'); try { this.k = await this.ready(); if (this.k.uid) await this.sync(); else { this.keeps({ ...this.held, in: false }); this.is('out'); } } catch { this.is('lost'); } }
  // code: the account that is lent, instead of his own.
  async enter(code = '') {
    if (this.state === 'busy' || this.state === 'off') return; const was = this.state; this.is('busy');
    try { this.k ||= await this.ready(); const uid = await (code ? this.k.lent(code) : this.k.enter()); if (this.held.uid && this.held.uid !== uid) this.profile.empties(); this.keeps({ uid, in: true }); await this.sync(); } catch (e) { this.is(this.held.in ? 'lost' : was === 'busy' ? 'out' : was); if (!/popup-closed|cancelled-popup/.test(e?.code || '')) console.warn('[cloud]', e?.code || e); return e?.code || 'failed'; }
  }
  async leave() { if (this.state === 'off') return; await this.sync().catch(() => {}); try { await this.k?.leave(); } catch { /* he is out here anyway */ } this.keeps({ ...this.held, in: false }); this.is('out'); }
  // Gives back nothing, or what has gone wrong. Nothing goes there any more meanwhile; if it stops halfway, what is on this phone is still there.
  async erases() {
    if (!this.held.in || this.erasing) return 'failed'; this.erasing = true; clearTimeout(this.wait); this.wait = null;
    try { this.k ||= await this.ready(); await this.k.again(); await this.going; await this.k.erases(); this.keeps({ later: true }); this.is('out'); } catch (e) { const code = e?.code || 'failed'; if (!/closed|cancelled/.test(code)) console.warn('[cloud]', code === 'failed' ? e : code); return code; } finally { this.erasing = false; }
  }
  // false: it has not gone. Whoever has no account can do it too: it goes to our own service (server/src/told.js), which takes only so many of them.
  async reports({ kind, name, text = '', uid = '' }) { const c = new AbortController(), t = setTimeout(() => c.abort(), 9000); t.unref?.(); try { const r = await this.ask(`${SERVICE}/report`, { method: 'POST', body: JSON.stringify({ kind, name, text, uid }), signal: c.signal }); if (!r.ok) throw new Error(`HTTP ${r.status}`); return true; } catch (e) { console.warn('[reports]', e?.message || e); return false; } finally { clearTimeout(t); } }
  // What is there comes in, what is here goes there. Nothing is lost: profile.js, merge().
  async sync() {
    if (!this.held.in || this.going || this.erasing) return this.going; clearTimeout(this.wait); this.wait = null; this.last = this.clock(); const { profile } = this;
    this.going = (async () => { try { this.k ||= await this.ready(); if (this.k.uid !== this.held.uid) throw new Error('signed out'); await this.k.write(this.held.uid, (there) => { if (there) { let raw = null; try { raw = JSON.parse(there); } catch { /* not a profile */ } if (raw) profile.joins(raw, true); } return JSON.stringify(profile.p); }); this.is('in'); } catch (e) { this.is('lost'); console.warn('[cloud]', e?.code || e); } finally { this.going = null; } })(); return this.going;
  }
  soon() { if (!this.held.in || this.wait || this.going || this.erasing) return; this.wait = setTimeout(() => { this.wait = null; this.sync(); }, Math.max(1, APART - (this.clock() - this.last) / 1000) * 1000); this.wait.unref?.(); }
}
