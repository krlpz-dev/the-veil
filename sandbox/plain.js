// Plain daylight materials with the same uniforms as the real ones: shapes, cuts and movements are judged here, not light.
import { ShaderMaterial, DataTexture, RGBAFormat } from 'three';
const white = new DataTexture(new Uint8Array([200, 200, 205, 255]), 1, 1, RGBAFormat); white.needsUpdate = true;
const LIGHT = 'vec3 lit(vec3 a, vec3 n){ float k = dot(n, normalize(vec3(-0.35, 0.8, 0.5))); return a * (0.55 + 0.75 * max(k, 0.0) + 0.18 * n.x); }';
export function plainMaterial(maps, flesh) {
  return new ShaderMaterial({
    uniforms: { map: { value: maps.map || white }, uSegOn: { value: new Float32Array(12).fill(1) }, uGore: { value: new Float32Array(12) }, uFlash: { value: 0 }, uVoid: { value: 0 }, uDry: { value: flesh === 'black' ? 1 : 0 } },
    vertexShader: `#include <common>
      #include <skinning_pars_vertex>
      attribute float _seg; attribute float _cap; uniform float uSegOn[12]; uniform float uGore[12]; varying vec3 vN; varying vec2 vU; varying float vC, vG;
      void main() { vec3 transformed = position, objectNormal = normal;
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <skinning_vertex>
        vN = mat3(modelMatrix) * objectNormal; vU = uv; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(transformed, 1.0);
        int s = int(_seg + 0.5), c = int(_cap + 0.5); vC = _cap > 0.5 ? 1.0 : 0.0; vG = uGore[s];
        if (uSegOn[s] < 0.5 || (c > 0 && uSegOn[c - 1] > 0.5)) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`,
    fragmentShader: `${LIGHT} uniform sampler2D map; uniform float uFlash, uVoid, uDry; varying vec3 vN; varying vec2 vU; varying float vC, vG;
      void main() { vec3 n = normalize(gl_FrontFacing ? vN : -vN), a = pow(texture2D(map, vU).rgb, vec3(0.8)) * 1.25 + 0.03; a = mix(a, vec3(0.35, 0.03, 0.02), vG * 0.5);
        if (vC > 0.5) { float r = length(vU - 0.5) * 2.0; a = r < 0.3 ? vec3(0.85, 0.8, 0.65) : mix(vec3(0.6, 0.06, 0.05), vec3(0.08), uDry); }
        gl_FragColor = vec4(pow(lit(a, n) + uFlash * 0.6, vec3(0.8)) * (1.0 - uVoid), 1.0); }`,
  });
}
export function plainRigid(map) {
  return new ShaderMaterial({ uniforms: { map: { value: map || white } }, side: 2,
    vertexShader: 'varying vec3 vN; varying vec2 vU; void main() { vN = mat3(modelMatrix) * normal; vU = uv; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }',
    fragmentShader: `${LIGHT} uniform sampler2D map; varying vec3 vN; varying vec2 vU; void main() { vec3 n = normalize(gl_FrontFacing ? vN : -vN); gl_FragColor = vec4(pow(lit(texture2D(map, vU).rgb * 1.3 + 0.1, n), vec3(0.75)), 1.0); }` });
}
