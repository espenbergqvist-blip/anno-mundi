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
import { snowLevels, type Command, type GameEvent } from '@anno/sim';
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
  TurnSummary,
  t,
  type EconomyActions,
  type FactionSummaryView,
  type PlayableFactionView,
  type SaveSlotView,
  type SettlementView,
  type StatsView,
  type SummaryLineView,
} from '@anno/ui';
import { deleteSave, getSave, listSaves, putSave } from './saves.ts';
import {
  buildingById,
  factionById,
  mapMeta,
  regionIndexOf,
  regions,
  religionById,
  scenario,
  settlementById,
  unitById,
} from './staticData.ts';
import type { SettlementDetail, WorkerApi, WorkerGameView } from './worker.ts';

const AUTOSAVE = 'autosave';
const INDEPENDENT_COLOR = '#9a9a9a';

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

function dateText(v: { season: 'summer' | 'winter' | null; year: number }): string {
  return v.season
    ? `${t(`top.season.${v.season}`)} ${t('top.year', { year: v.year })}`
    : t('top.year', { year: v.year });
}

function turnBanner(v: WorkerGameView): { title: string; subtitle: string } {
  return {
    title: dateText(v),
    subtitle: v.season ? t(`banner.${v.season}.${v.winterSeverity}`) : t('banner.year'),
  };
}

const nameOf = (id: string) => settlementById.get(id)?.name ?? id;
const factionName = (id: string) =>
  id === 'independent' ? t('settlement.independent') : (factionById.get(id)?.name ?? id);

/** Turns simulation events into summary lines, the player's own first. */
function summaryLines(events: GameEvent[], me: string | null): SummaryLineView[] {
  const lines: SummaryLineView[] = [];
  for (const e of events) {
    switch (e.type) {
      case 'FactionIncome':
        if (e.factionId === me) {
          const net = e.income - e.expenses;
          lines.push({
            kind: 'income',
            mine: true,
            text: t('summary.income', {
              treasury: e.treasury,
              sign: net >= 0 ? '+' : '',
              net,
              income: e.income,
              expenses: e.expenses,
            }),
          });
        }
        break;
      case 'BuildingCompleted':
        if (e.owner === me) {
          const name = buildingById.get(e.chain)?.levels[e.level - 1]?.name ?? e.chain;
          lines.push({
            kind: 'building',
            mine: true,
            text: t('summary.building', { settlement: nameOf(e.settlementId), building: name }),
          });
        }
        break;
      case 'UnitRecruited':
        if (e.owner === me)
          lines.push({
            kind: 'unit',
            mine: true,
            text: t('summary.unit', {
              settlement: nameOf(e.settlementId),
              unit: unitById.get(e.unit)?.name ?? e.unit,
            }),
          });
        break;
      case 'TierUp': {
        const type = settlementById.get(e.settlementId)?.type ?? 'city';
        lines.push({
          kind: 'tier',
          mine: e.owner === me,
          text: t('summary.tier', {
            settlement: nameOf(e.settlementId),
            tierName: t(`econ.tier.${type}.${e.tier}`).toLowerCase(),
          }),
        });
        break;
      }
      case 'Riot':
        lines.push({
          kind: 'riot',
          mine: e.owner === me,
          text: t('summary.riot', {
            settlement: nameOf(e.settlementId),
            owner: factionName(e.owner),
          }),
        });
        break;
      case 'Revolt':
        lines.push({
          kind: 'revolt',
          mine: e.from === me || e.to === me,
          text:
            e.to === 'independent'
              ? t('summary.revolt.independent', {
                  settlement: nameOf(e.settlementId),
                  from: factionName(e.from),
                })
              : t('summary.revolt.defect', {
                  settlement: nameOf(e.settlementId),
                  from: factionName(e.from),
                  to: factionName(e.to),
                }),
        });
        break;
      case 'Bankruptcy':
        lines.push({
          kind: 'bankruptcy',
          mine: e.factionId === me,
          text: e.desertedUnit
            ? t('summary.bankruptcy', {
                faction: factionName(e.factionId),
                unit: unitById.get(e.desertedUnit)?.name ?? e.desertedUnit,
              })
            : t('summary.bankruptcyNone', { faction: factionName(e.factionId) }),
        });
        break;
      default:
        break;
    }
  }
  return lines;
}

function randomSeed(): number {
  return Math.floor(Math.random() * 1_000_000_000);
}

const playableFactions: PlayableFactionView[] = scenario.playableFactions.map((id) => {
  const f = factionById.get(id)!;
  return {
    id,
    name: f.name,
    endonym: f.endonyms[0]?.name ?? null,
    color: f.color,
    capitalName: nameOf(f.capital),
    settlements: scenario.settlements.filter((s) => settlementById.get(s)?.owner1000 === id).length,
    personality: f.personality,
    religionName: religionById.get(f.religion)?.name ?? f.religion,
  };
});

