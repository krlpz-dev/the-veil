"""The air of each land: a wind that breathes, a few notes far away, and now and then something further on. public/assets/audio/amb_<land>_<n>.mp3 and far_<land>.mp3, and their lines in loops.json.

    python3 tools/airs.py <folder of the sounds> [name of a piece...]

All instruments and sounds are recorded, CC0 (VCSL, VSCO 2 CE, OpenGameArt, FSD50K), and set in a great deal of stone or air. Each piece lasts 84 seconds and goes round: wind, notes and echo are all written modulo its length, so its end joins its beginning.
What is heard far away (a wolf, a stone that falls, a shutter) is not in the piece: the game draws one of them now and then (src/game/distant.js). Those that belong together, less than four seconds apart, stay together.
A line of the score: « harpe:-.2 D3@4 A3@5.2-3 » = instrument:side, note@second, then decibels more or less.
Needs numpy, scipy and ffmpeg.
"""
import glob, json, os, re, subprocess, sys, zlib
import numpy as np
from scipy.signal import butter, sosfilt

SR, DUR = 44100, 84
N = SR * DUR
F = np.fft.rfftfreq(N, 1 / SR)
T = np.arange(N) / SR
PC = {n: i for i, n in enumerate('C C# D D# E F F# G G# A A# B'.split())}
midi = lambda n: PC[n[:-1]] + 12 * (int(n[-1]) + 1)
db = lambda v: 10 ** (v / 20)
low = lambda f, k=1: butter(k, f, fs=SR, output='sos')
SONS = '.'

def even(x, sec=.15):
    """As loud as one another to the ear, once distance has taken the high notes."""
    h = sosfilt(butter(1, 200, 'high', fs=SR, output='sos'), x); w = min(len(x) - 1, int(sec * SR)); q = np.cumsum(np.r_[0, h * h])
    return x / np.sqrt((q[w:] - q[:-w]).max() / w)

# instrument: level, distance, how it comes, how long it is kept, how round (Hz)
INST = dict(harpe=(-23, .45, 0, 7, 5000), harpe2=(-23, .45, 0, 7, 5000), psalterion=(-26, .55, 0, 5, 4200), clavecin=(-27, .6, 0, 5, 3200),
            archet=(-31, .75, .8, 4.5, 2600), flutebasse=(-26, .6, .12, 5, 3000), flute=(-28, .7, .12, 5, 2800), orgue=(-31, .8, 1.2, 7, 1800),
            verre=(-31, .7, 1.5, 9, 3000), lames=(-28, .6, .8, 8, 3500), clochettes=(-29, .65, 0, 6, 4000), contrebasse=(-28, .5, .9, 8, 2200),
            violoncelles=(-28, .7, 1.4, 7, 1900), altos=(-30, .75, 1.6, 7, 2200), cor=(-28, .85, .25, 6, 1700), corouvert=(-29, .92, .4, 6, 1300), basson=(-28, .7, .3, 6, 1900))
SHORT = dict(loup1=-31, loup2=-31, corbeau1=-35, corbeau2=-35, mouette1=-37, mouette2=-37, mouette3=-37, chauvesouris1=-40, chauvesouris2=-40, rat1=-40, rat2=-41,
             goutte1=-31, goutte2=-31, goutte3=-32, cloche1=-29, cloche2=-30, gong=-29, gong2=-33, timbale=-31, tambour=-28, secousse=-30, tonnerre=-31, enclume1=-32, enclume2=-32, bete=-35, bete2=-35)
ROOM = dict(foret=(4.8, .045), dehors=(5.6, .06), pierre=(6.8, .035), grotte=(8.5, .05), rue=(4.6, .04))


