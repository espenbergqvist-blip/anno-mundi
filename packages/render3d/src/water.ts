/**
 * Sea and lakes (Phase 10; each sea its own since January 2027): one water surface at height 0. Its
 * colour comes from the sea it belongs to (baked by tools/lib/coastKinds.ts), its depth, and the
 * coast beside it: sandy shelves, mud, silt before great rivers, reefs, deep water under cliffs.
 * Waves keep a size that reads at every zoom, and surf breaks where the coast lies open.
 */
import { unchartedGlsl } from '@anno/render';
import type { TerrainOverlays } from './terrain.ts';
import * as THREE from 'three';
import type { MapInput } from '@anno/render';
import type { HeightField } from './heights.ts';
import { SEA_GRIDS, SHORE_BLOCK, SHORE_REACH, type ShoreData } from './shoreData.ts';
import { seasonW } from './seasons.ts';
import { SHORE_GLSL, type LandTextures } from './shore.ts';
import { ATLAS_SEA_GLSL, POLAR_GLSL } from './atlas.ts';
import { CLOUD_GLSL, CLOUD_HEIGHT, cloudShade, cloudTime, paperMix } from './clouds.ts';

/** Depth of the sea floor, carried on under the land so it meets the drawn shore without a step. */
export function makeDepthTexture(f: HeightField): THREE.DataTexture {
  const bytes = new Uint8Array(f.w * f.h);
  for (let i = 0; i < bytes.length; i++)
    bytes[i] = Math.min(255, Math.round((f.form?.depth[i] ?? Math.max(0, -f.y![i]!)) * 255));
  const t = new THREE.DataTexture(bytes, f.w, f.h, THREE.RedFormat);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.wrapS = THREE.RepeatWrapping;
  t.needsUpdate = true;
  return t;
}

/**
 * Where the sea freezes in winter: west, east, south and north (general knowledge), how much at most,
 * and over how many degrees of longitude it thins out (to the south half as many). Where it ends in the
 * open sea that is a long way, or the ice would be cut off along a straight line. East may be past 180.
 */
const ICE: readonly [number, number, number, number, number?, number?][] = [
  [16, 31, 60, 66.5], // Gulfs of Bothnia and Finland
  [30, 45, 62.5, 69], // White Sea
  [38, 300, 64, 80, 1, 20], // the Arctic Ocean
  [163, 207, 57, 72, 1, 10], // Bering Sea
  [-136, -50, 60, 76, 1, 12], // the Arctic bays of America
  [-96, -76, 50.5, 66], // Hudson Bay
  [132, 166, 51.5, 65, 1, 9], // Sea of Okhotsk
  [44, 54, 45.3, 48], // the north of the Caspian
  [27, 42, 58, 63], // Ladoga, Onega and the lakes round them
  [103, 112, 51, 57], // Lake Baikal
  [71, 82, 44, 48.5], // Balkhash and its neighbours
  [56, 63.5, 42.5, 47.5], // what is left of the Aral
  [64, 104, 48, 60], // the lakes of Siberia, Altai and Mongolia
  [-124, -92, 48, 62], // those of Canada's plains and shield
  [-93, -75, 45.6, 51, 0.8], // the north of the Great Lakes
];

/** How far inside a stretch of longitudes a place lies, also over the date line. */
const east = (lon: number, a: number, b: number): number =>
  Math.max(Math.min(lon - a, b - lon), Math.min(lon + 360 - a, b - lon - 360));

/**
 * The colours of the seas, one sample for 2 × 2 tiles: three pictures one above the other (at the
 * shore, over the shelf, in the deep). The first also says where ice forms in winter (alpha).
 */
