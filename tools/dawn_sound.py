"""What one hears when the White Lady comes before a life (src/ui/dawn.js, tools/dawn.py) and while her light goes out over him (src/game/lady.js): public/assets/audio/dawn.mp3.

    python3 tools/dawn_sound.py

A cool breeze that comes closer and goes, and far under it something warm, so low that one only misses it when it stops. No voice, no tune, no glass, nothing that is struck. All of it is made here. Needs numpy, scipy and ffmpeg.
"""
import numpy as np
from scipy.signal import butter, fftconvolve, sosfilt
from matter import loud
from title import SR, stone, writes

FILM, LONG = 5.88, 10.0                                    # seconds: the pictures are over (src/ui/dawn.js), in all
LOUD = 0.045                                               # as loud as: half of what music is
WARM = 0.30                                                # how loud the warm thing is, to the breeze

ease = lambda a, b, x: (lambda k: k * k * (3 - 2 * k))(np.clip((x - a) / (b - a), 0, 1))


def main():
    n = int(LONG * SR); T = np.arange(n) / SR; rnd = np.random.default_rng(3); sides = lambda p: np.array([np.cos((p + 1) * np.pi / 4), np.sin((p + 1) * np.pi / 4)]) * 1.414
    slow = lambda every: np.interp(T, np.arange(0, LONG + 2 * every, every), rnd.uniform(0, 1, len(np.arange(0, LONG + 2 * every, every)))); dry, far = np.zeros((2, n)), np.zeros((2, n))
    def band(lo, hi): x = sosfilt(butter(2, (lo, hi), 'band', fs=SR, output='sos'), rnd.normal(size=n)); return x / x.std()
    # The breeze: a low breath, its body, and the cool of it above. Each comes and goes by itself, the higher the quicker, and it crosses from one side to the other.
    for lo, hi, g, every, late, turn in ((160, 420, 0.55, 1.5, 0.0, 0.3), (420, 1300, 0.62, 1.0, 0.3, -0.6), (1300, 3600, 0.26, 0.7, 0.7, 0.8), (3600, 7500, 0.07, 0.5, 1.1, -0.8)):
        for side in (-1, 1):
            gust = 0.35 + 0.65 * np.convolve(slow(every), np.ones(SR // 3) / (SR // 3), 'same'); w = band(lo, hi) * gust * ease(late - 0.4, 3.0 + late * 0.5, T) * (1 - ease(4.6 - late * 0.4, 9.0 - late, T)) * g * sides(np.clip(side * 0.45 + turn * np.sin(T * 0.7 + late * 2), -1, 1)); dry += w * 0.7; far += w * 0.35
    # Something warm: an open fifth and its third, round, each of them two that are hardly apart.
    warm = np.zeros((2, n))
    for f, g in ((110.0, 0.55), (164.81, 0.8), (220.0, 0.9), (277.18, 0.42), (329.63, 0.30)):
        for c in range(2): a = rnd.uniform(0, 6.28); warm[c] += g * (np.sin(2 * np.pi * (f * (1 - 0.0016 + 0.0032 * c)) * T + a) + 0.18 * np.sin(4 * np.pi * f * T + a)) * (1 + 0.16 * np.sin(T * (0.8 + f / 400) + a))
    warm *= ease(0.2, 4.0, T) * (1 - ease(5.2, 9.6, T)); air, hum = np.sqrt(np.mean((dry + far) ** 2)), np.sqrt(np.mean(warm ** 2)); far += warm * air / hum * WARM
    hall = np.stack([fftconvolve(far[c], stone(3.2, c))[:n] for c in range(2)]); out = (dry + far * 0.5 + hall * 0.5) * (1 - ease(LONG - 1.6, LONG, T)) * ease(0, 0.4, T)
    out *= LOUD / loud(out.mean(0), SR); print('peak', round(float(np.abs(out).max()), 2), 'every 0.5 s:', *[f'{20 * np.log10(out[:, i:i + SR // 2].std() + 1e-9):.0f}' for i in range(0, n - SR // 2 + 1, SR // 2)]); writes('dawn.mp3', out, '112k')


if __name__ == '__main__': main()
