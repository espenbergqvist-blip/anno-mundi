/**
 * 3D terrain (Phase 10): the world in chunks of CHUNK × CHUNK tiles, each a height-field mesh at
 * two levels of detail. Colours come from the tile climate (vertex colours) and are refined in
 * the shader: fine detail, rock on steep slopes, snow on high peaks and in winter, the political
 * tint with borders, and the fog of war.
 */
import * as THREE from 'three';
import type { MapInput } from '@anno/render';
import type { HeightField } from './heights.ts';

export const CHUNK = 32;

/** Natural ground colours by terrain (original palette, Phase 10). */
const GROUND: Record<string, [number, number, number]> = {
  plains: [150, 158, 92],
  grassland: [98, 134, 64],
  steppe: [178, 164, 108],
  desert: [214, 186, 128],
  forest: [56, 86, 48],
  jungle: [36, 76, 42],
  hills: [128, 122, 80],
  mountains: [118, 106, 90],
  high_mountains: [140, 130, 118],
  marsh: [80, 104, 78],
  tundra: [148, 150, 134],
  ice: [236, 240, 246],
  deep_ocean: [40, 52, 64],
  shallow_sea: [96, 110, 104],
  coastal_water: [150, 150, 118],
  lake: [90, 104, 92],
};

export interface TerrainOverlays {
  /** Region index per tile (R = low byte, G = high byte). */
  region: THREE.DataTexture;
  /** Owner colour per region index (alpha = tint strength), width = power of two ≥ regions. */
  palette: THREE.DataTexture;
  /** Visibility per tile (255 = in sight). */
  fog: THREE.DataTexture;
  /** Snow tier per tile (255 = never). */
  snow: THREE.DataTexture;
}

export function makeOverlays(map: MapInput): TerrainOverlays {
  const n = map.cols * map.rows;
  const reg = new Uint8Array(n * 2);
  let maxRegion = 0;
  for (let i = 0; i < n; i++) {
    const r = map.region[i]!;
    reg[i * 2] = r & 255;
    reg[i * 2 + 1] = r >> 8;
    if (r > maxRegion) maxRegion = r;
  }
  const region = new THREE.DataTexture(
    reg,
    map.cols,
    map.rows,
    THREE.RGFormat,
    THREE.UnsignedByteType,
  );
  region.magFilter = region.minFilter = THREE.NearestFilter;
  region.needsUpdate = true;
  let pw = 1;
  while (pw <= maxRegion) pw *= 2;
  const palette = new THREE.DataTexture(new Uint8Array(pw * 4), pw, 1, THREE.RGBAFormat);
  palette.magFilter = palette.minFilter = THREE.NearestFilter;
  palette.needsUpdate = true;
  const fogBytes = new Uint8Array(n).fill(255);
  const fog = new THREE.DataTexture(fogBytes, map.cols, map.rows, THREE.RedFormat);
  fog.magFilter = fog.minFilter = THREE.LinearFilter;
  fog.needsUpdate = true;
  const snowBytes = new Uint8Array(n);
  for (let i = 0; i < n; i++)
    snowBytes[i] = map.snowTier[i] === map.noSnow ? 255 : map.snowTier[i]!;
  const snow = new THREE.DataTexture(snowBytes, map.cols, map.rows, THREE.RedFormat);
  snow.magFilter = snow.minFilter = THREE.NearestFilter;
  snow.needsUpdate = true;
  return { region, palette, fog, snow };
}

export interface TerrainUniforms {
  uCols: { value: number };
  uRows: { value: number };
  uEquatorRow: { value: number };
  uSnowNorth: { value: number };
  uSnowSouth: { value: number };
  uPolitical: { value: number };
  /** Realm borders always drawn in the owners' colours (Phase 10c). */
  uBorders: { value: number };
  uFogOn: { value: number };
  uRegion: { value: THREE.Texture };
  uPalette: { value: THREE.Texture };
  uPaletteW: { value: number };
  uFog: { value: THREE.Texture };
  uSnow: { value: THREE.Texture };
  uNoise: { value: THREE.Texture };
}

