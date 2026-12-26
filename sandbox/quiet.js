// An interface that says nothing and answers at once, for pages that only want to look at a fight.
export class QuietUI {
  constructor() { this.pause = false; this.busy = false; this.settings = { sound: false, vibration: false }; }
  whisper() {} announce() {} hint() {} progress() {} step() {} buzz() {}
  async title() {} async take({ items, finds, keep }) { for (const t of items) if (finds(t)) keep(t); } async page() { return false; } async pageResult() {} async death() {} async ending() { return 'look'; }
}
export { QuietUI as StubUI };
