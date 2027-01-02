// Every sound of the game. It never throws: without WebAudio, without network or before the first tap, it is silent.
//
//   voices  -> sfx --------------------------+
//   loops   -> bed (ducked) -> shut (*) -----+-> muffle (low-pass) -> hush -> master -> compressor -> out
//   airs    -> around (loops): silent while there is music, so that there is never more than one at a time
//   music   -> bed                           |                                             (soft clip)
//   heartbeat -------------------------------------------------------^ (heard from inside, never muffled)
//   the piece of the title ----------------------------------------------------^ (while it plays, the loops are silent)
//   (*) the world goes away, what is close stays as it is: his own steps, a breath

import { SHELL } from '../app.js';
import { pace } from '../data/film.js';
import { stone } from './stone.js';
import { leather } from './leather.js';
import { stuff } from './stuff.js';
import { answers, plays, STANDS, STEPS } from './matter.js';

const MASTER = 0.7;
const VOICES = 24;
const DECODE_RATE = 44100;
const TAKE_RATE = 32000;
const THROAT_RATE = 20000;
const LOOP_RATE = 24000; // the loops hold nothing above 7 kHz: decoded at their own rate they take half the memory
const BAR = { combat: 3, boss: 2.5 }; // seconds, first stroke on loopStart
const EYE_CUT = 4.62; // eye_open ends in exactly nothing
const CROWD = 5;                                       // how many steps at the same time
const BLOWS = new Set(['knock', 'plate']); // also part of a blow, where they go on being made on the spot
const KEEP = 140; // seconds of decoded loops kept in memory, in stereo and at LOOP_RATE: 27 MB
const AIR = /^amb_/, AIRS = /^(amb|far)_/, HUSHES = 0.8, RETURNS = 4; // the air of a place goes when there is music, and comes back slowly once it is over: seconds

// How much the pitch may wander, and how many of the same family may sound together.
const FAMILY = [
  [/^step_/, 0.06, 4, 0], [/^abom_step/, 0.05, 3, 1], [/^swing_/, 0.05, 4, 1], [/^(hit_flesh|hit_bone|blood_|limb_|body_|clang|bone_break)/, 0.06, 5, 2],
  [/^(hit_crit|sever)/, 0.03, 3, 4], [/^(flayed|bone|abom)_/, 0.045, 4, 2], [/^(dodge|hurt|light_in|fire_ignite)/, 0.04, 4, 3],
  [/^(death|eye_open|ui_|void_open|page_touch)/, 0, 2, 5],
];
// Measured in a real fight, against the bed (LUFS): the tick that announces a blow was 16 dB under the music, the hero's own sword 5 dB under it,
// and a head that falls drove the limiter so hard that the whole night sank with it.
const TRIM = { ui_tick: 2.4, swing_sword: 1.6, swing_light: 1.5, clang: 1.35, hit_crit: 0.85, sever: 0.85, abom_roar: 0.75, abom_death: 0.85, void_bolt: 0.8 };
const family = (g) => { for (const f of FAMILY) if (f[0].test(g)) return f; return [null, 0, 3, 2]; };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), share = (v) => clamp(v, 0, 1) ** 1.8;          // half of the way is heard as half as loud
const SAMPLES = { hum: 16000, counts: 16000, murmur: 16000, mass: 16000, grace: 22050 };                                                   // how many a second, where nothing is high: half the work
const heard = (d) => (d > 4 ? 1 / (1 + (d - 4) * 0.2 + (d - 4) ** 2 * 0.02) : 1); // what is left of a sound at d metres

export class AudioBox {
  constructor(base = 'assets/audio/', { muted = false, context = null, loud = 1, music = 1 } = {}) {
    this.level = { loud, music }; this.base = base; this.muted = !!muted; this.ctx = null; this.given = context;
    this.sprite = null; this.table = null; this.loopTable = null; this.groups = new Map(); this.shift = 0; this.feet = [];
    this.buffers = new Map(); this.bytes = new Map(); this.running = new Map(); this.voices = []; this.last = new Map(); this.stamp = new Map();
    this.wanted = null; this.tune = null; this.land = null; this.dying = 0; this.uses = 0; this.kept = new Map(); this.shutTo = 0;
    if (typeof document !== 'undefined') this.arm();
  }

  get playing() { return !!this.ctx && this.ctx.state === 'running'; }

  // Fetches and decodes the one-shots. Safe before the first tap, called again it returns the same promise.
  load() {
    if (this.loading) return this.loading;
    const json = (f) => fetch(this.base + f).then((r) => { if (!r.ok) throw new Error(f); return r.json(); });
    this.loading = Promise.all([json('sfx.json'), json('loops.json'), this.fetchBytes('sfx.mp3')]).then(async ([sfx, loops, data]) => {
      this.loopTable = loops;
      const buf = await this.decode(data, DECODE_RATE); this.bytes.delete('sfx.mp3');
      const ch = buf.getChannelData(0), sr = buf.sampleRate;
      let p = 0; for (let i = 0, m = 0, n = Math.min(ch.length, sr * 0.25); i < n; i++) { const v = Math.abs(ch[i]); if (v > m) { m = v; p = i; } }
      this.shift = p / sr - sfx._sync[0]; if (Math.abs(this.shift) > 0.12) this.shift = 0;
      for (const name of Object.keys(sfx)) {
        if (name === '_sync') continue;
        const g = name.replace(/_\d+$/, ''); if (!this.groups.has(g)) this.groups.set(g, []);
        this.groups.get(g).push(name);
      }
      this.table = sfx; this.sprite = buf; this.touches().then(() => this.mouths());
      return true;
    }).catch((e) => { this.loading = null; this.warn(e); return false; });
    return this.loading;
  }

  // The recordings of what he touches. They come after everything else, and nothing waits for them.
  touches() {
    return this.taking ||= Promise.all([fetch(this.base + 'matter.json').then((r) => { if (!r.ok) throw new Error('matter.json'); return r.json(); }), this.fetchBytes('matter.mp3')]).then(async ([takes, data]) => {
      const buf = await this.decode(data, TAKE_RATE), ch = buf.getChannelData(0), sr = buf.sampleRate; this.bytes.delete('matter.mp3');
      let p = 0; for (let i = 0, m = 0, n = Math.min(ch.length, sr * 0.25); i < n; i++) { const v = Math.abs(ch[i]); if (v > m) { m = v; p = i; } }
      const shift = p / sr - takes._sync[0]; this.takes = { buf, all: takes, shift: Math.abs(shift) > 0.12 ? 0 : shift, was: new Map() }; for (const k of this.kept.keys()) if (answers(k) && !BLOWS.has(k)) this.kept.delete(k); return true;
    }).catch((e) => { this.taking = null; this.bytes.delete('matter.mp3'); this.warn(e); return false; });
  }

