"""What one hears when the White Lady comes before a life (src/ui/dawn.js, tools/dawn.py) and while her light goes out over him (src/game/lady.js): public/assets/audio/dawn.mp3.

    python3 tools/dawn_sound.py <folder of the instruments> <folder of the voices>

Everything is far away and wrapped in cloth. Glass that is stroked, very low in the mix, as she comes; a few women behind it, who never come near. When her hand is on the thing (TOUCH) one small glass bell, and its echoes; the voices open by a fifth above, and all of it goes out as her light does.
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
    dry = np.zeros((2, n)); far = np.zeros((2, n))
    def lay(to, x, t, env, pan=0.0):
        i = int(t * SR); m = min(x.shape[1], n - i); u = np.arange(m) / SR; g = np.array([np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)])[:, None] * 1.414; to[:, i:i + m] += x[:, :m] * env(u) * g

    # She comes: D and A, behind a wall. They rise as she does, and never reach us.
    for kind, midi, g, pan, late in (('ohh', 57, 0.24, 0.3, 0), ('ahh', 62, 0.34, -0.5, 0.5), ('ahh', 69, 0.42, 0.5, 1.2), ('ohh', 74, 0.26, -0.2, 1.8)):
        lay(far, held(sung(kind, midi), LONG - late - 2), late, lambda u, late=late, g=g: g * ease(0, 2.2, u) * (1 - ease(4.6 - late, LONG - late - 2.2, u)), pan)
    for midi, g, pan, late in ((74, 0.16, 0.2, 0.2), (81, 0.10, -0.4, 1.2)):
        x = glass('verre', midi); x = np.stack([x, x]); lay(dry, held(x, 7.5), late, lambda u, g=g: g * ease(0, 2.6, u) * (1 - ease(3.4, 7.4, u)) * (1 + 0.15 * np.sin(u * 2.1)), pan)
    # Her hand: one bell, and it comes back, each time from farther away. Then the voices open above.
    for k, (t, midi, g, pan) in enumerate(((0, 86, 1.1, 0), (0.05, 74, 0.6, 0), (0.58, 86, 0.5, -0.6), (1.16, 86, 0.25, 0.6), (1.74, 86, 0.12, -0.5))):
        x = glass('clochettes', midi)[:int(2.2 * SR)]; x = x * np.exp(-np.arange(len(x)) / SR / 0.6); x = np.stack([x, x]); x = cut(x, 4200 * 0.72 ** k, o=1); lay(far, x, TOUCH + t, lambda u, g=g: g * np.ones_like(u), pan); lay(dry, x, TOUCH + t, lambda u, g=g: g * 0.35 * np.ones_like(u), pan)
    for midi, g, pan, late in ((74, 0.50, -0.4, 0.05), (78, 0.20, 0.1, 0.5), (81, 0.36, 0.45, 0.25)):
        lay(far, held(sung('ahh', midi), 6.5, 0.5), TOUCH + late, lambda u, g=g: g * ease(0, 1.3, u) * (1 - ease(1.6, 6.3, u)), pan)

    far = cut(cut(far, 2600, o=1), 260, 'high'); echo = far.copy()
    for s, g in ((0.44, 0.34), (0.88, 0.18), (1.32, 0.09)): i = int(s * SR); echo[:, i:] += far[::-1, :-i] * g
    hall = np.stack([fftconvolve(echo[c], stone(5.2, c))[:n] for c in range(2)]); hall = cut(hall, 3400, o=1); out = far * 0.22 + hall * 1.0 + cut(dry, 3600, o=1) * 0.5
    out *= (1 - ease(LONG - 3.0, LONG, T)) * ease(0, 0.25, T); out *= LOUD / loud(out.mean(0), SR); e = np.sqrt((out ** 2).mean(0))
    print('peak', round(float(np.abs(out).max()), 2), 'every 0.5 s:', *[f'{20 * np.log10(np.sqrt((e[i:i + SR // 2] ** 2).mean()) + 1e-9):.0f}' for i in range(0, n - SR // 2 + 1, SR // 2)]); writes('dawn.mp3', out, '112k')


if __name__ == '__main__': main()
