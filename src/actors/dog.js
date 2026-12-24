import { Group, Matrix4, Skeleton, Sphere, Vector3 } from 'three';
import { skinned } from '../anim/flesh.js';
import { NB, Paws } from '../anim/paws.js';

// A dog in a place: how he moves is in src/anim/paws.js, what he looks like in public/assets/dog.glb (tools/dog.py). Whoever makes him says where he is; he sets his feet by himself.
const ID = new Matrix4(), none = () => new Array(NB).fill(null);

class Bones extends Skeleton {
  constructor(paws) { super(none(), none().map(() => ID)); this.paws = paws; this.spots = paws.spots; this.dirty = true; }
  update() { if (!this.dirty) return; this.dirty = false; this.boneMatrices.set(this.paws.m); if (this.boneTexture) this.boneTexture.needsUpdate = true; }
}

export class Dog {
  constructor() { this.x = this.y = this.z = this.yaw = 0; this.group = new Group(); this.group.matrixAutoUpdate = false; this.paws = new Paws(new Float32Array(NB * 16)); this.sphere = new Sphere(new Vector3(), 0.95); this.mesh = this.material = this.on = null; this.gone = false; }
  // His body has come: until then he is there, but nobody sees him.
  wear(asset, material) { if (this.gone) return material.dispose?.(); this.material = material; this.bones = new Bones(this.paws); this.mesh = skinned(asset.geometry, material, this.bones, this.sphere, 'dog'); this.group.add(this.mesh); }
  get u() { return this.material?.uniforms; }

  place(x, z, yaw, as) { this.x = x; this.z = z; this.yaw = yaw; this.paws.place(x, z, yaw, as); return this; }
  holds(as, slow) { this.paws.holds(as, slow); }
  look(at) { this.paws.look = at; }
  // k of him is there.
  fade(k) { const u = this.u; if (u) u.uAlpha.value = k; this.group.visible = k > 0.01; }
  // Seconds he shakes himself.
  shakes() { this.paws.shake = 0.95; }
  update(dt) { this.paws.step(dt, this.x, this.z, this.yaw, this.on); this.sphere.center.set(this.x, 0.4, this.z); if (this.bones) this.bones.dirty = true; }
  dispose() { if (this.gone) return; this.gone = true; this.group.parent?.remove(this.group); this.bones?.dispose(); this.material?.dispose?.(); this.mesh = null; }
}