  // The voices of the flayed (throats.js). After what he touches, and nothing waits for them.
  mouths() {
    return this.opening ||= Promise.all([fetch(this.base + 'throats.json').then((r) => { if (!r.ok) throw new Error('throats.json'); return r.json(); }), this.fetchBytes('throats.mp3')]).then(async ([all, data]) => {
      const buf = await this.decode(data, THROAT_RATE), ch = buf.getChannelData(0), sr = buf.sampleRate; this.bytes.delete('throats.mp3');
      let p = 0; for (let i = 0, m = 0, n = Math.min(ch.length, sr * 0.25); i < n; i++) { const v = Math.abs(ch[i]); if (v > m) { m = v; p = i; } }
      const shift = p / sr - all._sync[0]; this.throats = { buf, all, shift: Math.abs(shift) > 0.12 ? 0 : shift, was: new Map() }; return true;
    }).catch((e) => { this.opening = null; this.bytes.delete('throats.mp3'); this.warn(e); return false; });
  }
  // far: it carries, one still understands it from some way off.
  // One of them, from where he is: { until, stop(fade) }, until: when it is over, on the clock of the sound. null when there is nothing to hear (yet).
  says(family, { gain = 1, rate = 1, x = 0, z = 0, take = null, far = false } = {}) {
    const T = this.throats, c = this.ctx, set = T?.all[family], d = Math.hypot(x, z), level = gain * (far ? Math.sqrt(heard(d)) : heard(d)); if (!set || !c || this.muted || level < 0.008) return null;
    try {
      let k = take ? take(set.length) : Math.floor(Math.random() * set.length); if (!take && k === T.was.get(family)) k = (k + 1) % set.length; T.was.set(family, k);
      const [at, len, loud] = set[k], s = c.createBufferSource(), g = this.placed(level * loud, x, z, d), speed = rate * (0.98 + Math.random() * 0.04); s.buffer = T.buf; s.playbackRate.value = speed; s.connect(g); s.onended = () => g.disconnect(); s.start(0, at + T.shift, len);
      const o = { until: c.currentTime + len / speed, stop: (fade = 0.12) => { if (o.until <= c.currentTime) return; o.until = c.currentTime; try { this.ramp(g.gain, 0, fade); s.stop(c.currentTime + fade + 0.05); } catch { /* over */ } } }; return o;
    } catch (e) { this.warn(e); return null; }
  }
  get clock() { return this.ctx ? this.ctx.currentTime : 0; }

  // The iron of the first screen, with its echo and the stone round it (tools/title.py). Asked for by the title, and nothing waits for it.
  irons() {
    return this.forging ||= Promise.all([fetch(this.base + 'metal.json').then((r) => { if (!r.ok) throw new Error('metal.json'); return r.json(); }), this.fetchBytes('metal.mp3')]).then(async ([all, data]) => {
      const buf = await this.decode(data, DECODE_RATE), ch = buf.getChannelData(0), sr = buf.sampleRate; this.bytes.delete('metal.mp3');
      let p = 0; for (let i = 0, m = 0, n = Math.min(ch.length, sr * 0.25); i < n; i++) { const v = Math.abs(ch[i]); if (v > m) { m = v; p = i; } }
      const shift = p / sr - all._sync[0]; this.metal = { buf, all, shift: Math.abs(shift) > 0.12 ? 0 : shift, was: {}, on: [] }; return true;
    }).catch((e) => { this.forging = null; this.bytes.delete('metal.mp3'); this.warn(e); return false; });
  }
  // 'small' or 'great'. Two at once at most: the one before them goes away. False when it is not there (yet).
  iron(kind, { gain = 1 } = {}) {
    const M = this.metal, c = this.ctx, set = M?.all[kind]; if (!set || !c || this.muted) return false;
    try {
      let k = Math.floor(Math.random() * set.length); if (k === M.was[kind]) k = (k + 1) % set.length; M.was[kind] = k; const [at, len, loud] = set[k], s = c.createBufferSource(), g = c.createGain(), o = { s, g };
      while (M.on.length > 1) { const old = M.on.shift(); this.ramp(old.g.gain, 0, 0.12); old.s.stop(c.currentTime + 0.15); }
      s.buffer = M.buf; g.gain.value = loud * gain; s.connect(g); g.connect(this.sfx); s.onended = () => { M.on = M.on.filter((q) => q !== o); g.disconnect(); }; s.start(0, at + M.shift, len); M.on.push(o); return true;
    } catch (e) { this.warn(e); return false; }
  }

  // A card burns away: a fire that crackles in a vault, then a few women who sing (tools/rise.py). Fetched at the end of the first screen, and nothing waits for it: until it is there, the voices of a level are heard instead.
  rises() { return this.rising ||= this.fetchBytes('rise.mp3').then((d) => this.decode(d, DECODE_RATE)).then((b) => { this.bytes.delete('rise.mp3'); this.risen = b; return true; }).catch((e) => { this.rising = null; this.bytes.delete('rise.mp3'); this.warn(e); return false; }); }
  rise({ gain = 1 } = {}) {
    const c = this.ctx; if (!c || this.muted) return false; if (!this.risen) { this.stuff('grace', { dur: 1.5, gain: 0.5 * gain, delay: 2 }); return false; }
    try { const s = c.createBufferSource(), g = c.createGain(); s.buffer = this.risen; g.gain.value = gain; s.connect(g); g.connect(this.sfx); s.onended = () => g.disconnect(); s.start(); return true; } catch (e) { this.warn(e); return false; }
  }

