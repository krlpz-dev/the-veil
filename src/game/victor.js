import { Mesh } from 'three';
import { twin } from '../anim/flesh.js';
import { ironOf } from '../data/wear.js';
import { Someone, fist } from './someone.js';

// Gabriel. A knight in ruined armour, sitting on the flayed he has beaten, his fist round a sword that he has driven down among them. He looks away to his left whoever is there, and has little to say.
const LOOK = { hair: 'hair_short', beard: null, top: 'harnois', legs: 'jambieres', cape: null, dyes: { hair: [0.62, 0.58, 0.55], skin: [0.94, 0.89, 0.84] } }, SWORD = 'longue';
const HIGH = 0.2, RINGS = 0.35, TURNED = 0.7, DOWN = new Float32Array([1, 0, 0, 0]);         // metres: how high the dead under his feet hold him; seconds between two blows that he turns away; how far he is turned to his left, radians; the point of a sword to the ground

export class Victor extends Someone {
  constructor(me) { super(me, LOOK, null, 'perches_out'); this.high = 1.3; this.kneels = false; this.rang = 0; }
  get makes() { return 'perches'; }
  has(b) {
    b.y = HIGH; b.yaw += TURNED; b.straps?.(ironOf(LOOK)); const { weapons: w } = b, iron = w?.meshes?.[SWORD], m = w?.material; if (!iron || !b.material) return;
    this.sword = new Mesh(iron, twin(typeof m === 'function' ? m(SWORD) : m)); this.sword.matrixAutoUpdate = false; this.sword.frustumCulled = false; b.group.add(this.sword);
  }
  after() { if (this.sword) this.body.carry(this.sword, fist(P, this.body), DOWN); }
  lives(dt) { this.rang -= dt; this.body.look(null); }
  // Steel does nothing to him: it rings on his armour, and he does not even turn his head.
  struck({ x, y, z, dir }) {
    if (!this.body || this.rang > 0) return false; this.rang = RINGS; const { stage, audio, ui } = this.me.ctx; stage.fx.sparks?.({ x, y, z }, { x: -dir.x, y: 0.3, z: -dir.z }, 8); audio.play('clang', { gain: 0.5, rate: 0.85 }); ui.buzz?.(12); return false;
  }
  dispose() { this.sword?.removeFromParent(); this.sword?.material.dispose(); this.sword = null; super.dispose(); }
}
const P = new Float32Array(3);
