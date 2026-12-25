// How each country of the graphic trial is lit, over what biomes.js says of its night (src/gfx/fine.js).
// fill: how much is left of the light that comes from everywhere. key: the light that comes straight from the moon, colour x strength. fall: metres xz a shadow goes for each metre of height; it always goes to the right, as those of the bodies do. breath: how much passing clouds take from it.
// soft: how blurred the highest shadows are, metres. gobo: what throws a shadow without being seen: 1 the crowns of the wood, 2 the windows of a nave.
// damp: how wet the ground is. glass: how strong the colours of the windows are on the ground. fog: how thick the air is near the ground, how high it goes (metres), its own hue. lit: how much of each light the air sends back: moon, glass, fires, gaze.
// expose, low, high: the exposure of the film, what its shadows and its lights lean towards. bloom: how far what shines spills over. mirror: how large the reflected picture is, a part of the screen; whole: it covers all of it.
export const MOONLIGHT = {
  foret: { key: [2.2, 2.65, 2.9], fill: 0.70, soft: 0.36, gobo: 1, fall: [0.92, 0.66], breath: 0.7, damp: 0.35, fog: [0.15, 1.5], hue: [0.86, 0.96, 1.0], lit: [0.24, 0, 0.45, 0.20], expose: 1.65, low: [0.90, 1.02, 1.12], high: [1.04, 1.02, 0.95], bloom: 0.55, mirror: 0.5 },
  cavernes: { key: [0, 0, 0], fill: 1.7, soft: 0.3, fall: [0.92, 0.66], breath: 0, damp: 0.7, fog: [0.17, 1.7], hue: [0.9, 0.95, 1.0], lit: [0, 0, 0.25, 0.30], expose: 1.6, low: [0.92, 1.0, 1.10], high: [0.92, 1.0, 1.14], bloom: 0.5, mirror: 0.6 },
  abbaye: { key: [4.4, 4.9, 5.9], fill: 0.40, soft: 0.10, gobo: 2, fall: [0.55, 0.72], breath: 0.4, damp: 0.85, glass: 2.4, fog: [0.105, 1.8], hue: [0.90, 0.94, 1.0], lit: [0.27, 0.8, 0.5, 0.18], expose: 1.6, low: [0.93, 0.98, 1.12], high: [1.03, 1.0, 0.97], bloom: 0.6, mirror: 0.42, whole: true },
};
