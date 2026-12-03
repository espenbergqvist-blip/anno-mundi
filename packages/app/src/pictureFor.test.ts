import { describe, expect, it } from 'vitest';
import { loadWorld } from '../../../tools/lib/world.ts';
import { pictureFor } from './workerDiplomacy.ts';

/** Phase 15b: recurring events are drawn in the style of the realm that meets them. */
describe('event pictures in the realm’s own style', () => {
  const { world } = loadWorld('regional_slice');
  it('a recurring event takes the setting of the culture or its group', () => {
    expect(pictureFor(world, 'recurring_plenty', 'greek')?.setting).toBe('byzantine');
    expect(pictureFor(world, 'recurring_plenty', 'arab')?.setting).toBe('islamic_west');
    expect(pictureFor(world, 'recurring_plenty', 'japanese')?.setting).toBe('japan');
  });
  it('a realm’s own event keeps its picture', () => {
    expect(pictureFor(world, 'england_danegeld', 'greek')?.setting).toBe('latin');
  });
});