  // She comes before he wakes: a cool breeze, and something warm far under it (tools/dawn_sound.py). It goes on over the place while her light goes out. Nothing waits for it. -> { stop(fade) } or false
  dawns() { return this.dawning ||= this.fetchBytes('dawn.mp3').then((d) => this.decode(d, DECODE_RATE)).then((b) => { this.bytes.delete('dawn.mp3'); this.dawned = b; return true; }).catch((e) => { this.dawning = null; this.bytes.delete('dawn.mp3'); this.warn(e); return false; }); }
  dawn({ gain = 1, at = 0 } = {}) {
    const c = this.ctx; if (!c || this.muted) return false; this.theme?.(null, { fade: 1.6 }); this.duck(0.8, 7, 1.2); if (!this.dawned) return false;
    try { const s = c.createBufferSource(), g = c.createGain(), t = c.currentTime; s.buffer = this.dawned; g.gain.value = gain; s.connect(g); g.connect(this.sfx); s.onended = () => g.disconnect(); s.start(t, at); return { stop: (fade = 1) => { try { g.gain.setValueAtTime(gain, c.currentTime); g.gain.linearRampToValueAtTime(0, c.currentTime + fade); s.stop(c.currentTime + fade + 0.05); } catch (e) { this.warn(e); } } }; } catch (e) { this.warn(e); return false; }
  }
  // The name of whoever bars the road, in its black fire: one blow, and the chord that comes out of it (tools/herald.py). The rest of the world makes room for it. Fetched while one walks, and nothing waits for it: until it is there, a stone that falls and a fire that catches.
  heralds() { return this.heralding ||= this.fetchBytes('herald.mp3').then((d) => this.decode(d, DECODE_RATE)).then((b) => { this.bytes.delete('herald.mp3'); this.heralded = b; return true; }).catch((e) => { this.heralding = null; this.bytes.delete('herald.mp3'); this.warn(e); return false; }); }
  herald({ gain = 1 } = {}) {
    const c = this.ctx; if (!c || this.muted) return false; this.duck(0.7, 1.6); if (!this.heralded) { this.stone('thud', { dur: 0.5, gain: 0.9 * gain, rate: 0.6, delay: 0.22 }); this.play('fire_ignite', { gain: 0.9 * gain, rate: 0.6, delay: 0.2 }); return false; }
    try { const s = c.createBufferSource(), g = c.createGain(); s.buffer = this.heralded; g.gain.value = gain; s.connect(g); g.connect(this.sfx); s.onended = () => g.disconnect(); s.start(); return true; } catch (e) { this.warn(e); return false; }
  }

  // From the first tap. Resolves once the context is running, or gives up quietly.
  async unlock() {
    this.start();
    const ctx = this.ctx;
    if (!ctx) return false;
    this.load().then((ok) => { if (ok) { for (const [n, l] of [...this.running]) if (l.waiting) this.loop(n, l.waiting); if (this.wanted !== (this.tune ? this.tune.kind : null)) this.music(this.wanted, { fade: this.wantedFade }); this.muffle(this.dying); } });
    if (ctx.state !== 'running' && ctx.resume) {
      try { await Promise.race([ctx.resume(), new Promise((r) => setTimeout(r, 400))]); } catch { /* the next tap will do */ }
    }
    return ctx.state === 'running';
  }

  start() {
    if (this.ctx) return;
    const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    try {
      // The tap says "sound, please": without this the ring switch of an iPhone keeps WebAudio silent.
      if (typeof navigator !== 'undefined' && navigator.audioSession) navigator.audioSession.type = 'playback';
    } catch { /* read-only on some versions */ }
    try { this.ctx = this.given || (AC ? new AC({ latencyHint: 'interactive' }) : null); } catch { this.ctx = null; }
    if (!this.ctx) return;
    const c = this.ctx, gain = (v, to) => { const g = c.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
    try {
      this.comp = c.createDynamicsCompressor();
      this.comp.threshold.value = -10; this.comp.ratio.value = 8; this.comp.attack.value = 0.003; this.comp.release.value = 0.12; this.comp.knee.value = 8;
      // What the compressor lets through in its first milliseconds is rounded, never cut: tanh above 0.6, full scale at 0.98.
      const half = gain(0.5, null), soft = c.createWaveShaper(), n = 4097, curve = new Float32Array(n);
      for (let i = 0; i < n; i++) { const u = (i / (n - 1)) * 4 - 2, a = Math.abs(u); curve[i] = a <= 0.6 ? u : Math.sign(u) * (0.6 + 0.38 * Math.tanh((a - 0.6) / 0.38)); }
      curve[(n - 1) / 2] = 0; soft.curve = curve; this.comp.connect(half); half.connect(soft); soft.connect(c.destination); this.out = soft;
      this.master = gain(this.muted ? 0 : MASTER, this.comp);
      this.hushGain = gain(1, this.master);
      this.low = c.createBiquadFilter(); this.low.type = 'lowpass'; this.low.frequency.value = 20000; this.low.Q.value = 0.4; this.low.connect(this.hushGain);
      this.sfx = gain(share(this.level.loud), this.low); this.far = c.createBiquadFilter(); this.far.type = 'lowpass'; this.far.frequency.value = 20000; this.far.Q.value = 0.3; this.under = gain(1, this.low); this.farGain = gain(1, this.under); this.far.connect(this.farGain); this.bed = gain(1, this.far); this.inside = gain(share(this.level.loud), this.hushGain); this.around = gain(share(this.level.loud), this.bed); this.airs = gain(1, this.around); this.tunes = gain(share(this.level.music), this.bed); this.songs = gain(share(this.level.music), this.master);
      for (let i = 0; i < VOICES; i++) {
        const out = gain(0, null), pan = c.createStereoPanner ? c.createStereoPanner() : null, far = c.createBiquadFilter();
        far.type = 'lowpass'; far.frequency.value = 20000;
        far.connect(out); if (pan) { out.connect(pan); pan.connect(this.sfx); } else out.connect(this.sfx);
        this.voices.push({ far, out, pan, src: null, group: '', name: '', end: 0, at: 0, rank: 0, id: 0, level: 0 });
      }
      const s = c.createBufferSource(); s.buffer = c.createBuffer(1, 1, 22050); s.connect(this.master); s.start(0); // wakes older iOS
      this.oldPhone();
    } catch (e) { this.warn(e); this.ctx = null; }
  }

  // Before iOS 16.4 there is no audioSession: a silent media element does the same job.
  oldPhone() {
    if (typeof navigator === 'undefined' || navigator.audioSession || this.given) return;
    const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (!ios) return;
    const n = 4000, b = new Uint8Array(44 + n), v = new DataView(b.buffer), w = (o, s) => { for (let i = 0; i < s.length; i++) b[o + i] = s.charCodeAt(i); };
    w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, 'data'); v.setUint32(40, n, true); b.fill(128, 44);
    const a = document.createElement('audio'); a.setAttribute('x-webkit-airplay', 'deny'); a.preload = 'auto'; a.loop = true; a.src = URL.createObjectURL(new Blob([b], { type: 'audio/wav' }));
    const p = a.play(); if (p && p.catch) p.catch(() => {}); this.silentTag = a;
  }

