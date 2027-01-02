/**
 * The far view (landscape work, January 2027; section 11 of docs/LANDSCAPE_ART_GUIDE.md): from about
 * camera distance 170 on the landscape turns, slowly, into a page of a hand-painted atlas. The land
 * keeps its own hue as a wash on the paper, so deserts, forests, steppe, ice and the winter's snow
 * can still be told apart; mountains are shaded softly from the real relief; the sea stays a sea.
 *
 * And the top of the map: the world ends at 72° N, in the middle of Greenland and Siberia. Near by a
 * bank of cloud lies over that line, on land and water alike; on the atlas page the map ends as a
 * chart does, at a ruled frame with its scale of degrees, and beyond it is bare parchment.
 *
 * GLSL for the ground (terrain.ts) and the sea (water.ts). Both need `vnoise`.
 */

/**
 * GLSL: `polarMist(xz)` tells how thick the bank lies at a point (0–1), `polarTone(xz)` what it looks
 * like. Laid on after the light, the same on land and on water. (Names of macros: the shader that uses
 * them may declare `uPaper` further down.)
 */
export const POLAR_GLSL = /* glsl */ `
/** The front of the bank: how far down the map it reaches here (rows), in slow tongues and bays. */
float polarFront(float x) {
  return 4.6 + 5.0 * smoothstep(0.2, 0.85, vnoise(vec2(x * 0.045, 3.0)) * 0.7 + vnoise(vec2(x * 0.15, 41.0)) * 0.3);
}
float polarBillow(vec2 xz) {
#ifdef PLAIN
  return vnoise(xz * vec2(0.11, 0.17) + 31.0) * 0.65 + vnoise(xz * vec2(0.31, 0.43) + 7.0) * 0.35;
#endif
  vec2 p = mat2(0.80, 0.60, -0.60, 0.80) * xz, r = mat2(0.28, 0.96, -0.96, 0.28) * xz;
  return vnoise(p * 0.16 + 31.0) * 0.6 + vnoise(r * 0.38 + 7.0) * 0.31 + vnoise(p * 0.9 + 17.0) * 0.09;
}
float polarMistAt(vec2 xz, float paper) {
  if (xz.y > 16.0) return 0.0;
  float into = polarFront(xz.x) - xz.y + (polarBillow(xz) - 0.5) * 6.5;
  // (Whole at the very edge.)
  float bank = max(smoothstep(-2.0, 5.0, into), 1.0 - smoothstep(0.2, 1.8, xz.y));
  return mix(bank, 1.0 - smoothstep(0.55, 0.75, xz.y), smoothstep(0.25, 0.75, paper));
}
vec3 polarToneAt(vec2 xz, float paper) {
  // Banks lit from the west, greyer and bluer the further north: weather, not a wall.
  float b = polarBillow(xz);
#ifdef PLAIN
  float west = b;
#else
  float west = polarBillow(xz + vec2(-1.3, 0.2));
#endif
  float lit = clamp(0.5 + (b - west) * 2.6 + (b - 0.5) * 1.1, 0.0, 1.0);
  vec3 cloud = mix(vec3(0.47, 0.53, 0.59), vec3(0.74, 0.77, 0.78), lit);
  cloud = mix(cloud, vec3(0.40, 0.47, 0.53), 0.75 * smoothstep(2.0, -26.0, xz.y));
  if (paper <= 0.0) return cloud;
  // The chart's own edge: parchment, and the ruled frame with a mark for every five degrees.
  float fine = vnoise(xz * 1.3) * 0.5 + vnoise(xz * 0.31 + 5.0) * 0.5;
  vec3 page = vec3(0.60, 0.515, 0.36) * (0.84 + 0.14 * fine + 0.18 * vnoise(xz * 0.05 + 60.0));
  float up = 0.6 - xz.y, aa = max(fwidth(xz.y), 0.02);
  float line = 1.0 - smoothstep(0.22, 0.22 + aa, abs(up - 0.25));
  line = max(line, 1.0 - smoothstep(0.1, 0.1 + aa, abs(up - 2.3)));
  line = max(line, 1.0 - smoothstep(0.3, 0.3 + aa, abs(up - 3.5)));
  float side = mod(xz.x, 40.0) - 20.0;
  float block = smoothstep(-aa, aa, 10.0 - abs(side)) * smoothstep(0.5, 0.5 + aa, up) * (1.0 - smoothstep(2.3 - aa, 2.3, up));
  page = mix(page, vec3(0.13, 0.09, 0.055), max(line * 0.92, block * 0.72));
  return mix(cloud, page, smoothstep(0.25, 0.75, paper));
}
#define polarMist(xz) polarMistAt(xz, uPaper)
#define polarTone(xz) polarToneAt(xz, uPaper)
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
  vec3 page = vec3(0.445, 0.385, 0.235) * (0.93 + 0.11 * grain) * (0.93 + 0.12 * blot);
  // The land's own hue as a wash: forests greener and darker, deserts paler.
  float L = dot(land, vec3(0.3, 0.59, 0.11));
  vec3 hue = land / max(L, 0.015) / vec3(1.10, 1.02, 0.60);
  vec3 wash = page * mix(vec3(1.0), clamp(hue, vec3(0.45), vec3(1.4)), 0.62) * mix(0.66, 1.10, smoothstep(0.03, 0.27, L));
  // (Woods with the brush's grain in them; under snow they stay a cold grey-green.)
  wash *= 1.0 - woods * (0.07 + 0.07 * smoothstep(0.3, 0.7, vnoise(xz * 0.8 + 60.0) * 0.6 + grain * 0.4));
  wash = mix(wash, vec3(0.27, 0.34, 0.33), 0.7 * snow * woods);
  // (The ice sheets are as white as snow.)
  float most = max(land.r, max(land.g, land.b)), least_ = min(land.r, min(land.g, land.b));
  snow = max(snow, smoothstep(0.16, 0.30, L) * (1.0 - smoothstep(0.16, 0.34, (most - least_) / max(most, 0.01))));
  wash = mix(wash, vec3(0.485, 0.565, 0.645) * (0.92 + 0.1 * grain), snow * (0.92 - 0.40 * woods));
#ifndef PLAIN
  // Little trees drawn with the pen, each in its own place: the great forests are no empty sheet.
  vec2 at_ = xz * vec2(0.5, 0.56);
  at_ += vec2(0.5 * mod(floor(at_.y), 2.0) + vnoise(xz * 0.11) * 3.0, 0.0);
  vec2 cell = floor(at_), in_ = fract(at_) - 0.5;
  float own = vnoise(cell * vec2(7.0, 13.0) + 90.0), other_ = vnoise(cell * vec2(11.0, 5.0) + 15.0);
  in_ += (vec2(own, other_) - 0.5) * 0.9;
  float cone = smoothstep(0.06, -0.06, abs(in_.x) - 0.20 * (0.42 + in_.y)) * smoothstep(0.42, 0.34, in_.y) * step(-0.42, in_.y);
  wash *= 1.0 - (0.26 + 0.12 * snow) * cone * smoothstep(0.35, 0.7, woods) * smoothstep(0.36, 0.44, other_);
#endif
  // Hills in light and shade, by the landscape's own sun. (Slopes as small as the steps in the
  // heights' numbers are left out: on the ice of Greenland they drew rings.)
  float steep = length(slope);
  vec2 s = slope * smoothstep(0.03, 0.14, steep) * (1.1 + 0.9 * smoothstep(0.25, 0.8, high)) + broad * 6.0 / (1.0 + 7.0 * length(broad));
  float lit = dot(normalize(vec3(-s.x, 1.0, -s.y)), sun) / sun.y - 1.0;
  wash *= lit < 0.0 ? mix(vec3(1.0), vec3(0.36, 0.34, 0.42), min(1.0, -lit * 1.1)) : mix(vec3(1.0), vec3(1.20, 1.16, 1.06), min(1.0, lit * 1.3));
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
