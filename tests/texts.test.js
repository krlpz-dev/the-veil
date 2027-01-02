// Six languages, the same words in all of them. A text that has been added, renamed or removed in one file only is named here, with what has to be done.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as texts from '../src/data/texts.js';
import { hands, mirrors } from '../src/data/hands.js';
import { long, pieces } from '../src/ui/cut.js';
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

const OTHERS = { de: 'German', ja: 'Japanese', ko: 'Korean', zh: 'Chinese' }, KANA = /[\u3040-\u309f\u30a1-\u30fa]/, HAN = /[\u3400-\u9fff]/, HANGUL = /[\uac00-\ud7a3]/;
for (const [id, called] of Object.entries(OTHERS)) test(`every text is in ${called}, and says the same thing`, () => {
  const own = flat(read(id)), all = [...fr].filter(([k, v]) => typeof v === 'string' && typeof own.get(k) === 'string').map(([k, v]) => [k, v, own.get(k)]);
  none([...fr.keys()].filter((k) => !own.has(k)), `Not in texts.${id}.json: write them in ${called} too.`); none([...own.keys()].filter((k) => !fr.has(k)), `Only in texts.${id}.json: take them out.`);
  none(all.filter(([, a, b]) => !a.trim() !== !b.trim()).map(([k]) => k), 'Empty in one language only.'); none(all.filter(([, a, b]) => marks(a) !== marks(b)).map(([k, a, b]) => `${k}: ${a} | ${b}`), 'What is between { } has to be the same.');
  none(all.filter(([k, a, b]) => /^VOICES\..*\.(id|to)$/.test(k) && a !== b).map(([k]) => k), 'id and to are not words: they are the same everywhere.');
  none(all.filter(([, , b]) => ({ de: /[«»]|\d%/, ja: /[\uac00-\ud7a3]|[,;:!?](?![ \d\w/.])|あなた/, ko: /[\u3040-\u30ff\u3400-\u9fff。、，]/, zh: /[\u3040-\u30ff\uac00-\ud7a3]|[,;:!?](?![ \d\w/.])/ })[id].test(b)).map(([k, , b]) => `${k}: ${b}`), `That is not how ${called} is written.`);
});

test('the fonts of Japanese, Korean and Chinese have every letter of their texts', async () => {
  const { readFile } = await import('node:fs/promises');
  for (const id of ['ja', 'ko', 'zh']) { const has = new Set((await readFile(new URL(`../public/assets/fonts/${id}.txt`, import.meta.url), 'utf8'))), miss = new Set(); for (const v of flat(read(id)).values()) for (const c of v || '') if ((KANA.test(c) || HAN.test(c) || HANGUL.test(c)) && !has.has(c)) miss.add(c); none([...miss], `Not in the fonts of texts.${id}.json. Make them again: python3 tools/ui_fonts.py --scripts FOLDER (the fonts to put in it are listed there).`); }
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

test('the languages that are far are fetched, and come back to English', async () => {
  for (const id of Object.keys(texts.TONGUES)) { assert.equal(await texts.brings(id), true); assert.equal(texts.speak(id), id); assert.equal(texts.FIRST, read(id).FIRST); } assert.equal(await texts.brings('xx'), false); texts.speak('en'); assert.equal(texts.FIRST, EN.FIRST);
});

test('a line of Japanese or Chinese is cut between two words, and never before what closes', () => {
  for (const s of ['門の前で、男が待っている。', '「{name}」と呼ぶ', '威力が20%上がる。', '你還缺5個聖痕。', '按住 X 或 LB、RB']) { const p = pieces(s); assert.ok(p.length > 1, s); assert.equal(p.map(({ w, gap }) => gap + w).join(''), s); for (const { w } of p) assert.ok(!/^[、。」%]/.test(w), `${s}: ${w}`); }
  assert.deepEqual(pieces('a b'), [{ w: 'a', gap: '' }, { w: 'b', gap: ' ' }]); assert.ok(long('夜の道') > 6);
  for (const [t, kept] of [['二本目の剣が見える。', '二本'], ['地面有二把劍。', '二把'], ['你還能用三次。', '三次']]) assert.ok(pieces(t).some((q) => q.w.includes(kept)), `${kept}: ${pieces(t).map((q) => q.w).join('|')}`);
});

test('whoever is left-handed reads the other thumb, in every language', () => {
  const say = { fr: ['Marchez avec le pouce gauche.', 'Marchez avec le pouce droit.'], de: ['mit dem linken Daumen', 'mit dem rechten Daumen'], ja: ['左の親指で歩く。右上の隅', '右の親指で歩く。左上の隅'], ko: ['왼쪽 엄지로, 오른쪽 위 모서리', '오른쪽 엄지로, 왼쪽 위 모서리'], zh: ['用左手拇指，點右上角，按住右側', '用右手拇指，點左上角，按住左側'] };
  mirrors(true); try { for (const [a, b] of Object.values(say)) { assert.equal(hands(a), b); assert.equal(hands(b), a); } assert.equal(hands('Obere rechte Ecke'), 'Obere linke Ecke'); assert.equal(hands('Linker Daumen'), 'Rechter Daumen'); assert.equal(hands('Rechter Stick'), 'Rechter Stick'); } finally { mirrors(false); }
});

test('what he has chosen is kept, and the phone answers before that', () => {
  assert.equal(texts.spoken(['fr-CA', 'en']), 'fr'); assert.equal(texts.spoken(['en-GB', 'fr']), 'en'); assert.equal(texts.spoken(undefined), 'en'); assert.deepEqual([['ja-JP'], ['ko'], ['zh-TW', 'en'], ['de-AT'], ['es-ES']].map(texts.spoken), ['ja', 'ko', 'zh', 'de', 'en']);
  assert.equal(freshMeta().settings.tongue, null); assert.equal(cleanMeta(setSetting(freshMeta(), 'tongue', 'fr')).settings.tongue, 'fr'); assert.equal(cleanMeta({ settings: { tongue: 'klingon' } }).settings.tongue, null); assert.equal(setSetting(freshMeta(), 'sound', 0).settings.sound, false);
});
