// The tongue of whoever reads, or the one he chooses.
const html = document.documentElement, keys = [...document.querySelectorAll('.tongue button')], says = (l) => { html.lang = l; for (const b of keys) b.setAttribute('aria-pressed', String(b.value === l)); document.title = document.querySelector(`h1[lang=${l}]`).textContent + ' · The Veil'; };
for (const b of keys) b.addEventListener('click', () => says(b.value)); says(/^fr/i.test(new URLSearchParams(location.search).get('lang') || navigator.language) ? 'fr' : 'en');
