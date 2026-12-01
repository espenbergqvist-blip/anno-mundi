/**
 * The sky (graphics pass, December 2026): a dome around the camera, deep blue overhead fading to a
 * pale haze at the horizon, the same haze the distance fades into, with a soft glow around the
 * sun. Seen when the camera is tilted up toward the horizon.
 */
import * as THREE from 'three';

export function makeSky(haze: THREE.Color, sun: THREE.Vector3): THREE.Mesh {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uHaze: { value: haze.clone() },
      uTop: { value: new THREE.Color(0x3f6e9e) },
      uSun: { value: sun.clone().normalize() },
    },
    vertexShader: `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww;
}`,
    fragmentShader: `
uniform vec3 uHaze, uTop, uSun;
varying vec3 vDir;
void main() {
  float up = clamp(vDir.y, 0.0, 1.0);
  vec3 col = mix(uHaze, uTop, pow(up, 0.55));
  float glow = pow(max(dot(normalize(vDir), uSun), 0.0), 24.0);
  col += vec3(1.0, 0.86, 0.62) * glow * 0.5;
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return mesh;
}
