// The game as an application of its own (android/): everything is on the phone, and it never speaks to anybody. VEIL_APP=1 npm run build. On the web nothing here is true.
// VEIL_STORE=1: the one that is sold (src/game/shop.js). It is the same shell around the same files, but it has the network: whoever has bought it plays with others. SHELL: any of the two.
// The shell gives one object, window.Shell: closes(), the application ends; shares(text), the phone asks whom it is for; opens(page), its browser shows a page of the site (ui/about.js). It calls window.VEIL_BACK() when the phone's own way back is used: false, and there is nothing behind, it steps aside.
export const APP = typeof __APP__ !== 'undefined' && __APP__;
export const STORE = typeof __STORE__ !== 'undefined' && __STORE__, SHELL = APP || STORE;
// Inside a shell the page has an address that leads nowhere: whoever is invited is sent to the one on the web, and the phone is what hands it to him.
export const WEB = 'https://krlpz-dev.github.io/the-veil/', SITE = 'https://krlpz-dev.github.io/the-veil-site/';
export const closes = () => { if (globalThis.Shell?.closes) globalThis.Shell.closes(); else window.close(); };

// The way back of the phone does what Escape does: it leaves a page, opens the bag on the way. On the first screen, with nothing over it, there is nothing behind.
export function goesBack(ui) {
  window.VEIL_BACK = () => {
    const at = document.activeElement; if (at?.matches?.('input,textarea')) { at.blur(); return true; }
    const s = ui(), el = s?.screen; if (!s || (el ? el.dataset.name === 'title' && !el.covered : !s.started)) return false;
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape' })); return true;
  };
}
