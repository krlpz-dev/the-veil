// Two phones never agree on the last digit of a sine. They have to agree on where the walls are (src/core/exact.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { exact } from '../src/core/exact.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..'), LOOSE = /Math\.(sin|cos|tan|asin|acos|atan2?|hypot|pow|exp|log\w*|cbrt|sinh|cosh|tanh|expm1)\b/;

test('the numbers are the right ones', () => {
  let a = 7; const r = () => ((a = (a * 16807) % 2147483647) / 2147483647), near = (n, ...q) => { const x = exact[n](...q), y = Math[n](...q); assert.ok(Math.abs(x - y) <= 1e-13 * Math.max(1, Math.abs(y)), `${n}(${q}): ${x}, ${y}`); };
  for (let i = 0; i < 5000; i++) { const u = (r() - 0.5) * 60, v = (r() - 0.5) * 60, k = r() * 2 - 1; for (const n of ['sin', 'cos', 'atan']) near(n, u); for (const n of ['asin', 'acos', 'tan']) near(n, k); near('exp', k * 5); near('log', Math.abs(u) + 1e-6); near('atan2', u, v); near('hypot', u, v); near('hypot', u, v, k); near('pow', Math.abs(k), 0.7); near('pow', k, 3); }
  for (const [y, x] of [[0, 1], [0, -1], [-0, -1], [1, 0], [-1, 0], [0, 0]]) assert.equal(exact.atan2(y, x), Math.atan2(y, x)); assert.equal(exact.sin(0), 0); assert.equal(exact.cos(0), 1);
});

test('whatever helps to make a place takes its numbers from there', () => {
  const seen = new Set(), own = /skeleton|limb|dummy/;                      // the bones of the living: no place is made of them
  const go = (f) => { if (seen.has(f) || !f.endsWith('.js')) return; seen.add(f); const s = readFileSync(f, 'utf8'); if (!own.test(f) && !/core.exact\.js$/.test(f)) assert.ok(!LOOSE.test(s.replace(/^\s*\/\/.*$/gm, '')) || s.includes("import { exact as Math } from"), `${f}: import { exact as Math } from '../core/exact.js'`); for (const m of s.matchAll(/(?:from|import)\s*\(?\s*'(\.[^']+)'/g)) go(resolve(dirname(f), m[1])); };
  go(resolve(root, 'src/world/generate.js')); assert.ok(seen.size > 60);
});

// In a process of its own, a phone whose every sine, arc and length is off by one last digit now and then.
const PHONE = `const f = new Float64Array(1), u = new BigInt64Array(f.buffer); let c = 0;
if (process.argv[1] === 'other') for (const n of ['sin', 'cos', 'tan', 'atan2', 'hypot', 'pow', 'exp', 'log', 'asin', 'acos', 'atan']) { const real = Math[n]; Math[n] = (...a) => { const v = real(...a), h = (Math.imul(++c, 2654435761) >>> 0) % 5; if (!Number.isFinite(v) || v === 0 || h > 1) return v; f[0] = v; u[0] += h ? 1n : -1n; return f[0]; }; }
const { planRun, generateZone } = await import('./src/world/generate.js'), { freshMeta } = await import('./src/game/meta.js'), { createHash } = await import('node:crypto'), meta = freshMeta();
for (const seed of [77, 4242, 90210]) for (const n of planRun(seed, meta).steps.flat()) { const z = generateZone(n, meta); console.log(n.biome, n.kind, createHash('md5').update(JSON.stringify([z.solids, z.props, z.exits, z.spawns, z.marks], (k, v) => (typeof v === 'object' && v && k === 'node' ? undefined : v))).digest('hex')); }`;
test('two phones that do not count alike build the same places', () => {
  const [a, b] = ['one', 'other'].map((w) => { const r = spawnSync(process.execPath, ['--input-type=module', '-e', PHONE, w], { cwd: root, encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); return r.stdout; });
  assert.ok(a.split('\n').length > 60); assert.equal(a, b);
});
