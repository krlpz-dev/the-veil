"""What one hears when the White Lady comes before a life (src/ui/dawn.js, tools/dawn.py) and while her light goes out over him (src/game/lady.js): public/assets/audio/dawn.mp3.

    python3 tools/dawn_sound.py <folder of the instruments>

Hardly anything: no voice, no note that is held. Air that comes closer with her and turns slowly round one's head, her veils, which are slow cloth, and when her hand is on the thing (TOUCH) a few grains of glass, far apart, that go away at once. Then nothing, and the night of the place is there.
Glass and cloth are CC0 (VCSL, by Versilian Studios, and tools/matter.sources.tsv); the air is made here. Needs numpy, scipy and ffmpeg.
"""
import glob, os, sys
import numpy as np
from scipy.signal import butter, fftconvolve, sosfilt
from matter import loud
from title import SR, stone, writes

TOUCH, FILM, LONG = 3.95, 5.88, 9.0                        # seconds: her hand gives its light, the pictures are over (src/ui/dawn.js), in all
LOUD = 0.045                                               # as loud as: half of what music is

ease = lambda a, b, x: (lambda k: k * k * (3 - 2 * k))(np.clip((x - a) / (b - a), 0, 1))


def main():
    root, n = sys.argv[1], int(LONG * SR); T = np.arange(n) / SR; rnd = np.random.default_rng(3); cut = lambda x, f, kind='low', o=2: sosfilt(butter(o, f, kind, fs=SR, output='sos'), x)
    turned = lambda x, r: np.interp(np.arange(0, len(x) - 1, r), np.arange(len(x)), x); sides = lambda p: np.array([np.cos((p + 1) * np.pi / 4), np.sin((p + 1) * np.pi / 4)]) * 1.414
    dry, far = np.zeros((2, n)), np.zeros((2, n))
    # Air: two breaths that cross each other, the upper one more open as she comes.
    for lo, hi, g, turn, late in ((170, 420, 1.0, 0.5, 0.0), (420, 1100, 0.5, -0.7, 0.8)):
        x = cut(rnd.normal(size=n), (lo, hi), 'band'); x /= x.std(); swell = ease(late, 3.6, T) * (1 - ease(4.3, 8.2, T)) * (1 + 0.28 * np.sin(T * 1.7 + late * 5) + 0.14 * np.sin(T * 3.1 + 1)); p = turn * np.sin(T * 0.75 + late * 2); far += x * swell * g * sides(p) * 0.045; dry += x * swell * g * sides(p) * 0.055
    # Her veils: cloth, slowed down until it is slow, and dull.
    for name, t, rate, g, a, b, top in (('toile2', 0.7, 0.42, 0.30, -0.6, 0.2, 1500), ('toile1', 1.9, 0.36, 0.42, 0.7, -0.3, 1700), ('toile2', 2.9, 0.33, 0.55, -0.2, 0.8, 2000), ('toile1', 4.7, 0.30, 0.28, 0.2, -0.7, 1300)):
        x = turned(np.load(os.path.join(root, 's', name + '.npy')).astype(float), rate); x = cut(cut(x, top), 180, 'high'); x = x / loud(x, SR) * 0.1; i = int(t * SR); m = min(len(x), n - i); u = np.linspace(0, 1, m); x = x[:m] * np.sin(np.pi * u) ** 0.7; w = x * sides(a + (b - a) * u) * g; dry[:, i:i + m] += w * 0.7; far[:, i:i + m] += w * 0.5
    # Her hand: seven grains of glass.
    t = 0.0
    for midi, g, pan in ((86, 0.5, -0.1), (93, 0.8, 0.5), (98, 0.6, -0.6), (91, 0.5, 0.2), (98, 0.35, 0.7), (93, 0.25, -0.5), (103, 0.14, 0.1)):
        p = min(glob.glob(os.path.join(root, 'clochettes', '*.npy')), key=lambda q: abs(float(os.path.basename(q)[:-4]) - midi)); x = turned(np.load(p).astype(float), 2 ** ((midi - float(os.path.basename(p)[:-4])) / 12)); x = x[:int(1.1 * SR)] / loud(x, SR) * 0.1; u = np.arange(len(x)) / SR; x = x * np.exp(-u / 0.16) * ease(0, 0.012, u); i = int((TOUCH + t) * SR); w = cut(x, 6000, o=1) * sides(pan)[:, None] * g; dry[:, i:i + len(x)] += w * 0.17; far[:, i:i + len(x)] += w * 0.32; t += 0.11 + 0.2 * rnd.uniform(0.3, 1)
    hall = np.stack([fftconvolve(far[c], stone(3.6, c))[:n] for c in range(2)]); out = (dry + hall * 0.8) * (1 - ease(LONG - 2.2, LONG, T)) * ease(0, 0.4, T)
    out *= LOUD / loud(out.mean(0), SR); print('peak', round(float(np.abs(out).max()), 2), 'every 0.5 s:', *[f'{20 * np.log10(out[:, i:i + SR // 2].std() + 1e-9):.0f}' for i in range(0, n - SR // 2 + 1, SR // 2)]); writes('dawn.mp3', out, '96k')


if __name__ == '__main__': main()
