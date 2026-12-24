// Two languages, the same words in both. A text that has been added, renamed or removed in one file only is named here, with what has to be done.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as texts from '../src/data/texts.js';
import { cleanMeta, freshMeta, setSetting } from '../src/game/meta.js';

const read = (id) => JSON.parse(fs.readFileSync(new URL(`../src/data/texts.${id}.json`, import.meta.url))), EN = read('en'), FR = read('fr');
const HIDDEN = /^SIGHTS\.\w+\.name$/;                                          // what a scene is, for whoever works on it: never shown, so it is only in English
const flat = (v, p = '', out = new Map()) => { if (v && typeof v === 'object') { out.set(`${p} (${Array.isArray(v) ? 'list of ' + v.length : 'group'})`, null); for (const [k, x] of Object.entries(v)) flat(x, p ? `${p}.${k}` : k, out); } else if (!HIDDEN.test(p)) out.set(p, v); return out; };
const en = flat(EN), fr = flat(FR), marks = (s) => (s.match(/\{\w+\}/g) || []).sort().join(' '), numbers = (s) => (s.match(/\d+/g) || []).sort().join(' '), both = [...en].filter(([k, v]) => typeof v === 'string' && typeof fr.get(k) === 'string').map(([k, v]) => [k, v, fr.get(k)]);
const none = (list, what) => assert.equal(list.length, 0, `${what}\n  ${list.join('\n  ')}\n`);

test('every text is in English and in French', () => {
  none([...en.keys()].filter((k) => !fr.has(k)), 'In texts.en.json and not in texts.fr.json: write them in French too.');
  none([...fr.keys()].filter((k) => !en.has(k)), 'In texts.fr.json and not in texts.en.json: write them in English too, or take them out.');
  none(both.filter(([, a, b]) => !a.trim() !== !b.trim()).map(([k]) => k), 'Empty in one language only.');
});

test('both say the same thing: the same blanks, the same numbers, the same answers', () => {
  none(both.filter(([, a, b]) => marks(a) !== marks(b)).map(([k, a, b]) => `${k}: ${a} | ${b}`), 'What is between { } has to be the same.');
  none(both.filter(([k, a, b]) => /\.effect|^SETS|^CARDS/.test(k) && numbers(a) !== numbers(b)).map(([k, a, b]) => `${k}: ${a} | ${b}`), 'The numbers of a rule have to be the same.');
  none(both.filter(([k, a, b]) => /^VOICES\..*\.(id|to)$/.test(k) && a !== b).map(([k]) => k), 'id and to are not words: they are the same in both.');
});

test('French is written as French', () => {
  none(both.filter(([, , b]) => /\w'\w|[^\s\u00a0][?!;:»%]|«\S|\d%/.test(b.replace(/\.\.\./g, '…').replace(/\{\w+\}/g, 'x'))).map(([k, , b]) => `${k}: ${b}`), 'An apostrophe is ’, and there is a space before ? ! : ; % and inside « ».');
});

test('no words are left in the code: they go in the two files', () => {
  const dir = new URL('../src/ui/', import.meta.url), bad = [];
  for (const f of fs.readdirSync(dir)) fs.readFileSync(new URL(f, dir), 'utf8').split('\n').forEach((l, i) => { for (const m of l.matchAll(/(?:\bchoice\(|new Word\(|new Say\(|whisper\(|\.say\(|\bplate\(ui, |'aria-label', |textContent = |\btext: )(['"`])([^'"`]*)/g)) if (/\p{L}{2}/u.test(m[2].replace(/\$\{[^}]*\}?/g, ''))) bad.push(`src/ui/${f}:${i + 1}  ${m[2]}`); });
  none(bad, 'Written in the code, so nobody can read it in the other language.');
});

test('the other language arrives everywhere, and goes back', () => {
  const { WEAPONS, VOICES, MIND } = texts, shoes = texts.SIGHTS.foret_souliers.name; assert.equal(texts.tongue, 'en');
  assert.equal(texts.speak('fr'), 'fr'); assert.equal(texts.FIRST, FR.FIRST); assert.equal(WEAPONS.epee.name, FR.WEAPONS.epee.name); assert.equal(MIND.steps.length, FR.MIND.steps.length); assert.equal(MIND.steps[0], FR.MIND.steps[0]); assert.equal(VOICES.porte.talk[0].answers[0].text, FR.VOICES.porte.talk[0].answers[0].text.replace(' ?', '\u00a0?'));
  assert.equal(texts.VOID.ask, FR.VOID.ask.replace(' ?', '\u00a0?')); assert.equal(texts.SIGHTS.foret_souliers.name, shoes);
  assert.equal(texts.speak('xx'), 'en'); assert.equal(texts.FIRST, EN.FIRST); for (const k of Object.keys(EN)) assert.deepEqual(texts[k], EN[k], k);
});

test('what he has chosen is kept, and the phone answers before that', () => {
  assert.equal(texts.spoken(['fr-CA', 'en']), 'fr'); assert.equal(texts.spoken(['en-GB', 'fr']), 'en'); assert.equal(texts.spoken(undefined), 'en');
  assert.equal(freshMeta().settings.tongue, null); assert.equal(cleanMeta(setSetting(freshMeta(), 'tongue', 'fr')).settings.tongue, 'fr'); assert.equal(cleanMeta({ settings: { tongue: 'klingon' } }).settings.tongue, null); assert.equal(setSetting(freshMeta(), 'sound', 0).settings.sound, false);
});
