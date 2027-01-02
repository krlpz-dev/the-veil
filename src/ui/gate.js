// Between the stone and the Lady, once in the life of a phone: nothing but the dark, the way in with his account, and the way on without it. Whoever goes on without it finds the same button in his profile (book.js).
// The button is Google's, and nothing of it belongs to the game: its white, its letters, its G and the room round them are those of developers.google.com/identity/branding-guidelines (tools/ui_fonts.py for the letters). The day there is another one (Apple, on its own shop), it goes in the same column, as wide and as high.
//   official(ui, fn)    the button. It listens to the click itself: that is what lets a window open, on every browser.
//   await gate(ui)      kept once he is signed in, once he goes on without, or when a life begins without waiting for him (run.joined).
const make = (tag, cls, text) => { const e = document.createElement(tag); e.className = cls; if (text) e.textContent = text; return e; };
let letters = null; const sans = (ui) => (letters ||= (async () => { if (typeof FontFace === 'undefined') return; const f = new FontFace('Google Sans', `url(${ui.base}fonts/google-sans.woff2)`, { weight: '500' }); document.fonts.add(f); await f.load().catch(() => null); })());
export const clicks = (b, fn) => { b.type = 'button'; b.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true }); b.addEventListener('click', fn); return b; };          // the game refuses the touches of the browser (ui.listen), and with them the click

export function official(ui, fn) {
  const b = clicks(make('button', 'google'), fn), g = make('img', ''); sans(ui); g.src = `${ui.base}ui/google.svg`; g.alt = ''; g.draggable = false; b.append(g, make('span', '', ui.texts.BOOK.account.enter)); return b;
}

export async function gate(ui) {
  const { clock, cloud } = ui, A = ui.texts.BOOK.account, el = ui.open('gate', 'black'), col = make('div', 'gate6'), says = make('p', ''); let done; const over = new Promise((ok) => { done = ok; });
  const enters = async () => { if (cloud.state === 'busy') return; says.textContent = A.busy; const e = await cloud.enter(); if (!e) return done(); says.textContent = /closed|cancelled/.test(e) ? '' : A.refused; };
  col.append(official(ui, enters), clicks(make('button', 'without', A.without), () => { cloud.later(); done(); }), says); col.style.opacity = 0; el.append(col); el.onclose = done;
  await Promise.race([sans(ui), new Promise((ok) => setTimeout(ok, 1500))]); if (ui.screen === el) await Promise.race([over, clock.run(ui.still ? 0.05 : 0.7, (k) => { col.style.opacity = k; })]);
  await over; if (ui.screen !== el) return; el.style.pointerEvents = 'none'; const from = +col.style.opacity; await clock.run(ui.still ? 0.05 : 0.45, (k) => { col.style.opacity = from * (1 - k); });
}
