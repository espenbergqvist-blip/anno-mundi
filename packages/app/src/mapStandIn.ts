/**
 * Stands in for the map until it is built (speed pass 5). The title can be used before that, so what
 * is asked of the map meanwhile is kept, and done once the map is there: where it should look and
 * what is chosen on it. All that the map shows of the game (towns, armies, borders …) is told to a
 * new map in any case (App's effects, on `mapReady`).
 */
import type { MapView } from '@anno/render';

export interface MapStandIn {
  view: MapView;
  /** Does what was asked, in the order it was asked. */
  handOn(map: MapView): void;
}

/** `start`: where the map will look at first. */
export function mapStandIn(start: { col: number; row: number; ppt: number }): MapStandIn {
  const asked: ((map: MapView) => void)[] = [];
  const later = (ask: (map: MapView) => void) => void asked.push(ask);
  const nothing = () => {};
  return {
    handOn: (map) => {
      for (const ask of asked.splice(0)) ask(map);
    },
    view: {
      centerOn: (col, row, ppt) => later((m) => m.centerOn(col, row, ppt)),
      flyTo: (stops, opts) => later((m) => m.flyTo?.(stops, opts)),
      stopFlight: () => later((m) => m.stopFlight?.()),
      setSelected: (id) => later((m) => m.setSelected(id)),
      setSelectedArmy: (id) => later((m) => m.setSelectedArmy(id)),
      setSelectedAgent: (id) => later((m) => m.setSelectedAgent(id)),
      setPathPreview: (path) => later((m) => m.setPathPreview(path)),
      // Told again to the map itself.
      setMarkers: nothing,
      setArmies: nothing,
      setAgents: nothing,
      setFog: nothing,
      setSnow: nothing,
      setPolitical: nothing,
      setRealms: nothing,
      setLitRealm: nothing,
      setScrollSpeed: nothing,
      attachMinimap: nothing,
      // What it is asked back: a map without anything on it.
      getCamera: () => ({
        cx: start.col + 0.5,
        cy: start.row + 0.5,
        ppt: start.ppt,
        screenW: window.innerWidth,
        screenH: window.innerHeight,
      }),
      screenPositionOf: () => null,
      screenPositionOfArmy: () => null,
      screenPositionOfAgent: () => null,
      screenPositionOfTile: () => ({ x: 0, y: 0 }),
      alerts: () => ({ siege: [], flash: [] }),
      getStats: () => ({ avgFps: 0, worstFrameMs: 0, frames: 0 }),
      resetStats: nothing,
      settled: () => Promise.resolve(),
      destroy: nothing,
    },
  };
}
