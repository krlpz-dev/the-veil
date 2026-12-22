// Lets a hand play in the real page (software WebGL is slow: only one picture in `every` is really drawn).
//   const p = await (await import('/sandbox/play.js')).player('decent', 3); await p.go(20, () => T.state().step > 2)
import { Bot } from './bot.js';

export async function player(skill = 'decent', seed = 1, every = 6) {
  const T = window.T, game = window.GAME, { stage, ui } = game.ctx, draw = stage.render.bind(stage), hand = new Bot(game, skill, seed);
  let dt = 0, real = 0, n = 0, time = 0;
  const p = {
    hand, every, log: [], last: '',
    // Plays at most `seconds`, stops as soon as until() is true. Gives back a line of state.
    async go(seconds, until = () => false, { bot = true, budget = 45 } = {}) {
      const t0 = performance.now(); let t = 0;
      stage.render = (d, at, r) => { dt += d; real += r; time = at; if (++n % p.every) { stage.wisp.update(d, at, r); return; } draw(dt, time, real); dt = real = 0; };      // the wisp floats at its own pace
      try {
        while (t < seconds && !until() && performance.now() - t0 < budget * 1000) {
          if (bot) { const o = hand.think(1 / 60), s = game.ctx.input.sim; s.stick(o.mx, o.my); if (o.dodge) s.flick(o.dodge[0], o.dodge[1]); if (o.load) s.load(); if (o.release) s.release(); if (o.tap) s.tap(); }
          game.frame(1 / 60); ui.step?.(1 / 60); t += 1 / 60; p.note();
          if (n % 6 === 0) await new Promise((r) => setTimeout(r));
        }
      } finally { delete stage.render; }
      game.ctx.input.sim.stick(0, 0); draw(0, game.time, 1 / 60);
      return `${T.brief()} after ${t.toFixed(1)} s${until() ? '' : ' (time out)'}`;
    },
    note() { const r = game.run, b = game.ctx.build, s = `${r.state} ${r.step} ${b.kind} ${b.scene ?? ''}`; if (s !== p.last) { p.last = s; p.log.push(`${game.time.toFixed(0)}s ${s}`); } },
  };
  void T; return p;
}
