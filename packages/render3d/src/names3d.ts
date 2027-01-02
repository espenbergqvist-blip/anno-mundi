/**
 * The names of realms, seas, rivers, ranges and regions on the 3D map (owner request, 31 December
 * 2026): laid on the ground like the lettering of an atlas, all in one mesh. Which names show at a
 * zoom is worked out on the graphics chip; the page works only when a frontier, or what is known of
 * the world, has changed, and then a little in each picture.
 */
import * as THREE from 'three';
import {
  advances,
  fontsReady,
  forgets,
  isWater,
  lettersOf,
  pageFonts,
  placeNames,
  realmNames,
  type FitCache,
  type NearRiver,
  type MapInput,
  type NameFonts,
  type PlacedName,
  type PlaceLabel,
  type RealmNames,
} from '@anno/render';
import { groundAt, type HeightField } from './heights.ts';
import { paperMix } from './clouds.ts';
import { wholeWorldBall } from './geometry.ts';
import { lettersSteps, type Letters } from './nameLetters.ts';

/** Pixels per tile, for what shows at this zoom. */
const uPpt = { value: 10 };

/** The nearest zoom at which any name still shows. */
const NEAREST_PPT = 175;

const COLOURS = {
  // Letter and halo, on the land as it is and on the parchment of the furthest zoom.
  realm: ['#fbf0d2', '#1d120a', '#3b2415', '#efe2c0'],
  water: ['#d6e8ee', '#0c2434', '#2f5468', '#e6e0c4'],
  land: ['#f0e3c0', '#241a0e', '#6a4d2c', '#eadfbd'],
} as const;
const STYLES = ['realm', 'water', 'land'] as const;

export function nameMaterial(): THREE.ShaderMaterial {
  const colours = STYLES.flatMap((s) => COLOURS[s].map((c) => new THREE.Color(c)));
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uSheet: { value: null },
      uPpt,
      uPaper: paperMix,
      uColours: { value: colours },
    },
    vertexShader: `
attribute vec4 band;
attribute vec2 look;
uniform float uPpt, uPaper;
uniform vec3 uColours[12];
varying vec2 vUv;
varying float vShow, vStyle, vFirm;
varying vec3 vInk, vHalo;
void main() {
  float up = smoothstep(band.x, band.y, uPpt);
  float down = 1.0 - smoothstep(band.z, band.w, uPpt);
  vShow = up * down;
  vUv = uv;
  vStyle = look.y;
  // (Small lettering is cut a little bolder, or its thin strokes would be lost.)
  vFirm = 0.5 - 0.13 * (1.0 - smoothstep(7.0, 20.0, look.x * uPpt));
  int k = int(look.y + 0.5) * 4;
  vInk = mix(uColours[k], uColours[k + 2], uPaper);
  vHalo = mix(uColours[k + 1], uColours[k + 3], uPaper);
  if (vShow <= 0.002) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0); // (not at this zoom: nothing is drawn)
    return;
  }
  vec4 e = modelViewMatrix * vec4(position, 1.0);
  // Drawn as if a little nearer, so the land between two letters does not cut into them.
  e.xyz *= 0.985;
  gl_Position = projectionMatrix * e;
}`,
    fragmentShader: `
uniform sampler2D uSheet;
varying vec2 vUv;
varying float vShow, vStyle, vFirm;
varying vec3 vInk, vHalo;
void main() {
  float d = texture2D(uSheet, vUv).r;
  float w = clamp(fwidth(d) * 0.75, 0.004, 0.3);
  float ink = smoothstep(vFirm - w, vFirm + w, d);
  // A soft halo of the ground's opposite shade: it reads over woods, snow and any realm's colour.
  float halo = smoothstep(0.02, vFirm, d);
  float quiet = vStyle < 0.5 ? 1.0 : 0.86;
  float a = mix(halo * halo * 0.62, 0.96, ink) * vShow * quiet;
  if (a < 0.004) discard;
  gl_FragColor = vec4(mix(vHalo, vInk, ink), a);
  #include <colorspace_fragment>
}`,
  });
}

export class MapNames {
  readonly group = new THREE.Group();
  /** For tests and pictures: the names now on the map. */
  placed: readonly PlacedName[] = [];
  private readonly map: MapInput;
  private readonly field: HeightField;
  private readonly material = nameMaterial();
  private readonly changed: () => void;
  private meshes: THREE.Mesh[] = [];
  private realms: RealmNames | null = null;
  private places: readonly PlaceLabel[] = [];
  /** Undefined until the map has been told what is known: nothing is named before that. */
  private sight: Uint8Array | null | undefined;
  private fonts: NameFonts | null = null;
  private fontKey = '';
  /** The letters that the names on the map are read from, and the newest ones made. */
  private letters: Letters | null = null;
  private made: Letters | null = null;
  private madeFor = '';
  private readonly fits: FitCache = new Map();
  private work: Generator<void, void, void> | null = null;
  private stale = false;
  private on = true;
  private hidden = false;
  private gone = false;

