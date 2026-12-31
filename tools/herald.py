"""What one hears when the name of whoever bars the road bursts out of a black fire (src/ui/named.js): public/assets/audio/herald.mp3.

    python3 tools/herald.py <folder of the instruments> <folder of the voices> <folder of the fire>

The air is drawn in, and at CATCHES it is there, in one blow: a kettledrum, a drum, the ground, a slab of iron far behind them. The fire opens at the same instant, then runs away on both sides. Out of the blow comes one chord and nothing else: low strings, a horn and men's voices, half a tone apart, that sink a little as they go.
Everything is recorded. The instruments (VCSL and VSCO 2 CE), the iron (rubberduck) and the ground are CC0. The fire is made of waves and of wood that cracks, CC0 (outils/son-v5/feu.py of the film). The voices are those of Fluid R3, by Frank Wen, under the MIT licence (public/assets/audio/LICENSE-voices.txt).
Needs numpy, scipy and ffmpeg.
"""
import glob, os, sys, wave
import numpy as np
from scipy.signal import butter, fftconvolve, sosfilt
from matter import loud
from title import SR, stone, writes

CATCHES, LONG = 0.22, 4.6                                  # seconds: the same as in src/ui/named.js; in all
LEVEL = 0.135                                              # as loud as, over its first second


