// The game in a window of its own, on a computer. Everything it needs is inside, and it never speaks to anybody.
const { app, BrowserWindow, Menu, protocol, net, session, powerSaveBlocker } = require('electron');
const path = require('node:path'), fs = require('node:fs'), { pathToFileURL } = require('node:url');

// An address of its own, which never changes: what he has kept from one evening to the next is filed under it.
const ROOT = path.join(__dirname, 'game'), HOME = 'veil://game/index.html';
protocol.registerSchemesAsPrivileged([{ scheme: 'veil', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
app.commandLine.appendSwitch('force_high_performance_gpu');           // two graphics cards: the good one
if (!app.requestSingleInstanceLock()) app.quit();

const KEPT = () => path.join(app.getPath('userData'), 'window.json');
const kept = () => { try { return JSON.parse(fs.readFileSync(KEPT(), 'utf8')); } catch { return {}; } };
let win = null;

function opens() {
  const was = kept(); win = new BrowserWindow({
    width: was.width || 1440, height: was.height || 900, minWidth: 900, minHeight: 560, fullscreen: was.full !== false, show: false, backgroundColor: '#000000', title: 'The Veil', autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false },
  });
  win.once('ready-to-show', () => win.show());
  win.on('close', () => { const [width, height] = win.getNormalBounds ? [win.getNormalBounds().width, win.getNormalBounds().height] : win.getSize(); try { fs.writeFileSync(KEPT(), JSON.stringify({ width, height, full: win.isFullScreen() })); } catch { /* the usual size, next time */ } });
  win.on('closed', () => { win = null; app.quit(); });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('veil://game/')) e.preventDefault(); });
  win.webContents.on('before-input-event', (e, k) => { if (k.type === 'keyDown' && !k.isAutoRepeat && (k.key === 'F11' || (k.key === 'Enter' && k.alt))) { e.preventDefault(); win.setFullScreen(!win.isFullScreen()); } });
  win.loadURL(HOME + (process.env.VEIL_ASK || ''));
}

app.whenReady().then(() => {
  protocol.handle('veil', (ask) => {
    const u = new URL(ask.url), file = path.join(ROOT, path.normalize(decodeURIComponent(u.pathname)));
    if (u.host !== 'game' || !file.startsWith(ROOT + path.sep)) return new Response(null, { status: 404 });
    return net.fetch(pathToFileURL(file).toString(), { bypassCustomProtocolHandlers: true }).catch(() => new Response(null, { status: 404 }));
  });
  // Nobody outside is spoken to, and nothing is asked of him.
  session.defaultSession.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] }, (_, answer) => answer({ cancel: true }));
  session.defaultSession.setPermissionRequestHandler((_, what, answer) => answer(what === 'fullscreen' || what === 'pointerLock'));
  Menu.setApplicationMenu(process.platform === 'darwin' ? Menu.buildFromTemplate([{ role: 'appMenu' }, { label: 'Window', submenu: [{ role: 'minimize' }, { role: 'togglefullscreen' }] }]) : null);
  powerSaveBlocker.start('prevent-display-sleep');                     // a pad does not keep the screen awake
  opens();
});
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.on('window-all-closed', () => app.quit());
