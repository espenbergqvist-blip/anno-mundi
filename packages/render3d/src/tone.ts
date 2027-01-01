/**
 * How light becomes a picture (landscape work, January 2027): one curve for every graphics level, in
 * place of three.js's "neutral" one. That one takes up to 0.04 from every channel, which is most of
 * the blue in a green: muted pasture turned to lime and woods to black. Here nothing is taken away;
 * only the brightest light is eased towards white.
 *
 * The grading belongs to it: shade a little cooler, sunlight a little warmer, and some contrast by
 * multiplying, so that dark colours keep their hue.
 */
import * as THREE from 'three';

/** Where the brightest light begins to ease off. */
const SHOULDER = 0.7;

const CURVE = /* glsl */ `vec3 CustomToneMapping( vec3 color ) {
  color *= toneMappingExposure;
  float lum = max( dot( color, vec3( 0.2126, 0.7152, 0.0722 ) ), 0.0001 );
  color *= mix( vec3( 0.95, 0.99, 1.08 ), vec3( 1.02, 1.0, 0.97 ), smoothstep( 0.04, 0.45, lum ) );
  color *= pow( lum / 0.18, 0.07 );
  float peak = max( color.r, max( color.g, color.b ) );
  if ( peak > ${SHOULDER.toFixed(2)} ) {
    float d = 1.0 - ${SHOULDER.toFixed(2)};
    float eased = 1.0 - d * d / ( peak + d - ${SHOULDER.toFixed(2)} );
    color *= eased / peak;
    color = mix( color, vec3( eased ), 1.0 - 1.0 / ( 0.15 * ( peak - eased ) + 1.0 ) );
  }
  return color;
}`;

/** Sets the map's tone curve. (three.js keeps its shaders' parts in one place for all materials.) */
export function setTone(renderer: THREE.WebGLRenderer): void {
  const parts = THREE.ShaderChunk as Record<string, string>;
  const whole = parts['tonemapping_pars_fragment']!;
  parts['tonemapping_pars_fragment'] = whole.replace(
    'vec3 CustomToneMapping( vec3 color ) { return color; }',
    CURVE,
  );
  renderer.toneMapping = THREE.CustomToneMapping;
  renderer.toneMappingExposure = 1.02;
}

/**
 * The one sun of the map: due west and a little south, rather low, at every zoom and for the far
 * atlas too. From the side, so that ranges, woods and towns all have a lit and a shaded half.
 */
export const SUN = {
  dir: new THREE.Vector3(-0.805, 0.588, 0.08).normalize(),
  colour: 0xfff0da,
  strength: 4.3,
} as const;
/** The light of the sky, and what the ground throws back. */
export const SKY = { above: 0xbfd6f2, below: 0x7a6a4e, strength: 1.1 } as const;
