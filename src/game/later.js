// What is heard of the rest of black magic, and felt in the hand (darker.js). j: juice.js. `<id>` when it leaves him, `<id>_<what>` when something comes of it.
const up = (p, y) => ({ x: p.x, y, z: p.z });
export const LATER = {
  flame(j, { o, mine }) { j.play('fire_ignite', { ...o, gain: 0.6, rate: 0.55 }); j.play('whisper', { ...o, gain: 0.4, rate: 0.7 }); if (mine) j.buzz([12, 40, 18]); },
  flame_over(j, { o }) { j.ctx.audio.stuff?.('cloth', { dur: 0.3, gain: 0.3, rate: 0.6, ...o }); },
  pyre(j, { o, mine }) { j.play('void_bolt', { ...o, gain: 0.5, rate: 0.75 }); if (mine) j.buzz([20, 30, 12]); },
  burning() {},
  burning_lit(j, { o, work }) { j.ctx.stage.fx.black?.add(work); j.play('fire_ignite', { ...o, gain: 0.6, rate: 0.62 }); },
  wave(j, { h, o, mine, work }) { const { stage, feel, audio } = j.ctx; stage.post.heaves?.(work.x, work.z); stage.cam.shake(0.1, 0.4); stage.fx.dust(up(work, 0.05), 1.6, 12); j.play('void_open', { ...o, gain: 0.8, rate: 0.8 }); j.play('abom_slam', { ...o, gain: 0.35, rate: 0.7 }); if (mine) { feel.stop(0.06); audio.duck(0.7, 0.8); j.buzz([40, 30, 16]); } },
  step(j, { o, mine, work }) { const { stage, feel } = j.ctx; stage.fx.dust(up(work.from, 0.05), 0.4, 4); j.play('void_open', { ...o, gain: 0.35, rate: 1.9 }); j.ctx.audio.stuff?.('tear', { dur: 0.14, gain: 0.7, rate: 0.9, ...o }); if (mine) { feel.stop(0.05); j.buzz([10, 40, 10]); } },
  leech(j, { o }) { j.play('whisper', { ...o, gain: 0.6, rate: 0.55 }); },
  leech_has(j, { e, o, mine, gives }) { if (mine) { j.ctx.feel.stop(0.05); j.buzz([14, 30, 14, 30, 14]); } j.play('void_bolt', { ...o, gain: 0.4, rate: 0.5 }); if (gives > 0) j.souls(e, gives, 5); },
  double(j, { o, mine }) { j.ctx.audio.stuff?.('cloth', { dur: 0.45, gain: 0.55, rate: 0.6, ...o }); j.play('whisper', { ...o, gain: 0.5, rate: 0.9 }); if (mine) j.buzz(16); },
  double_tears(j, { o, work }) { const { stage, audio } = j.ctx; audio.stuff?.('tear', { dur: 0.3, gain: 1, rate: 0.55, ...o }); j.play('void_open', { ...o, gain: 0.7, rate: 1.1 }); stage.fx.gibs(up(work, 1.1), { x: 0, y: 0.6, z: 0 }, 6, 'void'); stage.cam.shake(0.08, 0.35); },
  knot(j, { o, mine }) { for (let i = 0; i < 3; i++) j.ctx.audio.stuff?.('nail', { dur: 0.11, gain: 0.7, rate: 1.3 + 0.15 * i, delay: 0.09 * i, ...o }); if (mine) j.buzz([10, 40, 10, 40, 10]); },
  knot_shares(j, { o }) { j.ctx.audio.stuff?.('crack', { dur: 0.1, gain: 0.45, rate: 1.5, ...o }); },
  hands(j, { mine, work }) { const { stage } = j.ctx, at = j.at(work.x, work.z); j.play('void_open', { ...at, gain: 0.6, rate: 0.7 }); j.ctx.audio.stuff?.('crack', { dur: 0.3, gain: 0.7, rate: 0.6, ...at }); stage.fx.dust(up(work, 0.05), 1.4, 10); stage.cam.shake(0.05, 0.4); if (mine) j.buzz([16, 30, 30]); },
  hands_has(j, { e, o }) { j.play('limb_drop', { ...o, gain: 0.6, rate: 0.75 }); j.ctx.stage.fx.dust(up(e, 0.05), 0.4, 4); },
};
