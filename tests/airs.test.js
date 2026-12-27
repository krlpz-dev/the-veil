// The air of each land (tools/airs.py): its files are there, one place does not sound like the one before, and what is far is heard now and then, alone.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { BIOMES, airOf } from '../src/data/biomes.js';
import { Distant } from '../src/game/distant.js';

const dir = new URL('../public/assets/audio/', import.meta.url), table = JSON.parse(fs.readFileSync(new URL('loops.json', dir)));

test('every land has its pieces and its far sounds, and nothing in the list is missing', () => {
  for (const [n, L] of Object.entries(table)) assert.ok(fs.existsSync(new URL(L.file, dir)), n);
  for (const [biome, b] of Object.entries(BIOMES)) {
    const all = new Set(); for (let place = 0; place < 9; place++) { const n = airOf({ biome, place }); assert.ok(table[n], n); assert.notEqual(n, airOf({ biome, place: place + 1 })); all.add(n); } assert.equal(all.size, b.airs);
    let end = 0; for (const [at, len, side] of table['far_' + biome].takes) { assert.ok(at >= end && len > 1 && len <= 14 && Math.abs(side) <= 0.7); end = at + len; }
  }
  assert.ok(airOf({ biome: 'foret' })); assert.equal(airOf({ biome: 'nowhere' }), null);
});

test('what is far comes now and then, each one before any comes back, and never under a fight', () => {
  const said = [], director = { engaged: 0, threat: 0, hushed: false }, audio = { loopTable: table, wanted: null, distant: (n, k) => { said.push([n, k, t]); return table[n].takes[k][1]; } };
  let t = 0; const run = { ctx: { director, hero: { alive: true }, audio }, playing: true, g: {}, wind: {}, echoes: {}, plateau: {}, loud: 0.9 }, d = new Distant(run), goes = (s) => { for (let i = 0; i < s * 10; i++) { t += 0.1; d.update(0.1); } };
  d.enter({ biome: 'foret' }); goes(1200); const n = table.far_foret.takes.length; assert.ok(said.length > 20 && said.length < 70, String(said.length)); assert.equal(new Set(said.slice(0, n).map((s) => s[1])).size, n);
  for (let i = 1; i < said.length; i++) { assert.notEqual(said[i][1], said[i - 1][1]); assert.ok(said[i][2] - said[i - 1][2] > table.far_foret.takes[said[i - 1][1]][1] + 17); }
  for (const stop of [() => { director.engaged = 1; }, () => { director.engaged = 0; audio.wanted = 'boss'; }, () => { audio.wanted = null; run.wind.gust = {}; }, () => { run.wind.gust = null; run.playing = false; }]) { stop(); const was = said.length; goes(200); assert.equal(said.length, was); }
});
