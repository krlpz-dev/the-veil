// What he has in his hands and on his back, and what others go on doing in the distance, made on the spot.
//   cloth   wool drawn over wool, in a few strokes            lid     a hinge that has not turned for years, then the boards
//   coins   a few of them falling into a palm                 coin    one more, on those that are already in the purse
//   links   a chain that is pulled, or that falls
//   gulp    somebody drinks
//   chew    dry leaves between the teeth                       tear    a strip of linen
//   knock   iron that goes into a trunk                        spade   iron that goes into the ground
//   earth   what was on the spade, thrown aside                mow     a long blade through dry grass
//   caw     a crow, once or twice                              wings   it leaves
//   crack   a haft opens along the grain and still holds        snap    it does not hold any more
//   split   the ground gives a little, from below              breach  it gives way
//   nail    one stroke of a nail on dry skin
//   strike  steel along a flint, and the few sparks that jump off
//   claws   fingers that go down the other side of a door
//   chalk   one stroke of chalk on stone: the tap when it touches it, then its grain
//   gale    what goes through a village and does not stop       bell    a church bell, struck once by nobody
//   surf    the sea, at the foot of the rock
//   halo    light that swells, takes everything and goes
//   grace   a few voices on one bright chord and three small bells that climb through it, under a vault: he has reached a level
//   tin     a few pots that touch, on somebody's back           plate   old iron that shifts on whoever walks in it
//   hum     a woman who puts a child to sleep: four bars of three, with her mouth shut
//   thread  a waxed thread that is pulled through something that holds it
//   growl   a dog who shows his teeth                          bark    once, or twice        whine   he asks for something, with his mouth shut
//   shake   his ears against his head                           sigh    he has lain down by the fire
//   whistle somebody calls a dog back, from very far away
//   horn    a hunting horn, and the hedges that give it back
//   howl    a wolf, a long way off, and the wood that gives it back        snarl   the same one, much nearer
//   grunt   a boar who eats, once to three times            squeal  he has been hurt, or he comes             snort   the air he throws out before he does
//   drops   water that falls far down, between stones           water   somebody comes out of it with his clothes on         rope    wet hemp under a weight
//   drag    a statue that is pushed on its block, stone on stone, and the weight that settles
//   beam    in a house that has been burning since the day before, one more of them gives way
//   pinch   two small iron jaws that meet, in the sand      tooth   a tooth that falls on others, in a leather bag
//   strain  the planks of a boat that somebody lifts            hull    it comes down on the sand again, with the air that was under it
//   sand    a step in damp sand: the heel, then all of the foot      wade    a step where there is a finger of water on it
//   slap    the sole of a shoe, sewn into a palm, that comes down on stone and drags a little
//   patter  a few rats who run on stone, all of their nails                      squeak  one of them says something to the others
//   cough   an old man, behind a curtain                       breath  something breathes in through a cloth. Slower: it breathes out
//   counts  under the ground, further on, somebody says one number after the other: one hears that he counts, never how far he has got
//   murmur  a man who talks to himself: one hears that he says something, never what
//   mass    one who reads aloud on a single note, and those who answer him, under a vault          scold   a stick on the flagstones, twice, and somebody who wants silence
//   flap    a strip of linen that the wind shakes, and lets go
const TAU = 2 * Math.PI;
const IRON = [[392, 0.8, 0.05], [731, 1, 0.04], [1180, 0.8, 0.028], [2040, 0.5, 0.016], [3350, 0.25, 0.009]];
const STEEL = [[1980, 0.5, 0.045], [3270, 0.9, 0.032], [4840, 0.7, 0.02], [6900, 0.4, 0.011]], POT = [[1, 1, 0.13], [2.32, 0.62, 0.09], [4.25, 0.4, 0.05], [6.6, 0.2, 0.025]],
  BOARD = [[104, 1, 0.035], [212, 0.8, 0.026], [388, 0.55, 0.018], [760, 0.3, 0.011]], HINGE = [[430, 0.5, 0.02], [905, 0.8, 0.016], [1510, 0.7, 0.012], [2480, 0.45, 0.008]], COIN = [[1, 1, 0.09], [1.52, 0.7, 0.065], [2.31, 0.5, 0.045], [3.07, 0.28, 0.03]], THROAT = [[290, 1, 0.022], [640, 0.5, 0.014], [1180, 0.2, 0.01]],
  TRUNK = [[92, 1, 0.05], [187, 0.8, 0.032], [351, 0.5, 0.018], [720, 0.25, 0.009]], DEEP = [[58, 0.7, 0.15], [97, 0.9, 0.10], [149, 1, 0.07], [226, 0.8, 0.045], [338, 0.5, 0.03]], SLATE = [[310, 0.9, 0.016], [640, 1, 0.011], [1130, 0.8, 0.007], [2050, 0.5, 0.005]], CLOD = [[74, 1, 0.03], [150, 0.7, 0.02], [310, 0.3, 0.01]], BELL = [[0.5, 0.75, 1.5], [1, 1, 0.95], [1.19, 0.62, 0.72], [1.51, 0.3, 0.55], [2, 0.72, 0.5], [2.53, 0.3, 0.3], [2.66, 0.34, 0.27], [3.02, 0.4, 0.22], [4.16, 0.28, 0.13], [5.43, 0.2, 0.08], [6.8, 0.14, 0.05]], STICK = [[330, 0.8, 0.013], [710, 1, 0.009], [1480, 0.75, 0.006], [2900, 0.5, 0.0035]];

const NAIL = [[1750, 0.7, 0.0035], [3180, 1, 0.0026], [5350, 0.6, 0.0018]];
const SOLE = [[118, 1, 0.026], [236, 0.75, 0.017], [512, 0.62, 0.010], [1130, 0.4, 0.005]];
const MOUTHS = [[[560, 1, 0.0042], [1010, 0.62, 0.0032], [2380, 0.16, 0.002]], [[330, 1, 0.006], [880, 0.5, 0.0036], [2240, 0.08, 0.002]], [[290, 1, 0.007], [2050, 0.3, 0.0024], [2700, 0.16, 0.002]], [[450, 1, 0.005], [1720, 0.42, 0.0026], [2480, 0.18, 0.002]], [[660, 1, 0.004], [1120, 0.7, 0.003], [2500, 0.14, 0.002]]];      // what a mouth makes of a man's voice

function ring(x, sr, out, modes, gain = 1, at = 0) {
  for (const [f, a, len] of modes) {
    const r = Math.exp(-1 / (len * sr)), w = (2 * Math.PI * f) / sr, b1 = 2 * r * Math.cos(w), b2 = -r * r, g = a * gain * Math.sin(w), last = Math.min(out.length, at + x.length + Math.round(len * 7 * sr)); let y1 = 0, y2 = 0;
    for (let i = at; i < last; i++) { const y = (x[i - at] || 0) + b1 * y1 + b2 * y2; y2 = y1; y1 = y; out[i] += y * g; }
  }
}
// Noise between two notes. level(k), k 0..1 along the stroke; the threads catch, so it is never even.
function rub(d, at, n, sr, lo, hi, grain, level, rnd) {
  let a = 0, b = 0, g = 1; const ka = 1 - Math.exp((-2 * Math.PI * hi) / sr), kb = 1 - Math.exp((-2 * Math.PI * lo) / sr);
  for (let i = 0; i < n && at + i < d.length; i++) { if (i % grain === 0) g = 0.35 + rnd() * 0.9; a += ((rnd() * 2 - 1) * g - a) * ka; b += (a - b) * kb; d[at + i] += (a - b) * level(i / n); }
}
// A throat: pulses that are never quite on time, breath in each of them, and what the mouth makes of it. pitch(k), open(k), k 0..1.
function croak(d, at, n, sr, pitch, open, mouth, rough, rnd) {
  const x = new Float32Array(n); let ph = 0, jit = 1, br = 0;
  for (let i = 0; i < n; i++) {
    const k = i / n; ph += (pitch(k) * jit) / sr; if (ph >= 1) { ph -= 1; jit = 1 + (rnd() - 0.5) * 0.16 * rough; }
    br += (rnd() * 2 - 1 - br) * 0.6; const p = Math.exp(-ph * 13) - 0.077; x[i] = (p + br * rough * (0.12 + Math.exp(-ph * 4))) * open(k);
  }
  ring(x, sr, d, mouth, 1, at);
}
// One drop: the air it takes down with it rings, higher and higher.
function drop(d, at, sr, f, gain, len) { let ph = 0; for (let i = 0, n = Math.round(len * 6 * sr); i < n && at + i < d.length; i++) { const t = i / sr; ph += (f * (1 + t * 5)) / sr; d[at + i] += Math.sin(6.2832 * ph) * Math.exp(-t / len) * Math.min(1, i / 14) * gain; } }
const hump = (p) => (k) => Math.sin(Math.PI * k) ** p, tick = (n, rnd) => Float32Array.from({ length: n }, (_, i) => (rnd() * 2 - 1) * (1 - i / n));

// A high vault of stone over all of it: four ways round the walls, and what they become. wet: how much of it one hears, keep: how long it stays.
function vault(d, sr, wet, keep) {
  const x = Float32Array.from(d), n = d.length, w = new Float32Array(n);
  for (const s of [0.0497, 0.0571, 0.0673, 0.0743]) { const m = Math.round(s * 1.28 * sr), b = new Float32Array(m), g = keep - s * 0.6; let low = 0; for (let i = 0, j = 0; i < n; i++, j = j + 1 === m ? 0 : j + 1) { const y = b[j]; low += (y - low) * 0.45; b[j] = x[i] + low * g; w[i] += y * wet; } }
  for (const s of [0.0113, 0.0037]) { const m = Math.round(s * sr), b = new Float32Array(m); for (let i = 0, j = 0; i < n; i++, j = j + 1 === m ? 0 : j + 1) { const y = b[j] - 0.6 * w[i]; b[j] = w[i] + 0.6 * y; w[i] = y; } }
  for (let i = 0; i < n; i++) d[i] = x[i] * 0.4 + w[i];
}

