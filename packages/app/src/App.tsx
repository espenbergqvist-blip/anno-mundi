import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type * as Comlink from 'comlink';
import {
  createMapView,
  OPEN_OCEAN,
  RIVER,
  TERRAIN_COLORS,
  rgb,
  type MapInput,
  type MapView,
} from '@anno/render';
import {
  DebugOverlay,
  HelpLine,
  Legend,
  LoadDialog,
  MinimapCanvas,
  NewGameDialog,
  SaveDialog,
  SettlementPanel,
  StatusLine,
  TopBar,
  TurnBanner,
  t,
  type GameView,
  type SaveSlotView,
  type SettlementView,
  type StatsView,
} from '@anno/ui';
import { deleteSave, getSave, listSaves, putSave } from './saves.ts';
import { snowLevels } from '@anno/sim';
import {
  balanceArray,
  balanceNumber,
  factionById,
  mapMeta,
  settlementById,
  settlements,
} from './staticData.ts';
import type { WorkerApi, WorkerGameView } from './worker.ts';

const PLAYER_ID = 'p1';
const AUTOSAVE = 'autosave';

type Dialog = 'save' | 'load' | 'new' | null;

function ownerView(id: string) {
  const f = factionById.get(id);
  return f ? { id: f.id, name: f.name, color: f.color } : null;
}

function settlementView(id: string, owners: Record<string, string>): SettlementView | null {
  const s = settlementById.get(id);
  const tile = mapMeta.settlements[id];
  if (!s || !tile) return null;
  return {
    ...s,
    owner1000: ownerView(s.owner1000),
    currentOwner: ownerView(owners[id] ?? s.owner1000),
    col: tile.col,
    row: tile.row,
    landForced: tile.landForced,
    fieldProvenance: { ...s.fieldProvenance },
  };
}

function turnBanner(v: WorkerGameView): { title: string; subtitle: string } {
  const title = v.season
    ? `${t(`top.season.${v.season}`)} ${t('top.year', { year: v.year })}`
    : t('top.year', { year: v.year });
  const subtitle = v.season ? t(`banner.${v.season}.${v.winterSeverity}`) : t('banner.year');
  return { title, subtitle };
}

function randomSeed(): number {
  return Math.floor(Math.random() * 1_000_000_000);
}

