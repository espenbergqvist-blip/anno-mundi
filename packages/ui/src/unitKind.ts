/** The arm a unit belongs to, from its tags, and the colour of its badge. */
export type UnitKind =
  | 'guard'
  | 'elephant'
  | 'camel'
  | 'horseArcher'
  | 'heavyCavalry'
  | 'lightCavalry'
  | 'siege'
  | 'naval'
  | 'archer'
  | 'skirmisher'
  | 'spear'
  | 'levy'
  | 'heavyInfantry'
  | 'infantry';

export function unitKind(tags: readonly string[]): UnitKind {
  const has = (x: string) => tags.includes(x);
  if (has('bodyguard')) return 'guard';
  if (has('elephant')) return 'elephant';
  if (has('camel')) return 'camel';
  if (has('cavalry') && has('missile')) return 'horseArcher';
  if (has('cavalry')) return has('light') ? 'lightCavalry' : 'heavyCavalry';
  if (has('siege')) return 'siege';
  if (has('naval')) return 'naval';
  if (has('missile')) return has('light') ? 'skirmisher' : 'archer';
  if (has('spear')) return has('levy') ? 'levy' : 'spear';
  if (has('levy')) return 'levy';
  if (has('heavy') || has('elite')) return 'heavyInfantry';
  return 'infantry';
}

/** The badge colour for each arm, readable on light and dark panels alike. */
export const ARM: Record<UnitKind, string> = {
  guard: '#8e1f2c',
  heavyInfantry: '#3d5a80',
  infantry: '#4f6d8f',
  spear: '#2f6f73',
  levy: '#6b7b6e',
  archer: '#3f7d3a',
  skirmisher: '#5f8f3a',
  heavyCavalry: '#9a6a12',
  lightCavalry: '#b98a28',
  horseArcher: '#a7731c',
  camel: '#a86d38',
  elephant: '#6a4c8c',
  siege: '#6e4a2e',
  naval: '#1f6f99',
};
