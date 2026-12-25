// The interface of the trial: there is none. It answers what the game asks of the real one (src/ui/ui.js) without showing anything, so that only the picture is left.
const none = async () => null;
export class Quiet {
  constructor(texts) { this.texts = texts; this.pause = false; this.busy = false; this.settings = { sound: true, vibration: true }; this.powers = { learn() {}, touch: () => false }; this.quick = { touch: () => false }; for (const k of ['progress', 'whisper', 'hint', 'coins', 'gone', 'close', 'reveal', 'honours', 'step', 'wounded', 'wishes']) this[k] = () => {}; for (const k of ['title', 'tale', 'trade', 'unveils', 'vision', 'dip', 'leaf', 'pageResult', 'pack', 'brings']) this[k] = none; }
  buzz(ms) { try { navigator.vibrate?.(ms); } catch { /* it does not */ } }
  graces() { return true; }
  async take({ items, finds, keep }) { for (const t of items) if (finds(t)) keep(t); }
  async joins({ makes, asks }) { if (makes && !asks) makes(); }
  async meet(o) { return o.talk ? 'heard' : null; }
  async page() { return false; }
  async death() { await new Promise((ok) => setTimeout(ok, 1500)); return 'again'; }                 // he opens his eyes in the same place
  async ending() { return 'look'; }
  async cards() { const { who } = this; while (who.growth.owed) { const three = who.draw(); if (!three.length || !who.take(three[0].id)) break; } return []; }
}
