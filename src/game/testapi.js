import { HINT_KEYS } from './meta.js';
import { SURVIVORS } from '../data/survivors.js';
import { belongings } from './start.js';
import { again } from './things.js';
import { need } from '../data/skills.js';
import { SPELLS } from '../data/spells.js';
import { ENEMIES } from '../data/enemies.js';
import { KNIGHT, courtier, highborn, picker, spademan, taken, villager } from '../data/wear.js';
// window.T: what bots, testers and picture takers use to drive the game.
// manual: the page does not move by itself, the clock of the interface is ours too.
export function makeT(game, manual = false) {
  const { ctx } = game, input = ctx.input, picture = (d) => { game.frame(d); if (manual) ctx.ui.step?.(d); };
  const T = {
    game, ctx,
    step(dt = 1 / 60) { let left = dt; while (left > 1e-6) { const d = Math.min(left, 1 / 60); picture(d); left -= d; } return T.brief(); },
    // Many pictures, with time for the menus to answer. each(): called before every picture.
    async run(seconds, each) { let n = 0; for (let t = 0; t < seconds - 1e-6; t += 1 / 60) { if (each && each() === false) break; picture(1 / 60); if (++n % 4 === 0) await null; if (n % 30 === 0) await new Promise((r) => setTimeout(r)); } return T.brief(); },
    input(o = {}) {
      const s = input.sim;
      if (o.move) s.stick(o.move[0], o.move[1]);
      if (o.line) s.line(...o.line); if (o.strike) s.line(T.way = -(T.way || 1), 0, 120, 90); if (o.dodge) s.flick(o.dodge[0], o.dodge[1]); if (o.load) s.load(); if (o.lower) s.lower(); if (o.parry) s.parry();
    },
    goto(step, kind, biome) { return game.run.gotoAsync(step, kind, biome); },
    start() { game.run.open(); },
    brief() { const h = ctx.hero; return `${game.run.state} ${game.run.step}${ctx.build?.kind?.[0] ?? ''} light ${h.light.toFixed(2)} ${h.phase} alive ${ctx.director.alive}/${ctx.director.engaged}`; },
    state() {
      const h = ctx.hero, r = (v) => Math.round(v * 100) / 100;
      return {
        run: game.run.state, playing: game.run.playing, step: game.run.step, kind: ctx.build?.kind, biome: ctx.build?.biome, light: r(h.light), weapon: h.weapon, relics: ctx.things.list(), worn: [...ctx.relics.own], notches: { ...ctx.growth.n }, level: ctx.growth.level, owed: ctx.growth.owed, cards: Object.fromEntries(ctx.growth.cards), grace: ctx.relics.grace, kills: game.run.kills,
        hero: { x: r(h.x), z: r(h.z), yaw: r(h.yaw), phase: h.phase, speed: r(h.speed || 0), alive: h.alive }, threat: r(ctx.director.threat || 0),
        enemies: ctx.enemies.map((e) => ({ type: e.type, x: r(e.x), z: r(e.z), hp: r(e.hp), phase: e.phase, alive: e.alive, awake: !!e.awake, state: e.brain?.state })), exits: ctx.build?.exits.map((e) => ({ x: r(e.x), z: r(e.z), next: e.next })),
        marks: ctx.build?.marks, calls: ctx.stage.count?.calls, tris: ctx.stage.count?.tris, deaths: ctx.meta.deaths, victories: ctx.meta.victories, paused: game.paused,
      };
    },
    give(id) { const t = again(id); return t && `${t.kind} ${id} ${ctx.things.accept(t)}`; },
    // These spells, as if he had read them on their pages.
    // He is that one (survivors.js), with all his things on him.
    is(who) { if (!SURVIVORS[who]) return null; const { things } = ctx; if (SURVIVORS[who].arm && things.get('held')) things.lose(things.get('held')); ctx.run.becomes(who); for (const t of belongings(ctx.rng, who) || []) things.accept(t); return who; },
    knows(...ids) { for (const id of ids) if (SPELLS[id]) ctx.magic.learn(id); return ctx.magic.known.map((t) => t.id); },
    // The ground gives way there, now.
    rift(x = ctx.hero.x, z = ctx.hero.z - 2.6) { const { rift } = game.run; rift.clear(); rift.enter(ctx.build); rift.begins(x, z); return rift.state; },
    // So many ranks of one skill, as if he had earned them. card: one more, as if he had chosen it. level: so many levels owed to him.
    learn(path, n = 1) { for (let i = 0; i < n; i++) ctx.growth.learn(path, need(ctx.growth.n[path]) - ctx.growth.part[path] + 1e-6); return ctx.growth.n[path]; },
    card(...ids) { for (const id of ids) ctx.growth.gain(id); return Object.fromEntries(ctx.growth.cards); },
    level(n = 1) { ctx.growth.level += n; ctx.growth.owed += n; },
    god(v = true) { game.god = v; },
    // Not the first evening: no hint, no time that waits.
    known() { ctx.meta = { ...ctx.meta, runs: Math.max(1, ctx.meta.runs), hints: Object.fromEntries(HINT_KEYS.map((k) => [k, true])) }; game.run.first.end(); },
    // Somebody more. as: what he has on (FOLK, src/data/wear.js). Gives a promise when his body or his clothes are still on their way.
    spawn(type, x = ctx.hero.x, z = ctx.hero.z - 4, weapon = null, as = null, o = {}) {
      const look = o.look || (type === 'courtisan' ? courtier(ctx.rng.fork()) : type === 'chevalier' ? KNIGHT : type === 'seigneur' ? highborn(ctx.rng.fork()).look : type === 'creuseur' ? spademan(ctx.rng.fork()) : type === 'ramasseuse' ? picker(ctx.rng.fork()) : ENEMIES[type].shape && ENEMIES[type].char === 'gueux' ? taken(ctx.rng.fork(), type) : ENEMIES[type].char === 'gueux' ? villager(ctx.rng.fork(), as) : null), l = ctx.kit.loader, c = ENEMIES[type].char, add = () => ctx.director.add({ type, x, z, yaw: 0, group: 7, trigger: 'sight', weapon, look, ...o }).type;
      const wait = [l && !l.chars[c] && l.char(c), l?.bodies?.([{ type, ...o }]), look && ctx.kit.clothes?.(look)].filter(Boolean); return wait.length ? Promise.all(wait).then(add) : add();
    },
    kill() { for (const e of ctx.enemies) if (e.alive) { e.hp = 0; } },
  };
  return T;
}