export function App({ map, worker }: { map: MapInput; worker: Comlink.Remote<WorkerApi> }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<MapView | null>(null);
  const [game, setGame] = useState<WorkerGameView | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [econ, setEcon] = useState<SettlementDetail | null>(null);
  const [dialog, setDialog] = useState<Dialog>('new');
  const [slots, setSlots] = useState<SaveSlotView[]>([]);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [mapReady, setMapReady] = useState(false);
  const [political, setPolitical] = useState(false);
  const [summary, setSummary] = useState<{ title: string; lines: SummaryLineView[] } | null>(null);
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
    async (seed: number, pacing: 1 | 2, factionId: string | null) => {
      setGame(await worker.newGame(seed, pacing, factionId));
      setSelected(null);
      setSummary(null);
      flash(t('status.newGame', { seed }));
      const cap = factionId
        ? mapMeta.settlements[factionById.get(factionId)?.capital ?? '']
        : undefined;
      if (cap) viewRef.current?.centerOn(cap.col, cap.row);
    },
    [worker, flash],
  );

  // Map view lifecycle.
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

  // Markers follow current owners; only the scenario's settlements take part.
  const ownersKey = game ? scenario.settlements.map((id) => game.owners[id]).join() : '';
  useEffect(() => {
    if (!game || !mapReady) return;
    viewRef.current?.setMarkers(
      scenario.settlements.flatMap((id) => {
        const s = settlementById.get(id);
        const tile = mapMeta.settlements[id];
        if (!s || !tile) return [];
        const owner = game.owners[id] ?? s.owner1000;
        return [
          {
            id,
            col: tile.col,
            row: tile.row,
            label: s.name,
            color: factionById.get(owner)?.color ?? INDEPENDENT_COLOR,
            major: s.isCapital || s.greatCity,
          },
        ];
      }),
    );
  }, [ownersKey, mapReady]);

  // Political tint by region owner.
  useEffect(() => {
    if (!game || !mapReady) return;
    if (!political) {
      viewRef.current?.setPolitical(null);
      return;
    }
    const colors: (string | null)[] = new Array(regions.regions.length + 1).fill(null);
    for (const id of scenario.settlements) {
      const idx = regionIndexOf.get(id);
      if (!idx) continue;
      const owner = game.owners[id] ?? 'independent';
      colors[idx] = factionById.get(owner)?.color ?? INDEPENDENT_COLOR;
    }
    viewRef.current?.setPolitical(colors);
  }, [ownersKey, political, mapReady]);

  useEffect(() => {
    viewRef.current?.setSelected(selected);
  }, [selected]);

  // Snow follows the season: the hemisphere in winter shows this turn's severity.
  useEffect(() => {
    if (game) viewRef.current?.setSnow(snowLevels(game.season, game.winterSeverity));
  }, [game, mapReady]);

  // First game on page load (the New game dialog opens over it to choose a faction).
  useEffect(() => {
    void startGame(randomSeed(), 2, scenario.defaultFaction);
  }, [startGame]);

  // Details of the selected settlement, refreshed after every change.
  useEffect(() => {
    let live = true;
    if (!selected || !game) {
      setEcon(null);
      return;
    }
    void worker.settlementDetail(selected).then((d) => {
      if (live) setEcon(d);
    });
    return () => {
      live = false;
    };
  }, [selected, game, worker]);

  const autosave = useCallback(
    async (v: WorkerGameView) => {
      const bytes = await worker.save(__GAME_VERSION__);
      await putSave({
        slot: AUTOSAVE,
        turn: v.turn,
        year: v.year,
        season: v.season,
        hash: v.stateHash,
        savedAt: new Date().toISOString(),
        bytes,
      });
    },
    [worker],
  );

  const endTurn = useCallback(async () => {
    if (busy || !game) return;
    setBusy(true);
    try {
      const r = await worker.endTurn();
      setGame(r.view);
      setBanner({ id: r.view.turn, ...turnBanner(r.view) });
      setSummary({
        title: t('summary.title', { date: dateText(r.view) }),
        lines: summaryLines(r.events, r.view.playerFactionId),
      });
      await autosave(r.view);
    } finally {
      setBusy(false);
    }
  }, [busy, game, worker, autosave]);

  const send = useCallback(
    async (cmd: Command) => {
      const r = await worker.command(cmd);
      if (r.ok) setGame(r.view);
      else flash(r.reason);
    },
    [worker, flash],
  );

  const actions: EconomyActions = useMemo(() => {
    const me = game?.playerFactionId ?? '';
    const sid = selected ?? '';
    return {
      onTax: (rate) => void send({ type: 'SetTaxRate', factionId: me, settlementId: sid, rate }),
      onBuild: (chain) =>
        void send({ type: 'QueueBuilding', factionId: me, settlementId: sid, chain }),
      onCancelBuild: (index) =>
        void send({ type: 'CancelBuilding', factionId: me, settlementId: sid, index }),
      onRecruit: (unit) =>
        void send({ type: 'RecruitUnit', factionId: me, settlementId: sid, unit }),
      onCancelRecruit: (index) =>
        void send({ type: 'CancelRecruit', factionId: me, settlementId: sid, index }),
    };
  }, [game?.playerFactionId, selected, send]);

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

  const loadBytes = useCallback(
    async (bytes: Uint8Array, label: string, failKey: string) => {
      const r = await worker.load(bytes);
      setDialog(null);
      if (!r.ok) {
        flash(t(failKey, { reason: r.reason }));
        return;
      }
      setGame(r.view);
      setSelected(null);
      setSummary(null);
      flash(
        t(r.migratedFrom ? 'status.loadedMigrated' : 'status.loaded', {
          slot: label,
          hash: r.view.stateHash,
          from: r.migratedFrom ?? 0,
        }),
      );
    },
    [worker, flash],
  );

  const doLoad = useCallback(
    async (slot: string) => {
      const stored = await getSave(slot);
      if (!stored) {
        setDialog(null);
        flash(t('status.loadFailed', { reason: 'missing' }));
        return;
      }
      await loadBytes(stored.bytes, slot, 'status.loadFailed');
    },
    [loadBytes, flash],
  );

  const doImport = useCallback(
    async (file: File) => {
      await loadBytes(new Uint8Array(await file.arrayBuffer()), file.name, 'status.importFailed');
    },
    [loadBytes],
  );

  const doExport = useCallback(async () => {
    if (!game) return;
    const bytes = await worker.save(__GAME_VERSION__);
    const who = game.playerFactionId ?? 'observer';
    const file = `anno-mundi-${who}-${game.year}${game.season ? `-${game.season}` : ''}.json.gz`;
    const url = URL.createObjectURL(
      new Blob([bytes as Uint8Array<ArrayBuffer>], { type: 'application/gzip' }),
    );
    const a = document.createElement('a');
    a.href = url;
    a.download = file;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 10000);
    flash(t('status.exported', { file }));
  }, [game, worker, flash]);

  const doDelete = useCallback(async (slot: string) => {
    await deleteSave(slot);
    setSlots(await listSaves());
  }, []);

  // Keyboard: T ends the turn, P toggles the political map, F3 toggles debug, Esc closes the panel.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (dialog) return;
      const typing =
        document.activeElement instanceof HTMLInputElement ||
        document.activeElement instanceof HTMLSelectElement;
      if (e.key === 'F3' || e.key === '`') {
        e.preventDefault();
        setDebug((d) => !d);
      } else if (
        (e.key === 't' || e.key === 'T') &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        !typing
      ) {
        void endTurn();
      } else if (
        (e.key === 'p' || e.key === 'P') &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        !typing
      ) {
        setPolitical((p) => !p);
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
  const factionSummary: FactionSummaryView | null = useMemo(() => {
    const id = game?.playerFactionId;
    if (!game || !id) return null;
    const f = factionById.get(id);
    const fs = game.factions[id];
    if (!f || !fs) return null;
    return {
      id,
      name: f.name,
      color: f.color,
      treasury: fs.treasury,
      incomePerTurn: fs.incomePerTurn,
      expensesPerTurn: fs.expensesPerTurn,
    };
  }, [game]);

  return (
    <div className="app">
      <div className="mapHost" ref={hostRef} />
      {game && (
        <TopBar
          game={game}
          faction={factionSummary}
          political={political}
          onTogglePolitical={() => setPolitical((p) => !p)}
          busy={busy}
          onEndTurn={() => void endTurn()}
          onSave={() => setDialog('save')}
          onLoad={() => void openLoad()}
          onNewGame={() => setDialog('new')}
          onExport={() => void doExport()}
        />
      )}
      {selectedView && (
        <SettlementPanel
          key={selectedView.id}
          s={selectedView}
          econ={econ}
          actions={actions}
          onClose={() => setSelected(null)}
        />
      )}
      {summary && !selectedView && (
        <TurnSummary title={summary.title} lines={summary.lines} onClose={() => setSummary(null)} />
      )}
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
      {debug && game && <DebugOverlay game={game} stats={stats} />}
      {dialog === 'save' && game && (
        <SaveDialog
          defaultName={`${game.year}${game.season ? '-' + game.season : ''}`}
          onSave={(s) => void doSave(s)}
          onCancel={() => setDialog(null)}
        />
      )}
      {dialog === 'load' && (
        <LoadDialog
          slots={slots}
          onLoad={(s) => void doLoad(s)}
          onDelete={(s) => void doDelete(s)}
          onImport={(f) => void doImport(f)}
          onCancel={() => setDialog(null)}
        />
      )}
      {dialog === 'new' && (
        <NewGameDialog
          defaultSeed={randomSeed()}
          factions={playableFactions}
          defaultFaction={game?.playerFactionId ?? scenario.defaultFaction}
          onStart={(seed, pacing, factionId) => {
            setDialog(null);
            void startGame(seed, pacing, factionId);
          }}
          onCancel={() => setDialog(null)}
        />
      )}
    </div>
  );
}
