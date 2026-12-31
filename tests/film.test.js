// The film of the first screen: where it is, and where its title is handed over.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { CALM, FILMS, MUSIC, pace, ends, fits, kindOf } from '../src/data/film.js';

const SCREENS = [[390, 844], [360, 640], [412, 915], [320, 568], [844, 390], [932, 430], [640, 360], [768, 1024], [1440, 900], [300, 900]];
test('there is one for each way of holding the phone, and it fills the glass', () => {
  assert.equal(kindOf(390, 844), 'tall'); assert.equal(kindOf(844, 390), 'wide');
  for (const [w, h] of [[390, 844], [844, 390], [360, 640], [412, 915]]) { const f = fits(w, h); assert.ok(f.x <= 0.01 && f.y <= 0.01 && f.w >= w - 0.01 && f.h >= h - 0.01, `${w}x${h}`); }
});
test('it fills a tablet and an unfolded phone too, held either way', () => {
  for (const [w, h] of [[820, 1180], [1180, 820], [820, 1106], [669, 867], [951, 669], [951, 585]]) { const f = fits(w, h); assert.ok(f.x <= 0.01 && f.y <= 0.01 && f.w >= w - 0.01 && f.h >= h - 0.01, `${w}x${h}`); }
});
test('its title is whole and in the middle, also for the instant when the phone has just been turned', () => {
  for (const [w, h] of SCREENS) for (const k of ['tall', 'wide']) { const e = ends(w, h, k); assert.ok(e.x >= -0.01 && e.x + 138 * e.dot <= w + 0.01, `${w}x${h} ${k}`); assert.ok(e.y > 0 && e.y + 48 * e.dot < h); assert.ok(Math.abs(e.x + 69 * e.dot - w / 2) < 0.01); }
});
test('the films and their music are there, and the phone that is turned need not wait for all of it', () => {
  for (const { file } of Object.values(FILMS)) { const d = fs.readFileSync('public/assets/' + file), at = d.indexOf('moov'); assert.ok(d.length < 14e6 && at > 0 && at < d.indexOf('mdat'), 'tools/film.sh'); } assert.ok(fs.existsSync('public/assets/audio/' + MUSIC));
});
test('its music is held to the picture, and never comes to its own end under it', () => {
  assert.equal(CALM, 15); assert.ok(fs.statSync('public/assets/audio/' + MUSIC).size > 24000 * 36, 'tools/film_music.py');
  assert.equal(pace(0.02), 1); assert.ok(pace(0.05) < 1 && pace(-0.05) > 1); assert.ok(pace(0.02, 0.98) < 1, 'it goes on until they are together'); assert.equal(pace(0.004, 0.98), 1); assert.equal(pace(1.4), null); assert.equal(pace(-1.4), null);
});