  constructor(map: MapInput, field: HeightField, changed: () => void) {
    this.map = map;
    this.field = field;
    this.changed = changed;
    this.group.matrixAutoUpdate = false;
  }

  /** There is something to be worked out (and the letters for it are there). */
  get busy(): boolean {
    return (
      this.on &&
      this.fonts !== null &&
      this.sight !== undefined &&
      (this.stale || this.work !== null)
    );
  }

  private renew(): void {
    this.stale = true;
    this.changed();
  }

  /** The realms and their names, and the names of places; the typefaces of the page as they are now. */
  set(realms: RealmNames, places: readonly PlaceLabel[]): void {
    const fonts = pageFonts();
    const key = `${fonts.display}|${fonts.book}`;
    if (key !== this.fontKey) {
      this.fontKey = key;
      this.fonts = null;
      this.fits.clear();
      void fontsReady(fonts).then(() => {
        if (this.gone || this.fontKey !== key) return;
        this.fonts = fonts;
        this.renew();
      });
    }
    this.realms = realms;
    this.places = places;
    this.renew();
  }

  /** What is known of the world (2 = never known), when that has changed. */
  setSight(sight: Uint8Array | null): void {
    const before = this.sight ?? null;
    this.sight = sight;
    // Less is known than before: another player looks at the map. Nothing of the last one's world
    // may stay, not even until the new names are ready.
    if (forgets(before, sight)) this.clear();
    this.renew();
  }

  /** The land has been drawn anew (a river runs elsewhere). */
  landChanged(): void {
    this.renew();
  }

  setOn(on: boolean): void {
    if (this.on === on) return;
    this.on = on;
    this.show();
    this.changed();
  }

  /** The title and the tour of a realm show the land alone. */
  setHidden(hidden: boolean): void {
    this.hidden = hidden;
    this.show();
  }

  private show(): void {
    this.group.visible = this.on && !this.hidden && uPpt.value < NEAREST_PPT;
  }

  /** The camera has moved. */
  look(ppt: number): void {
    uPpt.value = ppt;
    this.show();
  }

  /** Two copies, one each side of the date line, as for the borders. */
  place(tx: number): void {
    const cols = this.map.cols;
    const near = Math.round((tx - cols / 2) / cols) * cols;
    if (this.meshes.length !== 2) return;
    this.meshes[0]!.position.x = near;
    this.meshes[1]!.position.x = near + (tx - near > cols / 2 ? cols : -cols);
  }

  /** No names are on the map yet: the player waits for them. */
  get missing(): boolean {
    return this.meshes.length === 0;
  }

  /** Works on new names until `until`; true when they have just been put on the map. */
  step(until: number): boolean {
    if (!this.busy) return false;
    if (this.stale) {
      this.stale = false;
      this.work = this.steps();
    }
    let step = this.work!.next();
    while (!step.done && performance.now() < until) step = this.work!.next();
    if (!step.done) return false;
    this.work = null;
    return true;
  }

  private *steps(): Generator<void, void, void> {
    const realms = this.realms;
    const fonts = this.fonts;
    const sight = this.sight;
    if (!realms || !fonts || sight === undefined) return;
    const adv = advances(fonts);
    const names = yield* realmNames(this.map, realms, sight, adv, this.fits);
    const all = [
      ...names,
      ...placeNames(this.map, this.places, names, sight, adv, this.nearRiver()),
    ];
    yield;
    // The sheet holds the letters of every name there could be, so that it is made only once.
    const wanted = {
      realm: Object.values(realms.names).flatMap((n) => lettersOf(n.full + (n.short ?? ''))),
      water: this.places.flatMap((p) => (isWater(p.kind) ? lettersOf(p.name) : [])),
      land: this.places.flatMap((p) => (isWater(p.kind) ? [] : lettersOf(p.name))),
    };
    const key = `${this.fontKey}|${STYLES.map((s) => [...new Set(wanted[s])].sort().join('')).join('|')}`;
    // (Kept from the moment they are made, should this work be begun anew before it is done.)
    if (!this.made || key !== this.madeFor) {
      this.made = yield* lettersSteps(wanted, fonts);
      this.madeFor = key;
    }
    const letters = this.made;
    const geometry = yield* this.geometry(all, letters);
    this.clear();
    // (Only now: until here the old names stood on the map, and read their letters from the old sheet.)
    if (letters !== this.letters) {
      this.letters?.texture.dispose();
      this.letters = letters;
      this.material.uniforms['uSheet']!.value = letters.texture;
    }
    this.placed = all;
    if (!geometry) return;
    this.meshes = [0, 1].map(() => {
      const m = new THREE.Mesh(geometry, this.material);
      // (Over the sea, 1, and the rivers, 1.5; under borders, roads and the signs of towns, 2.)
      m.renderOrder = 1.8;
      wholeWorldBall(m, this.map.cols, this.map.rows);
      this.group.add(m);
      return m;
    });
  }