export function seaTexture(s: ShoreData | undefined): THREE.DataTexture {
  const w = s ? s.cols / SHORE_BLOCK : 1;
  const h = s ? s.rows / SHORE_BLOCK : 1;
  const d = new Uint8Array(w * h * 3 * 4).fill(255);
  // (Without the baked colours, in tests: the open Atlantic everywhere.)
  const plain = [66, 131, 130, 42, 92, 105, 29, 62, 84];
  for (let i = 0; i < w * h; i++)
    for (let k = 0; k < SEA_GRIDS; k++)
      d[(Math.floor(k / 3) * w * h + i) * 4 + (k % 3)] = s ? s.seas[k * w * h + i]! : plain[k]!;
  for (let y = 0; y < h; y++) {
    const lat = 72 - ((y + 0.5) * SHORE_BLOCK) / 4;
    const here = s ? ICE.filter(([, , c, e]) => lat > c && lat < e) : [];
    for (let x = 0; x < w; x++) {
      const lon = ((x + 0.5) / w) * 360 - 180;
      let ice = 0;
      for (const [a, b, c, e, most = 1, far = 1.5] of here) {
        const low = Math.max(1.5, far / 2);
        ice = Math.max(
          ice,
          most *
            Math.min(
              1,
              Math.max(0, Math.min(east(lon, a, b) / far, (lat - c) / low, (e - lat) / 1.5)),
            ),
        );
      }
      d[(y * w + x) * 4 + 3] = Math.round(ice * 255);
    }
  }
  const t = new THREE.DataTexture(d, w, h * 3, THREE.RGBAFormat);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.wrapS = THREE.RepeatWrapping;
  t.needsUpdate = true;
  return t;
}

let waveTex: THREE.DataTexture | null = null;

/**
 * Wave slopes from the shared noise texture (graphics pass): the slope of each texel worked out
 * once, so the water shader reads a wave's tilt in one fetch per octave instead of three.
 */
export function waveTexture(noise: THREE.Texture): THREE.DataTexture {
  if (waveTex) return waveTex;
  const src = (noise.image as { data: Uint8Array; width: number }).data;
  const N = (noise.image as { width: number }).width;
  const d = new Uint8Array(N * N * 4);
  const at = (x: number, y: number) => src[((y + N) % N) * N + ((x + N) % N)]! / 255;
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const i = (y * N + x) * 4;
      d[i] = Math.round(128 + (at(x + 1, y) - at(x - 1, y)) * 127);
      d[i + 1] = Math.round(128 + (at(x, y + 1) - at(x, y - 1)) * 127);
      d[i + 2] = Math.round(at(x, y) * 255);
      d[i + 3] = 255;
    }
  waveTex = new THREE.DataTexture(d, N, N, THREE.RGBAFormat);
  waveTex.wrapS = waveTex.wrapT = THREE.RepeatWrapping;
  waveTex.magFilter = THREE.LinearFilter;
  waveTex.minFilter = THREE.LinearMipmapLinearFilter;
  waveTex.generateMipmaps = true;
  waveTex.needsUpdate = true;
  return waveTex;
}

export interface WaterUniforms {
  uTime: { value: number };
  uCols: { value: number };
  uRows: { value: number };
  uDepth: { value: THREE.Texture };
  uCoast: { value: THREE.Texture };
  uSeas: { value: THREE.Texture };
  uSeasonW: { value: THREE.Vector4 };
  uEquatorRow: { value: number };
  uFog: { value: THREE.Texture };
  uFogOn: { value: number };
  uKnown: { value: THREE.Texture };
  uBeastGrid: { value: THREE.Texture };
  uBeastAtlas: { value: THREE.Texture };
  uSun: { value: THREE.Vector3 };
  uCam: { value: THREE.Vector3 };
  uHaze: { value: THREE.Color };
  uHazeNear: { value: number };
  uHazeFar: { value: number };
  uSkyTop: { value: THREE.Color };
  uNoise: { value: THREE.Texture };
  uWaves: { value: THREE.Texture };
  uCloudTime: { value: number };
  uCloudShade: { value: number };
  uPaper: { value: number };
}

