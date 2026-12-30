/** Speed pass 5: what is asked of the map before it is built is done, not lost. */
import { describe, expect, it, vi } from 'vitest';
import type { MapView } from '@anno/render';
import { mapStandIn } from './mapStandIn.ts';

const START = { col: 500, row: 180, ppt: 10 };

/** A map that writes down what it is told. */
function noting(): { map: MapView; told: unknown[][] } {
  const told: unknown[][] = [];
  const map = new Proxy({} as MapView, {
    get:
      (_, name) =>
      (...args: unknown[]) =>
        void told.push([name, ...args]),
  });
  return { map, told };
}

describe('the stand-in for the map', () => {
  it('hands on where to look and what is chosen, in order, once', () => {
    const { view, handOn } = mapStandIn(START);
    // A click on Continue before the map is there (App's loadBytes).
    view.setSelected(null);
    view.stopFlight?.();
    view.centerOn(12, 34, 10);
    // Then the player picks an army from a list.
    view.setSelectedArmy('a7');
    view.setPathPreview(null);
    view.centerOn(20, 30);
    const { map, told } = noting();
    handOn(map);
    expect(told).toEqual([
      ['setSelected', null],
      ['stopFlight'],
      ['centerOn', 12, 34, 10],
      ['setSelectedArmy', 'a7'],
      ['setPathPreview', null],
      ['centerOn', 20, 30, undefined],
    ]);
    handOn(map);
    expect(told).toHaveLength(6);
  });

  it('leaves to the new map what it is told of the game in any case', () => {
    const { view, handOn } = mapStandIn(START);
    view.setMarkers([]);
    view.setArmies([]);
    view.setFog(null);
    view.setRealmColors?.([]);
    view.setGraphics?.('low');
    const { map, told } = noting();
    handOn(map);
    expect(told).toEqual([]);
  });

  it('answers like a map with nothing on it', () => {
    vi.stubGlobal('window', { innerWidth: 1200, innerHeight: 800 });
    const { view } = mapStandIn(START);
    expect(view.getCamera()).toEqual({
      cx: 500.5,
      cy: 180.5,
      ppt: 10,
      screenW: 1200,
      screenH: 800,
    });
    expect(view.screenPositionOf('rome')).toBeNull();
    expect(view.alerts()).toEqual({ siege: [], flash: [] });
    vi.unstubAllGlobals();
  });
});
