// The tongue of whoever reads, or the one he chooses. The far East, in Chinese, is written zh-Hant: with zh alone some phones draw the letters of the continent.
const TONGUES = ['fr', 'en', 'de', 'ja', 'ko', 'zh'], tag = (l) => (l === 'zh' ? 'zh-Hant' : l), known = (l) => TONGUES.find((t) => String(l || '').toLowerCase().startsWith(t));
const html = document.documentElement, keys = [...document.querySelectorAll('.tongue button')], says = (l) => { html.lang = tag(l); for (const b of keys) b.setAttribute('aria-pressed', String(b.value === l)); document.title = document.querySelector(`h1[lang=${tag(l)}]`).textContent + ' · The Veil'; };
for (const b of keys) { b.lang = tag(b.value); b.addEventListener('click', () => { says(b.value); try { localStorage.setItem('veil-tongue', b.value); } catch {} }); }
// What he chose here or on the site is kept, under the same name; else the tongue of his phone, else English.
let kept; try { kept = localStorage.getItem('veil-tongue'); } catch {}
 says(known(new URLSearchParams(location.search).get('lang')) || known(kept) || (navigator.languages || [navigator.language]).map(known).find(Boolean) || 'en');
