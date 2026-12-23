// The music of the title, chosen on this phone and kept in this browser: nothing of it is sent anywhere, and nobody else hears it.
//   ?song            a word on the title asks for a file          ?song=19:40      and at what time of it to begin          ?song=0      it is forgotten
const NAME = 'veil.song', q = new URLSearchParams(location.search), asked = q.get('song');
export const wanted = asked !== null && asked !== '0', from = String(asked || '').split(':').reduce((n, p) => n * 60 + (+p || 0), 0);

const open = () => new Promise((ok, no) => { const r = indexedDB.open(NAME, 1); r.onupgradeneeded = () => r.result.createObjectStore('song'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
async function store(mode, f) {
  const db = await open(); try { return await new Promise((ok, no) => { const t = db.transaction('song', mode), r = f(t.objectStore('song')); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error); }); } finally { db.close(); }
}
const note = (v) => { try { if (v) localStorage.setItem(NAME, '1'); else localStorage.removeItem(NAME); return true; } catch { return false; } };
export const noted = () => { try { return !!localStorage.getItem(NAME); } catch { return false; } };

// What is kept here: { file, name, at }, or null.
export async function kept() {
  if (!noted()) return null; if (asked === '0') { note(false); await store('readwrite', (s) => s.clear()).catch(() => {}); return null; }
  const v = await store('readonly', (s) => s.get('it')).catch(() => null); if (!v?.file) return null; if (wanted && from !== v.at) { v.at = from; store('readwrite', (s) => s.put(v, 'it')).catch(() => {}); } return v;
}
// Asks for a file. Resolves when it is kept, or null when nothing was chosen.
export function choose() {
  return new Promise((ok) => {
    const i = document.createElement('input'); i.type = 'file'; i.accept = 'audio/*'; i.style.display = 'none'; document.body.append(i); const end = (v) => { i.remove(); ok(v); };
    i.addEventListener('cancel', () => end(null)); i.addEventListener('change', () => { const file = i.files?.[0]; if (!file) { end(null); return; } const v = { file, name: file.name.replace(/\.[^.]+$/, ''), at: from }; store('readwrite', (s) => s.put(v, 'it')).then(() => note(true), () => {}); end(v); }); i.click();
  });
}
