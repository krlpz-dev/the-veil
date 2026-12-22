import { Emitter } from './events.js';

// The one place where everything that happens is said out loud.
export const bus = new Emitter();
