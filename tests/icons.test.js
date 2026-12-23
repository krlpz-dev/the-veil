// What a phone makes of public/manifest.webmanifest: the stone on the home screen, and nothing at all while it opens the game (tools/ui_icons.py).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (name) => JSON.parse(fs.readFileSync(new URL(`../public/${name}`, import.meta.url)));
// How Chrome chooses on Android: the smallest one that is large enough, else the largest (blink, manifest_icon_selector.cc). Sizes in dp: webapk_adaptive_icon_size, webapp_splash_image_size_ideal.
const HOME = 83, OPENS = 128, LEAST = 16;
function picks({ icons }, ideal, least) {
  let best = null, by = -Infinity;
  for (const icon of icons) if ((icon.purpose || 'any').split(' ').includes('maskable')) for (const s of icon.sizes.split(' ')) {
    const n = parseInt(s, 10), d = n - ideal; if (n < least || (d < 0 && by > 0)) continue; if (by === -Infinity || (d > 0 && by < 0) || Math.abs(d) <= Math.abs(by)) { by = d; best = icon.src; }
  }
  return best;
}

test('the stone is on every home screen, and the phones one meets open the game in the dark', () => {
  const m = read('manifest.webmanifest'); for (const { src } of m.icons) assert.ok(fs.existsSync(new URL(`../public/${src}`, import.meta.url)), src); assert.equal(m.background_color, '#000000');
  for (const dpi of [120, 160, 213, 240, 280, 300, 320, 340, 360, 380, 390, 400, 408, 420, 440, 450, 460, 480, 490, 500, 510, 520, 530, 540, 560, 580, 600, 640]) assert.match(picks(m, Math.round((HOME * dpi) / 160), HOME), /eye/, `the icon at ${dpi} dpi`);
  for (const dpi of [320, 360, 400, 420, 440, 450, 480, 510, 540, 560, 600, 640]) assert.match(picks(m, Math.round((OPENS * dpi) / 160), Math.round((LEAST * dpi) / 160)), /night/, `it opens at ${dpi} dpi`);
});

test('a computer never hears of the black one', () => {
  const { icons, ...rest } = read('manifest.desk.webmanifest'), { icons: phone, ...same } = read('manifest.webmanifest'); assert.deepEqual(rest, same); assert.ok(icons.length > 2 && !icons.some((i) => /night/.test(i.src))); assert.ok(phone.some((i) => /night/.test(i.src)));
});
