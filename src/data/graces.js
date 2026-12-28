import { OATHS } from './oaths.js';

// What the White Lady can be asked for before he leaves. She takes light for it, and a grace lasts as long as the life that begins. Nothing here makes a blow fall harder, and nothing of it follows him to whoever keeps the Eye: she does not go in there.
//   price    how much light she takes for it, and how much it adds to the gauge          art     its picture, public/assets/ui/book/<art>.webp (tools/ui_graces.py)
//   opens    what has to have been done, in any life, before she offers it: { sum, n }, { top, n } or { deed } of the profile, or { casts } different spells sent. Nothing: always
//   against  the oath that would take it back: one cannot have both                        alone   only for whoever is on the road by himself: it changes the way, and the way is the same for all of them
// The words are in texts (GRACES), what they do in src/game/graces.js, how one asks in src/ui/graces.js.
export const GRACES = {
  main: { price: 10, art: 'grace_main' },
  noir: { price: 10, art: 'grace_noir' },
  plaie: { price: 20, art: 'grace_plaie', against: 'remede' },
  pas: { price: 20, art: 'grace_pas', opens: { top: 'level', n: 4 } },          // he begins at level 1: this is the fifth
  corps: { price: 20, art: 'grace_corps', opens: { sum: 'heir', n: 1 }, alone: true },
  morts: { price: 20, art: 'grace_morts', opens: { sum: 'kills', n: 100 } },
  voile: { price: 30, art: 'grace_voile', opens: { deed: 'chevalier_1' } },
  froid: { price: 30, art: 'grace_froid', opens: { sum: 'parries', n: 50 } },
  sort: { price: 30, art: 'grace_sort', opens: { casts: 3 } },
  oubli: { price: 30, art: 'grace_oubli', opens: { sum: 'hunts', n: 1 }, alone: true },
  temps: { price: 40, art: 'grace_temps', opens: { sum: 'brink', n: 10 }, alone: true },          // time is the same for all of them
  relever: { price: 50, art: 'grace_relever', opens: { deed: 'noble_1' } },
};
export const ALL = Object.keys(GRACES);

// How far along what opens it is: [so far, how much it takes].
export function near(p, id) {
  const o = GRACES[id].opens; if (!o) return [1, 1]; const n = o.casts || o.n || 1;
  return [Math.min(n, o.deed ? +p.has(o.deed) : o.sum ? p.sum(o.sum) : o.top ? p.top(o.top) : p.many('cast.')), n];
}
export const open = (p, id) => { const [v, n] = near(p, id); return v >= n; };

// The gauge. Every STEP points she wants a word given (oaths.js), and light comes faster to whoever has given some: MORE for each of them. EARLY: as far as it goes for whoever has none to give yet.
export const STEP = 30, MOST = 150, EARLY = 20, MORE = 0.2, FULL = MOST / STEP;
export const costs = (ids) => ids.reduce((s, id) => s + GRACES[id].price, 0);
export const asks = (points) => Math.min(FULL, Math.floor(points / STEP));
export const weighs = (sworn) => Math.min(FULL, sworn.reduce((s, id) => s + (OATHS[id]?.counts || 1), 0));
export const faster = (sworn) => 1 + MORE * weighs(sworn);
// The words that can still be given with these graces, and how far the gauge can go when all of them are.
export const left = (oaths, ids) => oaths.filter((id) => !ids.some((g) => GRACES[g].against === id));
export const roof = (oaths, ids) => { const l = left(oaths, ids); return l.length ? Math.min(MOST, weighs(l) * STEP + STEP - 10) : EARLY; };

// The light he brings back. each: for a place he has gone through. BOSS: for each of those who wait on the way. KEEPS: how much of it is left when he falls, by how many of them he has laid down.
export const EACH = 1.7, BOSS = { chevalier: 17, noble: 34, gardienne: 68 }, KEEPS = [0.5, 0.7, 0.9, 1];
export const carried = (place, slain, sworn = []) => Math.round((EACH * Math.max(0, place - 1) + slain.reduce((s, k) => s + (BOSS[k] || 0), 0)) * faster(sworn));
export const kept = (n, slain, won = false) => Math.max(1, Math.ceil(n * (won ? 1 : KEEPS[Math.min(KEEPS.length - 1, slain.length)])));
// What she holds for him.
export const held = (p) => Math.max(0, Math.round(p.sum('glow') + p.sum('glow_back') - p.sum('glow_out')));
