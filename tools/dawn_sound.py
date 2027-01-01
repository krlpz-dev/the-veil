"""What one hears when the White Lady comes before a life (src/ui/dawn.js, tools/dawn.py) and while her light goes out over him (src/game/lady.js): public/assets/audio/dawn.mp3.

    python3 tools/dawn_sound.py <folder of the instruments> <folder of the voices>

Everything is far away and wrapped in cloth: one note, sung low behind a wall, which grows as she comes; when her hand is on the thing (TOUCH) a small glimmer of glass; and both go out as her light does.
Glass and bells are CC0 (VCSL, by Versilian Studios), the voices are the choirs of Fluid R3, by Frank Wen, under the MIT licence (public/assets/audio/LICENSE-voices.txt).
Needs numpy, scipy and ffmpeg.
"""
import glob, os, sys, wave
import numpy as np
from scipy.signal import butter, fftconvolve, sosfilt
from matter import loud
from title import SR, stone, writes

TOUCH, FILM, LONG = 3.95, 5.88, 13.0                       # seconds: her hand gives its light, the pictures are over (src/ui/dawn.js), in all
LOUD = 0.085                                               # as loud as

ease = lambda a, b, x: (lambda k: k * k * (3 - 2 * k))(np.clip((x - a) / (b - a), 0, 1))


def main():
    root, voices, n = sys.argv[1], sys.argv[2], int(LONG * SR); T = np.arange(n) / SR; rnd = np.random.default_rng(3)
    turned = lambda x, r: np.interp(np.arange(0, len(x) - 1, r), np.arange(len(x)), x); cut = lambda x, f, kind='low', o=2: np.stack([sosfilt(butter(o, f, kind, fs=SR, output='sos'), c) for c in x])
    pitch = lambda p: float(os.path.basename(p).replace('ahh_', '').replace('ohh_', '').rsplit('.', 1)[0]); near = lambda pat, midi: min(glob.glob(pat), key=lambda p: abs(pitch(p) - midi))
    def sung(kind, midi):
        p = near(os.path.join(voices, kind + '_*.wav'), midi); w = wave.open(p); x = np.frombuffer(w.readframes(-1), '<i2').reshape(-1, w.getnchannels()).T / 32768; r = 2 ** ((midi - pitch(p)) / 12) * w.getframerate() / SR
        x = np.stack([turned(c, r) for c in x]); x = x if len(x) == 2 else np.repeat(x, 2, 0); return x / loud(x.mean(0), SR)
    def glass(name, midi): p = near(os.path.join(root, name, '*.npy'), midi); x = turned(np.load(p).astype(float), 2 ** ((midi - pitch(p)) / 12)); return x / loud(x, SR)
    # A note that is held as long as one wants, out of one that is short: pieces of its middle, laid over each other.
    def held(x, seconds, grain=0.62):
        g = int(grain * SR); g = min(g, x.shape[1] // 2); hop = g // 3; out = np.zeros((2, int(seconds * SR) + 2 * g)); win = np.sin(np.linspace(0, np.pi, g)) ** 2 / 1.5; lo, hi = int(x.shape[1] * 0.14), max(int(x.shape[1] * 0.14) + 1, int(x.shape[1] * 0.80) - g)
        for i in range(0, out.shape[1] - g, hop): a = rnd.integers(lo, hi); out[:, i:i + g] += x[:, a:a + g] * win
        return out[:, g:g + int(seconds * SR)]
    dry = np.zeros((2, n)); far = np.zeros((2, n)); high = np.zeros((2, n))
    def lay(to, x, t, env, pan=0.0):
        i = int(t * SR); m = min(x.shape[1], n - i); u = np.arange(m) / SR; g = np.array([np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)])[:, None] * 1.414; to[:, i:i + m] += x[:, :m] * env(u) * g

    # One note and no tune: D, held by a few voices behind a wall. It is hardly there at first, grows as she comes down, is at its fullest when her hand is on the thing, and goes out as slowly. (kind, note, how loud, where, from, how long it takes to come)
    for kind, midi, g, pan, at, rises in (('ohh', 62, 0.50, -0.35, 0.0, 4.6), ('ahh', 62, 0.34, 0.4, 0.9, 4.0), ('ohh', 50, 0.16, 0.0, 0.5, 4.4), ('ohh', 74, 0.13, 0.2, 2.2, 3.0)):
        d = LONG - 0.4 - at; lay(far, held(sung(kind, midi), d, 0.9), at, lambda u, g=g, at=at, rises=rises, d=d: g * ease(0, rises, u) ** 1.3 * (1 - ease(TOUCH + 1.6 - at, d, u)), pan)
    # Under her hand, a glimmer: grains of glass, tiny, the same note and its fifth, closer together at first, then fewer and farther away.
    r = np.random.default_rng(8); t = 0.0
    for k in range(17):
        midi = (86, 93, 98, 86, 98, 93)[k % 6]; x = glass('clochettes', midi)[:int(1.3 * SR)]; u = np.arange(len(x)) / SR; x = x * np.exp(-u / 0.26) * ease(0, 0.006, u); x = np.stack([x, x]); g = 0.34 * np.exp(-t / 1.3) * r.uniform(0.55, 1) * (0.6 if k == 0 else 1); pan = r.uniform(-0.75, 0.75)
        lay(dry, x, TOUCH + t, lambda u, g=g: g * np.ones_like(u), pan); lay(high, x, TOUCH + t, lambda u, g=g: g * np.ones_like(u), pan); t += r.uniform(0.07, 0.15) * (1 + t * 0.9)

    far = cut(cut(far, 2000, o=1), 150, 'high'); echo = far.copy()
    for s, g in ((0.44, 0.34), (0.88, 0.18), (1.32, 0.09)): i = int(s * SR); echo[:, i:] += far[::-1, :-i] * g
    hall = np.stack([fftconvolve(echo[c], stone(5.2, c))[:n] for c in range(2)]); hall = cut(hall, 2600, o=1); air = np.stack([fftconvolve(high[c], stone(4.2, c))[:n] for c in range(2)]); out = far * 0.16 + hall + cut(dry, 7000, o=1) * 0.5 + cut(air, 6500, o=1) * 0.8
    out *= (1 - ease(LONG - 3.0, LONG, T)) * ease(0, 0.25, T); out *= LOUD / loud(out.mean(0), SR); e = np.sqrt((out ** 2).mean(0))
    print('peak', round(float(np.abs(out).max()), 2), 'every 0.5 s:', *[f'{20 * np.log10(np.sqrt((e[i:i + SR // 2] ** 2).mean()) + 1e-9):.0f}' for i in range(0, n - SR // 2 + 1, SR // 2)]); writes('dawn.mp3', out, '112k')


if __name__ == '__main__': main()