def main():
    root, voices, fires = sys.argv[1:4]; n = int(LONG * SR); T = np.arange(n) / SR; hit = int(CATCHES * SR)
    s = lambda name: np.load(os.path.join(root, 's', name + '.npy')).astype(float)
    turned = lambda x, r: np.interp(np.arange(0, len(x) - 1, r), np.arange(len(x)), x)
    pitch = lambda p: float(os.path.basename(p).replace('ahh_', '').rsplit('.', 1)[0])
    cut = lambda x, lo=None, hi=None: sosfilt(butter(2, lo, 'high', fs=SR, output='sos'), x) if hi is None else sosfilt(butter(2, hi, 'low', fs=SR, output='sos'), x if lo is None else cut(x, lo))
    def lay(to, x, at, gain, pan=0.0):
        i = int(at); x = x[:n - i]
        for c, g in enumerate((np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4))): to[c, i:i + len(x)] += x * g * gain * 1.414
    def struck(x, long):                                   # from its first instant, and gone after `long`
        e = np.abs(x); i = max(0, int(np.argmax(e > e.max() * 0.25)) - 40); x = x[i:i + int(long * SR)].copy(); x[:30] *= np.linspace(0, 1, 30); x *= np.exp(-3.2 * np.arange(len(x)) / (long * SR)); k = min(len(x), 3000); x[-k:] *= np.linspace(1, 0, k); return x / np.abs(x).max()
    def note(folder, midi, start=''):                      # the nearest one that was played
        p = min(glob.glob(os.path.join(root if not start else voices, folder, start + '*')), key=lambda p: abs(pitch(p) - midi)); r = 2 ** ((midi - pitch(p)) / 12)
        if start: w = wave.open(p); x = np.frombuffer(w.readframes(-1), '<i2').reshape(-1, 2).mean(1) / 32768; r *= w.getframerate() / SR
        else: x = np.load(p).astype(float)
        return x, r

    # the blow
    blow = np.zeros((2, n))
    lay(blow, struck(turned(s('timbale'), 0.72), 1.5), hit, 1.0); lay(blow, struck(turned(s('tambour'), 0.62), 0.8), hit, 1.1, -0.1); lay(blow, struck(turned(s('pan'), 0.7), 0.8), hit, 0.55, 0.15)
    lay(blow, struck(turned(s('secousse'), 0.7), 1.6), hit, 0.5); lay(blow, cut(struck(turned(s('tole1'), 0.55), 1.2), 90, 2600), hit, 0.5, 0.3); lay(blow, cut(struck(turned(s('gong'), 0.6), 3.6), 60, 1800), hit, 0.26, -0.3)
    lay(blow, cut(struck(turned(s('tole3'), 0.62), 0.9), 200, 5200), hit, 0.6, -0.25); lay(blow, cut(struck(turned(s('enclume2'), 0.42), 1.0), 300, 4800), hit, 0.30, 0.2)      # the iron, which says how near it is
    t = np.arange(int(1.3 * SR)) / SR; lay(blow, np.sin(2 * np.pi * (36 * t + 52 * 0.11 * (1 - np.exp(-t / 0.11)))) * np.exp(-t / 0.27) * np.clip(t / 0.003, 0, 1), hit, 0.75)      # what the chest hears
    blow = np.tanh(blow * 1.5) / 1.15 + 0.55 * np.stack([cut(np.tanh(c * 5), 220, 1900) for c in blow]) * np.exp(-np.maximum(T - CATCHES, 0) / 0.3)                      # pressed, so that a phone, which has no low notes, hears them by what they leave above

    # the fire: it breathes in, opens, and runs away on both sides
    fire = np.zeros((2, n)); raw = [np.load(os.path.join(fires, f + '.npy')).astype(float) for f in ('feu', 'feu2')]; print('fire', [x.shape for x in raw])
    for c in range(2):
        x = raw[c % len(raw)]; x = x if x.ndim == 1 else x.reshape(-1, x.shape[-1])[c % x.shape[0]] if x.shape[0] < 8 else x[:, 0]; k = int((1.7 + 2.1 * c) * SR) % max(1, len(x) - n); y = np.resize(x[k:], n); y = y / (np.sqrt((y ** 2).mean()) + 1e-9)
        low, mid, high = cut(y, 70, 420), cut(y, 380, 1700), cut(y, 1600, 6500); u = T - CATCHES; on = np.clip(u / 0.012, 0, 1)
        fire[c] += on * (low * 1.1 * np.exp(-np.maximum(u, 0) / 0.95) + mid * (1.3 * np.exp(-np.maximum(u, 0) / 0.42) + 0.10) + high * (2.2 * np.exp(-np.maximum(u, 0) / 0.13) + 0.05)) * np.clip((LONG - 0.3 - T) / 2.2, 0, 1)
        fire[c] += np.where(u < 0, np.clip(T / CATCHES, 0, 1) ** 2.4, 0) * (mid * 1.6 + high * 1.5)
    flick = 1 + 0.35 * np.interp(T, np.arange(0, LONG + 0.1, 0.06), np.random.default_rng(5).normal(size=len(np.arange(0, LONG + 0.1, 0.06)))); fire *= np.clip(flick, 0.3, 1.9)

    # the chord: D, E flat and A, and the D under them. It is already there when the blow goes, and sinks by a third of a tone
    chord = np.zeros((2, n)); sink = 2 ** (-0.35 * np.clip((T - 0.9) / 3.2, 0, 1) ** 1.5 / 12)
    for folder, start, midi, g, pan, skip in (('contrebasse', '', 38, 1.0, 0, 0.12), ('violoncelles', '', 50, 1.0, -0.45, 1.6), ('violoncelles', '', 51, 0.85, 0.45, 1.6), ('altos', '', 57, 0.5, 0.2, 1.2), ('corouvert', '', 38, 1.0, -0.2, 0.5), ('cor', '', 51, 0.55, 0.3, 0.12), ('', 'ahh_', 50, 0.9, -0.5, 0.25), ('', 'ahh_', 51, 0.8, 0.5, 0.25), ('', 'ahh_', 57, 0.45, 0.1, 0.25)):
        x, r = note(folder, midi, start); at = skip * SR + np.cumsum(r * sink[:n - hit]); x = np.interp(at, np.arange(len(x)), x, right=0.0); k = np.nonzero(at < len(x))[0]; u = np.arange(len(x)) / SR
        env = np.clip(u / 0.05, 0, 1) * (0.45 + 0.55 * np.clip(u / 0.7, 0, 1)) * np.exp(-np.maximum(u - 0.9, 0) / 0.85); x = x / (np.sqrt((x[:int(1.6 * SR)] ** 2).mean()) + 1e-9) * env; lay(chord, x * 0.2, hit, g, pan)
    chord = np.stack([cut(c, 60, 2600) for c in chord]); chord = np.tanh(chord * 0.9)

    as_ = lambda x, v: x * v / loud(x[:, hit:hit + SR].mean(0), SR)
    dry = as_(blow, 1.0) + as_(fire, 0.6) + as_(chord, 0.36); far = np.stack([cut(c, 110) for c in dry]); wet = np.stack([fftconvolve(far[c], stone(3.4, c))[:n] for c in range(2)]); out = dry + wet * 0.32
    out = np.stack([cut(c, 32) for c in out]); m = int(1.1 * SR); out[:, -m:] *= np.cos(np.linspace(0, np.pi / 2, m)) ** 2; out[:, :100] *= np.linspace(0, 1, 100)
    out *= LEVEL / loud(out[:, hit:hit + SR].mean(0), SR); a = np.abs(out); out = np.where(a > 0.6, np.sign(out) * (0.6 + 0.35 * np.tanh((a - 0.6) / 0.35)), out)
    e = (out ** 2).mean(0); print('peak', round(float(np.abs(out).max()), 2), 'every 0.1 s:', *[f'{10 * np.log10(e[i:i + 4410].mean() + 1e-12):.0f}' for i in range(0, n - 4409, 4410)])
    for name, a, b in (('0-0.2', 0, hit), ('hit', hit, hit + SR // 4), ('1s', hit + SR // 2, hit + SR), ('2s', hit + 2 * SR, hit + 3 * SR)):
        X = np.abs(np.fft.rfft(out[:, a:b].mean(0))) ** 2; f = np.fft.rfftfreq(b - a, 1 / SR); print(name, *[f'{lo}-{hi}: {100 * X[(f >= lo) & (f < hi)].sum() / X.sum():.0f}%' for lo, hi in ((20, 80), (80, 200), (200, 500), (500, 1500), (1500, 5000), (5000, 15000))])
    writes('herald.mp3', out, '128k')


if __name__ == '__main__': main()
