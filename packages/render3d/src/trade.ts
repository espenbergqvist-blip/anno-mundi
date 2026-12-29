/**
 * Trade routes on the 3D map (Phase 10b): land routes follow the ground in amber, sea routes arc
 * over the water in blue; bright dashes flow along them to show goods moving, and a route grows
 * thicker with its yearly value.
 */
import * as THREE from 'three';
import type { TradeRouteView } from '@anno/render';
import { groundAt, type HeightField } from './heights.ts';

export const tradeTime = { value: 0 };

function material(color: number, len: number, strength: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: tradeTime,
      uLen: { value: len },
      uColor: { value: new THREE.Color(color) },
      uStrength: { value: strength },
    },
    vertexShader: `
varying float vU;
void main() {
  vU = uv.x;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
    fragmentShader: `
uniform float uTime, uLen, uStrength;
uniform vec3 uColor;
varying float vU;
void main() {
  // Dashes about two tiles apart, moving from the first town to the second.
  float d = fract(vU * uLen * 0.5 - uTime * 0.6);
  float dash = smoothstep(0.0, 0.08, d) * (1.0 - smoothstep(0.3, 0.42, d));
  vec3 c = mix(uColor * 0.75, vec3(1.0, 0.97, 0.85), dash * 0.8);
  gl_FragColor = vec4(c, (0.55 + 0.4 * dash) * uStrength);
  #include <colorspace_fragment>
}`,
  });
}

/**
 * Colours: land trade amber, sea trade blue, and trade between two realms (under trading
 * rights) gold, over land or sea. Routes the player's realm takes no part in are fainter.
 */
const LAND = 0xd9a441;
const SEA = 0x4aa8e0;
const BETWEEN_REALMS = 0xffd36b;

/**
 * Builds every route; positions are unwrapped so each route takes the short way round. Land
 * routes follow the roads between their towns when `roadPath` knows them, else run straight.
 */
export function tradeRoutes(
  routes: readonly TradeRouteView[],
  f: HeightField,
  cols: number,
  /** Width factor (routes thicken when the camera is far, so they stay readable). */
  widen = 1,
  roadPath?: (a: string, b: string) => [number, number][] | null,
): THREE.Group {
  const work = tradeSteps(routes, f, cols, widen, roadPath);
  for (;;) {
    const step = work.next();
    if (step.done) return step.value;
  }
}

/** The same work, a pause after each route (speed pass 4: all at once it held a picture up). */
export function* tradeSteps(
  routes: readonly TradeRouteView[],
  f: HeightField,
  cols: number,
  widen: number,
  roadPath?: (a: string, b: string) => [number, number][] | null,
): Generator<void, THREE.Group, void> {
  const group = new THREE.Group();
  for (const r of routes) {
    const ax = r.from.col + 0.5;
    const az = r.from.row + 0.5;
    let bx = r.to.col + 0.5;
    const bz = r.to.row + 0.5;
    while (bx - ax > cols / 2) bx -= cols;
    while (ax - bx > cols / 2) bx += cols;
    const dist = Math.hypot(bx - ax, bz - az);
    if (dist < 0.5) continue;
    const radius = (0.035 + Math.min(0.07, r.value / 4000)) * widen;
    const pts: THREE.Vector3[] = [];
    if (r.kind === 'land') {
      const road = r.fromId && r.toId && roadPath ? roadPath(r.fromId, r.toId) : null;
      if (road && road.length > 1) {
        const shift = Math.round((ax - road[0]![0]) / cols) * cols;
        for (const [x, z] of road)
          pts.push(new THREE.Vector3(x + shift, groundAt(f, x + shift, z) + 0.05 * widen, z));
      } else {
        const n = Math.max(8, Math.round(dist * 3));
        for (let i = 0; i <= n; i++) {
          const t = i / n;
          const x = ax + (bx - ax) * t;
          const z = az + (bz - az) * t;
          pts.push(new THREE.Vector3(x, groundAt(f, x, z) + 0.06 * widen, z));
        }
      }
    } else {
      // An arc over the sea, rising with the distance.
      const lift = 0.35 + dist * 0.06;
      const n = Math.max(16, Math.round(dist * 2));
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const x = ax + (bx - ax) * t;
        const z = az + (bz - az) * t;
        const base = (1 - t) * groundAt(f, ax, az) + t * groundAt(f, bx, bz);
        pts.push(new THREE.Vector3(x, base + 0.05 + Math.sin(t * Math.PI) * lift, z));
      }
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const len = curve.getLength();
    const geo = new THREE.TubeGeometry(curve, Math.max(12, Math.round(len * 4)), radius, 6, false);
    const color = r.crossRealm ? BETWEEN_REALMS : r.kind === 'land' ? LAND : SEA;
    const mesh = new THREE.Mesh(geo, material(color, len, r.mine === false ? 0.55 : 1));
    mesh.renderOrder = 3;
    group.add(mesh);
    yield;
  }
  return group;
}
