// An iPhone and another phone in the same game, for real: Safari in Apple's own simulator, and Chrome beside it. Only on a Mac (.github/workflows/iphone.yml).
//   node tools/iphone.mjs [ways]       ways: direct, or one of link.js's ONLY, one after the other         PAGE, SERVICE, SIM: where the game and the service are, which iPhone
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
const { PAGE = 'http://localhost:4199/', SERVICE, SIM = 'booted' } = process.env, ways = process.argv.slice(2), sim = (...a) => execFileSync('xcrun', ['simctl', ...a], { stdio: 'pipe', timeout: 60000 }); mkdirSync('seen', { recursive: true });
const b = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader', '--disable-background-timer-throttling'] }); let bad = 0;
for (const way of ways.length ? ways : ['direct']) {
  const code = 'phone' + Math.random().toString(36).replace(/[^a-z2-9]/g, '').slice(0, 6).padEnd(6, 'x'), at = (h) => `${PAGE}?mute=1&node=5&weapon=epee&width=200${SERVICE ? `&service=${SERVICE}` : ''}${way === 'direct' ? '' : `&path=${way}`}#${h}=${code}`, c = await b.newContext({ viewport: { width: 300, height: 560 }, hasTouch: true, isMobile: true }), p = await c.newPage();
  p.on('console', (m) => { if (/\[link\]|\[party\]/.test(m.text())) console.log(way, m.text().slice(0, 200)); });
  try {
    await p.addInitScript(() => { window.PCS = []; const R = RTCPeerConnection; window.RTCPeerConnection = class extends R { constructor(...a) { super(...a); PCS.push(this); } }; }); await p.goto(at('h')); await p.waitForFunction(() => window.PARTY && window.GAME, null, { timeout: 90000 }); for (let i = 0; ; i++) { try { sim('openurl', SIM, at('j')); break; } catch (e) { if (i > 2) throw e; } } const t = Date.now();
    await p.waitForFunction(() => PARTY.size === 2, null, { timeout: 120000, polling: 250 }); console.log(way, `he is there, ${((Date.now() - t) / 1000).toFixed(1)} s after the link was touched`);
    console.log(way, await p.evaluate(async () => { for (const q of PCS) if (q.connectionState === 'connected') { const s = new Map(await q.getStats()); for (const v of s.values()) if (v.type === 'transport' && v.selectedCandidatePairId) { const r = s.get(v.selectedCandidatePairId), l = s.get(r.localCandidateId); return `${l.candidateType}${l.relayProtocol ? ` (${l.relayProtocol})` : ''} to ${s.get(r.remoteCandidateId).candidateType}`; } } }));
    await p.evaluate(() => PARTY.begins()); await p.waitForFunction(() => GAME.run.state === 'place' && GAME.ctx.net?.allies[0]?.here && GAME.ctx.net.allies[0].body, null, { timeout: 60000, polling: 250 }); await p.waitForTimeout(8000);
    const r = await p.evaluate(() => { const a = GAME.ctx.net.allies[0]; return { here: a.here, away: !!a.away, x: +a.x.toFixed(2), z: +a.z.toFixed(2), carried: PARTY.link.carried(PARTY.seats[1]) }; }); console.log(way, 'in the same place', JSON.stringify(r)); if (!r.here || r.away) throw new Error('not there any more');
  } catch (e) { bad++; console.log(way, 'NO:', e.message.split('\n')[0], await p.evaluate(() => JSON.stringify([window.PARTY?.state, window.PARTY?.trouble, window.PARTY?.size])).catch(() => '')); }
  await p.screenshot({ path: `seen/${way}-chrome.png` }).catch(() => {}); try { sim('io', SIM, 'screenshot', `seen/${way}-iphone.png`); } catch (e) { console.log(e.message); } await c.close();
}
await b.close(); process.exit(bad ? 1 : 0);
