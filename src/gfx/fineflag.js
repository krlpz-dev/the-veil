// The graphic trial of this branch has three pictures, and the address says which (?avant, or #avant-0..2 with the number of the place):
//   avant    the picture as it was before
//   brume    the same, with only its mist, its lights and its shadows changed. The one shown when nothing is said
//   complet  everything: wet stone, mirrors, edges, what light goes through, bloom and film as well
const said = typeof location === 'undefined' ? '' : /^#(avant|brume|complet)\b/.exec(location.hash)?.[1] || /[?&](avant|brume|complet)\b/.exec(location.search)?.[1];
export const LOOK = said || 'brume', FINE = LOOK !== 'avant', RICH = LOOK === 'complet';