class Track:
    def __init__(self, name, room, wind=-41, tone=1.0):
        self.r = np.random.default_rng(zlib.crc32(name.encode())); self.room = ROOM[room]
        self.dry = np.zeros((2, N)); self.wet = np.zeros((2, N)); self.bank = {}
        if wind is not None: self.air(wind + dict(pierre=9, grotte=9, rue=7).get(room, 4), tone)

    def get(self, inst, note):
        if inst not in self.bank: self.bank[inst] = sorted((float(p.split('/')[-1][:-4]), p) for p in glob.glob(f'{SONS}/{inst}/*.npy'))
        m, p = min(self.bank[inst], key=lambda s: abs(s[0] - note)); return np.load(p).astype(float), 2 ** ((note - m) / 12)

    def speed(self, x, k):
        return x if abs(k - 1) < 1e-4 else np.interp(np.arange(0, len(x) - 1, k), np.arange(len(x)), sosfilt(low(min(.45 * SR / k, 20000), 4), x) if k > 1.02 else x)

    def put(self, x, at, level, pan, far):
        i = int(at * SR) % N; a = (np.clip(pan, -1, 1) + 1) * np.pi / 4; x = x[:N]; k = min(len(x), N - i)
        for c, g in enumerate((np.cos(a), np.sin(a))):
            for bus, w in ((self.dry, g * 1.41 * (1 - .9 * far)), (self.wet, (.45 + .55 * g) * (.35 + .5 * far))):
                y = x * w * db(level); bus[c, i:i + k] += y[:k]; bus[c, :len(x) - k] += y[k:]

    def fade(self, x, a, b):
        i, o = min(int(a * SR), len(x) // 2), min(int(b * SR), len(x) // 2); x = x.copy()
        if i: x[:i] *= np.sin(np.linspace(0, np.pi / 2, i)) ** 2
        if o: x[-o:] *= np.cos(np.linspace(0, np.pi / 2, o)) ** 2
        return x

    def slow(self, fastest, power=1.0):
        y = sum(self.r.normal() / np.sqrt(j) * np.cos(2 * np.pi * j * T / DUR + self.r.uniform(0, 6.3)) for j in range(1, int(fastest * DUR) + 1))
        return ((y - y.min()) / (y.max() - y.min())) ** power

    def air(self, level, tone):
        """The wind, dull: it breathes, it does not hiss."""
        gust = self.slow(.08); lf = np.log2(np.maximum(F, 1))
        for lo, hi, p, lev in ((80, 170, .6, 0), (170, 340, 1.4, -2), (320, 620, 2.6, -8)):
            sh = np.exp(-((lf - np.log2(np.sqrt(lo * hi) * tone)) / .55) ** 2)
            for c in range(2):
                y = np.fft.irfft(sh * (self.r.normal(size=len(F)) + 1j * self.r.normal(size=len(F))), N)
                self.dry[c] += y / y.std() * (.25 + .75 * gust ** p) * (.75 + .5 * self.slow(.05)) * db(level + lev)

    # --- the score
    def notes(self, line):
        head, *ev = line.split(); inst, pan = (head.split(':') + ['0'])[:2]; lev, far, up, keep, bright = INST[inst]
        for e in ev:
            n, t, g = re.match(r'([A-G]#?\d)@([\d.]+)([+-][\d.]+)?$', e).groups(); x, k = self.get(inst, midi(n))
            x = self.speed(x, k * 2 ** (self.r.normal() * 3 / 1200))[:int(keep * SR)]; x = sosfilt(low(bright), self.fade(x, up, min(keep * .55, 3.2)))
            self.put(x, float(t) + self.r.normal() * .025, lev + float(g or 0), float(pan) + self.r.normal() * .05, far)

    def sounds(self, line):
        for e in line.split():
            n, k, t, g, p = re.match(r'(\w+?)(?:\*([\d.]+))?@([\d.]+)([+-][\d.]+)?(?::(-?[\d.]+))?$', e).groups()
            x = self.speed(np.load(f'{SONS}/s/{n}.npy').astype(float), float(k or 1)); far = .55 if n in ('gong', 'cloche1', 'cloche2', 'timbale', 'secousse') else .86
            self.put(even(sosfilt(low(2600 if far > .8 else 3500), self.fade(x, .01, .15))), float(t), SHORT.get(n, -34) + float(g or 0), float(p or 0), far)

    def swell(self, names, at, dur, level, pan=0, rate=.55, cut=2200, far=.8, dens=1.4):
        """A wave of small sounds melted together: leaves that move, a far fire, the sea, canvas."""
        L = int(dur * SR); y = np.zeros(L + SR * 40); t = 0.0; names = names.split()
        while t < dur:
            x = self.speed(np.load(f'{SONS}/s/{names[self.r.integers(len(names))]}.npy').astype(float)[:SR * 12], rate * self.r.uniform(.85, 1.15)); x = self.fade(x, len(x) / SR * .4, len(x) / SR * .5)
            i = int(t * SR); y[i:i + len(x)] += x * self.r.uniform(.6, 1); t += len(x) / SR / dens / 2
        y = y[:L] * np.sin(np.linspace(0, np.pi, L)) ** 2
        y = even(sosfilt(low(cut, 2), y), .8); self.put(y, at, level + 2, pan, far); self.put(sosfilt(low(cut * .7), y), at + .23, level - 2, -pan, far)

    def mix(self):
        tail, pre = self.room; L = int(tail * 1.25 * SR); t = np.arange(L) / SR; out = np.zeros((2, N)); W = [np.fft.rfft(w) for w in self.wet]
        for c in range(2):
            ir = np.zeros(L)
            for lo, hi, k, g in ((90, 300, .9, .8), (300, 900, 1, 1), (900, 2200, .75, .6), (2200, 5000, .45, .3)):
                ir += sosfilt(butter(2, (lo, hi), 'band', fs=SR, output='sos'), self.r.normal(size=L)) * np.exp(-6.9 * t / (tail * k)) * (1 - np.exp(-t / .09)) * g
            ir /= np.sqrt((ir ** 2).sum()); H = np.fft.rfft(np.concatenate([np.zeros(int((pre + .004 * c) * SR)), ir]), N)
            out[c] = self.dry[c] + np.fft.irfft((.8 * W[c] + .2 * W[1 - c]) * H, N) * db(6)
        S = np.fft.rfft(out) / (1 + (42 / np.maximum(F, .01)) ** 4); S[:, 0] = 0
        return np.fft.irfft(S, N)


FEU = 'feuilles3 feuilles6 feuilles7 feuilles8 feuilles13 feuilles14'
MER = 'vague1 vague2 vague3 vague4'
# name: (place, wind, colour of the wind), notes, sounds, swells (sounds, second, how long, level, side, rate, Hz)
P = {
 'foret-1-le-sentier': (('foret', -40, 1), ['harpe:-.15 D3@4 A3@5.3-2 E4@7-4 G3@21-1 D4@22.6-3 D3@43 A3@44.2-2 B3@45.5-4 E4@47.4-3 C3@63-1 G3@64.6-3', 'flutebasse:.3 E4@30-1 D4@34.2-3 A3@72-2', 'contrebasse:0 D2@14-2 C2@55-3'],
   'loup1@36.5:.8 hibou2@57:-.7 herbes*.8@26:.6 brindille1@27.1-2:.65 brindille2@27.9-4:.7 arbre*.7@67-1:-.6', [(FEU, 9, 12, -34, -.4), (FEU, 48, 14, -33, .5), (FEU, 74, 9, -37, 0)]),
 'foret-2-dans-l-ombre': (('foret', -38, .85), ['contrebasse:-.1 D2@3 D#2@24-2 D2@46 A1@67-1', 'lames:.3 A3@13-1 E4@37-3 D4@58-2', 'psalterion:-.35 A4@31-2 D5@32.6-4 A4@76-3'],
   'tronc1*.6@10-1:-.7 tronc1*.6@10.8-3:-.7 tronc1*.52@17.5-4:.8 bete*.75@41:.75 herbes*.7@50.5:-.7 feuilles15*.8@51.4:-.6 herbes*.75@52.3-3:-.45 brindille2@52.9-2:-.4 loup2@61.5-2:-.85 arbre*.55@20-1:.4', [(FEU, 27, 11, -36, .4), (FEU, 62, 12, -36, -.4)]),
 'foret-3-l-appel': (('foret', -40, 1.1), ['corouvert:.5 D3@6 A3@8.4-1 D3@49 G3@51.2-2 A3@53.6-1', 'flute:-.4 E4@22-1 A4@25.4 B4@28.6-3 D4@66-1 E4@69.4-2', 'harpe2:.1 D3@37 A3@38.3-2 E4@39.9-3 G2@77-2 D3@78.3-3'],
   'loup2@14.5:-.8 hibou@43.5:.7 feuilles1*.8@32:-.6 feuilles5*.8@33-2:-.5 arbre*.6@59:.5', [(FEU, 1, 11, -36, .4), (FEU, 40, 13, -34, -.5), (FEU, 60, 10, -37, .3)]),
 'village-1-les-cendres': (('rue', -39, .95), ['archet:-.3 E4@6 B4@10-2 A4@46-1 F#4@50-3', 'harpe:.15 E2@17-1 B2@18.3-2 F#3@20-3 A2@60-1 E3@61.4-2', 'contrebasse:0 E2@33-1 D2@74-2'],
   'planche1*.8@26:-.6 chute*.9@41-1:.7 pierres1*.8@42.4-3:.65 corbeau1@54-1:-.7', [('feu', 8, 24, -34, .5, .85, 1300), ('feu', 47, 26, -34, -.4, .85, 1300)]),
 'village-2-porte-battante': (('rue', -37, .85), ['violoncelles:.1 E2@4 F2@27-3 E2@52', 'clavecin:-.3 B3@14 E4@15.5-2 B3@40-1 F#4@41.8-3 A3@66-1 E4@67.7-3', 'lames:.4 E4@33-3 B3@76-2'],
   'gond*.8@9:.6 claque1*.8@11.6-2:.6 chien*.85@46-1:.8 chien*.9@47.1-4:.8 gond*.7@58-2:.6 claque1*.8@61-4:.6 loup2*.95@79.5-4:-.8', [('feu', 18, 20, -36, -.6, .8, 1000), ('toile1 toile2', 36, 8, -36, .5, .8)]),
 'falaises-1-le-bord': (('dehors', -35, 1.05), ['corouvert:-.4 A2@7 E3@9.6-1 A2@50 D3@52.4-1 E3@55-1', 'flute:.35 B3@24 E4@27.4-1 A4@70-2', 'harpe:0 A2@37 E3@38.4-2 B3@40-3'],
   'pierres3*.8@18:.6 pierres2*.7@18.8-4:.65 mouette1*.85@32-1:-.8 corbeau1*.95@62-1:.7', [(MER, 2, 16, -34, .3, .42, 700), (MER, 23, 18, -33, -.3, .42, 700), (MER, 45, 16, -34, .4, .42, 700), (MER, 65, 18, -33, -.2, .42, 700)]),
 'falaises-2-le-vide-en-dessous': (('dehors', -34, .8), ['contrebasse:0 A1@5 B1@30-2 A1@58', 'lames:-.3 E4@16-1 B3@42 F#4@73-3', 'clochettes:.35 E5@20-2 B4@22-3 A4@49-2 E5@51.2-4'],
   'eboulis*.7@36-3:.6 ailes*1.1@26:-.6 mouette3*.8@66-1:.8 secousse*.8@44-3:0', [(MER, 0, 20, -33, -.3, .36, 520), (MER, 28, 20, -33, .3, .36, 520), (MER, 56, 20, -33, 0, .36, 520)]),
 'crypte-1-les-niches': (('pierre', -46, .8), ['orgue:0 D3@5 A3@7-2 E3@36-1 A3@38.5-3 D3@66 G3@68.5-2', 'psalterion:.3 D4@20 A4@21.6-2 G4@51-1 D5@53-3'],
   'goutte1*.8@13:-.5 goutte2*.9@29.5:.7 rat1@44:-.7 rat2@44.5-2:-.65 dalle*.7@58-1:.5 goutte3*.8@75:-.6', []),
 'crypte-2-quelqu-un-a-ferme': (('pierre', -45, .7), ['contrebasse:-.1 D2@4 D#2@28-3 C2@55-1', 'clochettes:.3 A4@17 D5@19-3 A4@47-1 E5@49.2-4', 'altos:0 A3@38-2 G3@72-2'],
   'cloche2*.75@10-3:0 fer*.7@24-1:.7 goutte2*.8@44:-.6 meule*.6@61-2:-.6 pierres4*.7@63-3:-.6 bete2*.7@79-3:.8', []),
 'cavernes-1-l-eau': (('grotte', -47, .8), ['verre:-.3 D5@4-1 A4@22 E5@47-2 A4@69-1', 'clochettes:.25 A4@13 E5@14.8-3 D4@35-1 A4@37-3 B4@59-2', 'flutebasse:0 D3@28-1 E3@76-2'],
   'goutte1@8:-.6 goutte2@11.5-2:.6 goutte3@18:.3 goutte2*.85@33:-.7 goutte1*1.1@51:.5 pierres1*.7@55:.7 goutte3*.75@73:.6 chauvesouris1*.8@66:-.7', [('eau1 eau2', 38, 14, -40, .5, .4, 900)]),
 'cavernes-2-sous-le-noir': (('grotte', -44, .65), ['contrebasse:0 C2@5 D2@31-1 C2@60', 'lames:.3 G3@18-1 D4@44-2 A3@74-2', 'harpe2:-.25 G2@25-1 D3@26.6-3 C3@52 G3@53.8-3'],
   'secousse*.65@11-1:0 pierres3*.7@14-1:.6 pierres2*.65@15.2-4:.6 chauvesouris2*.8@36:-.8 chauvesouris1*.85@37.3-3:-.4 bete*.6@47.5-2:.8 goutte2*.8@21:-.6 eboulis*.6@66-4:-.6', []),
 'greve-1-la-mer-partie': (('dehors', -37, 1), ['flutebasse:-.2 G3@6 D4@9.8-2 A3@44 C4@48-2', 'harpe:.2 G2@24 D3@25.4-2 A3@27.2-3 F3@64-1 C4@65.6-3', 'altos:0 D4@34-3 G3@75-2'],
   'mouette1*.8@17:.8 bois*.7@39-1:-.7 chaine*.75@41-3:-.65 arbre*.5@70-2:.6', [(MER, 2, 18, -36, .3, .4, 800), (MER, 30, 20, -35, -.3, .4, 800), (MER, 60, 20, -36, .2, .4, 800)]),
 'greve-2-les-coques': (('dehors', -38, .85), ['corouvert:.4 G2@8 D3@10.8-1 C3@52-1 D3@54.6-1', 'lames:-.3 A3@22-1 D4@40-2 G3@68-1', 'psalterion:.2 D5@30-2 A4@31.7-2 G4@61-2 C5@62.9-4'],
   'planche2*.65@15:.6 treuil2*.65@19-3:.65 mouette3*.75@46-2:.8 tole2*.7@58-3:-.6 mouette1*.7@80-4:-.8', [('eau1 eau2', 4, 12, -38, -.4, .5, 1100), (MER, 24, 20, -36, .4, .36, 600), (MER, 56, 20, -36, -.3, .36, 600)]),
 'camp-1-les-bannieres': (('dehors', -36, .95), ['corouvert:-.45 D3@8 A3@10.6-1 D3@56 E3@58.6-1', 'contrebasse:0 D2@24-1 G1@44-2 D2@72-2', 'harpe:.2 A2@34-1 E3@35.5-2 G3@37.2-3'],
   'tambour*.7@4-1:.6 tambour*.7@5.4-4:.6 corbeau1@17:.7 chaine*.85@30-1:-.6 loup1*.95@77.5-3:.8', [('toile1 toile2', 12, 11, -33, -.5, .75), ('toile1 toile2', 46, 12, -33, .5, .7), ('feu', 26, 18, -37, .6, .85, 1100)]),
 'camp-2-la-derniere-nuit': (('dehors', -38, .85), ['violoncelles:0 D2@5 A2@8-3 G2@48-1 D3@51-4', 'flute:-.35 A3@21 D4@24.4-1 E4@66-2', 'psalterion:.3 G4@37-1 A4@38.6-3 D4@77-2'],
   'timbale@14-4:0 chien*.8@34-2:-.8 ailes*1.1@43-1:.5 treuil2*.8@59-2:-.6 corbeau1*.9@72.5-3:-.7', [('feu', 2, 26, -35, .4, .85, 1200), ('feu', 44, 24, -35, -.4, .85, 1200), ('toile1 toile2', 28, 9, -36, .5, .7)]),
 'domaine-1-les-allees': (('foret', -41, 1), ['clavecin:-.2 A3@5 E4@6.6-1 B3@8.4-3 D4@32 A3@33.8-2 G3@58 D4@59.7-2 E4@61.6-3', 'lames:.3 E4@18-2 A3@46-1', 'contrebasse:0 A1@24-2 G1@72-2'],
   'chouette@13:.7 portail2*.75@39-2:-.7 feuilles13*.7@51-1:.6 brindille1*.9@51.9-3:.6 hibou@66:-.7', [(FEU, 20, 12, -36, -.4), (FEU, 62, 13, -35, .4)]),
 'domaine-2-la-lampe': (('foret', -40, .85), ['altos:0 E3@4 B3@7-2 D3@50 A3@53-2', 'harpe:.2 A2@20 E3@21.3-2 B3@23-3 D3@64-1 A3@65.6-3', 'clochettes:-.3 E5@35-1 F#5@37-3 B4@76-2'],
   'gond*.75@14-1:.6 corbeau2*.95@28-1:-.8 ailes*1.2@43-2:-.5 portail2*.65@59-4:.7 loup2@70-4:-.85', [(FEU, 9, 11, -37, .4), (FEU, 44, 12, -36, -.4)]),
 'ville-1-les-volets': (('rue', -41, .95), ['altos:-.15 G3@5 D4@8-2 A3@47 E4@50-3', 'psalterion:.3 D4@19 G4@20.5-2 A4@38-1 E4@62-1 B4@63.8-4', 'contrebasse:0 G1@28-2 A1@71-2'],
   'cloche1*.8@12-3:.4 gond*.85@25-1:-.7 claque2*.8@27.6-2:-.7 rat1@34-1:.6 chien*.95@43-1:.8 chien@44-3:.8 chien*.95@44.8-5:.8 porte2*.8@76-1:.7', [('toile1 toile2', 31, 8, -38, -.5, .7)]),
 'ville-2-personne-aux-fenetres': (('rue', -39, .8), ['violoncelles:0 A2@4 A#2@27-4 A2@51', 'clavecin:-.3 E4@15 B3@16.8-2 E4@40-2 D4@41.6-2 A3@67 E4@68.8-3', 'verre:.35 A4@32-2 E5@75-3'],
   'planche2*.75@10:.6 treuil1*.8@36-2:-.7 rat2@47-1:-.6 rat1@47.6-2:-.55 fer*.75@61-2:.7', [('feu', 42, 18, -39, .6, .85, 900)]),
 'forges-1-les-hauts-fourneaux': (('pierre', -39, .7), ['violoncelles:0 C2@6 G2@9-3 D2@48 A2@51-3', 'harpe2:-.2 G2@24 D3@25.6-2 C3@66-1 G3@67.8-3', 'gong'][:2],
   'gong@16-3:0 enclume1*.8@20-1:.7 enclume1*.8@21.6-3:.7 enclume1*.79@23.3-5:.7 treuil1*.7@37-1:-.6 tole3*.7@42-1:.6 secousse*.7@58-3:0', [('feu', 2, 28, -32, .4, .7, 800), ('feu', 34, 28, -32, -.4, .7, 800), ('feu', 62, 22, -33, .2, .7, 800)]),
 'forges-2-le-metal-refroidit': (('pierre', -40, .65), ['contrebasse:0 C2@4 C#2@29-3 C2@57', 'lames:.3 G3@15-1 D4@42-2 G3@70-1', 'cor:-.4 C3@34-1 G3@36.6-2'],
   'gong2*.7@10-1:-.4 enclume2*.7@22-1:.7 enclume2*.7@23.8-4:.7 treuil2*.7@48:.6 bete2*.6@63-3:.8 meule*.7@76-3:-.6', [('feu', 12, 26, -34, -.4, .65, 700), ('feu', 50, 28, -34, .4, .65, 700)]),
 'abbaye-1-les-vitraux': (('pierre', -41, 1), ['orgue:0 G3@5-1 D4@8-2 A3@44 E4@47-3', 'harpe:.2 G2@22 D3@23.4-2 A3@25.2-3 C3@62-1 G3@63.7-2', 'clochettes:-.3 D5@33-1 A4@35-3 E5@73-3'],
   'cloche1*.75@14-2:0 ailes*1.1@29:.6 pierres1*.8@40-1:-.6 hibou2@53:.7', [(FEU, 54, 12, -38, -.4)]),
 'abbaye-2-le-clocher': (('pierre', -38, .85), ['flute:-.3 D4@8 A4@11.4-1 G4@50-1 E4@53.4-1', 'altos:.1 G3@24-1 A3@40-1 D3@70', 'psalterion:.3 D5@31-2 B4@32.8-3 A4@76-2'],
   'cloche2*.65@3-1:.2 cloche2*.65@45-3:.2 bois*.6@17-1:.6 treuil2*.7@20-3:.5 corbeau1@36-1:-.7 pierres2*.75@64-1:-.6 loup1*.95@80-5:.85', [(FEU, 60, 11, -39, .4)]),
 'ruines-1-les-pierres-debout': (('dehors', -37, 1), ['harpe:-.15 D3@4 G3@5.4-2 A3@7-3 F3@41 C4@42.6-2 G3@44.4-4', 'corouvert:.45 D3@23 A3@25.6-1 G2@64 D3@66.6-1', 'altos:0 A3@54-2'],
   'pierres3*.8@14:.6 pierres1*.75@15-3:.6 corbeau1@33-1:-.7 loup2@48:.8 ailes*1.15@75-1:.5', [(FEU, 28, 11, -37, .4), (FEU, 70, 11, -37, -.4)]),
 'ruines-2-la-brume': (('dehors', -36, .8), ['contrebasse:0 D2@5 E2@33-2 D2@61', 'verre:-.3 A4@17-1 E5@45-2', 'flutebasse:.3 G3@25 A3@28.8-1 D3@52-1 E3@72-2'],
   'eboulis*.65@11-4:-.7 hibou@21:.7 bete*.7@38.5-2:-.8 pierres2*.7@49-1:.6 arbre*.55@57-2:.6', [(FEU, 38, 12, -38, .3)]),
 'cour-1-sous-la-voute': (('pierre', -44, .85), ['altos:0 D3@5 A3@8-2 G3@47-1 D4@50-3', 'harpe2:.2 D3@21 A3@22.5-2 E4@24.3-4 G2@65-1 D3@66.6-3', 'lames:-.3 A3@35-2'],
   'porte1*.75@13-1:.7 claque2*.7@15-2:.7 goutte2*.85@29:-.6 chaine*.75@40-1:.6 pierres4*.75@58-1:-.6 fer*.65@77-2:-.7', []),
 'cour-2-la-garde-absente': (('pierre', -43, .7), ['violoncelles:.1 D2@4 C2@29-1 D2@56', 'cor:-.4 D3@16 A3@18.6-2 G3@68-1', 'psalterion:.3 A4@38-1 E4@39.7-2 D4@75-2'],
   'tambour*.6@10-2:0 treuil1*.7@24-1:.6 tole3*.65@34-3:-.7 goutte1*.8@45:.6 rat1@63-1:.7 rat2@63.5-3:.7', [('feu', 30, 20, -39, .5, .85, 900)]),
}
for k in P: P[k] = (P[k][0], [n for n in P[k][1] if ' ' in n], *P[k][2:])

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'public/assets/audio')
LOW, PAD, LOUD = 16000, .25, .8                             # nothing is higher than 8 kHz in there; seconds of itself before and after, so that no player falls beside it; its gain in the game


