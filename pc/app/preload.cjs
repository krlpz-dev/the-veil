// The one word the game says to its window (src/app.js): it is over.
require('electron').contextBridge.exposeInMainWorld('Shell', { closes: () => window.close() });