export function App({ map, worker }: { map: MapInput; worker: Comlink.Remote<WorkerApi> }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<MapView | null>(null);
  const [game, setGame] = useState<WorkerGameView | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [slots, setSlots] = useState<SaveSlotView[]>([]);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [mapReady, setMapReady] = useState(false);
  const [debug, setDebug] = useState(false);
  const [stats, setStats] = useState<StatsView>({ avgFps: 0, worstFrameMs: 0, ppt: 0 });
  const statusTimer = useRef<number | undefined>(undefined);
  const [banner, setBanner] = useState<{ id: number; title: string; subtitle: string } | null>(
    null,
  );
  const clearBanner = useCallback(() => setBanner(null), []);
  // Stable callback: an inline one would re-attach (and repaint) the minimap on every render.
  const attachMinimap = useCallback(
    (c: HTMLCanvasElement | null) => viewRef.current?.attachMinimap(c),
    [],
  );

  const flash = useCallback((msg: string) => {
    setStatus(msg);
    window.clearTimeout(statusTimer.current);
    statusTimer.current = window.setTimeout(() => setStatus(null), 6000);
  }, []);

  const startGame = useCallback(
    async (seed: number, pacing: 1 | 2) => {
      const owners = settlements.map((s) => ({ id: s.id, owner: s.owner1000 }));
      setGame(
        await worker.newGame(
          seed,
          pacing,
          balanceNumber('calendar.startYear'),
          balanceArray('climate.winterSeverityBp'),
          owners,
        ),
      );
      setSelected(null);
      flash(t('status.newGame', { seed }));
    },
    [worker, flash],
  );

  // Map view lifecycle
  useEffect(() => {
    let cancelled = false;
    let view: MapView | null = null;
    const host = hostRef.current;
    if (!host) return;
    const cp = mapMeta.settlements['constantinople'];
    void createMapView(host, {
      map,
      onSelect: (id) => setSelected(id),
      start: cp ? { col: cp.col, row: cp.row, ppt: 10 } : undefined,
      maxFps: Number(new URLSearchParams(window.location.search).get('maxfps')) || 0,
    }).then((v) => {
      if (cancelled) {
        v.destroy();
        return;
      }
      view = v;
      viewRef.current = v;
      setMapReady(true);
      v.setMarkers(
        settlements.map((s) => {
          const tile = mapMeta.settlements[s.id]!;
          return {
            id: s.id,
            col: tile.col,
            row: tile.row,
            label: s.name,
            color: factionById.get(s.owner1000)?.color ?? '#8a8a8a',
            major: s.isCapital || s.greatCity,
          };
        }),
      );
      v.attachMinimap(document.querySelector<HTMLCanvasElement>('canvas[aria-label="Minimap"]'));
      (window as unknown as { __anno: unknown }).__anno = {
        view: v,
        screenPositionOf: (id: string) => v.screenPositionOf(id),
        centerOn: (id: string) => {
          const tile = mapMeta.settlements[id];
          if (tile) v.centerOn(tile.col, tile.row);
        },
      };
    });
    return () => {
      cancelled = true;
      view?.destroy();
      viewRef.current = null;
    };
  }, [map]);

  useEffect(() => {
    viewRef.current?.setSelected(selected);
  }, [selected]);

  // Snow follows the season: the hemisphere in winter shows this turn's severity.
  useEffect(() => {
    if (game) viewRef.current?.setSnow(snowLevels(game.season, game.winterSeverity));
  }, [game, mapReady]);

  // First game on page load.
  useEffect(() => {
    void startGame(randomSeed(), 2);
  }, [startGame]);

  const endTurn = useCallback(async () => {
    if (busy || !game) return;
    setBusy(true);
    try {
      const r = await worker.endTurn(PLAYER_ID);
      setGame(r.view);
      setBanner({ id: r.view.turn, ...turnBanner(r.view) });
      const bytes = await worker.save(__GAME_VERSION__);
      await putSave({
        slot: AUTOSAVE,
        turn: r.view.turn,
        year: r.view.year,
        season: r.view.season,
        hash: r.view.stateHash,
        savedAt: new Date().toISOString(),
        bytes,
      });
    } finally {
      setBusy(false);
    }
  }, [busy, game, worker]);

  const openLoad = useCallback(async () => {
    setSlots(await listSaves());
    setDialog('load');
  }, []);

  const doSave = useCallback(
    async (slot: string) => {
      if (!game) return;
      const bytes = await worker.save(__GAME_VERSION__);
      await putSave({
        slot,
        turn: game.turn,
        year: game.year,
        season: game.season,
        hash: game.stateHash,
        savedAt: new Date().toISOString(),
        bytes,
      });
      setDialog(null);
      flash(t('status.saved', { slot, turn: game.turn }));
    },
    [game, worker, flash],
  );

  const doLoad = useCallback(
    async (slot: string) => {
      const stored = await getSave(slot);
      setDialog(null);
      if (!stored) {
        flash(t('status.loadFailed', { reason: 'missing' }));
        return;
      }
      const r = await worker.load(stored.bytes);
      if (!r.ok) {
        flash(t('status.loadFailed', { reason: r.reason }));
        return;
      }
      setGame(r.view);
      setSelected(null);
      flash(
        t(r.migratedFrom ? 'status.loadedMigrated' : 'status.loaded', {
          slot,
          hash: r.view.stateHash,
          from: r.migratedFrom ?? 0,
        }),
      );
    },
    [worker, flash],
  );

  const doDelete = useCallback(async (slot: string) => {
    await deleteSave(slot);
    setSlots(await listSaves());
  }, []);

  // Keyboard: Enter ends the turn, F3 toggles debug.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (dialog) return;
      if (e.key === 'F3' || e.key === '`') {
        e.preventDefault();
        setDebug((d) => !d);
      } else if (
        (e.key === 't' || e.key === 'T') &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        !(document.activeElement instanceof HTMLInputElement)
      ) {
        void endTurn();
      } else if (e.key === 'Escape') {
        setSelected(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dialog, endTurn]);

  useEffect(() => {
    if (!debug) return;
    const id = window.setInterval(() => {
      const v = viewRef.current;
      if (v) setStats({ ...v.getStats(), ppt: v.getCamera().ppt });
    }, 500);
    return () => window.clearInterval(id);
  }, [debug]);

  const selectedView = useMemo(
    () => (selected && game ? settlementView(selected, game.owners) : null),
    [selected, game],
  );
  const legendTerrain = useMemo(
    () => mapMeta.terrain.map((key) => ({ key, color: rgb(TERRAIN_COLORS[key] ?? [255, 0, 255]) })),
    [],
  );
  const gameView: GameView | null = game;

  return (
    <div className="app">
      <div className="mapHost" ref={hostRef} />
      {gameView && (
        <TopBar
          game={gameView}
          busy={busy}
          onEndTurn={() => void endTurn()}
          onSave={() => setDialog('save')}
          onLoad={() => void openLoad()}
          onNewGame={() => setDialog('new')}
        />
      )}
      {selectedView && <SettlementPanel s={selectedView} onClose={() => setSelected(null)} />}
      <Legend terrain={legendTerrain} openOceanColor={rgb(OPEN_OCEAN)} riverColor={RIVER} />
      <MinimapCanvas canvasRef={attachMinimap} />
      <HelpLine />
      <StatusLine message={status} />
      {banner && (
        <TurnBanner
          key={banner.id}
          title={banner.title}
          subtitle={banner.subtitle}
          onDone={clearBanner}
        />
      )}
      {debug && gameView && <DebugOverlay game={gameView} stats={stats} />}
      {dialog === 'save' && gameView && (
        <SaveDialog
          defaultName={`${gameView.year}${gameView.season ? '-' + gameView.season : ''}`}
          onSave={(s) => void doSave(s)}
          onCancel={() => setDialog(null)}
        />
      )}
      {dialog === 'load' && (
        <LoadDialog
          slots={slots}
          onLoad={(s) => void doLoad(s)}
          onDelete={(s) => void doDelete(s)}
          onCancel={() => setDialog(null)}
        />
      )}
      {dialog === 'new' && (
        <NewGameDialog
          defaultSeed={randomSeed()}
          onStart={(seed, pacing) => {
            setDialog(null);
            void startGame(seed, pacing);
          }}
          onCancel={() => setDialog(null)}
        />
      )}
    </div>
  );
}
