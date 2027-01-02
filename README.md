# The Veil

A short, cruel, painted dark fantasy rogue-lite for phones, played in the browser.

The night is seen from above. Everyone you meet used to be someone. You die in two or three wounds, and so do they. Every life is somebody else's: they wake where they were hiding, in what they slept in.

**Play:** https://krlpz-dev.github.io/the-veil/ (phone, upright or on its side, sound on)

Up to three can play the same life together: the icon at the bottom right of the title sends a link (`src/net`, `src/ui/party.js`). The phones speak to each other directly; a small service of ours (`server/`, at Cloudflare) introduces them, and carries their sealed words when they find no way to each other. Public relays are a spare. Two pages on one machine: `?wire=near`, or `?relay=ws://…` with a relay of your own.

## Controls

| | Phone | Desktop |
|---|---|---|
| Walk | left thumb. Wounds slow you down | arrows or WASD |
| Run | with nobody near, push the left thumb further the same way; bring it back a little to walk | R while walking |
| Strike | draw a line with the right thumb: its direction and its length are the blow | drag with the mouse |
| Combo | draw back the other way, until you are out of breath | the same |
| Heavy blow | rest the right thumb, wait, then draw | hold still, then drag |
| Parry | two quick taps with the left thumb, as the blow lands | right click or F |
| Step aside | in a fight, swipe left or right with the left thumb | Space |
| Drink, eat, bind a wound | touch the top right corner, then what you want. It takes both hands and a moment | 1, 2, 3 |
| Search | touch a chest, a bag, or somebody who does not move any more. What they were holding can be picked up the same way | click |
| Level up | touch the mark in the top left corner when nobody is near, then one of the three cards | click |
| Use an active card | touch it, on the right edge. It needs time before it is ready again | click |
| What you carry | touch the top of the screen, when nobody is near. Touch a thing to equip it, stow it or drop it, or carry it with your finger | Escape |

Every life opens on a few words about what happened before it. A touch brings the next ones, and Skip goes straight to the game.

Once somebody is close you keep your eyes on them: walk away from them and you walk backwards.

What decides a fight is where the weapon touches. The tip of the sword, the back for the dagger, the spear on someone who comes at you, the axe on an open wound. Villagers fight with their tools, and you can take them: each one has its own way of killing, and most of them break.

Six skills grow with what you do: strength, dexterity, breath, endurance, stealth and void. All of it fills one bar, and each full bar is a level that gives you one card out of three. There are fifty-two of them, some are rare, some can be improved, and cards of the same skill make each other stronger. They are listed in `src/data/cards.js`.

The longer a night lasts, the more you are looked at, and what looks at you sends people after you. Those are the only ones who learn: after two blows of the same kind they are ready for the third. Whoever you were when you died may still be sitting where you fell, with your clothes, your weapon and your habits.

## Two languages

The game speaks English and French. It starts in the language of the phone, and the corner at the bottom left of the title changes it. Each player of a shared game keeps his own.

All the words are in `src/data/texts.en.json` and `src/data/texts.fr.json`, with the same keys. Every new text goes in both files, and none in the code: `node --test tests/texts.test.js` names what is missing, and nothing is published until it is there. `?lang=fr` or `?lang=en` shows a language without keeping it.

## Run it

```
npm install
npm run dev
npm test
npm run build
```

Built with [three.js](https://threejs.org). Everything else (steel, bodies, light, physics, enemies) is written here in plain JavaScript, one small file per idea:

- `src/anim`, `src/combat`: skeletons, blades, and the exact path of the edge through a body
- `src/physics`: what falls, what rolls, what is cut off
- `src/gfx`: the painted night, its lights and its shadows
- `src/world`: how a night is laid out
- `src/actors`, `src/game`: the hands, the dead, and the run
- `src/ui`, `src/audio`: ink, threads and sound
- `tools`: how the paintings, bodies and movements are prepared

The body under the clothes comes from [MakeHuman](http://www.makehumancommunity.org) (CC0); what covers it was cut and sewn on it by `tools/wear_*.py`. The skull of the dead knight is that of [Vladimir Petkovic](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/ScatteringSkull) (CC0).

Fonts: Jacquard, IM Fell English, the figures of EB Garamond, Google Sans for the button of Google, and Jim Nightshade for the leaves of the old scholar, under the SIL Open Font License (see `public/assets/fonts`).
The women who sing when a card has burnt away: Fluid R3, by Frank Wen, under the MIT licence (`public/assets/audio/LICENSE-voices.txt`).
How the men and the women walk and run with free hands comes from the [CMU Graphics Lab Motion Capture Database](http://mocap.cs.cmu.edu), cleaned into one cycle each (`src/data/gaits.json`). It may be used in a product, not sold by itself.

## On Android, without a network

`android/build.sh v0.304 304` makes one file to install: the whole game, playable offline. No account, no ranking, nobody else to play with: `VEIL_APP=1` (src/app.js) says so where it matters, and the web page does not change. What it needs, and where its key is kept (never here), is written in the script.
