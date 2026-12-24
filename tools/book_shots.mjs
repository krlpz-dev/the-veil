// Pictures of the places, for the pages of the grimoire (tools/book.py engraves them). With `npx vite --port 5199` running:
//   node tools/book_shots.mjs <folder> village_puits feu_marmite crypte_racines:4:embuscade ...      -> <folder>/<place>.jpg      after the place: which seed, 2 by default, and which kind of place
//   python3 tools/book.py /mnt/project-files/the-veil/scriptorium/art <folder> /mnt/project-files/the-veil/profil/ennemis place_village_puits ...
import { chromium } from 'playwright-core';
import fs from 'node:fs';
const [, , out, ...places] = process.argv, exe = process.env.CHROMIUM || ['/opt/pw-browsers/chromium'].find((p) => fs.existsSync(p) && fs.statSync(p).isFile()); fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ ...(exe && { executablePath: exe }), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await (await b.newContext({ viewport: { width: 448, height: 560 }, deviceScaleFactor: 2 })).newPage();
p.on('pageerror', (e) => console.log(String(e).slice(0, 300))); await p.goto('http://localhost:5199/sandbox/world.html?view=stage&still=1&empty=1&w=896', { timeout: 90000 }); await p.waitForFunction('window.READY', null, { timeout: 150000 });
for (const place of places) {
  const [k, seed = 2, kind] = place.split(':'), said = await p.evaluate(async ([k, seed, kind]) => {
    const { SCENES } = await import('/src/world/scenes.js'), { campNames } = await import('/src/world/camps.js'), { LANDS } = await import('/src/data/biomes.js'), [land, s] = k.split('_');
    const what = land === 'feu' ? { biome: LANDS.find((l) => campNames(l).includes(s)), kind: 'feu', camp: s, scene: 'feu' } : { biome: land, kind: kind || SCENES[land]?.[s]?.kinds?.[0] || 'solitude', scene: s }, r = T.show({ ...what, seed: +seed, empty: 1 }), z = T.zone, road = z.marks?.passer, p = road?.[Math.floor(road.length * 0.6)], m = p ? { x: p[0], z: p[1] } : z.landmark || z.fire || z.marks?.fire || { x: 0, z: 0 };   // a path is what it is about when somebody walks along it
    const S = T.stage; if (S.mood?.shafts) { S.mood.shafts *= 0.45; S.lag = S.time - ([...k].reduce((a, c) => a + c.charCodeAt(0) * 7, 0) % 97); }   // the beams over the cliffs: faint, and never twice in the same place
    if (z.marks?.bell) S.sprite('bell_hung_0', z.marks.bell.x, z.marks.bell.z + 0.02, { y: 2.45, wall: 0 });      // the game hangs it there itself (src/game/bell.js)
    T.pos(m.x, m.z + 1); T.stage.scene.children.forEach((c) => { if (c.type === 'Group' && c.children.length === 2 && c.children[0].geometry?.type === 'CapsuleGeometry') c.visible = false; }); T.stage.cam.width *= 0.8; T.stage.resize(innerWidth, innerHeight, devicePixelRatio); T.stage.cam.target.set(m.x, 0, m.z + 0.6); T.stage.cam.cut?.(); for (let i = 0; i < 3; i++) T.step(0.03); return r;
  }, [k, seed, kind]).catch((e) => String(e).slice(0, 300)); console.log(k, said); await p.screenshot({ path: `${out}/${k}.jpg`, type: 'jpeg', quality: 93 });
}
await b.close();
