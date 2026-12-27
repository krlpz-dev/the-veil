"""What one hears when he takes a card and it burns away (src/ui/cards.js): public/assets/audio/rise.mp3.

    python3 tools/rise.py <folder of the instruments> <folder of the voices>

A breath while the card turns white. From BLOOM on it burns: a real fire, crackle by crackle, and the louder ones wake a small glass bell in a high vault. When nothing is left of it (BURNT), a few women sing one open fifth, neither glad nor sad, and stop.
The fire and the bells are CC0 (OpenGameArt; VCSL, by Versilian Studios): the folder is `sons` of the places, 44.1 kHz. The voices are the « Ahh Choir » of Fluid R3, by Frank Wen, under the MIT licence (public/assets/audio/LICENSE-voices.txt), one file for each pitch.
Needs numpy, scipy and ffmpeg.
"""
import glob, os, sys
import numpy as np
from scipy.signal import butter, fftconvolve, sosfilt, sosfiltfilt
from matter import loud
from title import SR, stone, writes
import wave

BLOOM, BURNT, LONG = 0.75, 2.15, 4.2                       # seconds: it begins to burn, nothing is left (the same names in src/ui/cards.js); in all
FIRE, SUNG = 0.075, 0.13                                   # as loud as


def main():
    root, voices, n, rnd = sys.argv[1], sys.argv[2], int(LONG * SR), np.random.default_rng(11); T = np.arange(n) / SR
    def at(folder, midi, start=''):
        p = min(glob.glob(os.path.join(folder, start + '*')), key=lambda p: abs(pitch(p) - midi)); return p, 2 ** ((midi - pitch(p)) / 12)
    pitch = lambda p: float(os.path.basename(p).replace('ahh_', '').rsplit('.', 1)[0])
    turned = lambda x, r: np.interp(np.arange(0, len(x) - 1, r), np.arange(len(x)), x)
    def lay(to, x, t, gain, pan=0.0):
        i = int(t * SR); x = x[:n - i]
        for c, g in enumerate((np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4))): to[c, i:i + len(x)] += x * g * gain
    def bell(midi): p, r = at(os.path.join(root, 'clochettes'), midi); return turned(np.load(p).astype(float), r)

    # The fire: what cracks in the recording, taken one by one, few at first, many in the middle, few at the end.
    raw = sosfiltfilt(butter(2, 1100, 'high', fs=SR, output='sos'), np.load(os.path.join(root, 's', 'feu.npy')).astype(float)); e = np.sqrt(np.convolve(raw ** 2, np.ones(90) / 90, 'same')); peaks, floor = [], np.median(e)
    for i in np.argsort(e)[::-1]:
        if len(peaks) >= 170: break
        if 900 < i < len(raw) - 4000 and all(abs(i - j) > 1500 for j in peaks): peaks.append(int(i))
    fire, glow, burns = np.zeros((2, n)), np.zeros((2, n)), BURNT - BLOOM; k = 0; t = BLOOM - 0.04
    while t < BURNT + 0.12:
        u = (t - BLOOM) / burns; x = raw[peaks[k] - 130:peaks[k] + 1500].copy(); x *= np.exp(-np.maximum(np.arange(len(x)) - 200, 0) / 380); x[:60] *= np.linspace(0, 1, 60); x /= np.abs(x).max(); g, pan = 0.18 + 0.82 * rnd.random() ** 2.6, rnd.random() * 1.5 - 0.75
        lay(fire, x, t, g, pan)
        if g > 0.55: y = bell((86, 93, 98, 91, 81)[k % 5]); m = int(0.5 * SR); y = y[:m] * np.exp(-np.arange(min(m, len(y))) / (0.11 * SR)); lay(glow, y, t, 0.075 * g, pan)
        k += 1; t += (0.005 + 0.022 * rnd.random() ** 1.5) / (0.3 + 0.7 * np.sin(np.pi * min(1, max(0.06, u * 0.92))))
    hiss = raw[SR * 6:SR * 6 + n] / (np.sqrt((raw ** 2).mean()) * 9); body = np.clip((T - BLOOM + 0.1) / 0.4, 0, 1) * np.clip((BURNT + 0.15 - T) / 0.5, 0, 1); fire += np.clip(hiss, -0.4, 0.4) * body * 0.4
    dry = fire + glow; burnt = np.stack([dry[c] * 0.8 + fftconvolve(dry[c], stone(1.6, c))[:n] * 0.5 for c in range(2)]); burnt *= FIRE / loud(burnt.mean(0), SR)

    # The voices: D and A, in two octaves. They open softly, hold for a moment, and the stone keeps them a little.
    sung = np.zeros((2, n)); from_ = int((BURNT - 0.10) * SR)
    for midi, g, late in ((62, 0.5, 0), (69, 1.0, 0), (74, 0.85, 0.03), (81, 0.34, 0.07)):
        p, r = at(voices, midi, 'ahh_'); w = wave.open(p); x = np.frombuffer(w.readframes(-1), '<i2').reshape(-1, 2).T / 32768; r *= w.getframerate() / SR; x = np.stack([turned(c, r) for c in x])[:, int(0.05 * SR):int(1.5 * SR)]
        t = np.arange(x.shape[1]) / SR; x *= np.sin(np.clip(t / 0.22, 0, 1) * np.pi / 2) ** 2 * np.where(t < 0.55, 1, np.exp(-(t - 0.55) / 0.24)) * g / loud(x.mean(0), SR); i = from_ + int(late * SR); m = min(x.shape[1], n - i); sung[:, i:i + m] += x[:, :m]
    breath = np.zeros((2, n)); p, r = at(voices, 62, 'ahh_'); w = wave.open(p); x = np.frombuffer(w.readframes(-1), '<i2').reshape(-1, 2).T / 32768; x = np.stack([turned(c, r * w.getframerate() / SR) for c in x])[:, int(0.3 * SR):int(1.3 * SR)]; t = np.arange(x.shape[1]) / SR
    breath[:, :x.shape[1]] = x * np.clip(t / 0.75, 0, 1) ** 2.5 * np.clip((1.0 - t) / 0.25, 0, 1) * 0.16 / loud(x.mean(0), SR)      # so far away that one hears only that something is coming
    sung += breath; cut = butter(2, 170, 'high', fs=SR, output='sos'); soft = butter(1, 5200, 'low', fs=SR, output='sos'); sung = np.stack([sosfilt(soft, sosfilt(cut, c)) for c in sung]); sung = np.stack([sung[c] * 0.6 + fftconvolve(sung[c], stone(2.6, c))[:n] * 0.9 for c in range(2)]); sung *= SUNG / loud(sung.mean(0), SR)

    out = burnt + sung; m = int(0.8 * SR); out[:, -m:] *= np.cos(np.linspace(0, np.pi / 2, m)) ** 2; out[:, :200] *= np.linspace(0, 1, 200); top = np.abs(out).max(0); out *= np.minimum(1, 0.9 / np.maximum(top, 1e-9))
    e = np.sqrt((out ** 2).mean(0)); print(k, 'crackles, peak', round(float(np.abs(out).max()), 2), 'every 0.1 s:', *[f'{20 * np.log10(np.sqrt((e[i:i + 4410] ** 2).mean()) + 1e-9):.0f}' for i in range(0, n - 4409, 4410)]); writes('rise.mp3', out, '128k')


if __name__ == '__main__': main()
