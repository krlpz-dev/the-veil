"""What one hears when he takes a card and it goes up in stars (src/ui/cards.js): public/assets/audio/rise.mp3.

    python3 tools/rise.py <folder of the instruments>

Glass and strings that draw breath, a harp that climbs through them faster and faster, and at BLOOM all of it opens at once: chimes, glasses, an organ under them, and a high vault.
Every note is a recording, CC0 (VCSL and VSCO 2 CE, by Versilian Studios); the folder is `sons` of the places (instrument/pitch.npy, 44.1 kHz). The vault is the one of title.py.
Needs numpy, scipy and ffmpeg.
"""
import glob, os, sys
import numpy as np
from scipy.signal import butter, fftconvolve, sosfilt
from matter import loud
from title import SR, stone, writes

BLOOM, LONG, LEVEL = 0.70, 3.0, 0.15                       # seconds before it opens (BLOOM in src/ui/cards.js); seconds in all; as loud as


def main():
    root, n = sys.argv[1], int(LONG * SR); dry = np.zeros((2, n)); rnd = np.random.default_rng(4)
    def note(who, midi):
        p = min(glob.glob(os.path.join(root, who, '*.npy')), key=lambda p: abs(float(os.path.basename(p)[:-4]) - midi)); x = np.load(p).astype(float); r = 2 ** ((midi - float(os.path.basename(p)[:-4])) / 12)
        return np.interp(np.arange(0, len(x) - 1, r), np.arange(len(x)), x)
    def lay(x, at, gain, pan=0.0):
        i = int(at * SR); x = x[:n - i]
        for c, g in enumerate((np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4))): dry[c, i:i + len(x)] += x * g * gain
    # held(who, midi, gain): it swells until all of it opens, and goes away from there
    def held(who, midi, gain, pan, late=2.2, goes=0.55, more=1.0):
        x = note(who, midi); s = int(0.12 * SR); x = x[s:s + int(2.4 * SR)]; t = np.arange(len(x)) / SR; e = np.where(t < BLOOM, (t / BLOOM) ** late, (1 + (more - 1) * np.clip((t - BLOOM) / 0.05, 0, 1)) * np.exp(-np.maximum(t - BLOOM, 0) / goes)); lay(x * e, 0, gain, pan)
    for who, m, g, p in (('altos', 62, .30, -.4), ('altos', 69, .34, .4), ('altos', 74, .30, -.2), ('altos', 78, .24, .3), ('altos', 81, .20, 0), ('verre', 74, .34, .5), ('verre', 81, .34, -.5), ('verre', 86, .22, .2), ('lames', 86, .14, -.3)): held(who, m, g, p)
    for m, g in ((50, .22), (57, .18), (62, .18), (69, .12)): held('orgue', m, g, 0, late=4, goes=0.5, more=1.3)
    climb = (62, 66, 69, 74, 76, 78, 81, 86, 88, 90)       # D, and its ninth: open, nothing sad in it
    for i, m in enumerate(climb): lay(note('harpe', m), 0.08 + (BLOOM - 0.08) * (i / len(climb)) ** 0.8, 0.16 + 0.018 * i, -0.6 + 1.2 * i / len(climb))
    for m, at, g, p in ((74, 0, .55, 0), (81, .012, .42, -.4), (86, .03, .40, .4), (90, .07, .24, -.2)): lay(note('clochettes', m), BLOOM + at, g, p)
    # what falls back, very high, as the stars do
    for k in range(11): lay(note('clochettes', (93, 98, 90, 86, 95)[k % 5] - (12 if k % 5 == 4 else 0)), BLOOM + 0.12 + 0.105 * k + rnd.random() * 0.05, 0.11 * 0.82 ** k, rnd.random() * 1.6 - 0.8)
    out = np.zeros((2, n)); cut = butter(2, 120, 'high', fs=SR, output='sos'); soft = butter(1, 7500, 'low', fs=SR, output='sos')
    for c in range(2): x = sosfilt(soft, sosfilt(cut, dry[c])); out[c] = x * 0.75 + fftconvolve(x, stone(2.4, c))[:n] * 0.85
    out *= LEVEL / loud(out.mean(0), SR); k = int(1.1 * SR); out[:, -k:] *= np.cos(np.linspace(0, np.pi / 2, k)) ** 2; out[:, :200] *= np.linspace(0, 1, 200)
    e = np.sqrt((out ** 2).mean(0)); print('peak', round(float(np.abs(out).max()), 2), 'level every 0.1 s:', *[f'{20 * np.log10(np.sqrt((e[i:i + 4410] ** 2).mean()) + 1e-9):.0f}' for i in range(0, n - 4409, 4410)]); writes('rise.mp3', out, '128k')


if __name__ == '__main__': main()
