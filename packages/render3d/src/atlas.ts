/**
 * The far view (landscape work, January 2027; section 11 of docs/LANDSCAPE_ART_GUIDE.md): from about
 * camera distance 170 on the landscape turns, slowly, into a page of a hand-painted atlas. The land
 * keeps its own hue as a wash on the paper, so deserts, forests, steppe, ice and the winter's snow
 * can still be told apart; mountains are shaded softly from the real relief; the sea stays a sea.
 *
 * And the top of the map: the world ends at 72° N, in the middle of Greenland and Siberia. Mist and
 * ice lie over that line at every zoom, on land and water alike, so that nothing is cut off.
 *
 * GLSL for the ground (terrain.ts) and the sea (water.ts). Both need `vnoise`.
 */

/** Row (tiles from the top of the map) down to which the polar mist reaches, about. */
const MIST_ROWS = 7.5;

/**
 * GLSL: `polarMist` tells how thick the mist lies at a point (0–1), `polarTone` what it looks like.
 * Laid on after the light, the same on land and on water.
 */
export const POLAR_GLSL = /* glsl */ `
float polarMist(vec2 xz) {
  if (xz.y > ${(MIST_ROWS + 3).toFixed(1)}) return 0.0;
  // (Whole at the very edge; further in it is torn.)
  float n = vnoise(xz * 0.16 + 31.0) * 0.5 + vnoise(xz * 0.47 + 7.0) * 0.3 + vnoise(xz * 1.3 + 17.0) * 0.2;
  return 1.0 - smoothstep(0.2, ${MIST_ROWS.toFixed(1)}, xz.y + (n - 0.5) * 4.5 * smoothstep(0.0, 3.0, xz.y));
}
vec3 polarTone(vec2 xz) {
  float n = vnoise(xz * 0.07 + 11.0) * 0.4 + vnoise(xz * 0.19 + 47.0) * 0.3 + vnoise(xz * 0.6 + 5.0) * 0.3;
  return mix(vec3(0.43, 0.50, 0.54), vec3(0.50, 0.56, 0.59), smoothstep(0.2, 0.8, n));
}
`;

/**
 * GLSL for the ground: `atlasLand` gives the painted page for a point of land. `land`: the ground's
 * own colour there, `slope`, `broad`: of the relief, read softly and very softly; `high`: how mountainous it is (tiles);
 * `woods`, `snow`: 0–1; `S`: the shoreline; `sun`: towards the light.
 */
export const ATLAS_LAND_GLSL = /* glsl */ `
vec3 atlasLand(vec3 land, vec2 xz, vec2 slope, vec2 broad, float high, float woods, float snow, float S, vec3 sun) {
  float grain = vnoise(xz * 1.7) * 0.5 + vnoise(xz * 0.63 + 21.0) * 0.5;
  float blot = vnoise(xz * 0.06 + 3.0);
  vec3 page = vec3(0.475, 0.415, 0.245) * (0.93 + 0.11 * grain) * (0.93 + 0.12 * blot);
  // The land's own hue as a wash: forests greener and darker, deserts paler.
  float L = dot(land, vec3(0.3, 0.59, 0.11));
  vec3 hue = land / max(L, 0.015) / vec3(1.10, 1.02, 0.60);
  vec3 wash = page * mix(vec3(1.0), clamp(hue, vec3(0.5), vec3(1.35)), 0.40) * mix(0.78, 1.06, smoothstep(0.03, 0.27, L));
  // (Woods with the brush's grain in them.)
  wash *= 1.0 - woods * (0.07 + 0.07 * smoothstep(0.3, 0.7, vnoise(xz * 0.8 + 60.0) * 0.6 + grain * 0.4));
  // (The ice sheets are as white as snow.)
  float most = max(land.r, max(land.g, land.b)), least_ = min(land.r, min(land.g, land.b));
  snow = max(snow, smoothstep(0.16, 0.30, L) * (1.0 - smoothstep(0.16, 0.34, (most - least_) / max(most, 0.01))));
  wash = mix(wash, vec3(0.60, 0.62, 0.62) * (0.92 + 0.1 * grain), snow * (0.88 - 0.25 * woods));
  // Hills in light and shade, by the landscape's own sun. (Slopes as small as the steps in the
  // heights' numbers are left out: on the ice of Greenland they drew rings.)
  float steep = length(slope);
  vec2 s = slope * smoothstep(0.03, 0.14, steep) * 1.1 + broad * 4.0 / (1.0 + 7.0 * length(broad));
  float lit = dot(normalize(vec3(-s.x, 1.0, -s.y)), sun) / sun.y - 1.0;
  wash *= lit < 0.0 ? mix(vec3(1.0), vec3(0.46, 0.43, 0.50), min(1.0, -lit * 1.1)) : mix(vec3(1.0), vec3(1.20, 1.16, 1.06), min(1.0, lit * 1.3));
  // Short strokes of ink on the great ranges.
  vec2 hp = xz * 2.6;
  float stroke = smoothstep(0.62, 0.95, sin(hp.x * 1.6 + hp.y * 2.4 + vnoise(hp * 0.3) * 5.0) * 0.5 + 0.5);
  wash *= 1.0 - 0.2 * stroke * smoothstep(0.35, 0.9, high) * smoothstep(-0.1, 0.25, -lit);
  // The coast in ink.
  return mix(wash, vec3(0.16, 0.115, 0.075), (1.0 - smoothstep(0.0, 0.32, abs(S))) * 0.72);
}
`;

/** GLSL for the sea: `deep` 0 at the shore to 1 in the ocean; `reach`: 0 at the shore, 1 well out. */
export const ATLAS_SEA_GLSL = /* glsl */ `
vec3 atlasSea(vec3 water, vec2 xz, float deep, float reach, float ice) {
  float grain = vnoise(xz * 1.7) * 0.5 + vnoise(xz * 0.4 + 9.0) * 0.5;
  vec3 sea = mix(vec3(0.235, 0.345, 0.365), vec3(0.105, 0.195, 0.255), smoothstep(0.04, 0.5, deep)) * (0.93 + 0.13 * grain);
  // (A third of it is the landscape's own sea, so that warm and cold waters still differ.)
  sea = mix(sea, water, 0.3);
  sea = mix(sea, vec3(0.50, 0.57, 0.60), ice * 0.8);
  // Engraved lines that follow the shore.
  float ripple = smoothstep(0.7, 0.97, sin(reach * 26.0) * 0.5 + 0.5) * (1.0 - smoothstep(0.35, 0.95, reach));
  sea *= 1.0 - 0.22 * ripple;
  return mix(sea, vec3(0.16, 0.115, 0.075), (1.0 - smoothstep(0.0, 0.25, reach)) * 0.72);
}
`;
