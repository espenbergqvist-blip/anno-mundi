/**
 * What lies on the ground under armies (January 2027): the soft shade where a foot or a hoof meets
 * the earth, and the ring round whoever is chosen. Both lie on the slope of the land.
 */
import * as THREE from 'three';

const FLOATS = 8;
type Ground = (x: number, z: number) => number;

/** Soft dark spots, all in one call: place and strength; slope, length and breadth. */
export class ContactShade {
  readonly mesh: THREE.Mesh;
  private readonly geometry = new THREE.InstancedBufferGeometry();
  private buffer!: THREE.InstancedInterleavedBuffer;
  private readonly strength = { value: 1 };
  private n = 0;
  constructor() {
    const quad = new THREE.PlaneGeometry(2, 2);
    this.geometry.index = quad.index;
    this.geometry.setAttribute('position', quad.getAttribute('position'));
    this.mesh = new THREE.Mesh(
      this.geometry,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
        side: THREE.DoubleSide,
        uniforms: { uStrength: this.strength },
        vertexShader: `
attribute vec4 iAt;
attribute vec4 iLie;
varying vec2 vC;
varying float vDark;
void main() {
  vC = position.xy;
  vDark = iAt.w;
  // (The slope goes into the height; the turn of the army into the longer side.)
  vec2 along = iLie.zw;
  vec2 d = along * position.x + vec2(-along.y, along.x) * position.y * 0.62;
  vec3 p = iAt.xyz + vec3(d.x, dot(d, iLie.xy), d.y);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`,
        fragmentShader: `
uniform float uStrength;
varying vec2 vC;
varying float vDark;
void main() {
  float r = dot(vC, vC);
  if (r > 1.0) discard;
  float a = (1.0 - r) * (1.0 - r);
  gl_FragColor = vec4(0.012, 0.010, 0.006, a * vDark * uStrength);
}`,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    this.mesh.visible = false;
    this.mesh.userData['notFeet'] = true;
    this.room(256);
  }
  private room(n: number): void {
    const old = this.buffer?.array as Float32Array | undefined;
    const list = new Float32Array(n * FLOATS);
    if (old) {
      list.set(old);
      this.geometry.dispose();
    }
    this.buffer = new THREE.InstancedInterleavedBuffer(list, FLOATS, 1);
    this.buffer.setUsage(THREE.DynamicDrawUsage);
    this.geometry.setAttribute('iAt', new THREE.InterleavedBufferAttribute(this.buffer, 4, 0));
    this.geometry.setAttribute('iLie', new THREE.InterleavedBufferAttribute(this.buffer, 4, 4));
  }
  begin(strength: number, near: THREE.Vector3): void {
    this.strength.value = strength;
    this.mesh.position.copy(near);
    this.n = 0;
  }
  /** Ready-made spots of one army (`spot` below), one after the other. */
  add(list: Float32Array): void {
    const at = this.n * FLOATS;
    let size = this.buffer.array.length / FLOATS;
    if (at + list.length > this.buffer.array.length) {
      while (size * FLOATS < at + list.length) size *= 2;
      this.room(size);
    }
    this.buffer.array.set(list, at);
    this.n += list.length / FLOATS;
  }
  /** `changed`: somebody moved, came or went. */
  end(changed: boolean): void {
    this.mesh.visible = this.n > 0 && this.strength.value > 0.01;
    this.geometry.instanceCount = this.n;
    if (!changed || !this.n) return;
    this.buffer.clearUpdateRanges();
    this.buffer.addUpdateRange(0, this.n * FLOATS);
    this.buffer.needsUpdate = true;
  }
}
/** One spot, `long` from its middle to its end along `turn`, written into an army's list. */
export function spot(
  list: Float32Array,
  i: number,
  x: number,
  z: number,
  turn: number,
  long: number,
  dark: number,
  ground: Ground,
  near: THREE.Vector3,
): void {
  const y = ground(x, z);
  const e = Math.max(0.04, long);
  list.set(
    [
      x - near.x,
      y + 0.003 + long * 0.03,
      z - near.z,
      dark,
      (ground(x + e, z) - ground(x - e, z)) / (2 * e),
      (ground(x, z + e) - ground(x, z - e)) / (2 * e),
      Math.cos(turn) * long,
      -Math.sin(turn) * long,
    ],
    i * FLOATS,
  );
}
export const SPOT = FLOATS;

/**
 * The ring round whoever is chosen: a bright band between two dark ones, so that it shows on snow as
 * on dark forest. Where a tree or a hill is before it, it shows through faintly.
 */
export class ChosenRing {
  readonly group = new THREE.Group();
  private readonly geometry = new THREE.BufferGeometry();
  private readonly at: THREE.BufferAttribute;
  private static readonly ROUND = 96;
  /** From the middle of the band: where the dark begins, the bright, the dark again, and its end. */
  private static readonly BANDS = [-2.5, -1.1, 1.1, 2.5] as const;
  private was = '';
  constructor() {
    const { ROUND, BANDS } = ChosenRing;
    const rings = BANDS.length;
    this.at = new THREE.BufferAttribute(new Float32Array((ROUND + 1) * rings * 3), 3);
    const light: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i <= ROUND; i++) for (let j = 0; j < rings; j++) light.push(j);
    for (let i = 0; i < ROUND; i++)
      for (let j = 0; j < rings - 1; j++) {
        const a = i * rings + j;
        const b = a + rings;
        idx.push(a, a + 1, b, a + 1, b + 1, b);
      }
    this.geometry.setAttribute('position', this.at);
    this.geometry.setAttribute('aBand', new THREE.Float32BufferAttribute(light, 1));
    this.geometry.setIndex(idx);
    const make = (hidden: boolean) => {
      const m = new THREE.Mesh(
        this.geometry,
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          depthFunc: hidden ? THREE.GreaterDepth : THREE.LessEqualDepth,
          uniforms: { uSeen: { value: hidden ? 0.34 : 1 } },
          vertexShader: `
attribute float aBand;
varying float vBand;
void main() {
  vBand = aBand;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
          fragmentShader: `
uniform float uSeen;
varying float vBand;
void main() {
  float px = fwidth(vBand);
  float bright = smoothstep(1.0 - px, 1.0 + px, vBand) * (1.0 - smoothstep(2.0 - px, 2.0 + px, vBand));
  // (The dark runs out softly on either side.)
  float a = max(bright, 0.9 * smoothstep(0.0, 0.5, vBand) * (1.0 - smoothstep(2.5, 3.0, vBand)));
  gl_FragColor = vec4(mix(vec3(0.02, 0.012, 0.004), vec3(1.0, 0.88, 0.5), bright), a * uSeen);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
        }),
      );
      m.frustumCulled = false;
      m.renderOrder = 5;
      m.userData['notFeet'] = true;
      return m;
    };
    this.group.add(make(true), make(false));
    this.group.visible = false;
  }
  hide(): void {
    this.group.visible = false;
  }
  /** `wide`: how broad the bright band is on the land. */
  show(x: number, z: number, radius: number, wide: number, ground: Ground): void {
    this.group.visible = true;
    const key = `${x},${z},${radius},${wide}`;
    if (key === this.was) return;
    this.was = key;
    const { ROUND, BANDS } = ChosenRing;
    this.group.position.set(x, 0, z);
    this.group.updateMatrixWorld();
    const half = wide / 2.3;
    let n = 0;
    for (let i = 0; i <= ROUND; i++) {
      const a = (i / ROUND) * Math.PI * 2;
      const y = ground(x + Math.cos(a) * radius, z + Math.sin(a) * radius) + 0.02 + wide * 0.4;
      for (const b of BANDS) {
        const r = radius + b * half;
        this.at.setXYZ(n++, Math.cos(a) * r, y, Math.sin(a) * r);
      }
    }
    this.at.needsUpdate = true;
  }
}
