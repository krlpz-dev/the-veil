// Everything that bleeds, burns, looks at you or goes dark. Created and driven by the Stage:
//   stage.decals = new Blood(stage); stage.eye = new Eye(stage); stage.gaze = new Gaze(stage); stage.post = new Post(stage); stage.fx = new Fx(stage)
//   per place:  decals.build(zone); fx.build(zone)
//   per frame:  gaze.update(dt, time); eye.update(dt, time); fx.update(dt, time, realDt); decals.render(dt); ...scene...; post.render(renderer, picture, dt, time, realDt)
export { Fx } from './fx.js';
export { Blood, BLOOD_GLSL, KIND } from './blood.js';
export { Eye, EYE_GLSL, EYE_SINK_GLSL } from './eye.js';
export { Gaze } from './gaze.js';
export { Post } from './post.js';
export { flicker, noiseTexture } from './noise.js';
