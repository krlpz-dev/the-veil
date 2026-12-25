"""The air of the strand: the sea, which one hears all the time and never sees, a wind with nothing to stop it, and the last of the water running off through the sand. 24 s that begin again without a seam.

python3 tools/amb_shore.py public/assets/audio/amb_shore.mp3

Made like the air of the cliffs (amb_cliffs.py): noise shaped in its spectrum, periodic by construction.
"""
import subprocess
import sys

import numpy as np

SR, LONG, ROLL = 24000, 24.0, 0.15
N = int(SR * LONG)
T = np.arange(N) / SR
F = np.fft.rfftfreq(N, 1 / SR)
rng = np.random.default_rng(58)


def band(mid, wide):
    """Noise around a frequency, `wide` octaves on each side of it, level 1."""
    with np.errstate(divide='ignore'):
        g = np.exp(-0.5 * (np.log2(np.maximum(F, 1e-3) / mid) / wide) ** 2)
    x = np.fft.irfft(g * np.exp(2j * np.pi * rng.random(F.size)) * (F > 20), N)
    return x / x.std()


def slow(lo, hi):
    """A curve 0..1 that comes back to where it was: lo to hi turns in the length of the loop."""
    c = sum(np.cos(2 * np.pi * (k * T / LONG + rng.random())) / k ** 0.6 for k in range(lo, hi))
    return (c - c.min()) / (c.max() - c.min())


def wave(at, rise, fall):
    """A long line of breakers, too far for one of them to be heard: it swells and goes."""
    d = (T - at + LONG / 2) % LONG - LONG / 2
    return np.where(d < 0, np.exp(-(d / rise) ** 2), np.exp(-(d / fall) ** 2))


# A great way off: no weight in it, no edge, and it never stops.
low, mid, high = band(170, 0.5), band(420, 0.62), band(980, 0.55)
sea = (0.62 * low + 0.85 * mid + 0.30 * high) * (0.17 + 0.14 * slow(3, 11))
for at, k in ((1.4, 0.8), (5.6, 0.45), (9.7, 1.0), (14.3, 0.55), (18.4, 0.95)):
    sea += k * (0.42 * low * wave(at, 1.9, 1.9) + 0.72 * mid * wave(at + 0.35, 1.6, 2.2) + 0.42 * high * wave(at + 0.9, 1.2, 2.6))

g = slow(2, 8)                                                    # flat ground: the wind makes no note, it only goes by
wind = sum(band(f, 0.42) * k for f, k in ((520, 0.5), (900, 0.6), (1500, 0.42))) * (0.25 + 0.75 * g) * (0.85 + 0.3 * slow(16, 44))
grains = band(5600, 0.42) * (0.12 + 0.88 * g ** 2.4) * (0.5 + 0.9 * slow(24, 90))         # dry sand that runs along the ground

runs = np.zeros(N + SR)                                           # water in threads no wider than a finger
for at in np.cumsum(rng.exponential(0.085, 290)):
    if at >= LONG:
        break
    f, long, i = 620 + 1700 * rng.random() ** 1.6, 0.006 + 0.016 * rng.random(), int(at * SR)
    t = np.arange(int(long * 7 * SR)) / SR
    runs[i:i + t.size] += np.sin(2 * np.pi * f * t * (1 + 2.2 * t)) * np.exp(-t / long) * np.minimum(1, t * 2500) * (0.25 + 0.75 * rng.random() ** 2)
runs[:SR] += runs[N:]
runs = runs[:N] * (0.35 + 0.65 * slow(2, 9))

x = 0.60 * sea + 0.11 * wind + 0.045 * grains + 0.45 * runs
x *= 10 ** (-24.5 / 20) / x.std()                                 # a little under the cliffs: it is a long way off
x = 0.9 * np.tanh(x / 0.9)
roll = int(SR * ROLL)
pcm = (np.concatenate([x[-roll:], x, x[:roll]]) * 32767).astype('<i2').tobytes()
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '64k', '-write_xing', '0', '-id3v2_version', '0', '-map_metadata', '-1', sys.argv[1]], input=pcm, check=True)