  // Tabs that sleep, calls that interrupt: the next touch wakes the sound again.
  arm() {
    const wake = () => { if (document.hidden || this.muted) return; if (this.ctx && this.ctx.state !== 'running') this.ctx.resume?.()?.catch?.(() => {}); this.sing(); };
    for (const n of ['pointerup', 'touchend', 'click', 'keydown']) window.addEventListener(n, wake, { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) { this.ctx.suspend?.()?.catch?.(() => {}); this.silentTag?.pause(); this.rest(); } else { wake(); this.silentTag?.play?.()?.catch?.(() => {}); }
    });
    window.addEventListener('pageshow', wake);
  }

  // How loud he wants it, 0..1: what one hears of the world, and the music.
  levels({ loud = this.level.loud, music = this.level.music } = {}) { this.level = { loud, music }; if (!this.ctx) return; for (const g of [this.sfx, this.inside, this.around]) this.ramp(g.gain, share(loud), 0.05); for (const g of [this.tunes, this.songs]) this.ramp(g.gain, share(music), 0.05); }

  // Sound on or off (settings).
  get on() { return !this.muted; }
  set on(v) {
    this.muted = !v; if (!this.ctx) return;
    this.ramp(this.master.gain, v ? MASTER : 0, 0.05);
    if (v) { this.ctx.resume?.()?.catch?.(() => {}); this.sing(); } else { this.rest(); setTimeout(() => { if (this.muted) this.ctx.suspend?.()?.catch?.(() => {}); }, 120); }
  }

  // ---- one-shots

  // name: a sound ('death'), a family ('hit_flesh': any of its variants, never twice the same) or one of them ('hit_flesh_2').
  // x, z: metres from the centre of the screen. delay: seconds; negative skips the beginning of the sound.
  play(name, { gain = 1, rate = 1, x = 0, z = 0, delay = 0 } = {}) {
    const c = this.ctx;
    if (!c || this.muted) return null;
    if (!this.sprite) { if (/^ui_/.test(name)) this.scratch(name, gain); return null; }
    if (STEPS.has(name) && this.takes) return this.step(name, { gain, rate, x, z, delay });
    try {
      const set = this.groups.get(name); let pick = name;
      if (set) {
        if (set.length > 1) { const was = this.last.get(name); do pick = set[(Math.random() * set.length) | 0]; while (pick === was); this.last.set(name, pick); } else pick = set[0];
      }
      const cut = this.table[pick]; if (!cut || pick === '_sync') return null;
      const group = set ? name : name.replace(/_\d+$/, ''), [, wander, most, rank] = family(group), now = c.currentTime;
      let level = gain * (TRIM[group] || 1);
      const since = now - (this.stamp.get(group) ?? -1); this.stamp.set(group, now);
      if (since < 0.03) level *= 0.55; // two of the same at once: thicker, not louder

      const d = Math.hypot(x, z); level *= heard(d);
      if (level < 0.008) return null;

      const v = this.voice(group, most, rank, now), s = c.createBufferSource();
      const speed = rate * (1 + (Math.random() * 2 - 1) * wander), skip = Math.max(0, -delay) * speed, at = now + Math.max(0, delay), len = Math.max(0.02, cut[1] - skip);
      s.buffer = this.sprite; s.playbackRate.value = speed;
      const f = v.far.frequency, g = v.out.gain;
      f.cancelScheduledValues(0); f.setValueAtTime(d > 5 ? clamp(20000 * Math.exp(-(d - 5) * 0.22), 1400, 20000) : 20000, now);
      g.cancelScheduledValues(0); g.setValueAtTime(level, now);
      if (v.pan) { v.pan.pan.cancelScheduledValues(0); v.pan.pan.setValueAtTime(clamp(x / 7, -0.8, 0.8), now); }
      s.connect(v.far); s.start(at, Math.max(0, cut[0] + this.shift + skip), len);
      v.src = s; v.group = group; v.name = pick; v.at = now; v.end = at + len / speed; v.rank = rank; v.level = level; const id = ++v.id;
      s.onended = () => { if (v.id === id) { v.src = null; v.end = 0; } };
      return v;
    } catch (e) { this.warn(e); return null; }
  }

  // A free voice, or the least useful one.
  voice(group, most, rank, now) {
    let best = null, same = 0, oldest = null;
    for (const v of this.voices) {
      const busy = v.src && v.end > now;
      if (!busy) { if (!best) best = v; } else if (v.group === group) { same++; if (!oldest || v.at < oldest.at) oldest = v; }
    }
    if (same >= most) best = oldest;
    if (!best) for (const v of this.voices) if (!best || v.rank < best.rank || (v.rank === best.rank && v.at < best.at)) best = v;
    if (best.src) { try { best.src.onended = null; best.src.stop(now + 0.008); } catch { /* already over */ } best.src = null; }
    return best;
  }

  // The sprite is not here yet and a finger is already waiting: a nail on dry skin, made on the spot.
  scratch(name, gain) {
    try {
      const c = this.ctx, n = Math.floor(c.sampleRate * 0.09), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < n; i++) { const t = i / n; d[i] = (Math.random() * 2 - 1) * Math.exp(-t * 9) * (Math.random() < 0.35 ? 1 : 0.25); }
      const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      f.type = 'bandpass'; f.frequency.value = name === 'ui_confirm' ? 900 : 2600; f.Q.value = 0.8; g.gain.value = 0.3 * gain;
      s.buffer = b; s.connect(f); f.connect(g); g.connect(this.sfx); s.start();
    } catch (e) { this.warn(e); }
  }

  // A recording of it, or null when there is none (yet).
  real(kind, { dur = 0.4, gain = 1, rate = 1, delay = 0, x = 0, z = 0 } = {}) {
    const T = this.takes, c = this.ctx, a = T && c && !this.muted && answers(kind, rate), set = a && T.all[a.family]; if (!set) return null; const d = Math.hypot(x, z), level = gain * heard(d); if (level < 0.008) return null;
    try {
      const all = plays(a.family, set.map((t) => t[1]), dur, a.speed, T.was.get(a.family)), g = this.placed(level, x, z, d), from = c.currentTime + Math.max(0, delay), on = []; T.was.set(a.family, all[all.length - 1].take);
      for (const { take, at, len, out } of all) {
        const [begins, , loud] = set[take], speed = a.speed * (0.97 + Math.random() * 0.06), s = c.createBufferSource(), e = c.createGain(), t = from + at, v = e.gain; s.buffer = T.buf; s.playbackRate.value = speed;
        v.setValueAtTime(at ? 0 : loud, t); if (at) v.linearRampToValueAtTime(loud, t + out); v.setValueAtTime(loud, t + len - out); v.linearRampToValueAtTime(0, t + len); s.connect(e); e.connect(g); s.start(t, begins + T.shift, len * speed); on.push(s);
      }
      return { stop: (fade = 0.3) => { try { this.ramp(g.gain, 0, fade); for (const s of on) s.stop(c.currentTime + fade + 0.05); } catch { /* over */ } } };
    } catch (e) { this.warn(e); return null; }
  }
  // A foot. When many walk, the ones who are farther off are not all heard: his own always is.
  step(name, o) {
    const now = this.ctx.currentTime; this.feet = this.feet.filter((t) => t > now); if (this.feet.length >= CROWD && Math.hypot(o.x, o.z) > 1.5) return null;
    const s = this.real(name, o); if (s) this.feet.push(now + Math.max(0, o.delay) + 0.25); return s;
  }
  // Where it is heard from: { gain } that leads to the ear.
  placed(level, x, z, d) {
    const c = this.ctx, g = c.createGain(); g.gain.value = level; let end = g;
    if (d > 5) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = clamp(20000 * Math.exp(-(d - 5) * 0.22), 1400, 20000); g.connect(f); end = f; }
    if (Math.abs(x) > 0.5 && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = clamp(x / 7, -0.8, 0.8); end.connect(p); end = p; }
    end.connect(this.sfx); return g;
  }

  // What is made on the spot and needs no file, as long as no recording answers (matter.js). Stone on stone: 'grind' (drags for dur seconds), 'thud', 'crumbs'. A blade and its leather: 'in', 'home', 'out', 'hang'.
  // What he carries: 'cloth', 'lid', 'coins', 'coin', 'gulp', 'chew', 'tear', 'crack', 'snap', 'nail'. What lives there: 'caw', 'wings'.
  stone(kind, { dur = 0.4, gain = 1, rate = 1, delay = 0, x = 0, z = 0, made = false } = {}) { const o = { dur, gain, rate, delay, x, z }; (!made && this.real(kind, o)) || this.once(stone, 22050, kind, dur, gain, rate, delay, x, z); }
  leather(kind, { dur = 0.25, gain = 1, rate = 1 } = {}) { this.real(kind, { dur, gain, rate }) || this.once(leather, 32000, kind, dur, gain, rate); }
  // x, z: metres from the centre of the screen, for what somebody else does over there. made: never the recording, for what belongs to a blow.
  stuff(kind, { dur = 0.4, gain = 1, rate = 1, delay = 0, x = 0, z = 0, made = false } = {}) { const o = { dur, gain, rate, delay, x, z }; return (!made && this.real(kind, o)) || this.once(stuff, SAMPLES[kind] || 32000, STANDS[kind] || kind, dur, gain, rate, delay, x, z); }
  // Made beforehand, while nothing is happening: a few of each are enough, and none has to be made in the middle of a fight.
  keep(kind, dur, most = 3) { if (this.takes && answers(kind) && !BLOWS.has(kind)) return; try { const l = this.kept.get(kind) || []; if (l.length < most) { l.push(stuff(kind, dur, SAMPLES[kind] || 32000)); this.kept.set(kind, l); } } catch (e) { this.warn(e); } }
  once(make, sr, kind, dur, gain, rate, delay = 0, x = 0, z = 0) {
    const c = this.ctx, d = Math.hypot(x, z), level = gain * heard(d); if (!c || this.muted || level < 0.008) return null;
    try {
      const s = this.source(make, sr, kind, dur, rate), g = this.placed(level, x, z, d); s.connect(g); s.start(delay > 0 ? c.currentTime + delay : 0);
      return { stop: (fade = 0.3) => { try { this.ramp(g.gain, 0, fade); s.stop(c.currentTime + fade + 0.05); } catch { /* over */ } } };
    } catch (e) { this.warn(e); return null; }
  }
  source(make, sr, kind, dur, rate) { const c = this.ctx, l = this.kept.get(kind), w = l ? l[(Math.random() * l.length) | 0] : make(kind, dur, sr), b = c.createBuffer(1, w.length, sr), s = c.createBufferSource(); b.getChannelData(0).set(w); s.buffer = b; s.playbackRate.value = rate; return s; }
  // Somebody sings over there, and it goes on while he walks. { at(x, z), stop(fade), over }: at says where it is from the centre of the screen now, a few times a second.
  sings(kind, { dur = 4, gain = 1, rate = 1, x = 0, z = 0 } = {}) {
    const c = this.ctx; if (!c || this.muted) return null;
    try {
      const s = this.source(stuff, SAMPLES[kind] || 32000, kind, dur, rate), g = c.createGain(), f = c.createBiquadFilter(), p = c.createStereoPanner?.() || null, o = { over: false }; f.type = 'lowpass'; g.gain.value = 0; s.connect(g); g.connect(f); if (p) f.connect(p); (p || f).connect(this.sfx);
      o.at = (x, z, slow = 0.25) => { const d = Math.hypot(x, z); this.ramp(g.gain, gain * heard(d), slow); this.ramp(f.frequency, clamp(20000 * Math.exp(-Math.max(0, d - 5) * 0.22), 1400, 20000), slow); if (p) this.ramp(p.pan, clamp(x / 7, -0.8, 0.8), slow); };
      o.stop = (fade = 0.3) => { if (o.over) return; o.over = true; o.at = () => {}; try { this.ramp(g.gain, 0, fade); s.stop(c.currentTime + fade + 0.05); } catch { /* over */ } }; s.onended = () => { o.over = true; }; o.at(x, z, 0.4); s.start(); return o;
    } catch (e) { this.warn(e); return null; }
  }

  // ---- loops

  // after: seconds before it begins. There is never more than one air: the one before goes first, and only then the new one comes.
  loop(name, { gain = 1, fade = 0.8, rate = 1, inside = false, after = 0 } = {}) {
    const was = this.running.get(name); if (AIR.test(name) && !was) for (const n of [...this.running.keys()]) if (AIR.test(n)) { const gone = Math.min(fade, 1.6); this.stop(n, { fade: gone }); after = Math.max(after, gone + 0.6); }
    if (!this.ctx || !this.loopTable) { this.running.set(name, { waiting: { gain, fade, rate, inside, after } }); return; }
    const L = this.loopTable[name]; if (!L) return;
    if (was && was.src) { was.stopping = false; was.level = gain; this.ramp(was.g.gain, L.gain * gain, fade); this.ramp(was.src.playbackRate, rate, fade); return; }
    const slot = { waiting: { gain, fade, rate, inside, after } }, since = this.ctx.currentTime; this.running.set(name, slot);
    this.buffer(name).then((buf) => {
      if (this.running.get(name) !== slot || !buf || !this.ctx || !slot.waiting) return;
      const w = slot.waiting; slot.waiting = null;
      this.emit(slot, L, buf, w.inside ? this.inside : name.startsWith('pad_') ? this.songs : AIRS.test(name) ? this.airs : this.around, w.gain, w.fade, w.rate, Math.max(this.ctx.currentTime, since + (w.after || 0)));
    });
  }
  // One of the far sounds of a land (far_<land>): the k-th. Returns how long it is heard, or 0 when it is not there yet.
  distant(name, k, { gain = 1 } = {}) {
    const c = this.ctx, L = this.loopTable?.[name]; if (!c || !L || this.muted || c.state !== 'running') return 0; this.land = name; const e = this.buffers.get(name); if (!e?.buf) { this.buffer(name); return 0; }
    try {
      const [at, len, side] = L.takes[k % L.takes.length], s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner?.() || null; s.buffer = e.buf; g.gain.value = L.gain * gain; s.connect(g); if (p) { p.pan.value = side; g.connect(p); } (p || g).connect(this.airs); s.onended = () => { g.disconnect(); p?.disconnect(); }; s.start(0, at, len); return len;
    } catch (err) { this.warn(err); return 0; }
  }

  emit(slot, L, buf, to, level, fade, rate, at) {
    const c = this.ctx, s = c.createBufferSource(), g = c.createGain();
    s.buffer = buf; s.loop = true; s.loopStart = L.loopStart; s.loopEnd = L.loopEnd; s.playbackRate.value = rate;
    g.gain.setValueAtTime(fade > 0.02 ? 0 : L.gain * level, c.currentTime);
    if (fade > 0.02) { g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(L.gain * level, at + fade); }
    s.connect(g); g.connect(to); s.start(at, L.loopStart);
    slot.src = s; slot.g = g; slot.level = level; slot.t0 = at;
  }

  stop(name, { fade = 0.8 } = {}) {
    if (!name) { for (const n of [...this.running.keys()]) this.stop(n, { fade }); return; }
    const l = this.running.get(name);
    if (l) { this.running.delete(name); if (l.src) this.end(l, fade); return; }
    for (const v of this.voices) if (v.src && (v.name === name || v.group === name)) { this.ramp(v.out.gain, 0, Math.min(fade, 0.3)); const s = v.src; try { s.stop(this.ctx.currentTime + Math.min(fade, 0.3) + 0.02); } catch { /* over */ } }
  }

  end(l, fade, from) {
    if (!this.ctx || !l.src) return;
    const t = Math.max(this.ctx.currentTime, from || 0), f = Math.max(0.02, fade), g = l.g.gain, s = l.src;
    try {
      const v = this.valueOf(g); g.cancelScheduledValues(0); g.setValueAtTime(v, this.ctx.currentTime); g.setValueAtTime(v, t); g.linearRampToValueAtTime(0, t + f); s.stop(t + f + 0.05);
      s.onended = () => { try { l.g.disconnect(); } catch { /* gone */ } };
    } catch (e) { this.warn(e); }
    l.src = null;
  }

  // Loads and decodes what will soon be needed: prepare('music_combat').
  prepare(...names) { return this.load().then((ok) => (ok && this.ctx ? Promise.all(names.flat().map((n) => this.buffer(n))) : ok && Promise.all(names.flat().map((n) => this.fetchBytes(this.loopTable[n]?.file).catch(() => null))))); }

  // Only brought here, to be decoded when it is played.
  fetches(...names) { return this.load().then((ok) => ok && Promise.all(names.map((n) => (this.buffers.has(n) || !this.loopTable[n] ? null : this.fetchBytes(this.loopTable[n].file).catch(() => null))))); }

  // ---- music

  // Changes of music fall on the bar: the old one leaves on its last stroke, the new one enters on its first.
  music(kind, { fade = 1.6 } = {}) {
    kind = kind || null; this.wanted = kind; this.wantedFade = fade;
    if (!this.ctx || !this.loopTable) return;
    const old = this.tune;
    if (old && old.kind === kind) return;
    const swap = (buf, L) => {
      if (this.wanted !== kind || !this.ctx || (this.tune && this.tune.kind === kind)) return;
      const c = this.ctx, now = c.currentTime + 0.02, was = this.tune;
      let at = now, leave = now;
      const bar = was && was.src && BAR[was.kind];
      if (bar) { // the next downbeat of what is playing
        const k = Math.ceil((now + 0.25 - was.t0) / bar); at = was.t0 + k * bar;
        leave = Math.max(now, at - Math.min(fade, bar * 0.9));
      }
      if (was) this.end(was, bar ? at - leave : fade, leave);
      if (kind) this.ramp(this.airs.gain, 0, HUSHES); else this.ramp(this.airs.gain, 1, RETURNS, false, was ? fade : 0);
      if (!kind) { this.tune = null; return; }
      const t = { kind }; this.tune = t;
      // Bars start at once, on the skin. The drone comes from nowhere.
      this.emit(t, L, buf, this.tunes, 1, BAR[kind] ? 0.03 : Math.max(2, fade * 1.6), 1, BAR[kind] ? at : now);
    };
    if (!kind) { swap(null, null); return; }
    const L = this.loopTable['music_' + kind]; if (!L) return;
    this.buffer('music_' + kind).then((b) => { if (b) swap(b, L); });
  }

  // ---- the piece of the title

  // One long piece, that is read as it is heard and never decoded as a whole. src: an address, or a file (Blob). at: the second it begins at, and comes back to.
  // A browser says nothing before it has been touched: it begins at once where that is allowed, else with the first touch. Without src it goes away.
  // rest: seconds between its end and its beginning. pad: the loop that comes under its last seconds and holds until it is back, low: how many seconds before the end.
  theme(src, { at = 0, gain = 0.8, fade = 2, rest = 0, pad = null, low = 11 } = {}) {
    const old = this.song; if (old && src && old.src === src && old.at === at) return; this.song = null;
    if (old) { clearTimeout(old.wait); if (old.pad) this.stop(old.pad, { fade }); const out = Math.max(0.05, fade); if (old.g) this.ramp(old.g.gain, 0, out); setTimeout(() => { old.el.pause(); old.el.removeAttribute('src'); old.el.load(); if (old.url) URL.revokeObjectURL(old.url); try { old.g?.disconnect(); } catch { /* gone */ } }, out * 1000 + 60); }
    if (!src || typeof Audio !== 'function') { if (this.ctx) this.ramp(this.under.gain, 1, Math.max(0.05, fade), false, old ? fade : 0); return; }
    const el = new Audio(), url = typeof src === 'string' ? null : URL.createObjectURL(src), s = this.song = { src, at, gain, fade, el, url, g: null, on: false, asks: false, bad: false, wait: 0, pad }, from = () => { if (at > 0 && at < (el.duration || 1e9) && el.currentTime < at) el.currentTime = at; };
    el.preload = 'auto'; el.addEventListener('error', () => { if (el.getAttribute('src')) s.bad = true; }); el.addEventListener('loadedmetadata', from); el.addEventListener('ended', () => {
      el.currentTime = at < el.duration ? at : 0; if (this.song !== s || !s.on) return; if (!rest) { el.play().catch(() => {}); return; }
      s.on = false; if (s.g) this.ramp(s.g.gain, 0, 0.02); s.wait = setTimeout(() => { s.wait = 0; if (this.song === s && !document.hidden) this.sing(); }, rest * 1000);
    }); if (pad) el.addEventListener('timeupdate', () => { if (this.song === s && s.on && el.duration - el.currentTime < low && !this.running.has(pad)) this.loop(pad, { fade: low * 0.6 }); }); if (SHELL && !url) { s.wait = -1; fetch(src).then((r) => r.blob()).then((b) => { s.wait = 0; if (this.song !== s) return; el.src = s.url = URL.createObjectURL(b); this.sing(); }).catch(() => { s.bad = true; }); return; } el.src = url || src; this.sing();          // the shell of the application hands a file over in one piece, and a piece of music wants to be read from anywhere
  }
  sing() {
    const s = this.song; if (!s || s.on || s.asks || s.wait || this.muted) return; this.start(); const c = this.ctx; if (!c) return; s.asks = true;
    try { if (!s.g) { const g = c.createGain(); g.gain.value = 0; c.createMediaElementSource(s.el).connect(g); g.connect(this.songs); s.g = g; } if (c.state !== 'running') c.resume?.()?.catch?.(() => {}); } catch (e) { this.warn(e); }
    s.el.play().then(() => { s.asks = false; if (this.song !== s) return; s.on = true; if (s.pad && s.el.currentTime < 1) this.stop(s.pad, { fade: 6 }); if (s.g) this.ramp(s.g.gain, s.gain, s.fade); this.ramp(this.under.gain, 0, Math.min(1, s.fade)); }, (e) => { s.asks = false; if (e?.name === 'NotSupportedError') s.bad = true; });
  }
  // The piece goes with a film, which is at t: a little faster or slower, or put back where it must be. stuck: the film stands still, and the piece with it.
  follows(t, stuck = false) {
    const s = this.song, el = s?.el; if (!s?.on || s.asks) return; if (stuck) { if (!s.held) { s.held = true; el.pause(); } return; } if (s.held) { s.held = false; s.off = null; el.play().catch(() => {}); } if (el.seeking || el.paused) return;
    const off = el.currentTime - t, rate = pace(s.off = s.off == null ? off : s.off + (off - s.off) * 0.15, el.playbackRate), now = performance.now();
    if (rate) { if (el.playbackRate !== rate) el.playbackRate = rate; } else if (now > (s.moved || 0) + 1500) { s.moved = now; s.off = null; el.playbackRate = 1; el.currentTime = t + 0.05; }
  }
  // Nobody listens: it waits where it is.
  rest() { const s = this.song; if (!s) return; s.on = s.held = false; s.off = null; s.el.pause(); }

  // ---- what is done to everything

  // Lowers what is around for a moment. What was launched in the last instant stays in front. falls: seconds it takes to go down.
  duck(amount = 0.8, seconds = 0.5, falls = 0.03) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, k = clamp(1 - amount, 0, 1), g = this.bed.gain;
    try {
      const v = this.valueOf(g); g.cancelScheduledValues(0); g.setValueAtTime(v, t); g.linearRampToValueAtTime(k, t + falls); g.setValueAtTime(k, t + Math.max(falls, seconds)); g.linearRampToValueAtTime(1, t + Math.max(falls, seconds) + 0.45);
      for (const o of this.voices) if (o.src && t - o.at > 0.05 && o.rank < 5) this.ramp(o.out.gain, o.level * k, Math.max(0.04, falls));
    } catch (e) { this.warn(e); }
  }

  // Digital silence, then the world comes back slowly.
  hush(seconds = 1, back = 0.9) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, g = this.hushGain.gain;
    try { const v = this.valueOf(g); g.cancelScheduledValues(0); g.setValueAtTime(v, t); g.linearRampToValueAtTime(0, t + 0.004); g.setValueAtTime(0, t + seconds); g.linearRampToValueAtTime(1, t + seconds + back); } catch (e) { this.warn(e); }
  }

  // The Eye: its breath, everything else sinking under it, then exactly nothing for `after` seconds. Returns when the cut falls.
  eye(after = 1.4) {
    if (!this.ctx) return EYE_CUT;
    const v = this.play('eye_open'); if (!v) return EYE_CUT;
    const c = this.ctx, t = c.currentTime, g = this.hushGain.gain, b = this.bed.gain;
    try {
      const now = this.valueOf(b); b.cancelScheduledValues(0); b.setValueAtTime(now, t); b.linearRampToValueAtTime(0.12, t + 1.6); b.setValueAtTime(0.12, t + EYE_CUT + after); b.linearRampToValueAtTime(1, t + EYE_CUT + after + 2.5);
      g.cancelScheduledValues(0); g.setValueAtTime(1, t); g.setValueAtTime(1, t + EYE_CUT - 0.002); g.linearRampToValueAtTime(0, t + EYE_CUT + 0.002); g.setValueAtTime(0, t + EYE_CUT + after); g.linearRampToValueAtTime(1, t + EYE_CUT + after + 1.6);
    } catch (e) { this.warn(e); }
    return EYE_CUT;
  }

  // 0: the world. 1: only the heart, and what is left of the world behind a door.
  muffle(v = 0) {
    v = clamp(v, 0, 1); this.dying = v;
    if (!this.ctx) return;
    this.ramp(this.low.frequency, v < 0.01 ? 20000 : 20000 * Math.pow(420 / 20000, Math.pow(v, 0.6)), 0.25, true);
    this.ramp(this.low.Q, 0.4 + v * 0.9, 0.25);
    if (v > 0.03) {
      const g = 0.25 + v * 0.75, r = 1 + v * 0.4, h = this.running.get('heartbeat');
      if (!h || h.waiting) this.loop('heartbeat', { gain: g, rate: r, fade: 0.5, inside: true });
      else { this.ramp(h.g.gain, (this.loopTable.heartbeat?.gain ?? 1) * g, 0.3); this.ramp(h.src.playbackRate, r, 0.5); }
    } else if (this.running.has('heartbeat')) this.stop('heartbeat', { fade: 1.2 });
  }

  // 0: the country as it is. 1: it has stopped talking, and only what is close to him still makes a sound.
  shut(v = 0, over = 0.5) {
    v = clamp(v, 0, 1); if (!this.ctx || Math.abs(v - (this.shutTo || 0)) < 0.02) return; this.shutTo = v;
    this.ramp(this.far.frequency, 20000 * Math.pow(300 / 20000, Math.pow(v, 0.7)), over, true); this.ramp(this.farGain.gain, 1 - 0.55 * v, over);
  }

  // ---- plumbing

  fetchBytes(file) {
    if (!file) return Promise.reject(new Error('no file'));
    if (!this.bytes.has(file)) {
      const p = fetch(this.base + file).then((r) => { if (!r.ok) throw new Error(file + ' ' + r.status); return r.arrayBuffer(); });
      p.catch(() => this.bytes.delete(file)); this.bytes.set(file, p);
    }
    return this.bytes.get(file);
  }

  decode(data, rate) {
    const Off = typeof window !== 'undefined' && (window.OfflineAudioContext || window.webkitOfflineAudioContext);
    const run = (c, d) => new Promise((ok, no) => { const p = c.decodeAudioData(d, ok, no); if (p && p.then) p.then(ok, no); });
    if (!Off) return this.ctx ? run(this.ctx, data) : Promise.reject(new Error('no audio here'));
    let c = null; try { c = new Off(1, 1, rate); } catch { c = this.ctx || new Off(1, 1, 44100); }
    const copy = data.slice(0);
    return run(c, data).catch(() => run(this.ctx || new Off(1, 1, 44100), copy));
  }

  // A decoded loop. The oldest unused ones are forgotten when they weigh too much.
  buffer(name) {
    const have = this.buffers.get(name);
    if (have) { have.used = ++this.uses; return have.p; }
    const L = this.loopTable && this.loopTable[name]; if (!L) return Promise.resolve(null);
    const e = { used: ++this.uses, dur: 0 };
    e.p = this.fetchBytes(L.file).then((d) => { this.bytes.delete(L.file); return this.decode(d, L.rate || LOOP_RATE); }).then((b) => { e.buf = b; e.dur = (b.length * b.numberOfChannels) / (2 * LOOP_RATE); this.forget(name); return b; }).catch((err) => { this.buffers.delete(name); this.warn(err); return null; });
    this.buffers.set(name, e);
    return e.p;
  }

  forget(keep) {
    let total = 0; for (const e of this.buffers.values()) total += e.dur;
    const busy = (n) => n === keep || n === this.land || this.running.has(n) || (this.tune && 'music_' + this.tune.kind === n) || (this.wanted && 'music_' + this.wanted === n);
    for (const [n, e] of [...this.buffers].sort((a, b) => AIRS.test(b[0]) - AIRS.test(a[0]) || a[1].used - b[1].used)) { if (total <= KEEP) break; if (!e.dur || busy(n)) continue; this.buffers.delete(n); total -= e.dur; }
  }

  // The value a parameter has now, even in the middle of a ramp (Firefox reports the last value set).
  valueOf(p) { return p.value; }

  // wait: seconds it stays as it is before that.
  ramp(p, to, dur, log, wait = 0) {
    const t = this.ctx.currentTime + wait;
    try { const v = p.value; p.cancelScheduledValues(0); if (wait) p.setValueAtTime(v, this.ctx.currentTime); p.setValueAtTime(log ? Math.max(1, v) : v, t); if (log) p.exponentialRampToValueAtTime(Math.max(1, to), t + Math.max(0.01, dur)); else p.linearRampToValueAtTime(to, t + Math.max(0.01, dur)); } catch (e) { this.warn(e); }
  }

  warn(e) { if (!this.said) { this.said = true; console.warn('[audio]', e && e.message ? e.message : e); } }
}
