#!/usr/bin/env node
// node sandbox/ai/trace.mjs frais beginner 1003 epee      tells one fight, line by line
import { Sim, yard } from './sim.js';
import { bus } from '../../src/core/bus.js';
const [type = 'frais', level = 'beginner', seed = '1000', weapon = 'epee', max = '30'] = process.argv.slice(2);
const B = process.env.REAL ? await import('./real.mjs').then((m) => ({ kit: m.REAL, makeBody: m.realBody })) : {};
const s = new Sim({ seed: +seed, level, weapon, ...B });
const say = (...a) => console.log(s.t.toFixed(2).padStart(6), 'd', (s.ctx.enemies[0]?.d ?? 0).toFixed(2), 'light', s.hero.light.toFixed(2), 'hp', (s.ctx.enemies[0]?.hp ?? 0).toFixed(2), '|', ...a);
bus.on('phase', (e) => say(e.who.team === 'hero' ? '        hero' : e.who.type, e.phase, e.move?.name || e.move || ''));
bus.on('hit', (e) => say('*** HIT', e.attacker.type, '->', e.target.type, 'seg', e.contact.seg, 't', e.contact.t.toFixed(2), 'dmg', e.result.dmg.toFixed(2), 'bite', e.result.bite, e.result.truth || '', e.result.sever ? 'SEVER ' + e.result.sever : ''));
bus.on('miss', (e) => say('miss', e.attacker.type)); bus.on('notice', () => say('notice')); bus.on('dodge', (e) => say(e.perfect ? 'PERFECT DODGE' : 'dodge')); bus.on('kill', (e) => say('KILL', e.target.type, e.result.kind)); bus.on('clash', () => say('clash')); bus.on('clear', () => say('clear')); bus.on('mood', (e) => say('mood', e.mood));
s.enter(yard(type === 'noble' ? 'boss' : 'solitude', [{ type, x: 0, z: -1, yaw: Math.PI, group: 0, trigger: 'sight' }], { l: 22, step: 1 }));
let last = '';
while (s.t < +max) { s.step(1 / 120); const b = s.ctx.enemies[0]?.brain; if (b && b.state !== last && !s.ctx.enemies[0].blow) { last = b.state; say('    [' + last + ']'); } if (!s.hero.alive) { say('DEAD'); break; } if (s.director.cleared) break; }
