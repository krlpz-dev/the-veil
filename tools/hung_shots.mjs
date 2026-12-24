// The hanged of the great oak (src/game/tree.js): the dead of the game, seen from where the game looks at them, with nothing holding them any more. One picture for tools/env_hung.py: what they look like above, which way each point of them looks below.
//   npx vite --port 5199 &  node tools/hung_shots.mjs /tmp/hung.png [http://localhost:5199/]
import fs from 'node:fs';
import { chromium } from 'playwright-core';

const [, , out = '/tmp/hung.png', url = 'http://localhost:5199/'] = process.argv, seen = '/opt/pw-browsers/chromium';
const browser = await chromium.launch({ executablePath: fs.existsSync(seen) && fs.statSync(seen).isFile() ? seen : undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage(); page.on('pageerror', (e) => console.log(String(e).slice(0, 300)));
await page.goto(url + '?skip&still&node=4&weapon=epee&seed=11&rare=cercle'); await page.waitForFunction("window.T && ['ready', 'place'].includes(T.game.run.state)", null, { timeout: 60000 });

const got = await page.evaluate(async () => {
  // who, which way he is turned, how; how far his head leans to one side
  const WHO = [['frais', 0.45], ['frais_f', -0.5], ['frais', -1.1, 'hung', -0.5], ['frais_f', 2.5, 'hung', -0.4], ['ancien', -0.2], ['frais', 1.2, 'back'], ['frais_f', -1, 'face']];
  const three = await import(performance.getEntriesByType('resource').map((r) => r.name).find((n) => /deps\/three\.js/.test(n))), { Vector3, Quaternion } = three;
  const PITCH = (42 * Math.PI) / 180, PPM = 180, W = 360, H = 400, MID = 0.75, UP = [-1, 0, 1, 2, 3, 4, 5, 5, 3, 8, 9, 10, 3, 12, 13, 14, 0, 16, 17, 18, 0, 20, 21, 22];
  const gl = T.ctx.stage.renderer, target = new three.WebGLRenderTarget(W, H, { samples: 4, depthBuffer: true }), px = new Uint8Array(W * H * 4), cam = new three.OrthographicCamera(-W / PPM / 2, W / PPM / 2, H / PPM / 2, -H / PPM / 2, 0.1, 60); T.ctx.stage.render = () => {};
  cam.position.set(0, MID + Math.sin(PITCH) * 20, Math.cos(PITCH) * 20); cam.rotation.set(-PITCH, 0, 0); await T.ctx.kit.bodies([{ type: 'garde' }]);
  const canvas = document.createElement('canvas'), g = canvas.getContext('2d'); canvas.width = W * WHO.length; canvas.height = H * 2;

  const limp = (b, yaw, how, lean) => {
    const P = b.pos, Q = b.quat, at = (j) => new Vector3(P[j * 3], P[j * 3 + 1], P[j * 3 + 2]), of = (j) => { const l = [j]; for (let k = j + 1; k < 24; k++) if (l.includes(UP[k])) l.push(k); return l; };
    const up = new Vector3(0, 1, 0), ahead = new Vector3(Math.sin(yaw), 0, Math.cos(yaw)), left = new Vector3().crossVectors(up, ahead); if (left.dot(at(9).sub(at(13))) < 0) left.negate();
    const turn = (j, q) => { const o = at(j); for (const k of of(j)) { const p = at(k).sub(o).applyQuaternion(q).add(o), r = new Quaternion(Q[k * 4], Q[k * 4 + 1], Q[k * 4 + 2], Q[k * 4 + 3]).premultiply(q); P.set([p.x, p.y, p.z], k * 3); Q.set([r.x, r.y, r.z, r.w], k * 4); } };
    const aim = (a, b, s, u, f) => turn(a, new Quaternion().setFromUnitVectors(at(b).sub(at(a)).normalize(), left.clone().multiplyScalar(s).addScaledVector(up, u).addScaledVector(ahead, f).normalize())), lies = how !== 'hung';
    aim(0, 3, 0, 1, 0.03); aim(1, 3, 0, 1, 0); aim(2, 3, 0, 1, 0.02); aim(3, 4, 0, 1, 0.05); aim(4, 5, 0.25 + lean, 1, 0.35); aim(5, 6, 0.45 + lean, 1, 0.35);
    aim(9, 10, lies ? 0.75 : 0.16, -1, 0.02); aim(10, 11, lies ? 0.3 : 0.03, -1, 0.12); aim(13, 14, lies ? -0.35 : -0.17, -1, -0.02); aim(14, 15, lies ? -0.9 : -0.02, -1, 0.16);
    aim(16, 17, lies ? 0.3 : 0.04, -1, 0.08); aim(17, 18, lies ? -0.1 : 0.02, -1, -0.1); aim(18, 19, 0.1, -1, 0.62); aim(20, 21, -0.05, -1, 0.02); aim(21, 22, lies ? -0.2 : -0.01, -1, -0.14); aim(22, 23, -0.1, -1, 0.55);
    if (lies) turn(0, new Quaternion().setFromAxisAngle(left, ((how === 'back' ? -1 : 1) * Math.PI) / 2));
    let low = 9; for (let k = 0; k < 24; k++) low = Math.min(low, P[k * 3 + 1]); const o = at(lies ? 0 : 4); for (let k = 0; k < 24; k++) { P[k * 3] -= o.x; P[k * 3 + 1] -= low - (lies ? 0.09 : 0.05); P[k * 3 + 2] -= o.z; } b.bones.dirty = true; return P[13];
  };
  const necks = [];
  for (const [n, [id, yaw, how = 'hung', lean = 0]] of WHO.entries()) {
    const b = T.ctx.makeBody(id, null, id === 'ancien' ? { shape: 'garde' } : undefined); b.x = b.y = b.z = 0; b.yaw = yaw; b.anim.pose('idle', { from: 0, rate: 0, loop: false, blend: 0 }); for (let i = 0; i < 12; i++) b.update(1 / 60); necks.push(+limp(b, yaw, how, lean).toFixed(3));
    const scene = new three.Scene(), all = []; b.group.traverse((m) => m.isMesh && all.push([m, m.material])); scene.add(b.group); scene.updateMatrixWorld(true);
    for (const pass of [0, 1]) {
      for (const [m, was] of all) { m.frustumCulled = false; m.material = pass ? new three.MeshNormalMaterial({ side: 2 }) : new three.MeshBasicMaterial({ map: was.uniforms?.map?.value || null, side: 2 }); }
      gl.setRenderTarget(target); gl.setClearColor(0, 0); gl.clear(true, true, true); gl.render(scene, cam); gl.readRenderTargetPixels(target, 0, 0, W, H, px);
      const im = g.createImageData(W, H); for (let y = 0; y < H; y++) im.data.set(px.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4); g.putImageData(im, n * W, pass * H);
    }
    for (const [m, was] of all) m.material = was;
  }
  return { necks, png: canvas.toDataURL('image/png').split(',')[1] };
});
fs.writeFileSync(out, Buffer.from(got.png, 'base64')); console.log(got.necks.join(' ')); await browser.close();