const MAKE = {
  // A few voices on one open chord, the high ones later than the low ones, each of them a little beside itself, and air through all of them.
  halo(d, dur, sr, rnd) {
    const n = Math.min(d.length, Math.round(dur * sr)), TOP = 0.64, swell = (k, late) => (k < TOP ? (k / TOP) ** late : (1 - (k - TOP) / (1 - TOP)) ** 1.7);
    for (const [m, a] of [[1, 0.9], [1.5, 0.62], [2, 0.72], [3, 0.42], [4, 0.36], [4.5, 0.2], [6, 0.17], [8, 0.09], [9, 0.06]]) for (const side of [-1, 1]) {
      const w = (2 * Math.PI * 146.8 * m * (1 + side * (0.0011 + rnd() * 0.0022))) / sr, c = 2 * Math.cos(w), late = 1.1 + m * 0.28, slow = (2 * Math.PI * (0.5 + rnd() * 1.3)) / sr, at = rnd() * 6.28; let y1 = Math.sin(at - w), y2 = Math.sin(at - 2 * w), g = 0;
      for (let i = 0; i < n; i++) { const y = c * y1 - y2; y2 = y1; y1 = y; if (!(i & 31)) g = a * 0.5 * swell(i / n, late) * (1 + 0.22 * Math.sin(slow * i + at)); d[i] += y * g; }
    }
    rub(d, 0, n, sr, 2600, 8200, 210, (k) => 0.42 * swell(k, 2.4), rnd);
  },
  // Voices that open on an "ah", each of them a little beside the others; the bells come one after the other, and the stone gives all of it back.
  grace(d, dur, sr, rnd) {
    const n = Math.min(d.length, Math.round(dur * sr)), D = 293.66, MOUTH = [[760, 1, 170], [1180, 0.55, 210], [2850, 0.2, 420]], sung = (f) => MOUTH.reduce((s, [m, a, w]) => s + a * Math.exp(-(((f - m) / w) ** 2) / 2), 0.10), x = new Float32Array(n);
    for (const [m, a, late] of [[0.5, 0.26, 0], [1, 1, 0], [1.4983, 0.8, 0.02], [2, 0.75, 0.05], [2.5198, 0.42, 0.08], [2.9966, 0.36, 0.11]]) for (let v = 0; v < 3; v++) {
      const f0 = D * m * (1 + (v - 1) * 0.0034 + (rnd() - 0.5) * 0.0016), from = Math.round(late * sr), wob = 2 * Math.PI * (4.7 + rnd() * 0.9), p0 = rnd() * 6.28, H = []; for (let h = 1; h <= 10 && f0 * h < 5200; h++) H.push((a * sung(f0 * h) * (h % 3 ? 1 : -1)) / h ** 0.55);
      let ph = p0, step = 0, g = 0; for (let i = from; i < n; i++) {
        if (!((i - from) & 15)) { const t = (i - from) / sr, k = (i - from) / (n - from); g = Math.min(1, t / 0.07) ** 1.5 * (1 - k) ** 1.7 * 0.11; step = (2 * Math.PI * f0 * (1 + 0.0032 * Math.min(1, t * 3) * Math.sin(wob * t + p0))) / sr; }
        ph += step; const c = 2 * Math.cos(ph); let y = 0, was = 0, is = Math.sin(ph); for (const q of H) { y += q * is; const next = c * is - was; was = is; is = next; } x[i] += y * g;      // each harmonic from the two before it
      }
    }
    [[4, 0], [5.9932, 0.075], [8, 0.15]].forEach(([m, at], i) => ring(tick(26, rnd), sr, x, [[D * m, 1, 0.42], [D * m * 2.003, 0.34, 0.2], [D * m * 2.76, 0.16, 0.1]], 0.085 - i * 0.012, Math.round(at * sr)));
    rub(x, 0, n, sr, 3800, 9000, 180, (k) => 0.16 * Math.min(1, k * 14) * (1 - k) ** 3, rnd); d.set(x);
    for (const [s, g] of [[0.0437, 0.74], [0.0531, 0.72], [0.0617, 0.7], [0.0713, 0.68]]) { const m = Math.round(s * sr), b = new Float32Array(m); let low = 0; for (let i = 0, j = 0; i < d.length; i++, j = j + 1 === m ? 0 : j + 1) { const y = b[j]; low += (y - low) * 0.6; b[j] = (x[i] || 0) + low * g; d[i] += y * 0.17; } }
    const out = Math.round(0.4 * sr); for (let i = 0; i < out; i++) d[d.length - 1 - i] *= i / out;
  },
  // It comes from behind, very low; it is there; then it is further and further. What it sings changes with what it meets.
  gale(d, dur, sr, rnd) {
    const n = Math.min(d.length, Math.round(dur * sr)), HIT = 0.11; let l1 = 0, b1 = 0, l2 = 0, b2 = 0, a = 0, r = 0, w = 0, w1 = rnd(), g = 0;
    for (let i = 0; i < n; i++) {
      const k = i / n, x = rnd() * 2 - 1, away = Math.max(0, (k - HIT) / (1 - HIT)), level = k < HIT ? (k / HIT) ** 3 : (1 - away) ** 2.1; if (i % 1900 === 0) { w = w1; w1 = rnd(); } g += (w + (w1 - w) * ((i % 1900) / 1900) - g) * 0.002;
      const f1 = 2 * Math.sin((Math.PI * (k < HIT ? 70 + 330 * (k / HIT) ** 2 : 400 - 290 * away ** 0.6 + 70 * g)) / sr), h1 = x - l1 - 0.34 * b1; b1 += f1 * h1; l1 += f1 * b1;                      // the body of it
      const f2 = 2 * Math.sin((Math.PI * (620 + 900 * level * (0.6 + 0.8 * g))) / sr), h2 = x - l2 - 0.12 * b2; b2 += f2 * h2; l2 += f2 * b2;                                          // what whistles in the holes
      r += (x - r) * 0.004; a += (x - a) * 0.5; d[i] += (b1 * 1.1 + b2 * 0.16 * (0.4 + g) + r * 9 * Math.exp(-(((k - HIT) / 0.12) ** 2)) + a * 0.32 * Math.exp(-(((k - HIT) / 0.035) ** 2))) * level * (0.65 + 0.7 * g);
    }
  },
  // A sea that hits the foot of the rock, climbs it, and falls back in drops.
  surf(d, dur, sr, rnd) {
    const n = Math.min(d.length, Math.round(dur * sr)), HIT = 0.13, goes = (up, down) => (k) => (k < HIT ? (k / HIT) ** up : Math.exp((HIT - k) * down)) * Math.min(1, (1 - k) * 8);
    rub(d, 0, n, sr, 90, 480, 900, (k) => 1.9 * goes(2.4, 5)(k), rnd); rub(d, 0, n, sr, 600, 5200, 260, (k) => 0.8 * goes(3.2, 3.2)(k), rnd);
    for (let i = 0; i < 30; i++) { const k = HIT + 0.06 + 0.72 * rnd() ** 1.4; drop(d, Math.round(k * n), sr, 900 + rnd() * 1900, 0.09 * (1 - k), 0.01 + rnd() * 0.012); }
  },
  bell(d, dur, sr, rnd) {
    const f = 392 * (0.97 + rnd() * 0.06), hit = Math.round(0.01 * sr); ring(tick(30, rnd), sr, d, BELL.map(([m, a, l]) => [m * f, a, l]), 1, hit); ring(tick(30, rnd), sr, d, BELL.map(([m, a, l]) => [m * f * 1.0045, a * 0.55, l * 0.8]), 1, hit);  // two of each, that beat against one another
    const again = Math.round((0.95 + rnd() * 0.2) * sr); ring(tick(24, rnd), sr, d, BELL.map(([m, a, l]) => [m * f * 0.996, a, l * 0.14]), 0.75, again); ring(tick(90, rnd), sr, d, CLOD, 1.6, again + Math.round(0.02 * sr));                                                       // it is on the ground
  },
  knock(d, dur, sr, rnd) {
    const f = 0.92 + rnd() * 0.16; ring(tick(70, rnd), sr, d, TRUNK.map(([m, a, l]) => [m * f, a, l]), 2.6, 40);
    for (let k = 0; k < 7; k++) ring(tick(9, rnd), sr, d, [[1300 + rnd() * 1900, 1, 0.005]], 0.5 + rnd() * 0.5, 40 + Math.round(rnd() ** 1.6 * 0.09 * sr));      // the bark
    rub(d, 40, Math.round(0.05 * sr), sr, 500, 2600, 12, (u) => 0.9 * (1 - u) ** 2, rnd);
  },
  spade(d, dur, sr, rnd) {
    rub(d, 20, Math.round(0.15 * sr), sr, 420, 3600, 34, (u) => 1.5 * u ** 0.25 * (1 - u) ** 1.2, rnd); ring(tick(80, rnd), sr, d, CLOD, 1.5, Math.round(0.03 * sr));
    for (let k = 0; k < 5; k++) ring(tick(7, rnd), sr, d, [[1900 + rnd() * 2200, 1, 0.007]], 0.35 + rnd() * 0.5, Math.round((0.01 + rnd() * 0.12) * sr));             // the stones it meets
  },
  earth(d, dur, sr, rnd) {
    for (let k = 0; k < 26; k++) { const at = Math.round(rnd() ** 1.7 * dur * sr), f = 0.8 + rnd() * 1.6; ring(tick(30, rnd), sr, d, CLOD.map(([m, a, l]) => [m * f, a, l]), (0.25 + rnd() * 0.75) * (1 - (0.6 * at) / (dur * sr)), at); }
    rub(d, 0, Math.round(dur * 0.8 * sr), sr, 700, 3000, 60, (u) => 0.5 * (1 - u) ** 1.6, rnd);
  },
  // The fibres go one after the other, never evenly.
  crack(d, dur, sr, rnd) {
    for (let t = 0.003; t < dur; t += 0.004 + rnd() ** 2.2 * 0.05) { const f = 0.8 + rnd() * 0.55; ring(tick(10, rnd), sr, d, STICK.map(([m, a, l]) => [m * f, a, l * 0.7]), (0.35 + rnd() ** 2) * (1 - (0.55 * t) / dur), Math.round(t * sr)); }
  },
  // Two or three of them, then all the others at once, and what jumps off falls back on the ground.
  snap(d, dur, sr, rnd) {
    const at = Math.round((0.022 + rnd() * 0.012) * sr), f = 0.9 + rnd() * 0.2; for (let k = 0; k < 3; k++) ring(tick(9, rnd), sr, d, STICK.map(([m, a, l]) => [m * 1.2, a, l * 0.6]), 0.4 + rnd() * 0.4, Math.round(rnd() * at));
    ring(tick(46, rnd), sr, d, STICK.map(([m, a, l]) => [m * f, a, l * 1.5]), 3.4, at); ring(tick(90, rnd), sr, d, TRUNK, 1.1, at); rub(d, at, Math.round(0.03 * sr), sr, 1100, 7000, 5, (u) => 2.6 * (1 - u) ** 3, rnd);
    for (let k = 0; k < 7; k++) ring(tick(8, rnd), sr, d, [[1500 + rnd() * 2200, 1, 0.004]], 0.25 + rnd() * 0.35, at + Math.round((0.05 + rnd() * dur) * sr));
  },
  // Something heavy moves under it, a line runs through it, and what was on both sides of the line falls in.
  split(d, dur, sr, rnd) {
    ring(tick(170, rnd), sr, d, DEEP, 0.55, 0);
    for (let k = 0; k < 9 + dur * 16; k++) { const u = rnd() ** 1.3, f = 0.7 + rnd() * 1.1; ring(tick(16, rnd), sr, d, SLATE.map(([m, a, l]) => [m * f, a, l]), (0.7 + rnd() * 1.2) * (1 - 0.6 * u), Math.round((0.01 + u * dur * 0.55) * sr)); }
    for (let k = 0; k < 12; k++) { const u = 0.25 + 0.75 * rnd(), f = 0.9 + rnd() * 1.8; ring(tick(24, rnd), sr, d, CLOD.map(([m, a, l]) => [m * f, a, l]), 0.3 + rnd() * 0.45, Math.round(u * dur * sr)); }
    rub(d, 0, Math.round(dur * 0.9 * sr), sr, 300, 1900, 70, (u) => 0.9 * (1 - u) ** 1.4, rnd);
  },
  breach(d, dur, sr, rnd) {
    ring(tick(420, rnd), sr, d, DEEP.map(([m, a, l]) => [m * 0.85, a, l * 1.7]), 0.9, 0); ring(tick(220, rnd), sr, d, DEEP, 0.6, Math.round(0.11 * sr));
    for (let k = 0; k < 46; k++) { const u = rnd() ** 1.9, f = 0.45 + rnd() * 1.1; ring(tick(20, rnd), sr, d, SLATE.map(([m, a, l]) => [m * f, a, l * 1.3]), (0.7 + rnd() * 1.4) * (1 - 0.75 * u), Math.round(u * dur * 0.6 * sr)); }
    for (let k = 0; k < 40; k++) { const u = 0.08 + 0.92 * rnd(), f = 0.6 + rnd() * 1.7; ring(tick(30, rnd), sr, d, CLOD.map(([m, a, l]) => [m * f, a, l]), (0.35 + rnd() * 0.8) * (1 - 0.7 * u), Math.round(u * dur * sr)); }
    rub(d, 0, Math.round(dur * 0.8 * sr), sr, 160, 1100, 120, (u) => 2.4 * (1 - u) ** 1.7, rnd); rub(d, 0, Math.round(dur * 0.3 * sr), sr, 800, 4600, 30, (u) => 1.5 * (1 - u) ** 2.2, rnd);
  },
  caw(d, dur, sr, rnd) {
    const n = dur > 0.5 ? 2 : 1, f = 0.9 + rnd() * 0.2, hz = (330 + rnd() * 70) * f, one = Math.min(0.34, dur / n * 0.72);
    for (let k = 0; k < n; k++) croak(d, Math.round(k * (dur / n) * (0.94 + rnd() * 0.12) * sr), Math.round(one * (k ? 0.86 : 1) * sr), sr, (u) => hz * (0.86 + 0.2 * Math.sin(Math.PI * Math.min(1, u * 1.35)) - 0.1 * u), (u) => Math.min(1, u * 14) * (1 - u) ** 0.55 * (k ? 0.8 : 1),
      [[1250 * f, 1, 0.0013], [1880 * f, 1, 0.0011], [3050 * f, 0.7, 0.0008], [4700 * f, 0.35, 0.0006]], 0.7, rnd);
    for (let i = 0, was = 0; i < d.length; i++) { const v = d[i]; d[i] = v - 0.86 * was; was = v; }                                                                       // no chest at all
  },
  wings(d, dur, sr, rnd) {
    let t = 0; const beat = 1 / (8.5 + rnd() * 1.5); for (let k = 0; t < dur; k++) {
      const fade = (1 - t / dur) ** 0.8, w = beat * (0.62 + rnd() * 0.1);
      rub(d, Math.round(t * sr), Math.round(w * sr), sr, 170, 900, 40, (u) => fade * (1.25 * hump(1.6)(u ** 0.7)), rnd); rub(d, Math.round((t + w * 0.42) * sr), Math.round(0.014 * sr), sr, 500, 2600, 8, (u) => fade * 0.9 * (1 - u), rnd);
      t += beat * (0.95 + rnd() * 0.12) * (1 - 0.03 * Math.max(0, 3 - k));
    }
    let y = 0; const a = 1 - Math.exp((-2 * Math.PI * 1500) / sr); for (let i = 0; i < d.length; i++) d[i] = y += (d[i] - y) * a;
  },
  mow(d, dur, sr, rnd) { rub(d, 0, Math.round(dur * sr), sr, 1300, 6200, 22, (u) => hump(1.7)(u ** 0.8), rnd); rub(d, 0, Math.round(dur * sr), sr, 240, 900, 90, (u) => 0.6 * hump(2)(u), rnd); },
  flap(d, dur, sr, rnd) {
    let t = 0.004, beat = 0.046 + rnd() * 0.03;
    while (t < dur * 0.82) {
      const g = (1 - t / dur) ** 1.2 * (0.5 + rnd() * 0.6); rub(d, Math.round(t * sr), Math.round(beat * 0.9 * sr), sr, 260, 1700, 26, (u) => g * hump(1.4)(u), rnd); rub(d, Math.round((t + beat * 0.4) * sr), Math.round(0.007 * sr), sr, 900, 4200, 5, (u) => g * 1.3 * (1 - u), rnd);
      t += beat * (0.8 + rnd() * 0.5); beat *= 1.04 + rnd() * 0.08;
    }
  },
  cloth(d, dur, sr, rnd) { let t = 0; const n = 2 + (rnd() < 0.5 ? 1 : 0); for (let k = 0; k < n; k++) { const len = (dur / n) * (0.75 + rnd() * 0.5); rub(d, Math.round(t * sr), Math.round(len * sr), sr, 420 + rnd() * 260, 1900 + rnd() * 1500, 130, (u) => hump(0.8)(u) * (1 - k * 0.22), rnd); t += len * (0.7 + rnd() * 0.25); } },
  lid(d, dur, sr, rnd) {
    const go = dur * 0.72; let t = 0.02, rate = 26 + rnd() * 10;                               // it catches and lets go, quicker and quicker
    while (t < go) { const k = t / go; ring(tick(24, rnd), sr, d, HINGE.map(([f, a, l]) => [f * (0.9 + k * 0.25), a, l]), (0.9 + rnd() * 1.1) * Math.sin(Math.PI * Math.min(1, k * 1.1 + 0.05)) ** 0.7, Math.round(t * sr)); rate += (rnd() - 0.42) * 9; t += (0.7 + rnd() * 0.6) / Math.max(16, rate); }
    ring(tick(90, rnd), sr, d, BOARD, 2.6, Math.round((dur * 0.8 + 0.03) * sr)); ring(tick(60, rnd), sr, d, BOARD, 1.1, Math.round((dur * 0.8 + 0.13) * sr));
  },
  plate(d, dur, sr, rnd) { const n = 2 + (rnd() < 0.4 ? 1 : 0), k = 0.86 + rnd() * 0.3; let t = 0.004; for (let i = 0; i < n; i++) { ring(tick(26, rnd), sr, d, IRON.map(([f, a, l]) => [f * k * (0.97 + rnd() * 0.06), a, l]), (i ? 0.5 : 0.9) * (0.7 + rnd() * 0.3), Math.round(t * sr)); t += 0.035 + rnd() * 0.05; } rub(d, 0, Math.round(0.09 * sr), sr, 700, 2600, 30, (k) => 0.3 * (1 - k), rnd); },
  tin(d, dur, sr, rnd) { const n = 2 + Math.floor(rnd() * 3); let t = 0.01; for (let k = 0; k < n; k++) { const f = (rnd() < 0.5 ? 520 : 830) * (0.9 + rnd() * 0.25); ring(tick(26, rnd), sr, d, POT.map(([m, a, l]) => [f * m, a, l * (0.7 + rnd() * 0.6)]), (0.35 + rnd() * 0.5) * (1 - 0.6 * (t / dur)), Math.round(t * sr)); t += dur * (0.1 + rnd() * 0.22); } },
  links(d, dur, sr, rnd) { const n = 7 + Math.floor(rnd() * 5); for (let k = 0; k < n; k++) { const f = 0.85 + rnd() * 0.4; ring(tick(14, rnd), sr, d, STEEL.map(([m, a, l]) => [m * f * 0.62, a, l * (0.35 + rnd() * 0.4)]), (0.35 + rnd() * 0.6) * (1 - 0.5 * (k / n)), Math.round(dur * 0.8 * (k / n) ** 0.85 * (0.85 + rnd() * 0.3) * sr)); } },
  coins(d, dur, sr, rnd) { const n = 3 + Math.floor(rnd() * 4); for (let k = 0; k < n; k++) { const f = 2700 + rnd() * 1900; ring(tick(10, rnd), sr, d, COIN.map(([m, a, l]) => [f * m, a, l * (0.7 + rnd() * 0.6)]), 0.4 + rnd() * 0.6, Math.round(dur * (k / n) ** 0.8 * (0.85 + rnd() * 0.3) * sr)); } },
  coin(d, dur, sr, rnd) { const f = 3000 + rnd() * 1500; ring(tick(9, rnd), sr, d, COIN.map(([m, a, l]) => [f * m, a, l * 0.62]), 1); ring(tick(7, rnd), sr, d, COIN.map(([m, a, l]) => [f * 1.09 * m, a, l * 0.4]), 0.42, Math.round((0.03 + rnd() * 0.022) * sr)); ring(tick(70, rnd), sr, d, [[172, 1, 0.012], [390, 0.6, 0.008]], 0.7); },
  gulp(d, dur, sr, rnd) { const n = Math.max(2, Math.round(dur / 0.42)); for (let k = 0; k < n; k++) { const at = Math.round((k / n) * dur * sr), len = Math.round(0.075 * sr); for (let i = 0; i < len; i++) { const u = i / len; d[at + i] += Math.sin(2 * Math.PI * (170 * (i / sr) + 1500 * (i / sr) ** 2)) * Math.sin(Math.PI * u) ** 1.5 * 0.9; } ring(tick(60, rnd), sr, d, THROAT, 0.8, at + Math.round(0.05 * sr)); rub(d, at + len, Math.round(0.12 * sr), sr, 300, 1400, 90, (u) => 0.35 * (1 - u), rnd); } },
  chew(d, dur, sr, rnd) { for (let t = 0; t < dur; t += 0.24 + rnd() * 0.06) for (let k = 0; k < 13; k++) { const at = Math.round((t + (rnd() ** 1.4) * 0.12) * sr); rub(d, at, Math.round((0.003 + rnd() * 0.01) * sr), sr, 1500, 5200, 9, (u) => (1 - u) * (0.3 + rnd() * 0.9), rnd); } },
  strike(d, dur, sr, rnd) {
    const at = Math.round((0.004 + rnd() * 0.004) * sr), long = Math.round((0.026 + rnd() * 0.012) * sr), f = 0.93 + rnd() * 0.14; rub(d, at, long, sr, 2300, 7600, 4, (k) => 2.1 * (0.35 + 0.65 * k) * (1 - k * k), rnd); ring(tick(12, rnd), sr, d, SLATE, 1.5, at); ring(tick(16, rnd), sr, d, STEEL.map(([m, a, l]) => [m * f, a, l * (0.8 + rnd() * 0.4)]), 1.5, at + long);
    for (let k = 0; k < 6; k++) ring(tick(6, rnd), sr, d, [[3100 + rnd() * 2600, 1, 0.003]], 0.16 + rnd() * 0.3, at + long + Math.round((0.012 + rnd() * dur * 0.5) * sr));
  },
  nail(d, dur, sr, rnd) { const n = Math.round(dur * sr), top = 3600 + rnd() * 1500; rub(d, 0, n, sr, top * 0.42, top, 15, (k) => (k < 0.08 ? k / 0.08 : 1 - 0.55 * k) * (0.75 + 0.25 * Math.sin(k * 40)), rnd); rub(d, 0, n, sr, 300, 1100, 70, (k) => 0.5 * hump(0.5)(k), rnd); ring(tick(14, rnd), sr, d, [[880 + rnd() * 300, 1, 0.006], [2300, 0.5, 0.003]], 1.1); },
  chalk(d, dur, sr, rnd) {
    const n = Math.round(dur * sr), low = 1500 + rnd() * 500; ring(tick(6, rnd), sr, d, [[1900 + rnd() * 500, 1, 0.008], [3400, 0.6, 0.005], [760, 0.5, 0.012]], 0.8);
    rub(d, Math.round(0.02 * sr), n, sr, low, low * 2.6, 26, (k) => hump(0.35)(k) * (0.7 + 0.3 * Math.sin(k * 63 + 2 * Math.sin(k * 17))), rnd); rub(d, Math.round(0.02 * sr), n, sr, 480, 900, 60, (k) => 0.35 * hump(0.4)(k), rnd);
  },
  // An iron point in stone, drawn down with somebody's weight on it: it bites, it jumps from grain to grain, and it lets go.
  notch(d, dur, sr, rnd) {
    const n = Math.round(dur * 0.8 * sr), f = 0.93 + rnd() * 0.14, slow = 5 + rnd() * 3; ring(tick(14, rnd), sr, d, SLATE, 1.1, 0); rub(d, 20, n, sr, 1500 * f, 5200 * f, 7, (k) => (0.35 + 0.65 * k) * hump(0.62)(k) * (0.62 + 0.38 * Math.sin(k * slow * TAU + 3 * Math.sin(k * 11))) * 1.25, rnd); rub(d, 20, n, sr, 380, 950, 34, (k) => 0.5 * hump(0.55)(k), rnd);
    for (let t = 0.012; t < dur * 0.78; t += 0.008 + rnd() ** 2 * 0.03) ring(tick(6, rnd), sr, d, [[(2350 + rnd() * 420) * f, 1, 0.006], [(4100 + rnd() * 800) * f, 0.6, 0.004]], 0.16 + 0.34 * rnd() * hump(0.62)(t / dur), Math.round(t * sr));
    ring(tick(16, rnd), sr, d, STEEL.map(([m, a, l]) => [m * f, a, l * 1.3]), 0.55, Math.round(dur * 0.79 * sr));
  },
  claws(d, dur, sr, rnd) {
    const n = Math.max(1, Math.round(dur / 0.42)); for (let k = 0; k < n; k++) for (let f = 0; f < 4; f++) { const at = Math.round(((k + 0.10 * rnd()) * (dur / n) + f * (0.012 + rnd() * 0.016)) * sr), len = Math.round((dur / n) * (0.42 + rnd() * 0.3) * sr), top = 2100 + rnd() * 1500; rub(d, at, len, sr, top * 0.4, top, 120 + Math.floor(rnd() * 90), (u) => hump(0.35)(u) * (0.7 + 0.3 * Math.sin(u * 60 + f)), rnd); }
    for (let k = 0; k < n * 9; k++) ring(tick(12, rnd), sr, d, BOARD, 0.10 + rnd() * 0.16, Math.round(rnd() * dur * 0.86 * sr));                               // the boards answer
  },
  // His chest lets go two or three times, each time with less in it, and then he has to look for air.
  // Notes in beats of twelve, [when, how many half tones above the lowest]. She slides from one to the next, and takes a breath before the last bar. It ends high or low, so that it can go on.
  // Her mouth is shut: what is near 300 is loud, a little comes through her nose further up, and it changes with the note.
  hum(d, dur, sr, rnd) {
    const q = 32000 / sr, n = Math.min(d.length, Math.round(dur * sr)), low = 164.8 * (1 + (rnd() - 0.5) * 0.004), song = rnd() < 0.5 ? [[0, 0], [1, 5], [3, 8], [4, 7], [6, 5], [7, 3], [8, 0], [9, 5]] : [[0, 5], [1, 8], [3, 7], [4, 3], [6, 5], [7, 1], [8, 3], [9, 0]], LAST = song.length - 1;
    const near = (f, at, wide) => Math.exp(-(((f - at) / wide) ** 2)), nose = (f) => near(f, 300, 230) + 0.36 * near(f, 1050, 260) + 0.13 * near(f, 2150, 430) + 0.03, amp = new Float32Array(9), to_ = new Float32Array(9), ph = Float32Array.from(amp, () => rnd());
    let at = 0, hz = low * 2 ** (song[0][1] / 12), g = 0, br = 0, a = 0, b = 0, slow = 0, wave = 0, loud = 0;
    for (let i = 0; i < n; i++) {
      const u = (i / n) * 12; while (at < LAST && u >= song[at + 1][0]) at++; const since = u - song[at][0], left = (song[at + 1]?.[0] ?? 12) - u; if (i % Math.round(5200 / q) === 0) slow = rnd() - 0.5; br += (slow - br) * 0.00022 * q; wave += (4.7 + br * 1.4) / sr;
      hz += (low * 2 ** (song[at][1] / 12) - hz) * 0.00042 * q; const shakes = Math.min(1, Math.max(0, since - 0.35) * 1.1) * Math.sin(wave * 6.283185), f = hz * (1 + 0.0062 * shakes + br * 0.011);
      if (!(i & 63)) { const goes = at === LAST || at === LAST - 1, in_ = Math.min(1, since * 4 + (at && at !== LAST ? 0.45 : 0)), out_ = Math.min(1, left * (at === LAST ? 0.62 : goes ? 3 : 7) + (goes ? 0 : 0.42)); loud = in_ * out_ * (0.74 + 0.30 * Math.sin(Math.min(1, since * 0.75) * Math.PI * 0.9)) * (1 + 0.09 * shakes + br * 0.35) * (at === 1 || at === 2 ? 1.08 : 0.94); for (let k = 0; k < 9; k++) to_[k] = nose(f * (k + 1)) * (0.94 + 0.12 * Math.sin(u * (1.3 + k * 0.7) + k)); }
      g += (loud - g) * 0.0013 * q; let y = 0; for (let k = 0; k < 9; k++) { amp[k] += (to_[k] - amp[k]) * 0.002 * q; ph[k] += (f * (k + 1)) / sr; if (ph[k] >= 1) ph[k] -= 1; y += Math.sin(6.283185 * ph[k]) * amp[k]; } const x = rnd() * 2 - 1; a += (x - a) * Math.min(0.9, 0.34 * q); b += (a - b) * 0.05 * q; d[i] += (y * 0.30 + (a - b) * 0.06) * g;
    }
  },
  // Low, and it rolls: what a small loudspeaker can say of it is between four hundred and three thousand.
  growl(d, dur, sr, rnd) {
    const n = Math.min(d.length, Math.round(dur * sr)), hz = 74 + rnd() * 12, roll = 23 + rnd() * 5, level = (k) => Math.min(1, k * 5) * Math.min(1, (1 - k) * 3.2) ** 0.8, rolls = (k) => 0.62 + 0.38 * Math.sin(6.2832 * roll * k * dur + 1.6 * Math.sin(k * dur * 9));
    croak(d, 0, n, sr, (k) => hz * (1 + 0.24 * Math.sin(Math.PI * k) + 0.05 * Math.sin(k * dur * 13)), (k) => level(k) * rolls(k), [[290, 0.34, 0.0040], [590, 1, 0.0028], [1180, 1.25, 0.0017], [2150, 0.95, 0.0010]], 1.7, rnd); rub(d, 0, n, sr, 520, 2700, 60, (k) => 0.42 * level(k) * rolls(k) ** 2, rnd);
  },
  bark(d, dur, sr, rnd) {
    const n = dur > 0.6 ? 2 : 1, f = 0.94 + rnd() * 0.12; for (let k = 0; k < n; k++) {
      const at = Math.round(k * (0.27 + rnd() * 0.04) * sr), len = Math.round((0.15 + rnd() * 0.03) * sr), open = (u) => Math.min(1, u * 16) * (1 - u) ** 1.1 * (k ? 0.85 : 1);
      croak(d, at, len, sr, (u) => (430 - 210 * u + 130 * Math.sin(Math.PI * Math.min(1, u * 2.4))) * f, open, [[620 * f, 1, 0.0030], [1150 * f, 1, 0.0021], [2050 * f, 0.6, 0.0012], [3300, 0.3, 0.0007]], 1.1, rnd); rub(d, at, len, sr, 700, 4200, 14, (u) => 0.55 * open(u) * (1 - u), rnd);
    }
  },
  // One long note that climbs, wavers and goes down again, with its mouth open. The trees send it back two or three times, each time with less of what is high in it.
  // A hunting horn in the park: it slips on to its note, it climbs to the next one, and the hedges give it back.
  horn(d, dur, sr, rnd) {
    const n = Math.min(d.length, Math.round((dur - 0.6) * sr)), hz = 174 + rnd() * 8, x = new Float32Array(d.length); let ph = 0, a = 0;
    for (let i = 0; i < n; i++) {
      const k = i / n, t = i / sr, up = Math.min(1, Math.max(0, (k - 0.3) / 0.05)), f = hz * (1 - 0.1 * Math.exp(-t * 22)) * (1 + 0.498 * up * up * (3 - 2 * up)) * (1 - 0.05 * Math.max(0, (k - 0.93) / 0.07)) * (1 + 0.004 * Math.sin(t * 34) * Math.min(1, k * 2)), gap = 1 - 0.55 * Math.exp(-(((k - 0.31) / 0.018) ** 2));
      ph += f / sr; const w = 6.2832 * ph, g = Math.min(1, t * 16) * Math.min(1, (1 - k) * 9) * (0.78 + 0.22 * Math.sin(Math.PI * k)) * gap, bright = 0.55 + 0.45 * g; a += (rnd() * 2 - 1 - a) * 0.25;
      let v = 0; for (let h = 1; h < 8; h++) v += (Math.sin(h * w) * bright ** (h - 1)) / h ** 0.8; x[i] = (v * 0.34 + a * 0.07) * g;
    }
    for (const [late, much, dull] of [[0, 1, 0.42], [0.173, 0.3, 0.22], [0.349, 0.22, 0.15], [0.577, 0.13, 0.1]]) { const o = Math.round(late * sr); let y = 0; for (let i = 0; i + o < d.length; i++) { y += (x[i] - y) * dull; d[i + o] += y * much; } }
  },
  howl(d, dur, sr, rnd) {
    const n = Math.min(d.length, Math.round((dur - 0.5) * sr)), hz = 296 + rnd() * 26, x = new Float32Array(d.length); let ph = 0, a = 0, b = 0;
    for (let i = 0; i < n; i++) {
      const k = i / n, t = i / sr, up = Math.min(1, k / 0.17), f = hz * (1 + 0.62 * Math.sin((Math.PI / 2) * up) ** 1.4 - 0.05 * Math.max(0, k - 0.4) - 0.42 * Math.max(0, (k - 0.76) / 0.24) ** 1.7) * (1 + 0.007 * Math.sin(t * 31) * Math.min(1, k * 3) + 0.004 * Math.sin(t * 7.3));
      ph += f / sr; const w = 6.2832 * ph, g = Math.min(1, k * 11) * Math.min(1, (1 - k) * 5) ** 1.3 * (0.72 + 0.28 * Math.sin(Math.PI * k)), r = rnd() * 2 - 1; a += (r - a) * 0.32; b += (a - b) * 0.1;
      x[i] = (Math.sin(w) * 0.6 + Math.sin(2 * w) * 0.42 + Math.sin(3 * w) * 0.17 + Math.sin(4 * w) * 0.07 + (a - b) * 0.12) * g;
    }
    for (const [late, much, dull] of [[0, 1, 0.55], [0.127, 0.34, 0.3], [0.261, 0.27, 0.2], [0.437, 0.17, 0.13]]) { const o = Math.round(late * sr); let y = 0; for (let i = 0; i + o < d.length; i++) { y += (x[i] - y) * dull; d[i + o] += y * much; } }
  },
  snarl(d, dur, sr, rnd) {
    const n = Math.min(d.length, Math.round(dur * sr)), f = 0.94 + rnd() * 0.12, open = (k) => Math.min(1, k * 13) * (1 - k) ** 0.8, rolls = (k) => 0.7 + 0.3 * Math.sin(6.2832 * 37 * k * dur + 2 * Math.sin(k * 8));
    croak(d, 0, n, sr, (k) => (128 + 118 * Math.sin(Math.PI * Math.min(1, k * 1.5)) - 40 * k) * f, (k) => open(k) * rolls(k), [[510 * f, 0.8, 0.0032], [1240 * f, 1.2, 0.0019], [2480 * f, 0.9, 0.0011], [3600, 0.4, 0.0007]], 1.7, rnd); rub(d, 0, n, sr, 850, 4300, 22, (k) => 0.62 * open(k) * rolls(k), rnd);
  },
  grunt(d, dur, sr, rnd) {
    const f = 0.92 + rnd() * 0.16; let t = 0.005; for (let k = 0; t < dur * 0.8 && k < 3; k++) {
      const len = 0.13 + rnd() * 0.07, at = Math.round(t * sr), m = Math.round(len * sr), g = k ? 0.6 + rnd() * 0.4 : 1, go = (u) => Math.min(1, u * 9) * (1 - u) ** 1.2;
      croak(d, at, m, sr, (u) => (78 - 26 * u + 14 * Math.sin(Math.PI * u)) * f, (u) => g * go(u), [[262 * f, 0.22, 0.0044], [580 * f, 1.1, 0.0029], [1060 * f, 1.35, 0.0018], [1980, 0.9, 0.0010]], 1.6, rnd); rub(d, at, m, sr, 520, 2300, 30, (u) => 0.75 * g * go(u), rnd); t += len + 0.06 + rnd() * 0.12;
    }
  },
  squeal(d, dur, sr, rnd) {
    const n = Math.min(d.length, Math.round(dur * sr)), hz = 560 + rnd() * 90, open = (k) => Math.min(1, k * 16) * (1 - k) ** 0.7, breaks = (k) => 0.74 + 0.26 * Math.sin(6.2832 * 29 * k * dur + 3 * Math.sin(k * 11));
    croak(d, 0, n, sr, (k) => hz * (0.8 + 0.75 * Math.sin(Math.PI * Math.min(1, k * 1.25)) + 0.06 * Math.sin(k * dur * 74)), (k) => open(k) * breaks(k), [[820, 0.8, 0.0030], [1650, 1.2, 0.0021], [2900, 0.8, 0.0012], [4300, 0.3, 0.0007]], 1.2, rnd); rub(d, 0, n, sr, 1000, 4600, 18, (k) => 0.5 * open(k) * breaks(k), rnd);
  },
  snort(d, dur, sr, rnd) {
    const n = Math.min(d.length, Math.round(dur * sr)), flap = 44 + rnd() * 12, go = (k) => Math.min(1, k * 22) * (1 - k) ** 1.5; rub(d, 0, n, sr, 560, 3600, 16, (k) => 1.2 * go(k) * (0.6 + 0.4 * Math.sin(6.2832 * flap * k * dur)), rnd); croak(d, 0, Math.round(n * 0.6), sr, (k) => 92 - 34 * k, (k) => 0.12 * go(k), [[430, 0.5, 0.003], [980, 1, 0.0020]], 1.7, rnd);
  },
  // Two notes between his teeth, the second one higher and longer, and a wall that gives them back.
  whistle(d, dur, sr, rnd) {
    const x = new Float32Array(d.length); let ph = 0, a = 0, b = 0;
    for (const [from, long, f0, f1] of [[0.02, 0.24, 1480, 1560], [0.36, 0.52, 1500, 2060]]) for (let i = Math.round(from * sr), n = Math.round(long * sr), k0 = i; i < k0 + n && i < x.length; i++) {
      const k = (i - k0) / n, g = Math.min(1, k * 14) * Math.min(1, (1 - k) * 5), f = (f0 + (f1 - f0) * Math.min(1, k * 1.8) ** 1.5) * (1 + 0.004 * Math.sin((i / sr) * 38)), r = rnd() * 2 - 1; ph += f / sr; a += (r - a) * 0.5; b += (a - b) * 0.2; x[i] = (Math.sin(6.2832 * ph) * 0.7 + Math.sin(12.566 * ph) * 0.05 + (a - b) * 0.12) * g;
    }
    for (const [late, much, dull] of [[0, 1, 0.6], [0.16, 0.26, 0.3], [0.31, 0.15, 0.2]]) { const o = Math.round(late * sr); let y = 0; for (let i = 0; i + o < d.length; i++) { y += (x[i] - y) * dull; d[i + o] += y * much; } }
  },
  whine(d, dur, sr, rnd) {
    const n = Math.min(d.length, Math.round(dur * sr)), hz = 760 + rnd() * 120; let ph = 0, a = 0, b = 0;
    for (let i = 0; i < n; i++) { const k = i / n, up = Math.sin(Math.PI * k ** 0.8), f = hz * (1 + 0.42 * up + 0.012 * Math.sin((i / sr) * 41)), g = Math.min(1, k * 9) * (1 - k) ** 0.6 * (0.7 + 0.3 * up), x = rnd() * 2 - 1; ph += f / sr; a += (x - a) * 0.3; b += (a - b) * 0.08; d[i] += (Math.sin(6.2832 * ph) * 0.62 + Math.sin(12.566 * ph) * 0.20 + Math.sin(18.85 * ph) * 0.07 + (a - b) * 0.16) * g; }
  },
  shake(d, dur, sr, rnd) {
    let t = 0.02; for (let k = 0; t < dur * 0.92; k++) { const u = t / dur, g = Math.sin(Math.PI * Math.min(1, u * 1.15 + 0.06)) ** 0.7 * (k % 2 ? 0.75 : 1), at = Math.round(t * sr); rub(d, at, Math.round(0.030 * sr), sr, 420, 2900, 9, (q) => 1.1 * g * (1 - q) ** 1.4, rnd); ring(tick(40, rnd), sr, d, [[230 + rnd() * 60, 1, 0.010], [610 + rnd() * 160, 0.8, 0.006], [1500, 0.35, 0.003]], 0.85 * g, at); t += (0.040 + rnd() * 0.006) * (1.25 - 0.4 * Math.sin(Math.PI * u)); }
  },
  sigh(d, dur, sr, rnd) { const n = Math.round(dur * sr), g = (k) => Math.min(1, k * 7) * (1 - k) ** 1.5; rub(d, 0, n, sr, 380, 1700, 60, (k) => 0.9 * g(k), rnd); rub(d, 0, n, sr, 1700, 4200, 40, (k) => 0.35 * g(k) * (1 - k), rnd); croak(d, 0, Math.round(n * 0.7), sr, (k) => 128 - 34 * k, (k) => 0.16 * g(k), [[330, 0.5, 0.003], [820, 0.8, 0.002]], 1.4, rnd); },
  thread(d, dur, sr, rnd) { const n = Math.round(dur * sr), way = (k) => (0.22 + 0.78 * k) * Math.min(1, (1 - k) * 9) * Math.min(1, k * 14), catches = 46 + rnd() * 20; rub(d, 0, n, sr, 1900, 6400, 24, (k) => 0.9 * way(k) * (0.62 + 0.38 * Math.sin(k * catches)), rnd); rub(d, 0, n, sr, 520, 1500, 80, (k) => 0.55 * way(k), rnd); ring(tick(10, rnd), sr, d, [[1450 + rnd() * 400, 0.7, 0.004], [3900, 0.4, 0.002]], 0.8, Math.round(n * 0.9)); },
  cough(d, dur, sr, rnd) {
    const n = dur > 0.8 ? 3 : 2, f = 0.94 + rnd() * 0.12; let t = 0.01;
    for (let k = 0; k < n; k++) {
      const len = (0.21 - k * 0.022) * (0.9 + rnd() * 0.2), at = Math.round(t * sr), g = [1, 0.86, 0.62][k], go = (u) => Math.min(1, u * 26) * (1 - u) ** 1.9; ring(tick(150, rnd), sr, d, [[118 * f, 1, 0.022], [235 * f, 0.7, 0.014]], 1.5 * g, at);
      croak(d, at, Math.round(len * sr), sr, (u) => (172 - 74 * u) * f, (u) => g * go(u), [[560 * f, 1, 0.0032], [1120 * f, 0.75, 0.0024], [2350 * f, 0.35, 0.0015]], 1.5, rnd); rub(d, at, Math.round(len * 0.9 * sr), sr, 320, 2300, 26, (u) => 1.15 * g * go(u), rnd); t += len + 0.07 + rnd() * 0.05;
    }
    rub(d, Math.round((t + 0.02) * sr), Math.round(0.34 * sr), sr, 700, 2100, 320, (u) => 0.22 * hump(1.1)(u), rnd); let y = 0, z = 0; const a = 1 - Math.exp((-2 * Math.PI * 1500) / sr); for (let i = 0; i < d.length; i++) { y += (d[i] - y) * a; d[i] = z += (y - z) * a; }
  },
  slap(d, dur, sr, rnd) {
    const f = 0.92 + rnd() * 0.18, once = (at, k) => {
      ring(tick(Math.round(0.0022 * sr), rnd), sr, d, SOLE.map(([m, a, l]) => [m * f, a, l]), 0.62 * k, at); rub(d, at, Math.round(0.016 * sr), sr, 900, 4200, 40, (u) => 1.5 * k * (1 - u) ** 2.4, rnd);          // flat, all at once
    };
    once(0, 1); once(Math.round((0.012 + rnd() * 0.008) * sr), 0.3);                             // the heel, then the toe
    rub(d, Math.round(0.03 * sr), Math.round(0.11 * sr), sr, 380, 1500, 90, (u) => 0.34 * hump(0.7)(u) * (1 - u), rnd);
    for (const [t, k] of [[0.105, 0.075], [0.163, 0.04]]) rub(d, Math.round((t + rnd() * 0.012) * sr), Math.round(0.05 * sr), sr, 300, 1300, 60, (u) => k * 2.2 * (1 - u) ** 2, rnd);          // the vault gives it back
  },
  // Wet sand first, then the iron: the jaws meet, and touch again.
  pinch(d, dur, sr, rnd) {
    const f = 0.95 + rnd() * 0.12; rub(d, 0, Math.round(0.07 * sr), sr, 900, 3600, 30, (u) => 0.5 * hump(0.6)(u), rnd);
    for (const [t, k] of [[0.062, 1], [0.096, 0.34]]) ring(tick(18, rnd), sr, d, [[1180, 0.5, 0.02], [2140, 1, 0.034], [3390, 0.7, 0.024], [5200, 0.35, 0.014]].map(([m, a, l]) => [m * f, a, l]), k * 0.75, Math.round((t + rnd() * 0.004) * sr));
  },
  // It falls on the others, it rolls a little, and the leather keeps most of it.
  tooth(d, dur, sr, rnd) {
    let t = 0.012, k = 0.8; for (let i = 0; i < 4; i++) { const f = 0.86 + rnd() * 0.4; ring(tick(12, rnd), sr, d, [[1460, 1, 0.009], [2620, 0.7, 0.006], [4100, 0.3, 0.004]].map(([m, a, l]) => [m * f, a, l]), k, Math.round(t * sr)); t += 0.018 + rnd() * 0.05; k *= 0.42 + rnd() * 0.2; }
    rub(d, 0, Math.round(0.12 * sr), sr, 260, 1100, 40, (u) => 0.3 * (1 - u) ** 2, rnd);
  },
  // It packs under the heel, it squeaks a little under the rest, and it lets go of the toes.
  sand(d, dur, sr, rnd) {
    const f = 0.9 + rnd() * 0.2, at = Math.round((0.052 + rnd() * 0.02) * sr); ring(tick(70, rnd), sr, d, CLOD.map(([m, a, l]) => [m * f * 2.3, a, l * 0.6]), 0.24, 0); rub(d, 0, Math.round(0.05 * sr), sr, 420, 2300, 22, (u) => 1.5 * hump(0.7)(u ** 0.7), rnd);
    rub(d, at, Math.round((0.085 + rnd() * 0.02) * sr), sr, 700, 3400, 17, (u) => 1.05 * hump(0.8)(u ** 0.65), rnd); rub(d, at, Math.round(0.07 * sr), sr, 3000, 6500, 9, (u) => 0.22 * hump(1)(u), rnd); rub(d, at + Math.round(0.1 * sr), Math.round(0.04 * sr), sr, 500, 1500, 30, (u) => 0.22 * (1 - u) * u * 4, rnd);
  },
  wade(d, dur, sr, rnd) {
    const n = Math.round(0.13 * sr), at = Math.round(0.05 * sr); rub(d, 0, Math.round(0.03 * sr), sr, 380, 1500, 24, (u) => 1.1 * (1 - u) ** 1.4, rnd); rub(d, 0, n, sr, 900, 5200, 16, (u) => 0.85 * Math.min(1, u * 9) * (1 - u) ** 2.2, rnd); rub(d, at, n, sr, 600, 2600, 30, (u) => 0.5 * hump(0.9)(u), rnd);
    for (let k = 0; k < 7; k++) { const u = rnd(); drop(d, Math.round((0.02 + u * (dur - 0.06)) * sr), sr, 700 + rnd() ** 1.5 * 1900, (0.12 + rnd() * 0.3) * (1 - u * 0.5), 0.005 + rnd() * 0.008); }
  },
  // Four feet, twice in a gallop, and several of them at once: it swells, it goes away. Under the nails, what the bodies brush.
  patter(d, dur, sr, rnd) {
    for (let q = 0; q < 4; q++) { const f = 0.82 + rnd() * 0.4, pace = 0.088 + rnd() * 0.024; for (let t = 0.02 + rnd() * 0.2; t < dur - 0.08; t += pace * (0.92 + rnd() * 0.16)) { const g = Math.sin((Math.PI * t) / dur) ** 0.8; for (const late of [0, 0.017, 0.038, 0.054]) ring(tick(Math.round(0.0012 * sr), rnd), sr, d, NAIL.map(([m, a, l]) => [m * f * (0.9 + rnd() * 0.25), a, l]), g * (0.16 + rnd() * 0.42), Math.round((t + late + rnd() * 0.004) * sr)); } }
    rub(d, 0, d.length, sr, 700, 2600, 210, (k) => 0.055 * Math.sin(Math.PI * k), rnd);
  },
  // Very high, very short, once to three times.
  squeak(d, dur, sr, rnd) {
    let at = 0.01; for (let n = 1 + Math.floor(rnd() * 3); n > 0 && at < dur - 0.12; n--) {
      const f0 = 2350 + rnd() * 900, up = 1.12 + rnd() * 0.4, len = 0.05 + rnd() * 0.075, m = Math.round(len * sr), i0 = Math.round(at * sr); let ph = 0;
      for (let i = 0; i < m && i0 + i < d.length; i++) { const k = i / m, f = f0 * (1 + (up - 1) * Math.sin(Math.PI * Math.min(1, k * 1.25)) + 0.012 * Math.sin(i * 0.11)); ph += f / sr; const e = Math.min(1, k * 14) * (1 - k) ** 0.7; d[i0 + i] += (Math.sin(6.2832 * ph) + 0.34 * Math.sin(12.566 * ph) + 0.12 * (rnd() * 2 - 1)) * 0.5 * e; } at += len + 0.03 + rnd() * 0.07;
    }
  },
  drops(d, dur, sr, rnd) {
    for (let t = 0.02; t < dur; t += 0.24 + rnd() * 0.5) { const f = 620 + rnd() * 900, g = 0.5 + rnd() * 0.5; for (const [late, k] of [[0, 1], [0.083, 0.42], [0.171, 0.22], [0.262, 0.1]]) drop(d, Math.round((t + late) * sr), sr, f * (1 - late * 0.3), g * k, 0.021); }
  },
  water(d, dur, sr, rnd) {
    const n = Math.round(dur * sr), go = (k, p) => Math.min(1, k * 26) * (1 - k) ** p; rub(d, 0, n, sr, 380, 2400, 70, (k) => 1.2 * go(k, 2.2), rnd); rub(d, 0, n, sr, 2400, 7000, 26, (k) => 0.42 * go(k, 1.5), rnd);
    for (let k = 0; k < 30 + dur * 50; k++) { const u = rnd() ** 1.5; drop(d, Math.round(u * n), sr, 360 + rnd() ** 2 * 2600, (0.10 + rnd() * 0.24) * (1 - u * 0.6), 0.005 + rnd() * 0.012); }
  },
  // Low, always at the same pace, and each number falls a little. What comes back from the stone is louder than he is.
  counts(d, dur, sr, rnd) {
    const own = 0.96 + rnd() * 0.08;
    let was = -1; for (let t = 0.05; t < dur - 1.1; t += 0.86 * (0.97 + rnd() * 0.06)) {
      const two = rnd() < 0.35; let at = t; for (let i = 0; i < (two ? 2 : 1); i++) {
        let v = (rnd() * MOUTHS.length) | 0; if (v === was) v = (v + 1) % MOUTHS.length; was = v; const len = two ? 0.16 + i * 0.05 : 0.27 + rnd() * 0.07, a = Math.round(at * sr), hz = (i ? 97 : 108) * own * (0.985 + rnd() * 0.03);
        rub(d, a, Math.round(0.045 * sr), sr, 900, 3400, 14, (k) => 0.3 * (1 - k), rnd); croak(d, a + Math.round(0.02 * sr), Math.round(len * sr), sr, (k) => hz * (1.03 - 0.17 * k), (k) => Math.min(1, k * 8) * (1 - k) ** 0.75, MOUTHS[v], 0.5, rnd); at += len + 0.025;
      }
    }
    const x = Float32Array.from(d), n = d.length, wet = new Float32Array(n); for (const [s, g] of [[0.0497, 0.80], [0.0571, 0.785], [0.0673, 0.765], [0.0743, 0.75]]) { const m = Math.round(s * sr), b = new Float32Array(m); let low = 0; for (let i = 0, j = 0; i < n; i++, j = j + 1 === m ? 0 : j + 1) { const y = b[j]; low += (y - low) * 0.42; b[j] = x[i] + low * g; wet[i] += y * 0.25; } }
    for (const s of [0.0113, 0.0037]) { const m = Math.round(s * sr), b = new Float32Array(m); for (let i = 0, j = 0; i < n; i++, j = j + 1 === m ? 0 : j + 1) { const y = b[j] - 0.6 * wet[i]; b[j] = wet[i] + 0.6 * y; wet[i] = y; } }
    let y = 0; for (let i = 0; i < n; i++) { y += (x[i] * 0.34 + wet[i] - y) * 0.52; d[i] = y; }
  },
  // A few syllables that run into each other, lower and lower, and he stops as if he had been answered.
  mass(d, dur, sr, rnd) {
    const say = (t, len, hz, v, g, late = 0) => { const a = Math.round((t + late) * sr); if (a + len * sr > d.length) return; rub(d, a, Math.round(0.03 * sr), sr, 900, 3000, 14, (k) => 0.16 * g * (1 - k), rnd); croak(d, a + Math.round(0.012 * sr), Math.round(len * sr), sr, (k) => hz * (1.012 - 0.02 * k), (k) => g * Math.min(1, k * 7) * (1 - k) ** 0.5, MOUTHS[v], 0.5, rnd); };
    const any = () => (rnd() * MOUTHS.length) | 0, all = [98, 111.5, 124, 110, 164, 196].map((hz) => ({ hz: hz * (0.985 + rnd() * 0.03), late: rnd() * 0.055, g: 0.2 + rnd() * 0.14 })), ends = dur - 1.1; let t = 0.05;
    while (t < ends - 2.2) {
      const n = 9 + ((rnd() * 6) | 0); for (let i = 0; i < n && t < ends - 2.1; i++) { const last = i > n - 3, len = last ? 0.24 + rnd() * 0.08 : 0.1 + rnd() * 0.06; say(t, len, last ? 104 : i === (n >> 1) ? 131 : 123.5, any(), 0.62); t += len + 0.03 + rnd() * 0.02; }      // a third lower at the end of the verse
      t += 0.34; for (let i = 0; i < 6 && t < ends; i++) { const v = any(), len = i > 3 ? 0.34 : 0.17; for (const w of all) say(t, len, w.hz * (i > 3 ? 0.891 : 1), v, w.g, w.late); t += len + 0.05; } t += 0.75 + rnd() * 0.5;
    }
    vault(d, sr, 0.25, 0.86);
  },
  scold(d, dur, sr, rnd) {
    for (const [at, g] of [[0.0, 1], [0.21, 0.78]]) { const a = 30 + Math.round(at * sr); ring(tick(34, rnd), sr, d, [[186, 0.9, 0.05], [612, 1, 0.026], [1430, 0.62, 0.014], [2750, 0.3, 0.008]], 2.1 * g, a); rub(d, a, Math.round(0.02 * sr), sr, 1200, 5200, 12, (u) => 0.8 * g * (1 - u) ** 2, rnd); }
    rub(d, Math.round(0.66 * sr), Math.round(0.62 * sr), sr, 1900, 6800, 40, (u) => 1.7 * Math.min(1, u * 9) * (1 - u) ** 0.8, rnd); vault(d, sr, 0.13, 0.78);
  },

  murmur(d, dur, sr, rnd) {
    const own = 0.95 + rnd() * 0.1; let was = -1, t = 0.03; while (t < dur - 0.5) {
      const n = 4 + ((rnd() * 5) | 0); for (let i = 0; i < n && t < dur - 0.32; i++) {
        let v = (rnd() * MOUTHS.length) | 0; if (v === was) v = (v + 1) % MOUTHS.length; was = v; const last = i === n - 1, len = last ? 0.19 + rnd() * 0.08 : 0.08 + rnd() * 0.07, a = Math.round(t * sr), hz = (108 - 17 * (i / n) + (rnd() - 0.5) * 9) * own, g = last ? 0.62 : 0.7 + rnd() * 0.4;
        rub(d, a, Math.round(0.028 * sr), sr, 900, 3000, 14, (k) => 0.22 * (1 - k), rnd); croak(d, a + Math.round(0.011 * sr), Math.round(len * sr), sr, (k) => hz * (1.03 - 0.09 * k), (k) => g * Math.min(1, k * 7) * (1 - k) ** 0.6, MOUTHS[v], 0.9, rnd); t += len + 0.015 + rnd() * 0.03;
      }
      t += 0.32 + rnd() * 0.75;
    }
    let y = 0; for (let i = 0; i < d.length; i++) { y += (d[i] - y) * 0.6; d[i] = y; }
  },
  rope(d, dur, sr, rnd) { const f = 0.9 + rnd() * 0.2; croak(d, 0, Math.round(dur * sr), sr, (k) => 19 + 24 * Math.sin(Math.PI * Math.min(1, k * 1.2)), (k) => hump(0.7)(k), [[395 * f, 1, 0.008], [810 * f, 0.9, 0.005], [1460 * f, 0.5, 0.003]], 1.1, rnd); },
  strain(d, dur, sr, rnd) { const f = 0.85 + rnd() * 0.25; croak(d, 0, Math.round(dur * sr), sr, (k) => 13 + 30 * Math.sin(Math.PI * Math.min(1, k * 1.15)) ** 1.5, (k) => hump(0.6)(k), [[236 * f, 0.45, 0.011], [515 * f, 1, 0.009], [985 * f, 1, 0.006], [2080 * f, 0.7, 0.003]], 0.9, rnd); },
  // Iron turning on iron that nobody has oiled: it holds, gives, holds again, higher in the middle.
  hinge(d, dur, sr, rnd) {
    const n = Math.round(dur * sr), f = 0.9 + rnd() * 0.2, w = 5 + rnd() * 3, MOUTH = [[690 * f, 0.42, 0.005], [1420 * f, 1.1, 0.0052], [2680 * f, 1.3, 0.0036], [4150 * f, 0.7, 0.002]], holds = (k) => 0.62 + 0.38 * Math.sin(6.2832 * w * k * dur) ** 2;
    croak(d, 0, n, sr, (k) => f * (120 + 250 * Math.sin(Math.PI * Math.min(1, k * 1.08)) ** 1.5 + 24 * Math.sin(k * dur * 29)), (k) => hump(0.55)(k) * holds(k), MOUTH, 0.5, rnd); rub(d, 0, n, sr, 1100, 4200, 60, (k) => 0.1 * hump(0.8)(k) * holds(k), rnd);
  },
  hull(d, dur, sr, rnd) {
    const f = 0.92 + rnd() * 0.16, at = 60; ring(tick(120, rnd), sr, d, BOARD.map(([m, a, l]) => [m * f * 0.7, a, l * 2.1]), 2.2, at); ring(tick(46, rnd), sr, d, STICK.map(([m, a, l]) => [m * f * 0.8, a, l * 2.4]), 2.6, at); ring(tick(300, rnd), sr, d, [[88 * f, 1, 0.085], [134 * f, 0.8, 0.06]], 0.3, at);
    rub(d, 40, Math.round(0.2 * sr), sr, 190, 1600, 60, (u) => 1.1 * (1 - u) ** 2, rnd); for (let k = 0, t = 0.09; k < 3; k++, t += 0.05 + rnd() * 0.06) ring(tick(40, rnd), sr, d, BOARD.map(([m, a, l]) => [m * f * (1.9 + rnd() * 0.6), a, l]), 1.5 / (k + 1), Math.round(t * sr));
    for (let k = 0; k < 20; k++) { const u = rnd() ** 1.5, q = 0.9 + rnd() * 1.5; ring(tick(20, rnd), sr, d, CLOD.map(([m, a, l]) => [m * q, a, l]), 0.4 * (1 - u) + 0.08, Math.round((0.06 + u * (dur - 0.12)) * sr)); }
  },
  drag(d, dur, sr, rnd) {
    const n = Math.round(dur * sr), v = (u) => Math.min(1, u / 0.18) ** 1.4 * (u < 0.38 ? 1 : ((1 - u) / 0.62) ** 1.25), f = 0.92 + rnd() * 0.16; rub(d, 0, n, sr, 45, 260, 210, (u) => 5.5 * v(u) * (0.7 + 0.3 * Math.sin(u * 47 + 3 * Math.sin(u * 13))), rnd); rub(d, 0, n, sr, 420, 1900, 90, (u) => 0.75 * v(u) * (0.6 + 0.4 * Math.sin(u * 71 + 2 * Math.sin(u * 19))), rnd);
    for (let t = 0.02; t < dur * 0.96; ) { const k = v(t / dur); ring(tick(26, rnd), sr, d, (rnd() < 0.4 ? SLATE : CLOD).map(([m, a, l]) => [m * f * (0.7 + rnd() * 0.5), a, l * 1.4]), (0.25 + rnd() * 0.7) * (0.25 + k), Math.round(t * sr)); t += 0.012 + (rnd() * 0.05) / (0.35 + k); }
    ring(tick(140, rnd), sr, d, DEEP, 0.34, Math.round(dur * 0.97 * sr));
  },
  beam(d, dur, sr, rnd) {
    const at = Math.round(0.34 * sr), f = 0.9 + rnd() * 0.2; for (let t = 0.004; t < 0.3; t += 0.01 + rnd() ** 2 * 0.07) ring(tick(14, rnd), sr, d, STICK.map(([m, a, l]) => [m * f * 0.7, a, l * 1.2]), 0.4 + rnd() * 0.5 + t, Math.round(t * sr));
    ring(tick(90, rnd), sr, d, BOARD.map(([m, a, l]) => [m * f * 1.3, a, l * 1.4]), 2.2, at); ring(tick(50, rnd), sr, d, STICK.map(([m, a, l]) => [m * f * 0.6, a, l * 2]), 1.7, at); ring(tick(240, rnd), sr, d, DEEP, 0.2, at); ring(tick(60, rnd), sr, d, BOARD, 1.1, at + Math.round((0.12 + rnd() * 0.08) * sr));
    for (let k = 0; k < 26; k++) { const u = rnd() ** 1.6, q = 0.8 + rnd() * 1.4; ring(tick(18, rnd), sr, d, CLOD.map(([m, a, l]) => [m * q, a, l]), 0.25 + rnd() * 0.5 * (1 - u), at + Math.round(u * (dur - 0.36) * sr)); if (k % 2) ring(tick(8, rnd), sr, d, [[1300 + rnd() * 2400, 1, 0.004]], 0.2 + rnd() * 0.35, at + Math.round(u * (dur - 0.36) * sr)); }
    rub(d, at, Math.round((dur - 0.34) * sr), sr, 420, 2600, 70, (u) => 1.7 * (1 - u) ** 2, rnd);
  },
  breath(d, dur, sr, rnd) { const n = Math.round(dur * sr), go = (u) => hump(1.3)(u ** 0.75); rub(d, 0, n, sr, 260, 900, 520, (u) => 1.1 * go(u), rnd); rub(d, 0, n, sr, 900, 2700, 380, (u) => 0.55 * go(u), rnd); },
  tear(d, dur, sr, rnd) { const n = Math.round(dur * sr); rub(d, 0, n, sr, 900, 4800, 46, (k) => (0.4 + 0.6 * k) * hump(0.4)(Math.min(1, k * 1.02)), rnd); for (let k = 0; k < dur * 90; k++) ring(tick(8, rnd), sr, d, [[1900 + rnd() * 1800, 1, 0.003]], 0.5, Math.round(rnd() * n)); },
};

export function stuff(kind, dur, sr, rnd = Math.random) {
  const d = new Float32Array(Math.round((dur + 0.45) * sr)); MAKE[kind](d, dur, sr, rnd);
  let top = 1e-6, end = 0; for (let i = 0; i < d.length; i++) { const v = Math.abs(d[i]); if (v > top) top = v; } for (let i = 0; i < d.length; i++) if (Math.abs(d[i]) > top * 0.004) end = i;
  const out = d.slice(0, Math.min(d.length, end + Math.round(sr * 0.02))), m = Math.round(sr * 0.015); for (let i = 0; i < out.length; i++) out[i] *= (0.8 / top) * Math.min(1, (out.length - 1 - i) / m, (i + 1) / 24); return out;
}
