// What he can do with the thing he looks at: three words under it, always in the same order and at the same place, so that the thumb ends up knowing them.
//   const row = deeds(ui, [['equip', 'Equip'], ['stow', 'Stow'], ['drop', 'Drop']], (how) => ..., { size: 34 })      row.el goes where it is wanted
//   row.can({ equip: true, stow: null })     true: he can. false: he could, and the game says what is in the way. null: it makes no sense for this thing, or it is already so
//   row.show(k)                              0..1, the ink
const YES = 1.15, NO = 0.62, NONE = 0.3;

export function deeds(ui, list, fn, { size = 34, after = 0 } = {}) {
  const el = document.createElement('div'); el.className = 'deeds'; let ink = 0;
  const all = list.map(([how, text], i) => {
    const o = { how, gain: YES }, b = (o.b = ui.choice(text, () => fn(how), { face: 'small', size, seed: 11 + i * 3, after })); b.onlit = (on) => { if (!on) b.word.set(ink, o.gain); }; el.append(b); return o;
  });
  const show = (k) => { ink = k; el.style.visibility = k > 0.02 ? '' : 'hidden'; for (const o of all) o.b.word.set(k, o.gain); };
  const can = (what) => { for (const o of all) { const v = what[o.how]; o.gain = v === null || v === undefined ? NONE : v ? YES : NO; o.b.disabled = o.gain === NONE; o.b.word.set(ink, o.gain); } };
  show(0); return { el, all, show, can, get ink() { return ink; } };
}
