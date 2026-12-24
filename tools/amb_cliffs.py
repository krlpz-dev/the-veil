"""The air of the cliffs: the wind over the grass, and the sea a long way down. 24 s that begin again without a seam.

python3 tools/amb_cliffs.py public/assets/audio/amb_cliffs.mp3

Everything is noise shaped in its spectrum, so it is periodic by construction. 0.15 s of the loop itself stand before loopStart and after loopEnd (public/assets/audio/loops.json), like in the other loops.
"""
import subprocess
import sys

import numpy as np

SR, LONG, ROLL = 24000, 24.0, 0.15
N = int(SR * LONG)
T = np.arange(N) / SR
F = np.fft.rfftfreq(N, 1 / SR)
rng = np.random.default_rng(41)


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
    """One breaker: it takes its time, falls at once and draws back slowly."""
    d = (T - at + LONG / 2) % LONG - LONG / 2
    return np.where(d < 0, np.clip(1 + d / rise, 0, 1) ** 2.4, np.exp(-np.maximum(d, 0) / fall))


sea = np.zeros(N)
low, mid, high = band(95, 0.55), band(330, 0.6), band(1300, 0.7)
for at, k in ((2.1, 1.0), (6.9, 0.45), (10.4, 0.85), (15.2, 0.5), (18.3, 0.95), (22.6, 0.4)):
    sea += k * (0.9 * low * wave(at, 2.6, 1.5) + 0.62 * mid * wave(at + 0.25, 1.7, 1.7) + 0.2 * high * wave(at + 0.7, 1.2, 2.4))

g = slow(2, 9)                                                    # how hard it blows
wind = np.zeros(N)
for f in (150, 230, 350, 530, 800, 1200, 1800):
    wind += band(f, 0.28) * np.exp(-0.5 * (np.log2(f / (210 * 2 ** (1.9 * g))) / 0.75) ** 2) * (0.4 + 0.6 * g)
wind *= 0.85 + 0.3 * slow(14, 40)                                 # it is never even
grass = band(5200, 0.5) * (0.25 + 0.75 * g ** 2) * (0.7 + 0.6 * slow(20, 60))

tone = 415 + 95 * slow(3, 8)                                      # the rope between two posts, when it blows hard enough
ph = 2 * np.pi * np.cumsum(tone) / SR
ph *= np.round(ph[-1] / (2 * np.pi)) * 2 * np.pi / ph[-1]
rope = (np.sin(ph) + 0.4 * np.sin(2.003 * ph)) * np.clip((g - 0.55) / 0.45, 0, 1) ** 1.6 * (0.6 + 0.4 * band(9, 0.5))

x = 0.5 * sea + 0.62 * wind + 0.05 * grass + 0.05 * rope
x *= 10 ** (-23.5 / 20) / x.std()                                 # as loud as the ruins, a little more
x = 0.9 * np.tanh(x / 0.9)
roll = int(SR * ROLL)
pcm = (np.concatenate([x[-roll:], x, x[:roll]]) * 32767).astype('<i2').tobytes()
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '64k', '-write_xing', '0', '-id3v2_version', '0', '-map_metadata', '-1', sys.argv[1]], input=pcm, check=True)