let noiseTex: THREE.DataTexture | null = null;
/** A 256 × 256 tiling value-noise texture (fixed hash, so the ground looks the same every time). */
function noiseTexture(): THREE.DataTexture {
  if (noiseTex) return noiseTex;
  const N = 256;
  const d = new Uint8Array(N * N);
  for (let i = 0; i < N * N; i++) {
    let h = Math.imul(i ^ 0x27d4eb2d, 0x85ebca6b);
    h ^= h >>> 15;
    h = Math.imul(h, 0xc2b2ae35);
    d[i] = (h ^ (h >>> 13)) & 255;
  }
  noiseTex = new THREE.DataTexture(d, N, N, THREE.RedFormat);
  noiseTex.wrapS = noiseTex.wrapT = THREE.RepeatWrapping;
  noiseTex.magFilter = THREE.LinearFilter;
  noiseTex.minFilter = THREE.LinearMipmapLinearFilter;
  noiseTex.generateMipmaps = true;
  noiseTex.needsUpdate = true;
  return noiseTex;
}

export function makeTerrainMaterial(
  map: MapInput,
  o: TerrainOverlays,
): {
  material: THREE.MeshStandardMaterial;
  uniforms: TerrainUniforms;
} {
  const uniforms: TerrainUniforms = {
    uCols: { value: map.cols },
    uRows: { value: map.rows },
    uEquatorRow: { value: map.equatorRow },
    uSnowNorth: { value: -1 },
    uSnowSouth: { value: -1 },
    uPolitical: { value: 0 },
    uBorders: { value: 0 },
    uFogOn: { value: 0 },
    uRegion: { value: o.region },
    uPalette: { value: o.palette },
    uPaletteW: { value: o.palette.image.width },
    uFog: { value: o.fog },
    uSnow: { value: o.snow },
    uNoise: { value: noiseTexture() },
  };
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.93,
    metalness: 0,
  });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vWPos;\nvarying vec3 vWNormal;',
      )
      .replace(
        '#include <fog_vertex>',
        '#include <fog_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvWNormal = normalize(mat3(modelMatrix) * objectNormal);',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vWPos;
varying vec3 vWNormal;
uniform float uCols, uRows, uEquatorRow, uSnowNorth, uSnowSouth, uPolitical, uBorders, uFogOn, uPaletteW;
uniform sampler2D uRegion, uPalette, uFog, uSnow, uNoise;
float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
// Value noise from a small tiling texture (one filtered fetch; mipmaps calm it far away).
float vnoise(vec2 p) { return texture(uNoise, (p + 0.5) / 256.0).r; }
float fbm(vec2 p) {
  return vnoise(p) * 0.5 + vnoise(p * 2.03 + 17.0) * 0.3 + vnoise(p * 4.01 + 41.0) * 0.2;
}
// Dry, sandy ground (desert and dry steppe colours) from the base colour.
float dryness(vec3 c) { return smoothstep(0.02, 0.12, c.r - c.b) * smoothstep(0.25, 0.45, c.r + c.g); }
float gTerrainH = 0.0;
float slope0() { return 1.0 - clamp(vWNormal.y, 0.0, 1.0); }
int regionAt(vec2 tc) {
  ivec2 t = ivec2(int(mod(floor(tc.x), uCols)), int(clamp(floor(tc.y), 0.0, uRows - 1.0)));
  vec2 rg = texelFetch(uRegion, t, 0).rg;
  return int(rg.r * 255.0 + 0.5) + int(rg.g * 255.0 + 0.5) * 256;
}`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
{
  // Bump the lighting normal with the fine relief (Mikkelsen's surface-gradient method).
  vec3 sx = dFdx(-vViewPosition);
  vec3 sy = dFdy(-vViewPosition);
  vec2 dh = vec2(dFdx(gTerrainH), dFdy(gTerrainH));
  vec3 r1 = cross(sy, normal);
  vec3 r2 = cross(normal, sx);
  float det = dot(sx, r1);
  vec3 grad = sign(det) * (dh.x * r1 + dh.y * r2);
  normal = normalize(abs(det) * normal - grad);
}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
{
  vec2 tc = vec2(mod(vWPos.x, uCols), clamp(vWPos.z, 0.0, uRows - 0.001));
  vec2 uv = tc / vec2(uCols, uRows);
  // Fine ground detail: soft patches and grain.
  // Detail fades out where it would be smaller than a pixel (no shimmer or stripes far away).
  float px = length(fwidth(vWPos.xz));
  float fine = 1.0 - smoothstep(0.02, 0.06, px);
  float mid = 1.0 - smoothstep(0.08, 0.25, px);
  float n = vnoise(vWPos.xz * 2.3) * 0.6 + 0.3 * mix(0.5, vnoise(vWPos.xz * 9.0), mid) + 0.1 * mix(0.5, vnoise(vWPos.xz * 31.0), fine);
  diffuseColor.rgb *= 0.86 + 0.28 * n;
  vec3 base0 = diffuseColor.rgb;
  float dry = dryness(base0);
  float green = smoothstep(0.0, 0.06, base0.g - base0.r) * (1.0 - dry);
  float flat0 = smoothstep(0.75, 0.92, vWNormal.y);
  // Green lands: meadows in two greens, sunlit and shaded hollows.
  float meadow = fbm(vWPos.xz * 4.0);
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.12, 1.08, 0.82), green * smoothstep(0.55, 0.8, meadow) * 0.6);
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.82, 0.92, 0.86), green * (1.0 - smoothstep(0.2, 0.45, meadow)) * 0.5);
  // Lowland farmland: a faint patchwork of fields on flat green and dry-grass plains.
  vec2 cell = floor(vWPos.xz * vec2(5.0, 7.0) + vec2(vnoise(vWPos.xz * 0.7) * 3.0, 0.0));
  float pick = h21(cell);
  float farm = flat0 * (1.0 - smoothstep(0.25, 0.45, vWPos.y)) * mid * (1.0 - dry * 0.7)
    * smoothstep(0.45, 0.7, vnoise(vWPos.xz * 0.35 + 9.0));
  vec3 crop = pick < 0.33 ? vec3(1.18, 1.08, 0.7) : pick < 0.66 ? vec3(0.86, 1.02, 0.8) : vec3(1.05, 0.92, 0.78);
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * crop, farm * 0.55);
  // Sand dunes in the deserts: ridges drifting across the flat ground.
  // Seas of sand alternate with flat gravel plains; the ridges bend and change spacing.
  float warp = fbm(vWPos.xz * 0.6) * 4.0 + vnoise(vWPos.xz * 2.7) * 0.8;
  // (Fixed direction and spacing: scaling the absolute position by a varying factor would
  // shimmer into rings.)
  float dune = 0.5 + 0.5 * sin(dot(vWPos.xz, vec2(0.8, 2.6)) * 3.2 + warp * 3.0);
  dune = pow(dune, 2.5);
  float erg = smoothstep(0.42, 0.62, fbm(vWPos.xz * 0.22 + 3.0));
  float dunes = dry * flat0 * smoothstep(0.55, 0.75, base0.r + base0.g * 0.5) * mid * erg;
  diffuseColor.rgb *= 1.0 + (dune - 0.3) * 0.16 * dunes;
  // Gravel plains between the dune seas: darker, speckled.
  diffuseColor.rgb *= 1.0 - dry * (1.0 - erg) * 0.08 * (0.6 + 0.8 * vnoise(vWPos.xz * 14.0)) * mid;
  // Beaches and pale shallows along the coast; dark wet sand at the waterline.
  // (Land never sits below LAND_MIN, 0.025, so only the slope down to the sea is beach.)
  float shore = (1.0 - smoothstep(0.006, 0.017, vWPos.y + (n - 0.5) * 0.008));
  float latDeg = abs(tc.y - uEquatorRow) / 4.0;
  vec3 sand = mix(vec3(0.78, 0.68, 0.48), vec3(0.5, 0.49, 0.46), smoothstep(52.0, 60.0, latDeg)) * (0.92 + 0.16 * n);
  diffuseColor.rgb = mix(diffuseColor.rgb, sand, shore * 0.7 * (1.0 - smoothstep(0.6, 0.9, slope0())));
  diffuseColor.rgb *= 1.0 - 0.25 * (1.0 - smoothstep(0.0, 0.01, vWPos.y));
  // Highlands turn browner and sparser, then to bare stony ground.
  float alt = smoothstep(0.45, 1.1, vWPos.y);
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.05, 0.95, 0.85), alt * 0.5);
  // Relief for the light: bumps and dune ridges.
  gTerrainH = (fbm(vWPos.xz * 6.0) * (0.6 + 0.8 * slope0()) * 0.014 + fbm(vWPos.xz * 22.0) * 0.004 * fine) * mid
    + dune * dunes * 0.01;
  // Richer ground colour (the light and haze wash it out otherwise).
  float lum = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
  diffuseColor.rgb = max(vec3(0.0), mix(vec3(lum), diffuseColor.rgb, 1.3));
  // Rock on steep slopes, snow on high peaks.
  float slope = 1.0 - clamp(vWNormal.y, 0.0, 1.0);
  vec3 rock = vec3(0.42, 0.39, 0.35) * (0.85 + 0.3 * n);
  diffuseColor.rgb = mix(diffuseColor.rgb, rock, smoothstep(0.32, 0.6, slope) * step(0.04, vWPos.y));
  // Permanent snow only on the highest ground (above about 5,500 m; the Tibetan and Andean high
  // plains stay bare in summer), thickest on ridges.
  float peak = smoothstep(1.35, 1.7, vWPos.y + n * 0.18) * (0.55 + 0.45 * smoothstep(0.1, 0.35, slope));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.95, 0.98), peak * (1.0 - smoothstep(0.6, 0.85, slope)));
  // Seasonal snow (the simulation's climate rule, by hemisphere).
  float tier = texture(uSnow, uv).r * 255.0;
  float level = tc.y < uEquatorRow ? uSnowNorth : uSnowSouth;
  if (tier < 254.5 && tier <= level + 0.5 && vWPos.y > 0.0)
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.94, 0.96, 1.0), 0.82 - 0.25 * smoothstep(0.4, 0.7, slope));
  // Political tint and borders.
  if (uPolitical > 0.0 && vWPos.y > 0.0) {
    int r = regionAt(tc);
    vec4 pc = texelFetch(uPalette, ivec2(r, 0), 0);
    diffuseColor.rgb = mix(diffuseColor.rgb, pc.rgb, pc.a * 0.55 * uPolitical);
    float e = 0.07;
    int rx = regionAt(tc + vec2(e, 0.0)), rx2 = regionAt(tc - vec2(e, 0.0));
    int rz = regionAt(tc + vec2(0.0, e)), rz2 = regionAt(tc - vec2(0.0, e));
    vec4 cx = texelFetch(uPalette, ivec2(rx, 0), 0), cx2 = texelFetch(uPalette, ivec2(rx2, 0), 0);
    vec4 cz = texelFetch(uPalette, ivec2(rz, 0), 0), cz2 = texelFetch(uPalette, ivec2(rz2, 0), 0);
    bool realm = any(notEqual(pc.rgb, cx.rgb)) || any(notEqual(pc.rgb, cx2.rgb)) || any(notEqual(pc.rgb, cz.rgb)) || any(notEqual(pc.rgb, cz2.rgb));
    bool province = r != rx || r != rx2 || r != rz || r != rz2;
    if (realm) diffuseColor.rgb = mix(diffuseColor.rgb, pc.rgb * 0.45, 0.85 * uPolitical);
    else if (province) diffuseColor.rgb *= 1.0 - 0.18 * uPolitical;
  }
  // Realm borders outside the political view: each side of a frontier is edged in its owner's
  // colour, a few pixels wide at every zoom.
  if (uBorders > 0.0 && uPolitical == 0.0 && vWPos.y > 0.0) {
    int r = regionAt(tc);
    vec4 pc = texelFetch(uPalette, ivec2(r, 0), 0);
    if (pc.a > 0.0) {
      float e = clamp(px * 2.2, 0.025, 0.3);
      float hits = 0.0;
      for (int k = 0; k < 4; k++) {
        float a = float(k) * 1.5707963 + 0.3;
        vec4 q = texelFetch(uPalette, ivec2(regionAt(tc + vec2(cos(a), sin(a)) * e), 0), 0);
        // Only land frontiers: water and unclaimed land (alpha 0) draw no line.
        if (q.a > 0.0 && any(notEqual(q.rgb, pc.rgb))) hits += 1.0;
      }
      if (hits > 0.0) {
        vec3 line = mix(pc.rgb, vec3(1.0), 0.15);
        diffuseColor.rgb = mix(diffuseColor.rgb, line, min(0.95, 0.65 + hits * 0.15));
      }
    }
  }
  // Fog of war: what the realm cannot see lies under a grey veil.
  if (uFogOn > 0.0) {
    float vis = texture(uFog, uv).r;
    float g = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15));
    diffuseColor.rgb = mix(vec3(g) * 0.55 + vec3(0.05, 0.06, 0.08), diffuseColor.rgb, 0.25 + 0.75 * vis);
  }
}`,
      );
  };
  return { material, uniforms };
}