  /** Finds the drawn rivers (they are where they run now: a river may have changed its course). */
  private nearRiver(): NearRiver {
    const { cols } = this.map;
    const at = new Map<number, (readonly [number, number])[]>();
    const key = (c: number, r: number) => r * cols + (((c % cols) + cols) % cols);
    for (const river of this.field.rivers ?? [])
      for (const p of river.pts) {
        const k = key(Math.floor(p[0]), Math.floor(p[1]));
        const there = at.get(k);
        if (there) there.push(p);
        else at.set(k, [p]);
      }
    return (x, y) => {
      let best: readonly [number, number] | null = null;
      let least = 3.5;
      for (let dr = -3; dr <= 3; dr++)
        for (let dc = -3; dc <= 3; dc++)
          for (const p of at.get(key(Math.floor(x) + dc, Math.floor(y) + dr)) ?? []) {
            const px = p[0] - Math.round((p[0] - x) / cols) * cols;
            const d = Math.hypot(px - x, p[1] - y);
            if (d < least) {
              least = d;
              best = [px, p[1]];
            }
          }
      return best;
    };
  }

  private *geometry(
    names: readonly PlacedName[],
    letters: Letters,
  ): Generator<void, THREE.BufferGeometry | null, void> {
    const pos: number[] = [];
    const uv: number[] = [];
    const band: number[] = [];
    const look: number[] = [];
    const idx: number[] = [];
    let made = 0;
    for (const n of names) {
      if (made++ % 12 === 0) yield;
      const style = STYLES.indexOf(n.style);
      // The highest ground under each letter, evened out from one letter to the next: the name lies
      // on the land like a ribbon, and no hill stands through it.
      const r = n.size * 0.42;
      const tops = n.glyphs.map((g) => {
        let y = groundAt(this.field, g.x, g.y);
        if (n.style !== 'water' || y > 0)
          for (const [dx, dy] of [
            [-1, -1],
            [1, -1],
            [-1, 1],
            [1, 1],
            [0, -1],
            [0, 1],
          ] as const)
            y = Math.max(y, groundAt(this.field, g.x + dx * r, g.y + dy * r));
        return y;
      });
      const at = (list: readonly number[], i: number) =>
        list[Math.min(list.length - 1, Math.max(0, i))]!;
      const high = tops.map((_, i) => Math.max(at(tops, i - 1), at(tops, i), at(tops, i + 1)));
      const even = high.map((_, i) => (at(high, i - 1) + 2 * at(high, i) + at(high, i + 1)) / 4);
      n.glyphs.forEach((g, i) => {
        const l = letters.of(g.ch, n.style);
        if (!l) return;
        const y = even[i]! + 0.01 + n.size * 0.01;
        const [y0, y1] = [(at(even, i - 1) + even[i]!) / 2, (at(even, i + 1) + even[i]!) / 2];
        const slope = Math.max(-0.3, Math.min(0.3, y1 - y0)) / 2;
        const [c, s] = [Math.cos(g.angle), Math.sin(g.angle)];
        const base = pos.length / 3;
        for (const [ex, ez, u, v] of [
          [-1, -l.top, l.u0, l.v0],
          [1, -l.top, l.u1, l.v0],
          [-1, l.bottom, l.u0, l.v1],
          [1, l.bottom, l.u1, l.v1],
        ] as const) {
          const a = ex * l.half * n.size;
          const b = ez * n.size;
          pos.push(g.x + a * c - b * s, y + slope * ex, g.y + a * s + b * c);
          uv.push(u, v);
          band.push(...n.band);
          look.push(n.size, style);
        }
        idx.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
      });
    }
    if (!idx.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('band', new THREE.Float32BufferAttribute(band, 4));
    g.setAttribute('look', new THREE.Float32BufferAttribute(look, 2));
    g.setIndex(idx);
    return g;
  }

  private clear(): void {
    this.meshes[0]?.geometry.dispose();
    for (const m of this.meshes) this.group.remove(m);
    this.meshes = [];
    this.placed = [];
  }

  dispose(): void {
    this.gone = true;
    this.work = null;
    this.clear();
    this.letters?.texture.dispose();
    this.material.dispose();
  }
}
