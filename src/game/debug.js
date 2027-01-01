import { BufferGeometry, BufferAttribute, LineSegments, LineBasicMaterial, DynamicDrawUsage } from 'three';
import { RELICS } from '../data/relics.js';
import { WEAPONS } from '../data/weapons.js';

// ?debug=1. Hit volumes, states and a few keys. Never loaded otherwise.
//   1..9 go to that place   Maj+1..9 next kind for this place   K kills all   L everybody wakes   G cannot die   O opens the Eye
//   P spawns (again: next kind of corpse)   R next relic   E next weapon   T slow   B shows volumes   H hides the text   J loses light
const TYPES = ['frais', 'frais_f', 'gueux', 'bouclier', 'moignon', 'planche', 'enchaine', 'creuseur', 'rampant', 'ramasseuse', 'courtisan', 'ancien', 'garde', 'abomination', 'geant', 'longues', 'decharne', 'gueule', 'masse', 'jumeaux', 'multiple', 'maudit', 'chevalier', 'gardienne', 'loup', 'sanglier', 'chien', 'precedent', 'dueliste', 'vivant', 'seigneur', 'fossoyeur', 'noble', 'voile'], KINDS = ['solitude', 'meute', 'silence', 'embuscade', 'feu', 'page', 'boss'];
const MAX = 2400;

export function attach(game) {
  const { ctx } = game, T = window.T, at = { type: 0, relic: 0, weapon: 0, kind: 0, step: 1 };
  const box = document.createElement('pre'); box.style.cssText = 'position:fixed;left:6px;top:6px;margin:0;font:10px/1.25 monospace;color:#9fe8ae;text-shadow:0 0 2px #000,0 0 2px #000;pointer-events:none;z-index:30;white-space:pre'; document.body.append(box);
  const geo = new BufferGeometry(), P = new Float32Array(MAX * 3), C = new Float32Array(MAX * 3); geo.setAttribute('position', new BufferAttribute(P, 3).setUsage(DynamicDrawUsage)); geo.setAttribute('color', new BufferAttribute(C, 3).setUsage(DynamicDrawUsage));
  const lines = new LineSegments(geo, new LineBasicMaterial({ vertexColors: true, depthTest: false, transparent: true })); lines.frustumCulled = false; lines.renderOrder = 99; lines.visible = false; ctx.stage.scene.add(lines);
  let n = 0;
  const line = (ax, ay, az, bx, by, bz, r, g, b) => { if (n + 2 > MAX) return; P.set([ax, ay, az, bx, by, bz], n * 3); C.set([r, g, b, r, g, b], n * 3); n += 2; };
  const draw = (who, r, g, b) => {
    const o = who.body; if (!o) return;
    for (const c of o.capsules) if (c.on && c.ax !== undefined) { line(c.ax, c.ay, c.az, c.bx, c.by, c.bz, r, g, b); line(c.ax - c.r, c.ay, c.az, c.ax + c.r, c.ay, c.az, r * 0.6, g * 0.6, b * 0.6); line(c.bx - c.r, c.by, c.bz, c.bx + c.r, c.by, c.bz, r * 0.6, g * 0.6, b * 0.6); }
    const hot = who.phase === 'hit'; if (o.blade?.on) line(o.blade.ax, o.blade.ay, o.blade.az, o.blade.bx, o.blade.by, o.blade.bz, 1, hot ? 0.2 : 1, hot ? 0.1 : 1);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283, d = ((i + 1) / 12) * 6.283; line(who.x + Math.cos(a) * who.radius, 0.02, who.z + Math.sin(a) * who.radius, who.x + Math.cos(d) * who.radius, 0.02, who.z + Math.sin(d) * who.radius, r, g, b); }
    line(who.x, 0.02, who.z, who.x + Math.sin(who.yaw) * 0.8, 0.02, who.z + Math.cos(who.yaw) * 0.8, r, g, b);
  };
  let acc = 0, frames = 0, ms = 0, shown = '', text = true;
  const frame = game.frame.bind(game);
  game.frame = (dt) => {
    const t = performance.now(); n = 0;
    if (lines.visible) { draw(ctx.hero, 0.3, 1, 0.4); for (const e of ctx.enemies) if (e.alive) draw(e, 1, e.awake ? 0.5 : 0.9, 0.3); geo.setDrawRange(0, n); geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true; }
    frame(dt); ms += performance.now() - t; frames++; acc += dt;
    if (acc < 0.2 || !text) return;
    const h = ctx.hero, s = ctx.stage, r = game.run;
    shown = `${Math.round(frames / acc)} fps  ${(ms / frames).toFixed(1)} ms  ${s.count?.calls} calls  ${Math.round((s.count?.tris || 0) / 1000)} k  ${s.w}x${s.h}\n`
      + `seed ${r.seed}  place ${r.step} ${ctx.build?.biome} ${ctx.build?.kind} ${ctx.build?.scene ?? ''}  ${r.state}\n`
      + `light ${h.light.toFixed(2)}  breath ${h.breath.toFixed(2)}${h.winded ? ' empty' : ''}  ${h.phase} ${h.act.id} ${h.act.amp.toFixed(1)}  ${h.weapon}  ${[...ctx.relics.own].join(' ')}${game.god ? '  immortal' : ''}${game.speed !== 1 ? '  x' + game.speed : ''}\n`
      + `threat ${(ctx.director.threat || 0).toFixed(2)}  music ${game.juice.musicK}\n`
      + ctx.enemies.filter((e) => e.alive).slice(0, 8).map((e) => `${e.type} ${e.hp.toFixed(2)} ${e.phase} ${e.brain?.state ?? ''} ${e.blow ? e.blow.name + ' ' + e.blow.t.toFixed(2) : ''}`).join('\n');
    box.textContent = shown; acc = 0; frames = 0; ms = 0;
  };
  addEventListener('keydown', (e) => {
    const k = e.code, next = (list, key) => list[at[key]++ % list.length];
    if (/^Digit[1-9]$/.test(k)) { const step = +k.slice(5); T.goto(step, e.shiftKey ? next(KINDS, 'kind') : null); }
    else if (k === 'KeyK') T.kill(); else if (k === 'KeyL') for (const q of ctx.enemies) q.notice?.();
    else if (k === 'KeyG') game.god = !game.god; else if (k === 'KeyP') T.spawn(next(TYPES, 'type')); else if (k === 'KeyR') T.give(next(Object.keys(RELICS), 'relic')); else if (k === 'KeyE') T.give(next(Object.keys(WEAPONS), 'weapon'));
    else if (k === 'KeyT') game.speed = game.speed === 1 ? 0.25 : 1; else if (k === 'KeyB') lines.visible = !lines.visible; else if (k === 'KeyH') { text = !text; box.textContent = text ? shown : ''; } else if (k === 'KeyJ') ctx.hero.light = Math.max(0.05, ctx.hero.light - 0.25);
    else if (k === 'KeyO') { game.run.eyeDone = false; game.run.eyeAt = 0; game.run.eyeRoll = 0; }
  });
}