const colorCache = new WeakMap<HeightField, Float32Array>();

/**
 * Ground colour per relief sample (linear RGB): the terrain colours blurred over about a tile, so
 * climates blend into each other instead of meeting in squares.
 */
function colorField(map: MapInput, f: HeightField): Float32Array {
  const hit = colorCache.get(f);
  if (hit) return hit;
  const n = f.w * f.h;
  const raw = new Float32Array(n * 3);
  const lut = map.terrainKeys.map((k) => {
    const c = GROUND[k] ?? GROUND['plains']!;
    return [(c[0] / 255) ** 2.2, (c[1] / 255) ** 2.2, (c[2] / 255) ** 2.2] as const;
  });
  // Dry land along a river is watered and green (the Nile, Tigris, Euphrates, Indus, Niger...).
  const DRY = new Set(['desert', 'steppe', 'plains']);
  const IRRIGATED = [(84 / 255) ** 2.2, (118 / 255) ** 2.2, (52 / 255) ** 2.2] as const;
  const river = new Uint8Array(map.cols * map.rows);
  const fl = map.flagBits;
  for (let r = 0; r < map.rows; r++)
    for (let c = 0; c < map.cols; c++) {
      const v = map.flags[r * map.cols + c]!;
      if (v & fl.riverEast) {
        river[r * map.cols + c] = 1;
        river[r * map.cols + ((c + 1) % map.cols)] = 1;
      }
      if (v & fl.riverSouth) {
        river[r * map.cols + c] = 1;
        if (r + 1 < map.rows) river[(r + 1) * map.cols + c] = 1;
      }
    }
  const wateredLut = map.terrainKeys.map((k, t) => {
    const c = lut[t]!;
    if (!DRY.has(k)) return c;
    const w = k === 'plains' ? 0.35 : 0.7;
    return [
      c[0] + (IRRIGATED[0] - c[0]) * w,
      c[1] + (IRRIGATED[1] - c[1]) * w,
      c[2] + (IRRIGATED[2] - c[2]) * w,
    ] as const;
  });
  for (let sy = 0; sy < f.h; sy++)
    for (let sx = 0; sx < f.w; sx++) {
      const ti = Math.floor(sy / f.per) * map.cols + Math.floor(sx / f.per);
      const t = map.terrain[ti]!;
      const c = (river[ti] ? wateredLut : lut)[t]!;
      const i = (sy * f.w + sx) * 3;
      raw[i] = c[0];
      raw[i + 1] = c[1];
      raw[i + 2] = c[2];
    }
  // Separable box blur, radius 2 samples (one tile).
  const R = 2;
  const tmp = new Float32Array(n * 3);
  const out = new Float32Array(n * 3);
  for (let sy = 0; sy < f.h; sy++)
    for (let sx = 0; sx < f.w; sx++)
      for (let ch = 0; ch < 3; ch++) {
        let sum = 0;
        for (let d = -R; d <= R; d++) sum += raw[(sy * f.w + ((sx + d + f.w) % f.w)) * 3 + ch]!;
        tmp[(sy * f.w + sx) * 3 + ch] = sum / (2 * R + 1);
      }
  for (let sy = 0; sy < f.h; sy++)
    for (let sx = 0; sx < f.w; sx++)
      for (let ch = 0; ch < 3; ch++) {
        let sum = 0;
        for (let d = -R; d <= R; d++)
          sum += tmp[(Math.min(f.h - 1, Math.max(0, sy + d)) * f.w + sx) * 3 + ch]!;
        out[(sy * f.w + sx) * 3 + ch] = sum / (2 * R + 1);
      }
  colorCache.set(f, out);
  return out;
}