def writes(name, x, rate):
    x = np.atleast_2d(x); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', str(len(x)), '-i', '-', '-ar', str(LOW), '-c:a', 'libmp3lame', '-b:a', rate, f'{OUT}/{name}.mp3'], input=x.T.astype(np.float32).tobytes(), check=True)


def groups(line):
    """What is less than four seconds after the one before belongs with it."""
    all_ = []
    for e in sorted(line.split(), key=lambda e: float(re.search(r'@([\d.]+)', e).group(1))):
        at = float(re.search(r'@([\d.]+)', e).group(1))
        if all_ and at - all_[-1][-1][0] < 4: all_[-1].append((at, e))
        else: all_.append([(at, e)])
    return all_


def piece(name):
    """The piece without what is far, and each of the far ones alone, as loud as they were together."""
    head, notes, sounds, swells = P[name]; t = Track(name, *head)
    for l in notes: t.notes(l)
    for s in swells: t.swell(*s)
    bed = t.mix(); all_ = []
    for g in groups(sounds):
        a = Track(name, head[0], None); a.sounds(' '.join(e.replace(f'@{re.search(r"@([0-9.]+)", e).group(1)}', f'@{at - g[0][0] + .05:.2f}') for at, e in g)); all_.append(a.mix())
    whole = bed.copy()
    for g, y in zip(groups(sounds), all_): whole += np.roll(y, int(g[0][0] * SR), 1)
    k = min(db(-23.5) / np.sqrt((whole ** 2).mean()), .6 / abs(whole).max()); far = []
    for y in all_:
        y = y * k; e = abs(y).max(0); w = SR // 20; m = e[:len(e) // w * w].reshape(-1, w).max(1); on = np.nonzero(m > max(m.max() * db(-38), db(-62)))[0]; y = y[:, :min((on[-1] + 1) * w, SR * 14)]; o = SR // 2; y[:, -o:] *= np.linspace(1, 0, o) ** 2
        side = (np.sqrt((y[1] ** 2).mean()) - np.sqrt((y[0] ** 2).mean())) / (np.sqrt((y ** 2).mean()) + 1e-9); far.append((y.mean(0) * 1.2, float(np.clip(side * 1.6, -.7, .7))))
    p = int(PAD * SR); land, n = name.split('-')[:2]; writes(f'amb_{land}_{n}', np.concatenate([bed[:, -p:], bed, bed[:, :p]], 1) * k, '48k')
    print(f'{name:34s} {20 * np.log10(np.sqrt(((bed * k) ** 2).mean())):.1f} dB, seam {abs(bed[:, 0] - bed[:, -1]).max() * k:.4f}, far ones {[round(len(y) / SR, 1) for y, _ in far]}', flush=True); return land, int(n), far


if __name__ == '__main__':
    from multiprocessing import Pool
    SONS = sys.argv[1]; book = f'{OUT}/loops.json'; table = json.load(open(book)); lands = {}
    with Pool(4) as pool: done = pool.map(piece, sys.argv[2:] or list(P), 1)
    for land, n, far in done: table[f'amb_{land}_{n}'] = {'file': f'amb_{land}_{n}.mp3', 'loopStart': PAD, 'loopEnd': PAD + DUR, 'gain': LOUD, 'rate': LOW}; lands.setdefault(land, []).extend(far)
    if not sys.argv[2:]:
        for land, far in lands.items():
            gap = np.zeros(int(.12 * SR)); out, at, takes = [gap], len(gap), []
            for y, side in far: takes.append([round(at / SR, 3), round(len(y) / SR, 3), round(side, 2)]); out += [y, gap]; at += len(y) + len(gap)
            writes(f'far_{land}', np.concatenate(out), '40k'); table[f'far_{land}'] = {'file': f'far_{land}.mp3', 'gain': LOUD, 'rate': LOW, 'takes': takes}; print(f'far_{land} {at / SR:.0f} s, {len(takes)}')
    json.dump(table, open(book, 'w'), separators=(',', ':'))