export function makeWater(
  map: MapInput,
  depth: THREE.Texture,
  overlays: TerrainOverlays,
  noise: THREE.Texture,
  land: LandTextures,
  shore?: ShoreData,
): { mesh: THREE.Mesh; uniforms: WaterUniforms } {
  const fog = overlays.fog;
  const uniforms: WaterUniforms = {
    uTime: { value: 0 },
    uCols: { value: map.cols },
    uRows: { value: map.rows },
    uDepth: { value: depth },
    uCoast: land.uCoast,
    uSeas: { value: seaTexture(shore) },
    uSeasonW: seasonW,
    uEquatorRow: { value: map.equatorRow },
    uFog: { value: fog },
    uFogOn: { value: 0 },
    uKnown: { value: overlays.known },
    uBeastGrid: { value: overlays.beastGrid },
    uBeastAtlas: { value: overlays.beastAtlas },
    uSun: { value: new THREE.Vector3(0.4, 0.8, 0.3).normalize() },
    uCam: { value: new THREE.Vector3() },
    uHaze: { value: new THREE.Color(0xa9c3d6) },
    uHazeNear: { value: 200 },
    uHazeFar: { value: 900 },
    uSkyTop: { value: new THREE.Color(0x4f7fae) },
    uNoise: { value: noise },
    uWaves: { value: waveTexture(noise) },
    uCloudTime: cloudTime,
    uCloudShade: cloudShade,
    uPaper: paperMix,
  };
  const material = new THREE.ShaderMaterial({
    uniforms: uniforms as unknown as Record<string, THREE.IUniform>,
    transparent: true,
    depthWrite: false,
    vertexShader: `
varying vec3 vW;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  // Drawn a little nearer to the camera than it lies: the shore is decided at every pixel by the
  // coastline, not by where the ground's coarser mesh happens to dip below the water.
  vec4 e = viewMatrix * w;
  e.xyz *= 0.9965;
  gl_Position = projectionMatrix * e;
}`,
    fragmentShader: `
uniform float uTime, uCols, uRows, uFogOn, uHazeNear, uHazeFar;
uniform sampler2D uDepth, uFog, uNoise, uWaves, uSeas;
uniform vec4 uSeasonW;
uniform float uEquatorRow;
uniform vec3 uSun, uCam, uHaze, uSkyTop;
uniform float uCloudTime, uCloudShade, uPaper;
#define SHORE_BLOCK_ ${SHORE_BLOCK.toFixed(1)}
#define SHORE_REACH_ ${SHORE_REACH.toFixed(2)}
varying vec3 vW;
float vnoise(vec2 p) { return texture(uNoise, (p + 0.5) / 256.0).r; }
${SHORE_GLSL}
${unchartedGlsl(true)}
${CLOUD_GLSL}
${POLAR_GLSL}
${ATLAS_SEA_GLSL}
/** The sea's own colour here: 0 at the shore, 1 over the shelf, 2 in the deep (linear light). */
vec4 seaColour(vec2 tc, float which) {
  vec2 n = vec2(uCols, uRows) / SHORE_BLOCK_;
  float y = clamp(tc.y / SHORE_BLOCK_, 0.5, n.y - 0.5) + which * n.y;
  vec4 c = textureLod(uSeas, vec2(tc.x / uCols, y / (n.y * 3.0)), 0.0);
  return vec4(c.rgb * c.rgb, c.a);
}
/**
 * Waves of one size (tiles from crest to crest): long crests across the wind, with a second train
 * that crosses them. Gives the slope (xy) and the height (z), about -0.5 to 0.5.
 */
vec3 swell(vec2 p, float size, vec2 gx, vec2 gy) {
  // (The size jumps from one pixel to the next where the zoom changes step, so the texture is told
  // how fast it runs by: left to itself it would take the jump for it and draw specks there.)
  float t = uTime * 0.035 / size;
  mat2 A = mat2(0.86, -0.184, 0.51, 0.31) / (size * 256.0);
  mat2 B = mat2(0.84, -0.446, 1.175, 0.319) / (size * 256.0);
  vec3 a = textureGrad(uWaves, A * p - vec2(t / 256.0, 0.0), A * gx, A * gy).rgb - 0.5;
  vec3 b = textureGrad(uWaves, B * p + vec2(-t * 1.2, 40.0) / 256.0, B * gx, B * gy).rgb - 0.5;
  return a * 0.62 + b * 0.38;
}
#ifndef PLAIN
/**
 * A sea on the move: two trains of long-crested waves that cross at a small angle, in groups that
 * swell and die away. \`size\`: from crest to crest (tiles); \`k\`: the number of this size of wave, for
 * each runs a little differently. The slope towards the west (x), south (y) and the height (z).
 */
vec3 train(vec2 p, float size, float k) {
  float turn = -0.42 + 0.5 * sin(k * 2.4);
  vec2 a = vec2(cos(turn), sin(turn)), b = vec2(cos(turn + 0.62), sin(turn + 0.62));
  float w = 6.2832 / size, t = uTime * 0.55 / sqrt(size) * 0.16;
  // (Crests bend and end: no furrows of a plough.)
  vec2 q = p / size;
  float bend = textureLod(uNoise, (q * 0.21 + k * 17.3 + 0.5) / 256.0, 0.0).r;
  float group = textureLod(uNoise, (q * vec2(0.27, 0.17) - t * 0.05 + k * 31.7 + 0.5) / 256.0, 0.0).r;
  float pa = dot(p, a) * w - t * 6.2832 + bend * 8.0, pb = dot(p, b) * w * 1.37 - t * 7.4 + bend * 5.0 + k;
  float ga = smoothstep(0.2, 0.75, group), gb = smoothstep(0.8, 0.25, group);
  vec2 slope = a * cos(pa) * ga * 0.6 + b * cos(pb) * gb * 0.5;
  return vec3(slope, sin(pa) * ga * 0.6 + sin(pb) * gb * 0.5);
}
#endif
void main() {
  vec2 tc = vec2(mod(vW.x, uCols), clamp(vW.z, 0.0, uRows));
  vec2 uv = tc / vec2(uCols, uRows);
  float px = length(fwidth(vW.xz));
  float waveFine = 1.0 - smoothstep(0.03, 0.12, px);
  // Beyond the map's edges: open polar sea.
  float beyond = max(-vW.z, vW.z - uRows);
  // (From a little inside on: the ground's own edge leaves a slit there.)
  bool off = beyond > 0.0 || vW.z < 0.6;
  float shore = off ? -1.0 : coastRiver(vec2(vW.x, clamp(vW.z, 0.0, uRows)), px).x;
  float aa = clamp(fwidth(shore), 0.002, 0.6);
  float sea = off ? 1.0 : 1.0 - smoothstep(-aa * 0.6, aa * 0.6, shore);
  if (sea <= 0.0) discard;
  // Tiles from the shore (known to SHORE_REACH_).
  float reach = max(0.0, -shore);
  float out_ = reach * SHORE_REACH_;
  float nearLand = 1.0 - smoothstep(0.6, 0.98, reach);
  vec2 kRock = coastKind(tc, KIND_ROCK_SAND), kMud = coastKind(tc, KIND_MUD_TONE);
  vec2 kOpen = coastKind(tc, KIND_OPEN_REEF), kSilt = coastKind(tc, KIND_SILT_ICE);
  float n1 = vnoise(vW.xz * 1.35 + 11.0), n2 = vnoise(vW.xz * 4.7 + 3.0);
  float open_ = mix(1.0, kOpen.x, nearLand);

  // Depth: a shelf close in, as wide as the coast allows, then the real sea floor.
  float d = texture(uDepth, uv).r;
  if (off) d = mix(d, 0.5, smoothstep(0.0, 14.0, beyond));
  float steep = clamp(max(kRock.x * 0.85, kSilt.y), 0.0, 1.0);
  float shelfW = mix(0.10 + 0.34 * kRock.y + 0.3 * kMud.x, 0.05, steep) * (0.12 + 1.8 * smoothstep(0.2, 0.85, vnoise(vW.xz * 0.72 + 21.0) * 0.6 + n1 * 0.4));
  d = max(d, 0.11 * steep * smoothstep(0.0, 0.12, out_));
  // (Round an island it would be a glowing ring: there the shallows come and go along the shore.)
#ifndef PLAIN
  shelfW *= mix(1.0, 0.45, nearLand * smoothstep(0.62, 0.3, vnoise(vW.xz * 0.5 + 77.0)));
#endif
  float onShelf = smoothstep(0.0, shelfW, out_) * mix(smoothstep(0.012, 0.06, d), 1.0, 0.5 * nearLand);
  float inDeep = smoothstep(0.085, 0.34, d + (n1 - 0.5) * 0.03) * smoothstep(0.05, 0.6, out_);
  vec4 shallow = seaColour(tc, 0.0);
  vec3 col = shallow.rgb * 0.88;
  // (Sand and weed on the floor of the shallows.)
  col *= 1.0 + (n2 - 0.5) * 0.5 * (1.0 - onShelf) * (1.0 - smoothstep(0.05, 0.35, out_));
  col = mix(col, seaColour(tc, 1.0).rgb, onShelf);
  col = mix(col, seaColour(tc, 2.0).rgb, inDeep);
  // Mud coasts: olive water without an edge.
  col = mix(col, vec3(0.155, 0.20, 0.145), kMud.x * (1.0 - smoothstep(0.0, 0.42, out_ + (n1 - 0.5) * 0.5)) * 0.5);
  // Reefs: a bright lagoon, a broken line of coral, then the drop into the deep.
  float reefFoam = 0.0;
  float coral = smoothstep(0.3, 0.7, kOpen.y) * (1.0 - kMud.x) * nearLand * smoothstep(0.36, 0.56, vnoise(vW.xz * 0.21 + 90.0));
#ifndef PLAIN
  if (coral > 0.01) {
    float line = 0.03 + 0.46 * smoothstep(0.22, 0.78, vnoise(vW.xz * 0.9 + 70.0)) + 0.1 * (n2 - 0.5);
    float gap = smoothstep(0.45, 0.6, vnoise(vW.xz * 1.6 + 31.0));
    float lagoon = (1.0 - smoothstep(line * 0.55 - 0.02, line + 0.12, out_ + (n2 - 0.5) * 0.09)) * mix(0.1, 1.0, gap);
    vec3 pool = mix(vec3(0.16, 0.50, 0.44), vec3(0.055, 0.30, 0.34), smoothstep(0.25, 0.75, n2));
    col = mix(col, pool, lagoon * coral * 0.68);
    float flat_ = (1.0 - smoothstep(0.0, 0.07, abs(out_ - line))) * gap;
    col = mix(col, vec3(0.22, 0.33, 0.22), flat_ * coral * smoothstep(0.4, 0.7, n2) * 0.4);
    reefFoam = (1.0 - smoothstep(0.0, 0.014 + px * 0.7, abs(out_ - line - 0.02))) * gap * coral * smoothstep(0.42, 0.62, vnoise(vW.xz * 7.0)) * smoothstep(0.45, 0.65, n1) * (0.1 + 0.4 * open_) * (1.0 - smoothstep(0.012, 0.03, px));
  }
#endif
  // Silt before the mouths of great rivers: a soft cloud, drawn out, never a round stain.
#ifndef PLAIN
  if (kSilt.x > 0.02) {
    vec2 bent = vW.xz + vec2(vnoise(vW.xz * 0.28), vnoise(vW.xz * 0.28 + 9.0)) * 3.0;
    float silt = coastKind(bent - 1.5, KIND_SILT_ICE).x * 0.6 + kSilt.x * 0.4;
    // (Green-brown water that thins out evenly; never so much that the sea could be taken for land.)
    col = mix(col, vec3(0.165, 0.20, 0.105), smoothstep(0.1, 1.1, silt) * 0.62);
  }
#endif
  // Currents and great patches of wind, so that the open sea is never one flat colour.
  float slow = vnoise(vW.xz * 0.047 + uTime * 0.004) * 0.6 + vnoise(vW.xz * 0.15 - uTime * 0.006) * 0.4;
  col *= 0.82 + 0.36 * slow;

  // (The light and the sky's shine lift the greens and blues above the colours of the guide.)
  col *= vec3(0.95, 0.85, 0.79);

  // Waves that suit the zoom: small ones of about seven picture points on longer swells, each size
  // growing in as another fades, so nothing jumps or shimmers while the camera moves.
  float step_ = log2(max(px * 6.5, 0.02) / 0.02);
  float size = 0.02 * exp2(floor(step_)), f = fract(step_);
  vec2 gx = dFdx(vW.xz), gy = dFdy(vW.xz);
#ifdef PLAIN
  vec3 wave = swell(vW.xz, size * 2.0, gx, gy);
#else
  vec3 wave = swell(vW.xz, size, gx, gy) * 0.75 * (1.0 - f) + swell(vW.xz, size * 2.0, gx, gy) * (1.0 - 0.25 * f)
    + swell(vW.xz, size * 4.0, gx, gy) * f;
#endif
  float sharp = 1.0 - smoothstep(0.05, 0.13, px);
#ifdef PLAIN
  // (There the long waves are left out, and the noise keeps more of its strength.)
  sharp *= 0.6;
#endif
  vec3 run = vec3(0.0);
#ifndef PLAIN
  if (sharp > 0.0) {
    // (Waves of about ten picture points, and the longer ones they ride on.)
    float no = floor(step_), s0 = size * 1.5;
    run = (train(vW.xz, s0, no) * 0.55 * (1.0 - f) + train(vW.xz, s0 * 2.0, no + 1.0) * mix(0.8, 0.55, f)
      + train(vW.xz, s0 * 4.0, no + 2.0) * mix(1.0, 0.8, f) + train(vW.xz, s0 * 8.0, no + 3.0) * f) * sharp;
  }
#endif
  float gusts = vnoise(vec2(vW.x * 0.82 + vW.z * 0.57, (vW.z * 0.82 - vW.x * 0.57) * 2.2) * 0.33 - uTime * 0.02);
  float rough = mix(0.25, 1.0, smoothstep(0.05, 0.6, open_)) * mix(0.45, 1.25, smoothstep(0.25, 0.75, gusts));
  rough *= mix(1.0, 0.3, smoothstep(0.035, 0.12, px)) * smoothstep(0.0, 0.1, out_ + 0.04);
  vec2 toSun = normalize(uSun.xz);
  float lit = -dot(wave.xy, toSun);
  // (Calm: what the noise draws is only a breath on the longer waves.)
  float rolled = -dot(run.xy, toSun);
  col *= max(0.5, 1.0 + (lit * 1.25 + wave.z * 0.42) * rough * mix(1.0, 0.30, sharp) + (rolled * 0.10 + run.z * 0.06) * (0.35 + 0.65 * rough) * mix(0.75, 1.45, smoothstep(0.03, 0.008, px)));
  vec3 n = normalize(vec3(-(wave.x * mix(0.5, 0.1, sharp) + run.x * 0.05) * rough, 1.0, -(wave.y * mix(0.5, 0.1, sharp) + run.y * 0.05) * rough));
  vec3 v = normalize(uCam - vW);
  // Sky reflection (Schlick's fresnel): more at grazing angles, the sky's colour toward the horizon.
  float fres = 0.02 + 0.98 * pow(1.0 - max(dot(v, n), 0.0), 5.0);
  vec3 sky = mix(uHaze, uSkyTop, clamp(reflect(-v, n).y * 1.5, 0.0, 1.0));
  col = mix(col, sky, clamp(fres, 0.0, 0.6));
  // The sun's glitter, where the waves turn to it.
  float glit = pow(max(dot(n, normalize(uSun + v)), 0.0), 110.0);
  col += vec3(1.0, 0.93, 0.8) * glit * 0.16 * waveFine * rough;
  // Glints on the sunny side of the waves, here and there, close in.
  float foam = 0.0;
#ifndef PLAIN
  float spark = 1.0 - smoothstep(0.009, 0.026, px);
  if (spark > 0.0) {
    float fleck = textureLod(uNoise, (vW.xz / (size * 0.42) * vec2(1.25, 0.6) + vec2(uTime * 0.6, 0.0) + 0.5) / 256.0, 0.0).r;
    col += vec3(0.20, 0.225, 0.23) * smoothstep(0.70, 0.9, fleck) * smoothstep(0.1, 0.8, rolled) * rough * spark * smoothstep(0.45, 0.8, gusts);
  }
#endif

  // Surf, where the waves reach an open coast: lines rolling in over sand, a narrow bright seam
  // under cliffs, none on mud or in closed bays. It comes and goes along the shore.
  float surfy = smoothstep(-0.1, 0.35, open_) * (1.0 - kMud.x) * (1.0 - 0.45 * kSilt.y);
  float along = vnoise(vW.xz * 1.9 + 40.0) * 0.55 + vnoise(vW.xz * 5.3 + 8.0) * 0.45;
  float here = smoothstep(0.48 - 0.25 * open_, 0.66 - 0.25 * open_, along);
#ifndef PLAIN
  if (surfy > 0.01) {
    float lace = vnoise(vW.xz * 23.0 + uTime * 0.25) * 0.6 + vnoise(vW.xz * 51.0 - uTime * 0.2) * 0.4;
    float wide = mix(0.2, 0.05, steep) * (0.6 + 0.8 * n1);
    float roll = out_ / 0.062 + uTime * 0.16 + n1 * 2.0 + n2 * 0.9;
    float rollers = smoothstep(0.72, 0.98, 1.0 - abs(fract(roll) * 2.0 - 1.0)) * (1.0 - smoothstep(wide * 0.5, wide, out_));
    // (The last wave is a thin bright line that breaks off and begins again.)
    float wash = smoothstep(0.011 + px * 0.6, 0.0, abs(out_ - 0.014 - 0.012 * n2)) + 0.45 * (1.0 - smoothstep(0.004, 0.022, out_));
    float closeIn = 1.0 - smoothstep(0.012, 0.035, px);
    foam = max(foam, clamp(rollers * smoothstep(0.35, 0.6, lace) * 0.6 + wash * (0.4 + 0.75 * lace), 0.0, 1.0) * here * surfy * closeIn);
    // Further off it is a pale broken thread.
    float thread = (1.0 - smoothstep(0.0, 0.02 + px * 1.3, out_)) * here * surfy;
    foam = max(foam, thread * 0.5 * (1.0 - closeIn) * (1.0 - smoothstep(0.08, 0.2, px)));
  }
#else
  foam = max(foam, (1.0 - smoothstep(0.0, 0.02 + px * 1.3, out_)) * here * surfy * 0.5 * (1.0 - smoothstep(0.08, 0.2, px)));
#endif
  foam = max(foam, reefFoam * (0.5 + 0.5 * n2) * (1.0 - smoothstep(0.08, 0.2, px)));
  col = mix(col, vec3(0.66, 0.72, 0.73), clamp(foam, 0.0, 1.0) * 0.85);
  // Winter ice in the closed northern seas: fast along the shore, broken floes further out.
  float frost = shallow.a * uSeasonW.w * step(vW.z, uEquatorRow);
  float iced = 0.0;
  if (frost > 0.02) {
    // One calm sheet, thin and broken only at its rim; cracks and floes show from close by.
    float fineIce = 1.0 - smoothstep(0.03, 0.09, px);
    float rim = vnoise(vW.xz * 0.31 + 5.0) * 0.45 + vnoise(vW.xz * 0.09 + 31.0) * 0.3 + mix(vnoise(vW.xz * 0.8 + 9.0), n1, fineIce) * 0.25;
    float sheet = frost * 1.3 - 0.27 * (1.0 - nearLand) + (rim - 0.5) * 0.9;
    iced = smoothstep(0.46, 0.74, sheet);
#ifndef PLAIN
    float crack = smoothstep(0.0, 0.03, abs(vnoise(vW.xz * 2.3 + 60.0) - 0.5)) * 0.5 + 0.5 * smoothstep(0.0, 0.05, abs(vnoise(vW.xz * 5.9 + 20.0) - 0.47));
    float floes = smoothstep(0.35, 0.55, vnoise(vW.xz * 3.4) * 0.6 + vnoise(vW.xz * 9.0) * 0.4 + iced - 0.5);
    iced *= mix(1.0, floes * mix(0.72, 1.0, crack), fineIce);
#endif
    col = mix(col, vec3(0.50, 0.585, 0.64) * (0.93 + 0.12 * n1 + 0.08 * n2 * fineIce), iced * 0.9);
  }
  // The atlas, far out (atlas.ts).
  if (uPaper > 0.0) {
    col = mix(col, atlasSea(col, vW.xz, d, reach, iced), uPaper);
  }
#ifndef LITE
  if (uCloudShade * (1.0 - uPaper) > 0.0) {
    vec2 cp = vW.xz + uSun.xz / max(0.2, uSun.y) * ${CLOUD_HEIGHT.toFixed(2)};
    col *= 1.0 - 0.3 * cloudCover(cp) * uCloudShade;
  }
#endif
  if (uFogOn > 0.0) {
    float vis = texture(uFog, uv).r;
    float g = dot(col, vec3(0.3, 0.55, 0.15));
    vec3 veiled = mix(col, vec3(g), 0.5) * vec3(0.72, 0.76, 0.84) + vec3(0.02, 0.025, 0.04);
    veiled = mix(veiled, mix(col, vec3(g), 0.45) * vec3(0.82, 0.78, 0.7), uPaper);
    col = mix(veiled, col, smoothstep(0.45, 0.95, vis));
  }
  // (The ground ends a little way out, terrain.ts: from there on the water hides all beneath it.)
  float alpha = mix(mix(0.5, 1.0, smoothstep(0.0, 0.11, reach)), 1.0, uPaper);
  alpha = max(alpha, foam) * sea;
  float dist = length(uCam - vW);
  col = mix(col, uHaze, smoothstep(uHazeNear, uHazeFar, dist) * (1.0 - uPaper));
  gl_FragColor = vec4(col, alpha);
  #include <colorspace_fragment>
  // The top of the map lies in mist.
  float mist = polarMist(vW.xz);
  if (mist > 0.0) gl_FragColor = mix(gl_FragColor, vec4(polarTone(vW.xz), sea), mist);
  // Never-known sea: the same old chart as the land (terrain.ts), opaque where it covers.
  if (uFogOn > 0.0) {
    float coverW;
    gl_FragColor.rgb = uncharted(gl_FragColor.rgb, tc, coverW);
    gl_FragColor.a = mix(gl_FragColor.a, sea, coverW);
  }
}`,
  });
  // Wide enough to fill the view beyond the map's north and south edges.
  const geometry = new THREE.PlaneGeometry(map.cols * 1.6, map.rows + 800, 1, 1);
  geometry.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(0, 0, map.rows / 2);
  mesh.renderOrder = 1;
  return { mesh, uniforms };
}
