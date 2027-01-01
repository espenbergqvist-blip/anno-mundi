import { describe, expect, it } from 'vitest';
import { Landings } from './landings.ts';

const sailing = () => true;
const arrived = () => false;
const landed = [{ id: 'army_1', ashore: { fleet: 'fleet_1', col: 5, row: 5 } }, { id: 'fleet_1' }];

describe('troops coming ashore', () => {
  it('waits for the ship, then shows them', () => {
    const l = new Landings();
    l.told(landed, false, sailing);
    expect(l.waits('army_1', sailing)).toBe(true);
    expect(l.waits('army_1', arrived)).toBe(false);
    expect(l.ids()).toEqual([]);
  });

  it('shows them at once beside a ship that lies still, and on a map just opened', () => {
    const still = new Landings();
    still.told(landed, false, arrived);
    expect(still.waits('army_1', sailing)).toBe(false);
    const opened = new Landings();
    opened.told(landed, true, sailing);
    expect(opened.waits('army_1', sailing)).toBe(false);
  });

  it('does not hide them again while the game still tells of the landing', () => {
    const l = new Landings();
    l.told(landed, false, arrived);
    l.told(landed, false, sailing);
    expect(l.waits('army_1', sailing)).toBe(false);
  });

  it('waits again for a later landing, and forgets with another game', () => {
    const l = new Landings();
    l.told(landed, false, arrived);
    l.told([{ id: 'army_1' }], false, arrived);
    l.told(landed, false, sailing);
    expect(l.waits('army_1', sailing)).toBe(true);
    l.forget();
    expect(l.waits('army_1', sailing)).toBe(false);
  });
});