/** Builds one chunk's geometry at a level of detail (step = samples per vertex). */
export function buildChunkGeometry(
  map: MapInput,
  f: HeightField,
  cx: number,
  cy: number,
  step: number,
): THREE.BufferGeometry {
  const per = f.per;
  const colors = colorField(map, f);
  const sx0 = cx * CHUNK * per;
  const sy0 = cy * CHUNK * per;
  const span = Math.min(CHUNK, map.rows - cy * CHUNK) * per;
  const spanX = CHUNK * per;
  const nx = Math.floor(spanX / step) + 1;
  const nz = Math.floor(span / step) + 1;
  const pos = new Float32Array(nx * nz * 3);
  const col = new Float32Array(nx * nz * 3);
  for (let j = 0; j < nz; j++) {
    const sy = Math.min(f.h - 1, sy0 + j * step);
    for (let i = 0; i < nx; i++) {
      const sxRaw = sx0 + i * step;
      const sx = sxRaw % f.w;
      const k = j * nx + i;
      pos[k * 3] = (sxRaw + 0.5) / per;
      pos[k * 3 + 1] = f.y[sy * f.w + sx]!;
      pos[k * 3 + 2] = (sy + 0.5) / per;
      const ci = (sy * f.w + sx) * 3;
      col[k * 3] = colors[ci]!;
      col[k * 3 + 1] = colors[ci + 1]!;
      col[k * 3 + 2] = colors[ci + 2]!;
    }
  }
  // Normals from the height field itself, so neighbouring chunks (and levels) match exactly.
  const nrm = new Float32Array(nx * nz * 3);
  const hAt = (sx: number, sy: number) =>
    f.y[Math.min(f.h - 1, Math.max(0, sy)) * f.w + (((sx % f.w) + f.w) % f.w)]!;
  for (let j = 0; j < nz; j++) {
    const sy = Math.min(f.h - 1, sy0 + j * step);
    for (let i = 0; i < nx; i++) {
      const sx = sx0 + i * step;
      const dx = (hAt(sx + 1, sy) - hAt(sx - 1, sy)) * (per / 2);
      const dz = (hAt(sx, sy + 1) - hAt(sx, sy - 1)) * (per / 2);
      const len = Math.hypot(dx, 1, dz);
      const k = (j * nx + i) * 3;
      nrm[k] = -dx / len;
      nrm[k + 1] = 1 / len;
      nrm[k + 2] = -dz / len;
    }
  }
  const idx: number[] = [];
  for (let j = 0; j < nz - 1; j++)
    for (let i = 0; i < nx - 1; i++) {
      const a = j * nx + i;
      const b = a + 1;
      const c = a + nx;
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  // Skirts: a curtain hanging under each edge hides cracks between chunks of different detail.
  const ring: number[] = [];
  for (let i = 0; i < nx; i++) ring.push(i);
  for (let j = 1; j < nz; j++) ring.push(j * nx + nx - 1);
  for (let i = nx - 2; i >= 0; i--) ring.push((nz - 1) * nx + i);
  for (let j = nz - 2; j >= 0; j--) ring.push(j * nx);
  const base = nx * nz;
  const total = base + ring.length;
  const P = new Float32Array(total * 3);
  const C = new Float32Array(total * 3);
  const N = new Float32Array(total * 3);
  P.set(pos);
  C.set(col);
  N.set(nrm);
  ring.forEach((v, r) => {
    const k = (base + r) * 3;
    P[k] = pos[v * 3]!;
    P[k + 1] = pos[v * 3 + 1]! - 0.35;
    P[k + 2] = pos[v * 3 + 2]!;
    C.set(col.subarray(v * 3, v * 3 + 3), k);
    N.set(nrm.subarray(v * 3, v * 3 + 3), k);
  });
  for (let r = 0; r < ring.length; r++) {
    const a = ring[r]!;
    const b = ring[(r + 1) % ring.length]!;
    const a2 = base + r;
    const b2 = base + ((r + 1) % ring.length);
    idx.push(a, a2, b, b, a2, b2, a, b, a2, b, b2, a2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setAttribute('color', new THREE.BufferAttribute(C, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}
