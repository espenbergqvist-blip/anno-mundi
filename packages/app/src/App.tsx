import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import * as Comlink from 'comlink';
import {
  OPEN_OCEAN,
  painted,
  RIVER,
  sameData,
  sameRows,
  TERRAIN_COLORS,
  rgb,
  type CameraKey,
  type MapClick,
  type MapCover,
  type MapHover,
  type MapInput,
  type MapView,
  type Marker,
  type SettlementLook,
} from '@anno/render';
import {
  applyCourses,
  bankTiles,
  courseIn,
  movingRivers,
  WATER_TERRAINS,
  type BattleRecord,
  type Command,
  type GameEvent,
} from '@anno/sim';
import {
  AgentPanel,
  ArmyPanel,
  FamilyTreeDialog,
  BattleDialog,
  BattleReport,
  DebugOverlay,
  DiplomacyWindow,
  resolveDealItems,
  HelpLine,
  Legend,
  LoadDialog,
  MinimapCanvas,
  RegionLabel,
  DrawnFrom,
  useWatched,
  watched,
  type PickedTroops,
  type Watched,
  StoryDialog,
  type StoryView,
  FleetPanel,
  type FleetView,
  Notices,
  type NoticeView,
  TechWindow,
  AmbitionsWindow,
  MapKey,
  MapNote,
  type MapKeyRow,
  type MapMode,
  type MapNoteView,
  ReligionWindow,
  WonderMoment,
  WondersWindow,
  stepPrice,
  wonderCaption,
  type WonderNews,
  type ReligionView,
  type AmbitionsView,
  Ledger,
  type LedgerLineView,
  Chronicle,
  type ChronicleView,
  Outliner,
  type OutlinerView,
  AttackAlerts,
  WarDeclarations,
  OfferAlerts,
  RealmFallen,
  type AttackAlertView,
  type WarAlertView,
  SealStamp,
  closeTopTip,
  type TechView,
  EndScreen,
  Encyclopedia,
  SettingsDialog,
  KeysWindow,
  AchievementNotice,
  AchievementsWindow,
  HallWindow,
  type HallRowView,
  exportChronicle,
  type AchievementRowView,
  CreditsRoll,
  CreditsWindow,
  TutorialCard,
  OpeningCard,
  UpdateBanner,
  RecoverDialog,
  ReportDialog,
  ErrorNotice,
  slotLabel,
  AdvisorCard,
  type AdvisorView,
  IdleSettlements,
  Handover,
  HostForm,
  JoinForm,
  MultiplayerMenu,
  ClockBar,
  type LobbyOptionsView,
  type LobbyView,
  NewGameDialog,
  SaveDialog,
  SettlementPanel,
  StatusLine,
  TopBar,
  TurnBanner,
  TurnSummary,
  TitleScreen,
  RealmChooser,
  TourCaption,
  CinematicCaption,
  LoadingVignette,
  MapTrouble,
  type MapTroubleKind,
  t,
  type RealmChoiceView,
  type ChooserStart,
  type VignetteView,
  type AgentActionView,
  type AgentView,
  type ArmyActions,
  type CourtView,
  type BattleChoice,
  type BattleDialogTarget,
  type ArmyView,
  type BattleReportView,
  type DealItemInput,
  type DealOptionsView,
  type DealPreviewView,
  type DiplomacyActions,
  type OfferView,
  type RelationsView,
  type SanctionedView,
  type EconomyActions,
  type FactionSummaryView,
  type PlayableFactionView,
  type SettlementView,
  type StatsView,
  type SummaryLineView,
  emblemSvg,
  realmEmblem,
  setEmblemSource,
  setEmblemYear,
  setPortraitSource,
  setPortraitYear,
  setRulerSource,
  type RulerInfo,
  setKeyNames,
} from '@anno/ui';
import {
  applyUpdate,
  canInstall,
  install,
  onPwaChange,
  startServiceWorker,
  startServiceWorkerSoon,
  updateReady,
} from './pwa.ts';
import { browserName, buildReport, issueUrl, lastError, onError } from './errorReport.ts';
import {
  autosaves,
  defaultSaveName,
  deleteHall,
  deleteListed,
  deleteSave,
  getHall,
  getListed,
  getSave,
  listHall,
  listSaves,
  putAutosave,
  putHall,
  putSave,
  recheckSaves,
  saveNames,
  type SaveRow,
  type StoredSave,
} from './saves.ts';
import { browserUnpack } from './browserPack.ts';
import { drawHallPicture, hallEntry, outcomeArrived } from './hall.ts';
import { encyclopedia } from './encyclopedia.ts';
import {
  TUTORIAL_FACTION,
  TUTORIAL_SCENARIO,
  TUTORIAL_SEED,
  TUTORIAL_START,
  tutorialSignal,
  tutorialView,
  type TutorialSignal,
  type TutorialState,
} from './tutorial.ts';
import { loadEarned, recordEarned, saveEarned } from './achievements.ts';
import { DATA_CREDITS, RUNTIME_CREDITS, TOOL_CREDITS, rollSections } from './credits.ts';
import { loadSettings, saveSettings, testDrawing, type Settings } from './settings.ts';
import {
  ACTIONS,
  ACTION_IDS,
  CAMERA_ACTIONS,
  actionForKey,
  assignKey,
  DEFAULT_KEYMAP,
  keyFromEvent,
  keyLabel,
  loadKeyMap,
  saveKeyMap,
  type ActionId,
  type KeyMap,
} from './keymap.ts';
import { handleGameKey } from './keyboard.ts';
import { focusFirstIn, installFocusManager } from './focus.ts';
import { loadLandShape } from './mapData.ts';
import { placeLabels, REALM_NAMES } from './mapNames.ts';
import { mapStandIn, type MapStandIn } from './mapStandIn.ts';
import {
  browserClock,
  GuestSession,
  HostSession,
  type Hooks,
  type Notice,
  type Succession,
  type TurnStatus,
  TAKE_OVER_MS,
  TURN_OVER,
} from './net/session.ts';
import { cleanCode, connect, isGameCode, newGameCode, newSecret } from './net/link.ts';
import { openAgain, type Room } from './net/reopen.ts';
import { Retry } from './net/retry.ts';
import {
  inviteLink,
  keepName,
  relayUrl,
  savedName,
  tokenFor,
  workerEngine,
  type CommandResult,
  type ResolveResult,
} from './multiplayer.ts';
import { setColourBlind } from './colors.ts';
import {
  balanceNumber,
  buildingById,
  cultureById,
  factionById,
  mapMeta,
  regionIndexOf,
  regionInfo,
  regionSettlement,
  regions,
  religionById,
  monumentById,
  monumentOfTown,
  scenario,
  scenarios,
  cinematics,
  worldEvents,
  settlementById,
  startingCharacters,
  unitById,
  achievementDefs,
  achievementById,
  riverCourses,
} from './staticData.ts';
import { courtLines, diplomacyLines } from './court.ts';
import { noteShown, pickCinematic, pickWonders, worthVisit } from './cinematics.ts';
import type { WondersView } from './workerMonuments.ts';
import { GREAT_CITY_TIER } from './chronicle.ts';
import {
  attacksOn,
  battleReport,
  fallenRealms,
  evictedNotices,
  militaryLines,
  noteLosses,
  struckBy,
  warsOn,
  type FallenView,
  type LastLosses,
} from './military.ts';
import type {
  ArmyDetail,
  BattleOrder,
  BattlePreviewView,
  EventLabels,
  RouteTarget,
  SettlementDetail,
  Troops,
  WorkerApi,
  WorkerGameView,
} from './worker.ts';
import {
  cultureColor,
  culturePattern,
  factionColor,
  factionPattern,
  faithColor,
  faithPattern,
  tieColor,
  tiePattern,
  TIES,
} from './colors.ts';
import type { RealmTies, Tie } from './workerDiplomacy.ts';
import { faithCardCommand, rulingCommand } from './faithCards.ts';
import {
  audio,
  commandSound,
  listenerFor,
  moodOf,
  regionNear,
  regionOfFaction,
} from './audioDirector.ts';
import { loadAudioSettings, saveAudioSettings } from './settings.ts';
import realmCardsJson from '../../../data/presentation/realm_cards.json';
import {
  REGIONS,
  SOUND_EVENTS,
  type AudioSettings,
  type Region,
  type SoundEvent,
} from '@anno/audio';

const AUTOSAVE = 'autosave';
/** The autosave waits this long after a turn, so the screen's own requests reach the worker first. */
const AUTOSAVE_DELAY_MS = 250;

type Dialog =
  | 'save'
  | 'load'
  | 'new'
  | 'diplomacy'
  | 'family'
  | 'tech'
  | 'ambitions'
  | 'religion'
  | 'wonders'
  | 'ledger'
  | 'chronicle'
  | 'encyclopedia'
  | 'settings'
  | 'keys'
  | 'credits'
  | 'roll'
  | 'achievements'
  | 'hall'
  | null;

/** Two presses of the button within this time are one click pressed twice. */
const DOUBLE_CLICK_MS = 600;

interface PendingBattle {
  order: BattleOrder;
  target: BattleDialogTarget;
  preview: BattlePreviewView;
}

function ownerView(id: string) {
  const f = factionById.get(id);
  return f ? { id: f.id, name: f.name, color: factionColor(f.id) } : null;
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
  };
}

/** Owner request (December 2026): the colour attacked towns flash in. */
const ATTACK_RED = '#e0302a';

/** Phase 12b: whether the outliner is folded away, kept in this browser. */
const OUTLINER_KEY = 'anno-mundi.outliner';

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

/** Phase 14b: world events without a place of their own, and how long a cinematic lasts. */
const CINE_PLACES = new Map(cinematics.worldEventPlaces.map((p) => [p.event, p.settlement]));
const CINE_MS = 4800;
/** How near the camera comes to a wonder: the building itself is to be seen, above the caption. */
const WONDER_PPT = 130;
const WONDER_ROW = 0.4;
/** A moment that has just come up hears no clicks for so long: they were meant for what was there. */
const CINE_DEAF_MS = 400;
/** One stop of the camera at the start of a turn. */
interface CineStop {
  kicker: string;
  color: string;
  title: string;
  text: string;
  sky?: 'comet' | 'star';
  place: string | null;
  ppt: number;
  ms: number;
  /** One of the player's wonders: its words are made as it is shown, for the coin of that moment. */
  wonder?: WonderNews;
  /** "1 of 3", when there are several, and whether more follow: known as it is shown. */
  count?: string;
  more?: boolean;
}
const nameOf = (id: string) => settlementById.get(id)?.name ?? id;
const factionName = (id: string) =>
  id === 'independent' ? t('settlement.independent') : (factionById.get(id)?.name ?? id);

/** Phase 19: the mark on the name of a town with a wonder. */
function wonderMark(id: string, done: boolean): Pick<Marker, 'wonder'> {
  const m = monumentOfTown.get(id);
  if (!m) return {};
  const rank = m.rank === 'realm' ? 3 : m.rank === 'regional' ? 2 : 1;
  return { wonder: { rank, done } };
}
function momentView(id: string) {
  const m = monumentById.get(id)!;
  return {
    id: m.id,
    name: m.name,
    localName: m.localName && m.localName.name !== m.name ? m.localName.name : null,
    lang: m.localName?.lang ?? null,
    region: m.region,
    rank: m.rank,
    townName: nameOf(m.settlement),
    history: m.history,
  };
}

/** What the turn report says of the wonders; other realms' only when one is finished. */
function wonderLine(e: GameEvent, me: string | null): SummaryLineView | null {
  if (
    e.type !== 'MonumentBegun' &&
    e.type !== 'MonumentStage' &&
    e.type !== 'MonumentRepaired' &&
    e.type !== 'MonumentTaken'
  )
    return null;
  const p = {
    settlement: nameOf(e.settlementId),
    wonder: monumentById.get(e.monument)?.name ?? e.monument,
  };
  const line = (key: string, extra: Record<string, string> = {}): SummaryLineView => ({
    kind: 'wonder',
    at: e.settlementId,
    mine: true,
    text: t(`summary.wonder.${key}`, { ...p, ...extra }),
  });
  if (e.type === 'MonumentTaken') {
    if (e.to !== me && e.from !== me) return null;
    return line(`${e.to === me ? 'taken' : 'lost'}${e.damaged ? 'Damaged' : ''}`);
  }
  if (e.owner !== me)
    return e.type === 'MonumentStage' && e.stage === 3
      ? { ...line('doneOther', { owner: factionName(e.owner) }), mine: false, realms: [e.owner] }
      : null;
  if (e.type === 'MonumentRepaired') return line('repaired');
  const what = t(`wonder.stage.${e.stage}`);
  if (e.type === 'MonumentBegun') return line('begun', { what: what.toLowerCase() });
  return e.stage === 3 ? line('done') : line('stage', { what: what.toLowerCase() });
}

/** The player's wonders whose next step can be ordered since this turn, each with its price. */
const readyLines = (news: readonly WonderNews[]): SummaryLineView[] =>
  news.flatMap((n) =>
    n.next?.ok && n.what !== 'waiting'
      ? [
          {
            kind: 'wonder' as const,
            at: n.town,
            mine: true,
            text: t('summary.wonder.ready', {
              settlement: n.townName,
              wonder: n.name,
              what: t(
                `wonder.stage.${n.next.action === 'repair' ? 'repair' : n.next.stage}`,
              ).toLowerCase(),
              price: stepPrice(n.next),
            }),
          },
        ]
      : [],
  );

/** Turns simulation events into summary lines, the player's own first. */
function summaryLines(
  events: GameEvent[],
  me: string | null,
  reports: BattleReportView[],
  turn = 0,
): SummaryLineView[] {
  const lines: SummaryLineView[] = militaryLines(events, me, reports, turn);
  for (const e of events) {
    const wonder = wonderLine(e, me);
    if (wonder) lines.push(wonder);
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
            at: e.settlementId,
            mine: true,
            text: t('summary.building', { settlement: nameOf(e.settlementId), building: name }),
          });
        }
        break;
      case 'UnitRecruited':
        if (e.owner === me)
          lines.push({
            kind: 'unit',
            at: e.settlementId,
            mine: true,
            text:
              t('summary.unit', {
                settlement: nameOf(e.settlementId),
                unit: unitById.get(e.unit)?.name ?? e.unit,
              }) +
              // Owner request (Phase 17c-3): sent to the rally point, or kept home.
              (e.rally ? ` ${t(e.rally === 'marching' ? 'rally.marching' : 'rally.stayed')}` : ''),
          });
        break;
      case 'TierUp': {
        const type = settlementById.get(e.settlementId)?.type ?? 'city';
        lines.push({
          kind: 'tier',
          at: e.settlementId,
          mine: e.owner === me,
          realms: [e.owner],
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
          at: e.settlementId,
          mine: e.owner === me,
          realms: [e.owner],
          text: t('summary.riot', {
            settlement: nameOf(e.settlementId),
            owner: factionName(e.owner),
          }),
        });
        break;
      case 'Revolt':
        lines.push({
          kind: 'revolt',
          at: e.settlementId,
          mine: e.from === me || e.to === me,
          realms: [e.from, e.to],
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
          realms: [e.factionId],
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

/** A new game's seed; `?seed=` in the address fixes it (tests of online games). */
function randomSeed(): number {
  const fixed = Number(new URLSearchParams(window.location.search).get('seed'));
  if (Number.isInteger(fixed) && fixed > 0) return fixed;
  return Math.floor(Math.random() * 1_000_000_000);
}

/** Gives the player a save as a file. */
function downloadSave(bytes: Uint8Array, file: string): void {
  const url = URL.createObjectURL(
    new Blob([bytes as Uint8Array<ArrayBuffer>], { type: 'application/gzip' }),
  );
  const a = document.createElement('a');
  a.href = url;
  a.download = file;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 10000);
}
/** A save's name as part of a file's: letters and digits of any script, the rest as hyphens. */
const fileName = (name: string): string =>
  name.replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'save';

/** Why the map cannot be shown. */
interface MapTroubleState {
  kind: MapTroubleKind;
  reason: string | null;
  trying: boolean;
}

/** Temporary save slot that carries a save across the reload into its own scenario. */
const RESUME_SLOT = '__scenario_switch';

/** Reloads the page in another scenario (Phase 6a). */
function switchScenario(id: string, opts: { resume?: string } = {}): void {
  const q = new URLSearchParams({ scenario: id });
  if (opts.resume !== undefined) q.set('resume', opts.resume);
  // Phase 11: a scenario chosen in the New game window reopens that window, not the title.
  else q.set('notitle', '1');
  leaveFor(q.toString());
}
/** The page is on its way to the other scenario. */
let leaving = false;
function leaveFor(address: string): void {
  leaving = true;
  window.location.search = address;
}

/** 3D map (Phase 10): what a settlement looks like, from its people's culture and its data. */
const lookCache = new Map<string, SettlementLook>();
function settlementLook(id: string): SettlementLook | undefined {
  const hit = lookCache.get(id);
  if (hit) return hit;
  const s = settlementById.get(id);
  if (!s) return undefined;
  const shares = s.religionShares;
  const religion = Object.keys(shares).reduce((a, b) =>
    (shares[b] ?? 0) > (shares[a] ?? 0) ? b : a,
  );
  const look: SettlementLook = {
    group: cultureById.get(s.culture)?.group ?? s.culture,
    culture: s.culture,
    tier: s.tier,
    castle: s.type === 'castle',
    walls: s.wallLevel,
    port: s.isPort,
    capital: s.isCapital,
    greatCity: s.greatCity,
    ...(monumentOfTown.has(id) ? { wonder: monumentOfTown.get(id)!.id } : {}),
    religion,
  };
  lookCache.set(id, look);
  return look;
}

/** The look with the capital as it is now (it can be moved: owner request, December 2026). */
function withCapital(look: SettlementLook | undefined, capital: boolean) {
  return look && look.capital !== capital ? { ...look, capital } : look;
}

/** A settlement's look with what the player can see of it now (Phase 10b). */
function liveLook(
  id: string,
  now:
    | {
        tier: number;
        buildings: Record<string, number>;
        constructing: boolean;
        sackedYearsAgo?: number;
        prosperity?: number;
        monument?: SettlementLook['monument'];
      }
    | undefined,
): SettlementLook | undefined {
  const base = settlementLook(id);
  if (!base || !now) return base;
  return {
    ...base,
    tier: now.tier,
    walls: now.buildings['walls'] ?? 0,
    port: base.port || (now.buildings['ports'] ?? 0) > 0,
    buildings: now.buildings,
    constructing: now.constructing,
    ...(now.sackedYearsAgo !== undefined ? { sackedYearsAgo: now.sackedYearsAgo } : {}),
    ...(now.prosperity !== undefined ? { prosperity: now.prosperity } : {}),
    ...(now.monument ? { monument: now.monument } : {}),
  };
}

const nameOfFaction = (f: string) =>
  f === 'independent' ? t('faction.independent') : (factionById.get(f)?.name ?? f);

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

/** Phase 11: the realm cards of the title screen's realm choice (display data). */
const realmCards = new Map(
  (
    realmCardsJson as (RealmChoiceView['card'] & {
      factionId: string;
      tour: { settlement: string; caption: string }[];
    })[]
  ).map((c) => [c!.factionId, c!]),
);
const realmChoices: RealmChoiceView[] = playableFactions.map((f) => {
  const card = realmCards.get(f.id);
  return {
    id: f.id,
    name: f.name,
    endonym: f.endonym,
    color: f.color,
    capitalName: f.capitalName,
    settlements: f.settlements,
    religion: factionById.get(f.id)?.religion ?? '',
    religionName: f.religionName,
    card: card
      ? {
          region: card.region,
          history: card.history,
          strengths: card.strengths,
          dangers: card.dangers,
          difficulty: card.difficulty,
          difficultyNote: card.difficultyNote,
          playStyle: card.playStyle,
          ambition: card.ambition,
          provenance: card.provenance,
        }
      : null,
  };
});

/** Phase 11: loading-screen pictures from museum open-access collections. */

const vignetteFiles = import.meta.glob('../../../data/presentation/vignettes.json', {
  eager: true,
  import: 'default',
});
const vignettes: VignetteView[] = (
  (Object.values(vignetteFiles)[0] ?? []) as {
    title: string;
    text: string;
    image: {
      file: string;
      object: string;
      date: string;
      culture: string;
      institution: string;
      licence: string;
    };
    provenance: { status: string; note: string };
  }[]
).map((v) => ({ ...v, image: { ...v.image, src: `./art/vignettes/${v.image.file}` } }));
/** Of what group of cultures a town's besiegers are (on the 3D map not every people has engines). */
const besiegerGroup = (by: string | undefined): { siegeGroup?: string } => {
  const culture = factionById.get(by ?? '')?.culture;
  return culture ? { siegeGroup: cultureById.get(culture)?.group ?? culture } : {};
};
// Phase 12a: realm emblems are drawn from each realm's culture, faith, colour and region.
setEmblemSource((id) => {
  const f = factionById.get(id);
  if (!f) return null;
  return {
    id,
    color: f.color,
    culture: f.culture,
    cultureGroup: cultureById.get(f.culture)?.group ?? null,
    region: regionOfFaction(id),
    religion: f.religion,
  };
});

// Phase 13a: portraits are drawn from the realm's culture and faith, and the person's id, sex,
// age, rank and traits. Before a game starts (the realm chooser) the rulers come from the 1000
// scenario's data; in a game, from the worker's view (`game.rulers`).
setPortraitSource((id) => {
  const f = factionById.get(id);
  if (!f) return null;
  return {
    culture: f.culture,
    cultureGroup: cultureById.get(f.culture)?.group ?? null,
    religion: f.religion,
  };
});
const startingRulers = new Map<string, RulerInfo>(
  startingCharacters
    .filter((c) => c.role === 'ruler')
    .map((c) => [
      c.faction,
      {
        id: c.id,
        name: c.name,
        female: c.female,
        birthYear: c.birthYear,
        traits: (c.traits ?? []).map((t) => t.id),
      },
    ]),
);
let liveRulers: WorkerGameView['rulers'] | null = null;
setRulerSource((f) => (liveRulers ? (liveRulers[f] ?? null) : (startingRulers.get(f) ?? null)));

/** A realm's emblem as an image URL for the map's name plates (cached per realm and year). */
const emblemUrls = new Map<string, string>();
function emblemUrl(owner: string): string | undefined {
  const spec = realmEmblem(owner);
  if (!spec) return undefined;
  const key = `${owner}|${spec.system}|${spec.variant}`;
  let url = emblemUrls.get(key);
  if (!url) {
    url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(emblemSvg(spec, 32))}`;
    emblemUrls.set(key, url);
  }
  return url;
}

export function pickVignette(): VignetteView | null {
  lastVignette = vignettes.length ? vignettes[Math.floor(Math.random() * vignettes.length)]! : null;
  return lastVignette;
}
/** The picture chosen last (the one shown while the page came, until there is another). */
let lastVignette: VignetteView | null = null;

/** Phase 11: the title screen's slow flight over the world (great cities, east to west). */
const TITLE_STOPS = [
  'constantinople',
  'baghdad',
  'cairo',
  'kairouan',
  'gao',
  'cordoba',
  'venice',
  'kyiv',
  'samarkand',
  'thanjavur',
  'yasodharapura',
  'kaifeng',
  'heiankyo',
  'chichenitza',
  'tiwanaku',
  'kilwa',
]
  .flatMap((id) => {
    const tile = mapMeta.settlements[id];
    return tile ? [{ col: tile.col, row: tile.row, ppt: 7, yaw: 0 }] : [];
  })
  .map((st, i) => ({ ...st, yaw: ((i % 3) - 1) * 0.25 }));

/** World sounds on the title screen: wind, sea and gulls only, so the first page stays light. */
const TITLE_LOOPS = ['amb_wind', 'amb_ocean', 'amb_gulls', 'amb_desert_wind'] as const;
/** A loading picture shows for at least this long, or it would only flicker (ms; speed pass 5). */
const LOADING_LEAST_MS = 400;
/**
 * … and is not kept longer than this for a map that does not come (a slow computer's first one).
 * A computer without a graphics chip can need more than 20 s: without the picture the game's bars
 * would stand round a black hole for the rest of them.
 */
const LOADING_MOST_MS = 45_000;
/** A new map waits this long for the first game before it is shown without one. */
const FIRST_GAME_MS = 1500;
/**
 * A map that has neither come nor failed after so many seconds in view: the player is told. (Counted
 * in seconds that somebody looks at the page: a computer that sleeps has not been waiting.)
 */
const SLOW_MAP_S = 90;
/** How near the map shows the realm that is chosen, and the game begun from there. */
const REALM_PPT = 8;
type Screen = 'title' | 'choose' | 'tour' | 'game' | 'mp' | 'mpHost' | 'mpJoin';

/** Multiplayer online (19 December 2026): this laptop's session. */
type Net = Room<CommandResult, ResolveResult>;
/** Straight into the game when the address asks for it (tests, the tutorial, a scenario switch). */
function initialScreen(): Screen {
  const q = new URLSearchParams(window.location.search);
  if (q.has('join')) return 'mpJoin';
  return q.has('notitle') || q.has('tutorial') || q.has('resume') ? 'game' : 'title';
}
/** … and there it waits behind the picture that was shown while the page came (speed pass 5). */
function initialPicture(): VignetteView | null {
  const q = new URLSearchParams(window.location.search);
  return q.has('tutorial') || q.has('resume') ? lastVignette : null;
}

/**
 * Speed pass 5: the year of the newest autosave, which Continue opens. (Not waited for long: it only
 * spares the map some work.)
 */
const savedYear = (): Promise<number | undefined> =>
  Promise.race([
    getSave(AUTOSAVE).then(
      (s) => s?.year,
      () => undefined,
    ),
    new Promise<undefined>((go) => setTimeout(go, 300)),
  ]);

/**
 * The square an order with this click means, for the arrow as for the order itself. For agents and
 * troops of a garrison: anywhere among a town's houses means the town. (Beside it a merchant would
 * earn nothing, and troops would march out of their own town instead of forming up in it.)
 */
const intoTown = (c: MapClick): { col: number; row: number } => c.town ?? c;
/** For a fleet: a town's name plate may lie over open water, so there it is the square under it. */
const onWater = (c: MapClick): { col: number; row: number } => c.under ?? c;

// ---- Speed pass 5: the page is drawn again as a whole only when it has to be. ----

/** The worker's latest answer, or the one already shown if it says the same. */
function ifNew<T>(old: T, next: T): T {
  return sameData(old, next) ? old : next;
}
const NO_FLEETS: { id: string; ships: number; capacity: number }[] = [];
const NOTHING_LISTED: OutlinerView = { armies: [], fleets: [], agents: [], settlements: [] };

/**
 * The name of the land under the pointer. It watches the pointer by itself, so that crossing a
 * border draws this label alone.
 */
function PointerLabel({ at, dormant }: { at: Watched<number>; dormant?: string[] | undefined }) {
  const region = useWatched(at);
  return (
    <RegionLabel
      region={
        region
          ? // An island whose settlement is still dormant reads as uninhabited (Phase 7).
            dormant?.includes(regionSettlement[region] ?? '')
            ? { name: regionInfo[region]?.name ?? '', type: 'uninhabited' }
            : (regionInfo[region] ?? null)
          : null
      }
    />
  );
}

/** The note beside the pointer in the coloured views: drawn again by itself, as the label above. */
function PointerNote({
  at,
  say,
  over,
}: {
  at: Watched<number>;
  say: (region: number) => MapNoteView | null;
  over: React.RefObject<HTMLElement | null>;
}) {
  const region = useWatched(at);
  return <MapNote note={region ? say(region) : null} over={over} />;
}

const realmName = (id: string): string => factionById.get(id)?.name ?? id;

export function App({ map, worker }: { map: MapInput; worker: Comlink.Remote<WorkerApi> }) {
  // Phase 17c-1 (J1): rivers that change course, as tile edges on this map.
  const riverTracks = useMemo(
    () =>
      movingRivers(riverCourses, map.cols, map.rows, (t) =>
        WATER_TERRAINS.has(map.terrain[t] ?? 0),
      ),
    [map],
  );
  const riverKeyRef = useRef('');
  const hostRef = useRef<HTMLDivElement>(null);
  /** Owner request (Phase 17c-3): the small flag shown for a moment where a rally point is set. */
  const [rallyFlag, setRallyFlag] = useState<{ col: number; row: number; key: number } | null>(
    null,
  );
  const rallyFlagRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<MapView | null>(null);
  /** There has been a map on this page. */
  const hadMap = useRef(false);
  /** Stands in for the map from the start until there is one, however often it has to be tried. */
  const waitingMap = useRef<MapStandIn | null>(null);
  /** Where the last map looked when it was put away: the next one begins there. */
  const lookedAt = useRef<{ col: number; row: number; ppt: number } | null>(null);
  /** There is no map to show, and why (MapTrouble). `trying`: it is being opened once more. */
  const [trouble, setTrouble] = useState<MapTroubleState | null>(null);
  /** Goes up when the map is to be opened once more. */
  const [mapTry, setMapTry] = useState(0);
  const [game, setGame] = useState<WorkerGameView | null>(null);
  // Emblems follow the calendar (Latin realms take up coats of arms in the 12th century).
  setEmblemYear(game?.year ?? 1000);
  setPortraitYear(game?.year ?? 1000);
  liveRulers = game?.rulers ?? null;
  const [selected, setSelected] = useState<string | null>(null);
  /** The same, for answers of the game that come later. */
  const openTown = useRef(selected);
  openTown.current = selected;
  const [econ, setEcon] = useState<SettlementDetail | null>(null);
  /** Owner request (30 December 2026): the troops highlighted in the open town's garrison. */
  const picks = useMemo(() => watched<PickedTroops | null>(null), []);
  const [screen, setScreen] = useState<Screen>(initialScreen);
  /** A game is on the screen, not only behind the title or the choice of a realm. */
  const gameShown = screen === 'game' || screen === 'tour';
  const gameShownRef = useRef(gameShown);
  gameShownRef.current = gameShown;
  const [dialog, setDialog] = useState<Dialog>(() => (initialScreen() === 'game' ? 'new' : null));
  // Phase 17a (M14): the names already saved, so a new save's default name is never one of them.
  const [saveSlots, setSaveSlots] = useState<string[] | null>(null);
  useEffect(() => {
    if (dialog !== 'save') return setSaveSlots(null);
    let live = true;
    void saveNames()
      .then((names) => live && setSaveSlots(names))
      .catch(() => live && setSaveSlots([]));
    return () => {
      live = false;
    };
  }, [dialog]);
  const [achNotice, setAchNotice] = useState<{ id: string; title: string; who: string | null }[]>(
    [],
  );
  /** Where the licence window returns to: the credits roll or Settings (Phase 16a). */
  const creditsBack = useRef<Dialog>('settings');
  const [hotseatChoice, setHotseatChoice] = useState(false);
  // Multiplayer online (19 December 2026).
  const netRef = useRef<Net | null>(null);
  /** Goes up when the online game is left: what it still says after that is not heard. */
  const netRun = useRef(0);
  /** Done once nothing of the online game left last is on its way to the game worker any more. */
  const netStill = useRef<Promise<unknown> | null>(null);
  const [netRole, setNetRole] = useState<'host' | 'guest' | null>(null);
  const [netCode, setNetCode] = useState('');
  const [lobby, setLobby] = useState<LobbyView | null>(null);
  const [netProblem, setNetProblem] = useState<string | null>(null);
  const [netBusy, setNetBusy] = useState(false);
  const [turnStatus, setTurnStatus] = useState<{ s: TurnStatus; at: number } | null>(null);
  /** "Host a saved game": the next game loaded opens a lobby instead of starting. */
  const [hostingSaved, setHostingSaved] = useState(false);
  const hostingSavedRef = useRef(false);
  hostingSavedRef.current = hostingSaved;
  const [mpName, setMpName] = useState(savedName);
  const mpNameRef = useRef(mpName);
  mpNameRef.current = mpName;
  const hostOnlineRef = useRef(async (_name: string, _resumed: boolean) => {});
  const [choice, setChoice] = useState<string | null>(null);
  const [tour, setTour] = useState<{
    faction: string;
    stops: { settlement: string; caption: string }[];
    index: number;
  } | null>(null);
  /** Phase 14b: the event cinematic now playing (the camera flies; panels wait). */
  const [cine, setCine] = useState<CineStop | null>(null);
  const [continueInfo, setContinueInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState<VignetteView | null>(initialPicture);
  const [audioSettings, setAudioSettingsState] = useState<AudioSettings>(loadAudioSettings);
  const [soundOn, setSoundOn] = useState(audio.unlocked);
  /** Settings → Sound: plays one region's music while the window is open. */
  const [previewRegion, setPreviewRegion] = useState<string | null>(null);
  const armiesRef = useRef<readonly { col: number; row: number }[]>([]);
  const [settings, setSettingsState] = useState<Settings>(() => {
    const s = loadSettings();
    setColourBlind(s.colourBlind);
    return s;
  });
  // Phase 10b: trade routes on the map (R or the top-bar button).
  const [showTrade, setShowTrade] = useState(false);
  // Owner request: the list of the player's settlements with nothing being built.
  const [showIdle, setShowIdle] = useState(false);
  // Tutorial (Phase 8): progress through the first 5 turns; display only.
  const [tutorial, setTutorial] = useState<TutorialState | null>(null);
  // Review 4a: the opening card's ambitions (titles); null once dismissed or in other games.
  const [opening, setOpening] = useState<string[] | null>(null);
  // Design review, batch 4: achievement titles earned during this campaign, for the end screen.
  const earnedThisGame = useRef<string[]>([]);
  const turnRef = useRef(0);
  const tutorialHit = useCallback((sig: TutorialSignal) => {
    setTutorial((tu) => (tu ? tutorialSignal(tu, turnRef.current, sig) : tu));
  }, []);
  const changeSettings = useCallback((next: Settings) => {
    saveSettings(next);
    setColourBlind(next.colourBlind);
    setSettingsState(next);
  }, []);
  const [slots, setSlots] = useState<SaveRow[]>([]);
  /** Whether the list of saves is open. */
  const loadOpen = useRef(false);
  loadOpen.current = dialog === 'load';
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [mapReady, setMapReady] = useState(false);
  /** Speed pass 5: a loading picture waits for the map to have drawn the new game (`withLoading`). */
  const [settling, setSettling] = useState<{ done: () => void } | null>(null);
  /** What the map shows: the land itself, or the realms, relations, faiths or cultures in colours. */
  const [mapMode, setMapMode] = useState<MapMode>('land');
  // Phase 18b: what the map of faiths shows.
  const [faiths, setFaiths] = useState<{ town: string; faith: string }[]>([]);
  /** Whose relations the map shows (null: the player's own), and what they are. */
  const [tiesOf, setTiesOf] = useState<string | null>(null);
  const [ties, setTies] = useState<RealmTies | null>(null);
  const [religion, setReligion] = useState<ReligionView | null>(null);
  const [wonders, setWonders] = useState<WondersView | null>(null);
  /** Phase 19: wonders of the player's finished this turn, each shown on the whole screen once. */
  const [moments, setMoments] = useState<string[]>([]);
  const [summary, setSummary] = useState<{
    title: string;
    lines: SummaryLineView[];
    reports: BattleReportView[];
  } | null>(null);
  const [armySel, setArmySel] = useState<string | null>(null);
  const [agentSel, setAgentSel] = useState<string | null>(null);
  const [agent, setAgent] = useState<AgentView | null>(null);
  const [family, setFamily] = useState<{ court: CourtView; pick: string | null } | null>(null);
  const [army, setArmy] = useState<ArmyDetail | null>(null);
  const [battle, setBattle] = useState<PendingBattle | null>(null);
  const [report, setReport] = useState<BattleReportView | null>(null);
  /** Phase 13b: the generals of the armies on the open battle page, looked up when it opens. */
  const [reportGenerals, setReportGenerals] = useState<{
    attacker: ArmyView['general'];
    defender: ArmyView['general'];
  } | null>(null);
  /** Owner request (December 2026): attacks on the player during the turn, shown plainly. */
  const [attacks, setAttacks] = useState<AttackAlertView[]>([]);
  /** Owner request (December 2026): declarations of war on the player, shown as their own card. */
  const [warAlerts, setWarAlerts] = useState<WarAlertView[]>([]);
  // Phase 17a (M8): realms that fell this turn, and the last town each realm lost (to know by whom).
  const [fallen, setFallen] = useState<FallenView[]>([]);
  const lastLosses = useRef<LastLosses>({});
  const [relations, setRelations] = useState<RelationsView | null>(null);
  const [realm, setRealm] = useState<string | null>(null);
  const [dealOpts, setDealOpts] = useState<DealOptionsView | null>(null);
  const [dealPrev, setDealPrev] = useState<DealPreviewView | null>(null);
  const [offers, setOffers] = useState<OfferView[]>([]);
  const [stories, setStories] = useState<StoryView[]>([]);
  const [techs, setTechs] = useState<TechView | null>(null);
  const [ambitions, setAmbitions] = useState<AmbitionsView | null>(null);
  /** Hot-seat (Phase 8): the hand-over screen between players, and the last resolved turn. */
  const [handover, setHandover] = useState<{
    name: string;
    color: string;
    playerNo: number;
    summary: { title: string; lines: SummaryLineView[]; reports: BattleReportView[] } | null;
  } | null>(null);
  const handoverRef = useRef(false);
  handoverRef.current = handover !== null;
  /** Phase 14b: the camera's stops still to come at the start of a turn, and those shown so far. */
  const cineQueue = useRef<CineStop[]>([]);
  const cineShown = useRef(0);
  const cineDeaf = useRef(0);
  const cineRef = useRef(cine);
  cineRef.current = cine;
  /** The stop whose order is on its way. */
  const cineOrdered = useRef<CineStop | null>(null);
  /** The wonders to visit once the turn's alarms have been read. */
  const [visits, setVisits] = useState<readonly CineStop[]>([]);
  /** When each step of a wonder was last shown, so that none is shown turn after turn. */
  const wondersTold = useRef(new Map<string, number>());
  /** The turn is over (in a shared game: the next player comes): what was still to be shown goes. */
  const dropStops = useCallback(() => {
    cineQueue.current = [];
    if (cineRef.current) viewRef.current?.stopFlight?.();
    setCine(null);
    setVisits([]);
  }, []);
  /** Another game, or the title: what was still to be shown belongs to the game before. */
  const stopCinematics = useCallback(() => {
    dropStops();
    wondersTold.current.clear();
    // (Its cards and notices too: a war of the last game stood over the next one.)
    setWarAlerts([]);
    setAttacks([]);
    setFallen([]);
    setNotices([]);
    setFlashes({});
    setOfferAlerts([]);
    setMoments([]);
  }, [dropStops]);
  useEffect(() => {
    if (screen !== 'game') stopCinematics();
  }, [screen, stopCinematics]);
  /**
   * Another game comes in (a new one, a save, an online one): what the page has noted about the
   * last one says nothing about this one. Every way in calls this, and nothing else does: when the
   * owners of the towns were forgotten with each change of the screen, the first turn after the
   * tour of the realm had no news.
   */
  const forgetGame = useCallback(() => {
    stopCinematics();
    viewRef.current?.forgetWalks?.();
    // (Towns with other owners than in the last game are no news.)
    prevOwners.current = null;
    prevBesieged.current = [];
    // (The numbers of offers, armies, fleets and agents start again in every game.)
    seenOffers.current.clear();
    struckRef.current = {};
    lastLosses.current = {};
    // (The end screen lists the achievements earned in the game that has ended.)
    earnedThisGame.current = [];
    setFleetSel(null);
    setAgentSel(null);
    setStoryLater([]);
  }, [stopCinematics]);
  const lastTurn = useRef<{
    events: GameEvent[];
    labels: EventLabels;
    wonders: Record<string, WonderNews[]>;
    turn: number;
  } | null>(null);
  const [endSeen, setEndSeen] = useState(false);
  const [fleetSel, setFleetSel] = useState<string | null>(null);
  const [fleet, setFleet] = useState<FleetView | null>(null);
  const [embarkFleets, setEmbarkFleets] = useState(NO_FLEETS);
  const [storyLater, setStoryLater] = useState<string[]>([]);
  const [sanctioned, setSanctioned] = useState<SanctionedView | null>(null);
  const [debug, setDebug] = useState(false);
  // Phase 12b: the player's keys (Settings → Keys…); the Keys window returns to Settings if opened there.
  const [keyMap, setKeyMap] = useState<KeyMap>(loadKeyMap);
  const keyMapRef = useRef(keyMap);
  keyMapRef.current = keyMap;
  // Review Q17: texts that name a key ({key.diplomacy}) follow the player's own keys.
  useMemo(
    () =>
      setKeyNames(
        Object.fromEntries(Object.entries(keyMap).map(([id, k]) => [id, keyLabel(k as string)])),
      ),
    [keyMap],
  );
  const keysFromSettings = useRef(false);
  useEffect(() => installFocusManager(), []);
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

  const clickRef = useRef<(c: MapClick) => void>(() => {});
  const hoverRef = useRef<(tile: MapHover | null) => void>(() => {});
  const pictureUp = useRef(false);
  pictureUp.current = loading !== null;
  const flash = useCallback((msg: string) => {
    setStatus(msg);
    window.clearTimeout(statusTimer.current);
    if (!pictureUp.current) statusTimer.current = window.setTimeout(() => setStatus(null), 6000);
  }, []);
  // (Speed pass 5: what is said behind a loading picture, which game it is, can be read only when
  // the picture has gone: its time begins then.)
  useEffect(() => {
    if (loading) return;
    window.clearTimeout(statusTimer.current);
    statusTimer.current = window.setTimeout(() => setStatus(null), 6000);
  }, [loading]);

  const startGame = useCallback(
    async (
      seed: number,
      pacing: 1 | 2,
      factionId: string | null,
      difficulty: 'easy' | 'normal' | 'hard' | 'very_hard' = 'normal',
      campaign: 'short' | 'long' = 'long',
      others: string[] = [],
      historicalMaps = false,
      /** Multiplayer on one computer: the turn time limit (seconds, 0 = none). */
      turnLimitSec: 0 | 120 | 300 = 0,
      /** The world shown behind the title screen. */
      title = false,
    ) => {
      // (From the title or the choice of a realm the map may still be on its flight, which rises
      // high above the land: the game opens where that flight ends, the tutorial near enough for the
      // names of the towns. A game begun in the middle of another keeps the player's own zoom.)
      const near = seed === TUTORIAL_SEED ? 10 : REALM_PPT;
      const ppt = gameShownRef.current ? undefined : near;
      const online = netRef.current !== null;
      const left = leaveOnline();
      // (None on page load: the first game is asked for at once, before anything else.)
      if (left) await left;
      setGame(
        await worker.newGame(
          seed,
          pacing,
          factionId,
          difficulty,
          campaign,
          others,
          historicalMaps,
          { ...(others.length ? { session: { mode: 'local', turnLimitSec } } : {}), title },
        ),
      );
      lastTurn.current = null;
      forgetGame();
      setHandover(null);
      setEndSeen(false);
      setSelected(null);
      setArmySel(null);
      setSummary(null);
      flash((online ? `${t('mp.n.youLeft')} ` : '') + t('status.newGame', { seed }));
      const cap = factionId
        ? mapMeta.settlements[factionById.get(factionId)?.capital ?? '']
        : undefined;
      // (Behind the title the map is on its way round the world.)
      if (cap && !title) viewRef.current?.centerOn(cap.col, cap.row, ppt);
    },
    [worker, flash],
  );

  // Map view lifecycle.
  useEffect(() => {
    let cancelled = false;
    let view: MapView | null = null;
    const host = hostRef.current;
    if (!host) return;
    const cp = mapMeta.settlements['constantinople'] ?? { col: 0, row: 0 };
    const start = lookedAt.current ?? { col: cp.col, row: cp.row, ppt: 10 };
    // Speed pass 5: the title shows and can be used before the map is there. What is asked of the
    // map until then is kept for it (also when the first try to open it has failed).
    const standIn = (waitingMap.current ??= mapStandIn(start));
    viewRef.current = standIn.view;
    delete host.dataset.map;
    const saved = savedYear();
    const viewOpts = {
      map,
      onClick: (c: MapClick) => clickRef.current(c),
      onHover: (tile: MapHover | null) => hoverRef.current(tile),
      start,
      graphics: settings.graphics,
      stopped: () => cancelled,
      ...testDrawing(),
      cameraKey: (e: KeyboardEvent): CameraKey | null => {
        // (Behind the hand-over card a key does nothing. But one let go there is let go.)
        if (handoverRef.current && e.type === 'keydown') return null;
        const a = actionForKey(keyMapRef.current, keyFromEvent(e));
        return a && (CAMERA_ACTIONS as readonly string[]).includes(a) ? (a as CameraKey) : null;
      },
      onLost: (lost: boolean) => {
        if (cancelled) return;
        if (lost) setTrouble({ kind: 'lost', reason: null, trying: false });
        // (It has come back by itself: the map is as it was.)
        else setTrouble((now) => (now?.kind === 'lost' && !now.trying ? null : now));
      },
    };
    let kind: MapTroubleKind = 'failed';
    const make = async (): Promise<MapView> => {
      await painted();
      // The rivers as they run in the year on the map, or behind the title in the year that Continue
      // leads to: when a game's rivers run elsewhere, all of them have to be laid anew.
      applyCourses(
        map.flags,
        riverTracks,
        (gameShownRef.current ? gameRef.current?.year : null) ??
          (await saved) ??
          balanceNumber('calendar.startYear'),
        map.flagBits.riverEast,
        map.flagBits.riverSouth,
      );
      const r3 = await import('@anno/render3d');
      if (!r3.isWebGL2Available()) {
        kind = 'unsupported';
        throw new Error('WebGL 2 is missing');
      }
      const loaded = await loadLandShape();
      const shape = { ...loaded };
      // (35 MB that are unpacked once: not kept for a map that may have to be made again. That one
      // works the cover out in the page, which only takes longer.)
      delete loaded.cover;
      const sites = Object.entries(mapMeta.settlements).map(([id, t]) => ({
        col: t.col,
        row: t.row,
        great: settlementById.get(id)?.greatCity ?? false,
        tier: settlementById.get(id)?.tier ?? 2,
      }));
      return r3.createMapView3D(host, {
        ...viewOpts,
        map: { ...map, ...shape, reliefPerTile: 2, sites },
      });
    };
    setMapReady(false);
    const made = make().catch((err: unknown) => {
      // (Firefox breaks off what a page still loads as soon as it is left: nothing has failed then.)
      if (cancelled || leaving) return null;
      // The game itself is not touched: it goes on once there is a map (MapTrouble).
      console.error('the map could not be opened', err);
      host.replaceChildren();
      setTrouble({ kind, reason: err instanceof Error ? err.message : String(err), trying: false });
      // (A newer version of the game may be what helps: it is looked for and stored.)
      startServiceWorkerSoon();
      return null;
    });
    void made.then((v) => {
      if (!v) return;
      if (cancelled) {
        v.destroy();
        return;
      }
      view = v;
      viewRef.current = v;
      hadMap.current = true;
      waitingMap.current = null;
      standIn.handOn(v);
      setTrouble(null);
      // (The rivers are checked against the year again; a map drawn with them as they are is kept.)
      riverKeyRef.current = '';
      setMapReady(true);
      startServiceWorker();
      // Found by its marker, not its label, which changes with the language.
      v.attachMinimap(document.querySelector<HTMLCanvasElement>('canvas[data-minimap]'));
      (window as unknown as { __anno: unknown }).__anno = {
        view: v,
        screenPositionOf: (id: string) => v.screenPositionOf(id),
        screenPositionOfArmy: (id: string) => v.screenPositionOfArmy(id),
        screenPositionOfAgent: (id: string) => v.screenPositionOfAgent(id),
        screenPositionOfTile: (col: number, row: number) => v.screenPositionOfTile(col, row),
        alerts: () => v.alerts(),
        /** Phase 17c-1: draws the moving rivers as they ran in a year (pictures only; the next turn resets). */
        riverYear: (year: number) => {
          applyCourses(
            map.flags,
            riverTracks,
            year,
            map.flagBits.riverEast,
            map.flagBits.riverSouth,
          );
          riverKeyRef.current = '';
          v.refreshRivers?.(
            riverTracks.flatMap((r) =>
              r.courses.flatMap((c) => bankTiles(c.edges, map.cols, map.flags.length)),
            ),
          );
        },
        /** Phase 13b: opens the battle page of a record (screenshots and checks). */
        showBattle: (rec: BattleRecord, me: string | null, turn = 0) =>
          setReport(battleReport(rec, me, turn)),
        centerOn: (id: string) => {
          const tile = mapMeta.settlements[id];
          if (tile) v.centerOn(tile.col, tile.row);
        },
        /** Multiplayer (checks): the game's fingerprint, the same on every laptop of a game. */
        sharedHash: () => worker.sharedHash(),
        /** Multiplayer (checks): gives an order the way the interface does (through the host online). */
        send: (cmd: Command) => sendRef.current(cmd),
        /** Phase 15a: announces a crisis now, so its card can be seen (checks and screenshots). */
        crisis: async (id: string) => {
          const v = await worker.debugWarnCrisis(id);
          if (v) setGame(v);
        },
        /** Phase 19: the full-screen card of a finished wonder (checks and screenshots). */
        wonder: (id: string) => setMoments([id]),
        /** Phase 14b: plays the cinematic these events would bring (checks and screenshots). */
        cinematic: (events: GameEvent[], yearBefore?: number, yearAfter?: number, ms?: number) => {
          const g = gameRef.current;
          if (!g) return;
          playCineRef.current(
            { ...g, year: yearBefore ?? g.year },
            { ...g, year: yearAfter ?? g.year },
            events,
            { characters: {}, traits: {}, retinue: {} },
            [],
            ms,
          );
        },
      };
    });
    return () => {
      cancelled = true;
      if (view) {
        const { cx, cy, ppt } = view.getCamera();
        lookedAt.current = { col: cx - 0.5, row: cy - 0.5, ppt };
        view.destroy();
      }
      viewRef.current = null;
    };
    // Built again only for other map data, or when the player asks for it (MapTrouble).
  }, [map, mapTry]);

  // Markers follow current owners; only the scenario's settlements take part.
  // Phase 17c-3: what the player knows only grows, so the count of unknown towns marks a change.
  const ownersKey = game
    ? `${scenario.settlements.map((id) => game.owners[id]).join()}|${game.unknown.length}`
    : '';
  const besiegedKey = game
    ? `${game.besieged.join()}|${game.dormant.join()}|${Object.entries(game.moods).join()}`
    : '';
  // Owner request (Phase 7): sieges and captures must be obvious. Owners are compared turn to turn:
  // a city that changed hands flashes in its new owner's colour, and the player is told plainly.
  const prevOwners = useRef<{
    seed: number;
    me: string | null;
    owners: Record<string, string>;
  } | null>(null);
  const prevBesieged = useRef<string[]>([]);
  const [flashes, setFlashes] = useState<Record<string, string>>({});
  // Phase 18e: the player's armies and fleets the weather struck this turn, shown on the 3D map.
  const struckRef = useRef<Record<string, 'storm' | 'sand' | 'cold'>>({});
  const [notices, setNotices] = useState<NoticeView[]>([]);
  useEffect(() => {
    if (!game) return;
    const prev = prevOwners.current;
    const fresh: Record<string, string> = {};
    const news: NoticeView[] = [];
    const me = game.playerFactionId;
    // Phase 17a (M9): every notice of a town says where it is, for "Show on the map".
    const at = (id: string) => {
      const p = mapMeta.settlements[id];
      return p ? { col: p.col, row: p.row } : null;
    };
    // (In hot-seat the next player knows different owners; that is not news.)
    if (prev && prev.seed === game.seed && prev.me === me) {
      const others: NoticeView[] = [];
      for (const id of scenario.settlements) {
        const was = prev.owners[id];
        const now = game.owners[id];
        if (!was || !now || was === now) continue;
        fresh[id] = factionColor(now);
        const name = settlementById.get(id)?.name ?? id;
        if (was === me)
          news.push({
            kind: 'lost',
            text: t('notice.lost', { name, by: nameOfFaction(now) }),
            at: at(id),
          });
        else if (now === me)
          news.push({ kind: 'won', text: t('notice.won', { name }), at: at(id) });
        // Towns changing hands between other realms, as far as the player knows (in sight).
        else if (now !== 'independent')
          others.push({
            kind: 'taken',
            text: t('notice.taken', { name, by: nameOfFaction(now) }),
            at: at(id),
          });
      }
      news.push(...others.slice(0, 3));
      if (others.length > 3)
        news.push({ kind: 'taken', text: t('notice.takenMore', { n: others.length - 3 }) });
      for (const id of game.besieged)
        if (game.owners[id] === me && !prevBesieged.current.includes(id))
          news.push({
            kind: 'siege',
            text: t('notice.besieged', { name: settlementById.get(id)?.name ?? id }),
            at: at(id),
          });
    }
    prevOwners.current = { seed: game.seed, me, owners: { ...game.owners } };
    prevBesieged.current = [...game.besieged];
    if (Object.keys(fresh).length) setFlashes(fresh);
    // (Fallen realms' notices are added by the end of turn; they stay beside these.)
    if (news.length) setNotices((old) => [...old.filter((n) => n.kind === 'fallen'), ...news]);
  }, [ownersKey, besiegedKey, game]);
  // Notices clear themselves after a while (the map rings stay as long as the siege lasts).
  useEffect(() => {
    if (!notices.length) return;
    const id = window.setTimeout(() => setNotices([]), 12000);
    return () => window.clearTimeout(id);
  }, [notices]);
  // ---- Speed pass 4: the open window is asked about before all else after a change, so its new
  // numbers do not wait for the map, the hints and the lists (the game worker answers in order).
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

  // The selected fleet (Phase 6b).
  useEffect(() => {
    let live = true;
    if (!game || !fleetSel) {
      setFleet(null);
      return;
    }
    void worker.fleetDetail(fleetSel).then((f) => {
      if (!live) return;
      setFleet(f);
      if (!f) setFleetSel(null);
    });
    return () => {
      live = false;
    };
  }, [game, fleetSel, worker]);

  // Details of the selected agent, refreshed after every change.
  useEffect(() => {
    let live = true;
    viewRef.current?.setSelectedAgent(agentSel);
    if (!agentSel || !game) {
      setAgent(null);
      return;
    }
    void worker.agentDetail(agentSel).then((d) => {
      if (!live) return;
      setAgent(d);
      if (!d) setAgentSel(null);
    });
    return () => {
      live = false;
    };
  }, [agentSel, game, worker, mapReady]);

  // Details of the selected army, refreshed after every change; deselect when it is gone.
  useEffect(() => {
    let live = true;
    viewRef.current?.setSelectedArmy(armySel);
    viewRef.current?.setPathPreview(null);
    if (!armySel || !game) {
      setArmy(null);
      return;
    }
    void worker.armyDetail(armySel).then((d) => {
      if (!live) return;
      setArmy(d);
      if (!d) setArmySel(null);
    });
    return () => {
      live = false;
    };
  }, [armySel, game, worker, mapReady]);

  /**
   * What the map was last told about towns, roads and trade (speed pass 4): it is told again only
   * when something is new, for most orders change none of it.
   */
  const told = useRef<{
    view: MapView | null;
    towns: string;
    roads: Awaited<ReturnType<WorkerApi['roads']>> | null;
    trade: Awaited<ReturnType<WorkerApi['tradeRoutes']>> | null;
    shown: boolean;
  }>({ view: null, towns: '', roads: null, trade: null, shown: false });
  const toldNow = () => {
    const view = viewRef.current;
    if (told.current.view !== view)
      told.current = { view, towns: '', roads: null, trade: null, shown: false };
    return told.current;
  };
  // Phase 10b: towns show how they stand now (refreshed after every change).
  const looksKey = game ? `${game.revision}` : '';
  useEffect(() => {
    if (!game || !mapReady) return;
    let live = true;
    const besieged = new Set(game.besieged);
    // Phase 17c-3: towns never heard of are hidden like unsettled ones.
    const dormant = new Set([...game.dormant, ...game.unknown]);
    const capitals = new Set(game.capitals);
    void worker.townLooks().then((now) => {
      if (!live) return;
      // Everything the signs below are made from.
      const key = JSON.stringify([
        game.playerFactionId,
        game.owners,
        game.unknown,
        game.dormant,
        game.capitals,
        game.besieged,
        game.besiegers,
        game.siegeWorks,
        game.moods,
        game.year, // (the realms' emblems change with the centuries)
        flashes,
        settings.wonderMarks,
        settings.colourBlind,
        now,
      ]);
      const last = toldNow();
      if (last.towns === key) return;
      last.towns = key;
      viewRef.current?.setMarkers(
        scenario.settlements.flatMap((id) => {
          const s = settlementById.get(id);
          const tile = mapMeta.settlements[id];
          if (!s || !tile || dormant.has(id)) return [];
          const owner = game.owners[id] ?? s.owner1000;
          return [
            {
              id,
              col: tile.col,
              row: tile.row,
              label: s.name,
              color: factionColor(owner),
              major: capitals.has(id) || s.greatCity,
              rank: s.tier,
              ...(owner && owner === game.playerFactionId ? { mine: true } : {}),
              besieged: besieged.has(id),
              ...(game.besiegers[id]
                ? {
                    siegeColor: factionColor(game.besiegers[id]),
                    siegeWorks: game.siegeWorks[id] ?? 0,
                    ...besiegerGroup(game.besiegers[id]),
                  }
                : {}),
              ...(game.moods[id] ? { mood: game.moods[id] } : {}),
              ...(flashes[id] ? { flash: flashes[id] } : {}),
              look: withCapital(liveLook(id, now[id]), capitals.has(id)),
              ...(capitals.has(id) ? { emblem: emblemUrl(owner) } : {}),
              ...(settings.wonderMarks ? wonderMark(id, now[id]?.monument?.stage === 3) : {}),
            },
          ];
        }),
      );
    });
    return () => {
      live = false;
    };
  }, [
    game?.playerFactionId,
    ownersKey,
    besiegedKey,
    flashes,
    mapReady,
    looksKey,
    settings.wonderMarks,
    settings.colourBlind,
  ]);

  // Roads, the travellers on every trade route the player can see, and (with the trade
  // view on, R) the routes themselves.
  useEffect(() => {
    if (!mapReady || !game) return;
    const view = viewRef.current;
    let live = true;
    void Promise.all([worker.roads(), worker.tradeRoutes()]).then(([roadList, routes]) => {
      if (!live) return;
      const last = toldNow();
      if (!last.roads || !sameRows(last.roads, roadList)) {
        last.roads = roadList;
        view?.setRoads?.(
          roadList.flatMap((r) => {
            const a = mapMeta.settlements[r.a];
            const b = mapMeta.settlements[r.b];
            return a && b ? [{ a: r.a, b: r.b, from: a, to: b, level: r.level }] : [];
          }),
        );
      }
      if (last.trade && last.shown === showTrade && sameRows(last.trade, routes)) return;
      last.trade = routes;
      last.shown = showTrade;
      const shown = routes.flatMap((r) => {
        const a = mapMeta.settlements[r.a];
        const b = mapMeta.settlements[r.b];
        return a && b
          ? [
              {
                from: a,
                to: b,
                fromId: r.a,
                toId: r.b,
                kind: r.kind,
                value: r.value,
                crossRealm: r.crossRealm,
                mine: r.mine,
              },
            ]
          : [];
      });
      view?.setTradeTraffic?.(shown);
      view?.setTradeRoutes?.(showTrade ? shown : null);
    });
    return () => {
      live = false;
    };
  }, [showTrade, looksKey, mapReady, game?.turn, worker]);

  const viewer = game?.playerFactionId ?? null;
  const tiesFrom = mapMode === 'relations' ? tiesOf : null;
  // (Never those another player at this computer has just been shown.)
  const shownTies = ties && ties.me === viewer && ties.from === (tiesFrom ?? viewer) ? ties : null;
  /** Which realm holds each region; every independent town stands for itself. */
  const realmAt = useRef<readonly (string | null)[]>([]);

  // Political tint by region owner; realm borders in the owners' colours always.
  useEffect(() => {
    if (!game || !mapReady) return;
    const colors: (string | null)[] = new Array(regions.regions.length + 1).fill(null);
    // Phase 12b: in colour-blind mode realms also carry a pattern on the political map.
    const patterns: (number | null)[] = new Array(regions.regions.length + 1).fill(null);
    const unknown = new Set(game.unknown);
    const dormant = new Set(game.dormant);
    const realms: (string | null)[] = new Array(regions.regions.length + 1).fill(null);
    for (const id of scenario.settlements) {
      const idx = regionIndexOf.get(id);
      if (!idx || unknown.has(id)) continue;
      const owner = game.owners[id] ?? 'independent';
      colors[idx] = factionColor(owner);
      patterns[idx] = factionPattern(owner);
      if (!dormant.has(id)) realms[idx] = owner === 'independent' ? `town:${id}` : owner;
    }
    viewRef.current?.setRealms?.(realms);
    realmAt.current = realms;
    viewRef.current?.setRealmColors?.(colors);
    if (mapMode !== 'political') {
      const paint = (idx: number, color: string | null, pattern: number | null) => {
        colors[idx] = color;
        patterns[idx] = pattern;
      };
      const faithOf = new Map(faiths.map((x) => [x.town, x.faith]));
      for (const id of scenario.settlements) {
        const idx = regionIndexOf.get(id);
        if (!idx || unknown.has(id)) continue;
        paint(idx, null, null);
        if (mapMode === 'faith') {
          const faith = faithOf.get(id);
          if (faith)
            paint(idx, faithColor(faith), settings.colourBlind ? faithPattern(faith) : null);
        } else if (mapMode === 'relations') {
          const tie = shownTies?.ties[game.owners[id] ?? '']?.tie;
          if (tie) paint(idx, tieColor(tie), tiePattern(tie));
        } else if (mapMode === 'culture' && !dormant.has(id)) {
          const culture = settlementById.get(id)?.culture;
          if (culture) paint(idx, cultureColor(culture), culturePattern(culture));
        }
      }
    }
    const tinted = mapMode !== 'land';
    viewRef.current?.setPolitical(
      tinted ? colors : null,
      tinted ? patterns : null,
      mapMode !== 'political',
    );
  }, [ownersKey, mapMode, faiths, shownTies, mapReady, settings.colourBlind]);
  useEffect(() => {
    if (mapMode !== 'faith' || !game) return;
    void worker.faithMap().then((next) => setFaiths((old) => ifNew(old, next)));
  }, [mapMode, game, worker]);
  // The ties are asked for again after every order and turn, while they show: on the map of
  // relations, and beside the pointer on the map of realms.
  const wantTies = mapMode === 'relations' || mapMode === 'political';
  const tiesAsked = useRef(0);
  useEffect(() => {
    const asked = ++tiesAsked.current;
    if (!wantTies || !game) return;
    void worker.realmTies(tiesFrom).then((next) => {
      if (asked === tiesAsked.current) setTies((old) => ifNew(old, next));
    });
  }, [wantTies, tiesFrom, game, worker]);
  // (A player's own relations again at the next visit, for the next player and in another game.)
  useEffect(() => setTiesOf(null), [mapMode, viewer, game?.seed]);
  const mapKey = useMemo((): MapKeyRow[] => {
    if (!game) return [];
    const unknown = new Set(game.unknown);
    if (mapMode === 'relations') {
      const count = new Map<Tie, number>();
      for (const x of Object.values(shownTies?.ties ?? {}))
        count.set(x.tie, (count.get(x.tie) ?? 0) + 1);
      return TIES.filter((tie) => count.has(tie)).map((tie) => ({
        id: tie,
        name: t(`map.tie.${tie}`),
        color: tieColor(tie),
        pattern: tiePattern(tie),
        ...(tie === 'own' ? {} : { count: count.get(tie)! }),
      }));
    }
    const count = new Map<string, number>();
    const add = (id: string) => count.set(id, (count.get(id) ?? 0) + 1);
    if (mapMode === 'faith') for (const x of faiths) if (!unknown.has(x.town)) add(x.faith);
    if (mapMode === 'culture') {
      const dormant = new Set(game.dormant);
      for (const id of scenario.settlements) {
        const culture = settlementById.get(id)?.culture;
        if (culture && !unknown.has(id) && !dormant.has(id)) add(culture);
      }
    }
    const rows = [...count].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
    if (mapMode === 'faith')
      return rows.map(([id, towns]) => ({
        id,
        count: towns,
        name: religionById.get(id)?.name ?? id,
        color: faithColor(id),
        pattern: settings.colourBlind ? faithPattern(id) : null,
      }));
    // The cultures of a group stand together, the group with most towns first.
    const groupOf = (id: string) => cultureById.get(id)?.group ?? id;
    const groups = new Map<string, number>();
    for (const [id, n] of rows) groups.set(groupOf(id), (groups.get(groupOf(id)) ?? 0) + n);
    const order = [...groups].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(([g]) => g);
    return order.flatMap((g) =>
      rows
        .filter(([id]) => groupOf(id) === g)
        .map(([id, towns]) => ({
          id,
          count: towns,
          group: cultureById.get(g)?.name ?? g,
          name: cultureById.get(id)?.name ?? id,
          color: cultureColor(id),
          pattern: culturePattern(id),
        })),
    );
  }, [mapMode, faiths, shownTies, game, settings.colourBlind]);

  // (A map opened once more must be told what is chosen too: hence `mapReady`, as for armies and
  // agents above.)
  useEffect(() => {
    viewRef.current?.setSelected(selected);
  }, [selected, mapReady]);

  // Snow follows the season: the hemisphere in winter shows this turn's severity.
  useEffect(() => {
    if (!game) return;
    viewRef.current?.setSnow(game.snow);
    // Phase 14a: the season's colours and weather on the 3D map (display only).
    viewRef.current?.setSeason?.(game.season);
    // Phase 17a (M5): the causeway to Sri Lanka, until the sea breaks it.
    viewRef.current?.setCauseways?.(game.causeways);
    viewRef.current?.setYear?.(game.year); // (Phase 18c: famous buildings of the time)
    // Phase 17c-1 (J1): rivers that change course run where they ran in this year. (Speed pass 5:
    // behind the title they stay as the map was made with them.)
    const key = riverTracks.map((r) => courseIn(r, game.year).id).join('|');
    if (gameShown && key !== riverKeyRef.current) {
      riverKeyRef.current = key;
      applyCourses(
        map.flags,
        riverTracks,
        game.year,
        map.flagBits.riverEast,
        map.flagBits.riverSouth,
      );
      const tiles = riverTracks.flatMap((r) =>
        r.courses.flatMap((c) => bankTiles(c.edges, map.cols, map.flags.length)),
      );
      viewRef.current?.refreshRivers?.(tiles);
    }
  }, [game, gameShown, mapReady, map, riverTracks]);

  // First game on page load (the New game dialog opens over it to choose a faction), or the
  // save that brought us here from the other scenario. (Speed pass 5: a layout effect. It has to be
  // asked for before anything on the page can be clicked, or a game asked for by the very first
  // click, the tutorial's, would be replaced by it.)
  useLayoutEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('tutorial') !== null) {
      void behindPicture(async () => {
        await startGame(TUTORIAL_SEED, 2, TUTORIAL_FACTION);
        // (Not before: the map is set up after this effect, and reads the address too.)
        history.replaceState(null, '', `?scenario=${scenario.id}`);
        setDialog(null);
        setTutorial(TUTORIAL_START);
      });
      return;
    }
    const resume = params.get('resume');
    if (resume !== null) {
      void behindPicture(async () => {
        const stored = await getSave(RESUME_SLOT);
        await deleteSave(RESUME_SLOT);
        history.replaceState(null, '', `?scenario=${scenario.id}`);
        if (stored) await loadBytesRef.current(stored.bytes, resume, 'status.loadFailed');
        else await startGame(randomSeed(), 2, scenario.defaultFaction);
      });
      return;
    }
    void startGame(randomSeed(), 2, scenario.defaultFaction, 'normal', 'long', [], false, 0, true);
  }, [startGame]);

  // Fleets the selected army could board (Phase 6b).
  useEffect(() => {
    if (!game || !armySel) {
      setEmbarkFleets(NO_FLEETS);
      return;
    }
    void worker.embarkOptions(armySel).then((list) => setEmbarkFleets((old) => ifNew(old, list)));
  }, [game, armySel, worker]);

  // Realm events waiting for a choice (Phase 6b), refreshed after every change.
  useEffect(() => {
    if (!game) return;
    void worker.stories().then((list) => setStories((old) => ifNew(old, list)));
  }, [game, worker]);
  // Phase 18b: how many cards about religious life the player wants (Settings).
  const wanted = (x: StoryView & { weight?: string }) =>
    !x.weight ||
    x.weight === 'mine' ||
    settings.faithCards === 'all' ||
    (settings.faithCards === 'important' && x.weight === 'important');
  const story = stories.find((x) => !storyLater.includes(x.key) && wanted(x)) ?? null;

  // Phase 15b: the advisor's hints, refreshed after every change; dismissed ones stay hidden
  // while their situation lasts (a hint's id names its situation).
  const [advice, setAdvice] = useState<AdvisorView | null>(null);
  const [dismissed, setDismissed] = useState<readonly string[]>([]);

  const autosave = useCallback(
    async (packed?: ReturnType<typeof worker.save>) => {
      // Phase 16a: labelled from the state actually saved.
      // Phase 16b: the save is asked for as soon as the turn's result arrives (`packed`). The game
      // worker answers in order, so it holds exactly that turn even if End turn is pressed again
      // before the write; before, two quick turns could save the later turn twice and skip one.
      const { bytes, hash, turn, year, season } = await (packed ?? worker.save(__GAME_VERSION__));
      // Phase 16a: five rolling autosaves, each read back after writing.
      let stored = false;
      try {
        stored = await putAutosave({
          turn,
          year,
          season,
          hash,
          savedAt: new Date().toISOString(),
          bytes,
        });
      } finally {
        // (Also when the browser refuses, on a full disk for example. Before, nobody was told.)
        if (!stored) flash(t('status.autosaveFailed'));
      }
      // An open list of saves shows where they lay before.
      if (loadOpen.current) setSlots(await listSaves());
    },
    [worker, flash],
  );

  /**
   * Phase 14b: the camera flies to the turn's great moment, with a caption; it ends by itself or on
   * a skip. Then come the player's wonders that want an order or are finished (owner, 29 December
   * 2026), one after the other. This ends the moment that is shown and goes on to the next, if any.
   */
  const endCinematic = useCallback(() => {
    const g = gameRef.current;
    const me = g?.playerFactionId;
    const coin = (me && g.factions[me]?.treasury) || 0;
    // A visit made only for an order that can no longer be paid for is left out.
    let stop = cineQueue.current.shift();
    while (stop?.wonder && !worthVisit(stop.wonder, coin)) stop = cineQueue.current.shift();
    if (!stop) {
      viewRef.current?.stopFlight?.();
      setCine(null);
      return;
    }
    const n = ++cineShown.current;
    const total = n + cineQueue.current.length;
    if (stop.wonder && g && me) noteShown(wondersTold.current, g.turn, me, stop.wonder);
    cineDeaf.current = performance.now() + CINE_DEAF_MS;
    const tile = stop.place ? mapMeta.settlements[stop.place] : undefined;
    if (tile)
      viewRef.current?.flyTo?.(
        [
          {
            col: tile.col,
            row: tile.row + (stop.wonder ? WONDER_ROW : 0),
            ppt: stop.ppt,
            yaw: 0.3,
          },
        ],
        { sec: 3.2, locked: true },
      );
    setCine({
      ...stop,
      ...(total > 1 ? { count: t('cinematic.count', { n, total }) } : {}),
      more: n < total,
    });
  }, []);
  /** The same, by a click. */
  const skipCinematic = useCallback(() => {
    if (performance.now() >= cineDeaf.current) endCinematic();
  }, [endCinematic]);
  const playStops = useCallback(
    (stops: readonly CineStop[]) => {
      cineQueue.current = [...stops];
      cineShown.current = 0;
      endCinematic();
    },
    [endCinematic],
  );
  const wonderStops = useCallback(
    (v: WorkerGameView, news: readonly WonderNews[] | undefined): CineStop[] => {
      const me = v.playerFactionId;
      // (In a shared game the player before may have taken one of the towns since.)
      const mine = news?.filter((n) => v.owners[n.town] === me);
      if (!me || !mine?.length) return [];
      return pickWonders(mine, wondersTold.current, v.turn, me).map((n) => ({
        kicker: '',
        title: n.name,
        text: '',
        color: factionColor(me),
        place: n.town,
        ppt: WONDER_PPT,
        ms: CINE_MS,
        wonder: n,
      }));
    },
    [],
  );
  const playCinematic = useCallback(
    (
      before: WorkerGameView,
      after: WorkerGameView,
      events: readonly GameEvent[],
      labels: EventLabels,
      wonders: readonly WonderNews[] = [],
      ms = CINE_MS,
    ) => {
      const me = after.playerFactionId;
      const capitalOf = (f: string) => after.capitals.find((c) => after.owners[c] === f) ?? null;
      const pick = pickCinematic(events, {
        me,
        capitalsBefore: new Set(before.capitals),
        myCapital: me ? capitalOf(me) : null,
        capitalOf,
        yearBefore: before.year,
        yearAfter: after.year,
        skyEvents: cinematics.skyEvents,
        worldPlaces: CINE_PLACES,
        greatCityTier: GREAT_CITY_TIER,
      });
      setVisits(wonderStops(after, wonders));
      if (!pick) return;
      const place = pick.place ? (settlementById.get(pick.place)?.name ?? pick.place) : '';
      const realm = pick.realm ? factionName(pick.realm) : '';
      const mine = me ? factionName(me) : '';
      let caption: { kicker: string; title: string; text: string } | null = null;
      switch (pick.kind) {
        case 'capitalLost':
          caption = {
            kicker: mine,
            title: t('cinematic.capitalLost', { place }),
            text: t('cinematic.capitalLostText', { realm }),
          };
          break;
        case 'capitalTaken':
          caption = {
            kicker: mine,
            title: t('cinematic.capitalTaken', { place }),
            text: t('cinematic.capitalTakenText', { realm }),
          };
          break;
        case 'coronation':
          caption = {
            kicker: mine,
            title: t('cinematic.coronation', {
              name: labels.characters[pick.character ?? ''] ?? '',
            }),
            text: t('cinematic.coronationText', { realm: mine }),
          };
          break;
        case 'greatCity':
          caption = {
            kicker: mine,
            title: t('cinematic.greatCity', { place }),
            text: t('cinematic.greatCityText'),
          };
          break;
        case 'world': {
          const ev = worldEvents.find((w) => w.id === pick.event);
          caption = {
            kicker: t('cinematic.world'),
            title: ev?.title ?? pick.event ?? '',
            text: ev?.text ?? '',
          };
          break;
        }
        case 'sky': {
          const ev = cinematics.skyEvents.find((x) => x.id === pick.event);
          caption = { kicker: t('cinematic.sky'), title: ev?.title ?? '', text: ev?.text ?? '' };
          break;
        }
      }
      const color =
        pick.kind === 'world' || pick.kind === 'sky' ? '#c9a45c' : me ? factionColor(me) : '#999';
      playStops([
        {
          ...caption,
          color,
          ...(pick.sky ? { sky: pick.sky } : {}),
          place: pick.place,
          ppt: pick.kind === 'sky' ? 14 : 30,
          ms,
        },
      ]);
    },
    [playStops, wonderStops],
  );

  const playCineRef = useRef(playCinematic);
  playCineRef.current = playCinematic;
  /** What follows a resolved turn (or a hot-seat hand-over): summaries, notices, the autosave. */
  // Owner request (22 December 2026): an offer from another realm opens a card, once.
  const [offerAlerts, setOfferAlerts] = useState<OfferView[]>([]);
  const seenOffers = useRef(new Set<string>());
  const checkOffers = useCallback(async () => {
    const list = await worker.offers();
    setOffers(list);
    // By sender and expiry too: offer ids start again in a new game.
    const key = (o: OfferView) => `${o.id}|${o.from}|${o.expiresYear}`;
    const fresh = list.filter((o) => !seenOffers.current.has(key(o)));
    for (const o of fresh) seenOffers.current.add(key(o));
    const open = new Set(list.map((o) => o.id));
    setOfferAlerts((a) => [...a.filter((o) => open.has(o.id)), ...fresh]);
  }, [worker]);

  const finishTurn = useCallback(
    async (r: Awaited<ReturnType<WorkerApi['endTurn']>>) => {
      dropStops();
      const before = gameRef.current;
      // Phase 17a (M8): who took each realm's last town, and whom the player had met before the turn.
      const metBefore = gameRef.current?.contacts ?? [];
      const unknownBefore = new Set(gameRef.current?.unknown ?? []);
      noteLosses(lastLosses.current, r.events);
      // Phase 16b: achievements met this turn; new ones are kept in this browser and announced.
      // Online, each laptop keeps only its own player's achievements and Hall entries.
      const mineOnly = netRef.current ? r.view.playerFactionId : null;
      const earnedNow = mineOnly ? { [mineOnly]: r.achievements[mineOnly] ?? [] } : r.achievements;
      if (Object.values(earnedNow).some((x) => x.length)) {
        const got = recordEarned(earnedNow, {
          year: r.view.year,
          turn: r.view.turn,
          difficulty: r.difficulty,
          now: new Date().toISOString(),
        });
        if (got.earned.length) {
          saveEarned(got.store);
          earnedThisGame.current.push(
            ...got.earned.map((e) => achievementById.get(e.id)?.title ?? e.id),
          );
          const several = r.view.hotseat.players.filter((p) => p.factionId).length > 1;
          setAchNotice((old) => [
            ...old,
            ...got.earned.map((e) => ({
              id: e.id,
              title: achievementById.get(e.id)?.title ?? e.id,
              who: several ? (factionById.get(e.realm)?.name ?? e.realm) : null,
            })),
          ]);
        }
      }
      // Phase 16b: a campaign that has just ended enters the Hall of Chronicles, for every player.
      if (outcomeArrived(gameRef.current?.outcome, r.view.outcome))
        for (const p of r.view.hotseat.players)
          if (p.factionId && (!mineOnly || p.factionId === mineOnly))
            void placeInHall(p.factionId, r.view.outcome).then(
              (ok) =>
                ok &&
                flash(t('status.hallAdded', { realm: factionById.get(p.factionId!)?.name ?? '' })),
            );
      // Hot-seat (Phase 8): a resolved turn's events are kept, so each player later sees their own summary.
      const resolved = r.events.length > 0 || !r.handover;
      if (resolved) {
        lastTurn.current = {
          events: r.events,
          labels: r.labels,
          wonders: r.wonders,
          turn: r.view.turn,
        };
        // Phase 12b: every human realm's lines of this turn go into the ledger kept in the save.
        const entries = [];
        for (const p of r.view.hotseat.players) {
          if (!p.factionId) continue;
          const lines = [
            ...summaryLines(r.events, p.factionId, []),
            ...courtLines(r.events, p.factionId, r.labels),
            ...diplomacyLines(r.events, p.factionId, nameOf, r.labels.faiths?.[p.factionId]),
          ];
          for (const l of lines)
            entries.push({
              turn: r.view.turn,
              faction: p.factionId,
              kind: l.kind,
              text: l.text,
              mine: l.mine,
              ...(l.realms ? { realms: l.realms } : {}),
              ...(l.global ? { global: true } : {}),
            });
        }
        // (Not waited for: the game worker takes calls in order, so the save below has the lines.)
        void worker.addLedger(entries);
      }
      const buildSummary = (v: typeof r.view) => {
        const last = lastTurn.current;
        if (!last) return null;
        const reports: BattleReportView[] = [];
        // Review B9 (14 December 2026): with historical starting maps, no news from places and
        // realms the player has not heard of.
        const unknown = new Set(v.unknown);
        const known = (realm: string) =>
          v.contacts.includes(realm) || !unknown.has(factionById.get(realm)?.capital ?? '');
        const heard = (l: SummaryLineView) =>
          l.mine ||
          l.global ||
          (l.at ? !unknown.has(l.at) : !l.realms?.length || l.realms.some(known));
        return {
          title: t('summary.title', { date: dateText(v) }),
          lines: [
            ...summaryLines(last.events, v.playerFactionId, reports, last.turn),
            ...readyLines(last.wonders[v.playerFactionId ?? ''] ?? []),
            ...courtLines(last.events, v.playerFactionId, last.labels),
            ...diplomacyLines(
              last.events,
              v.playerFactionId,
              nameOf,
              last.labels.faiths?.[v.playerFactionId ?? ''],
            ),
          ].filter(heard),
          reports,
        };
      };
      // Hot-seat: clear every panel so nothing of the previous player's view remains.
      if (r.handover) {
        viewRef.current?.forgetWalks?.();
        setShowIdle(false);
        setSelected(null);
        setArmySel(null);
        setFleetSel(null);
        setAgentSel(null);
        setDialog(null);
        setBattle(null);
        setReport(null);
        setWarAlerts([]);
      }
      setGame(r.view);
      if (resolved) {
        setBanner({ id: r.view.turn, ...turnBanner(r.view) });
        audio.play('newTurn');
      }
      if (r.handover) {
        const next = r.view.hotseat.players[r.view.hotseat.active];
        setSummary(null);
        setHandover({
          name: next?.name ?? '',
          color: next?.color ?? '#999',
          playerNo: r.view.hotseat.active + 1,
          summary: buildSummary(r.view),
        });
      } else {
        setSummary(buildSummary(r.view));
        struckRef.current = resolved ? struckBy(r.events, r.view.playerFactionId) : {};
        const hits = resolved ? attacksOn(r.events, r.view.playerFactionId, r.view.turn) : [];
        setAttacks(hits);
        setMoments(
          resolved
            ? r.events.flatMap((e) =>
                e.type === 'MonumentStage' && e.stage === 3 && e.owner === r.view.playerFactionId
                  ? [e.monument]
                  : [],
              )
            : [],
        );
        // Review B4: the turn replays the player's own orders, so a war they declared during the turn
        // (already shown on its card then) is not announced a second time.
        const wars = resolved
          ? warsOn(
              r.events.filter(
                (e) => !(e.type === 'WarDeclared' && e.by === r.view.playerFactionId),
              ),
              r.view.playerFactionId,
            )
          : [];
        setWarAlerts(wars);
        // Phase 17a (M8): realms the player had met get a large card; others a small notice.
        const fell = resolved
          ? fallenRealms(
              r.events,
              r.view.playerFactionId,
              lastLosses.current,
              metBefore,
              unknownBefore,
            )
          : [];
        setFallen(fell.filter((f) => f.met));
        const quiet = fell.filter((f) => !f.met);
        // Phase 17b (N13): the player's armies walked out of realms they may not enter.
        const evicted = resolved ? evictedNotices(r.events, r.view.playerFactionId) : [];
        if (quiet.length || evicted.length)
          setNotices((n) => [
            ...n,
            ...quiet.slice(0, 3).map((f) => ({ kind: 'fallen' as const, text: f.text, at: f.at })),
            ...evicted,
          ]);
        if (fell.some((f) => f.met)) audio.play('capture');
        if (hits.length || wars.length) {
          audio.play('war');
          // Towns that were attacked flash red on the map.
          const red: Record<string, string> = {};
          for (const a of hits) if (a.settlement) red[a.settlement] = ATTACK_RED;
          if (Object.keys(red).length) setFlashes((f) => ({ ...f, ...red }));
        }
      }
      // Phase 14b: one great moment of the turn, if any, gets a short flight (3D, Settings switch).
      if (resolved && !r.handover && settings.cinematics && before)
        playCinematic(before, r.view, r.events, r.labels, r.wonders[r.view.playerFactionId ?? '']);
      // The autosave follows once the screen has asked for its new picture (speed pass): it used
      // to go first and hold the map, the panels and the End turn button back while it packed.
      // Speed pass 4: it holds this turn as it is now, and is packed between the page's questions.
      const packed = worker.save(__GAME_VERSION__, true);
      window.setTimeout(() => void autosave(packed), AUTOSAVE_DELAY_MS);
      void checkOffers();
    },
    [worker, autosave, settings.cinematics, playCinematic, flash, checkOffers, dropStops],
  );

  const endTurn = useCallback(async () => {
    if (busy || !game) return;
    // Online: this player is done; the host resolves the turn when everyone is (or time is up).
    const net = netRef.current;
    if (net) {
      audio.play('endTurn');
      net.session.endTurn();
      return;
    }
    setBusy(true);
    audio.play('endTurn');
    try {
      await finishTurn(await worker.endTurn());
    } catch (err) {
      // Review Q19: say so plainly; the error report still opens from the rethrow.
      flash(t('status.turnFailed'));
      throw err;
    } finally {
      setBusy(false);
    }
  }, [busy, game, worker, finishTurn, flash]);

  // Phase 12b: a wax seal presses where a confirming order was given (build, recruit, treaty, war).
  const lastPointer = useRef({ x: 0, y: 0 });
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      lastPointer.current = { x: e.clientX, y: e.clientY };
    };
    window.addEventListener('pointerdown', onDown, true);
    return () => window.removeEventListener('pointerdown', onDown, true);
  }, []);
  const [stamp, setStamp] = useState<{ n: number; x: number; y: number; realm: string } | null>(
    null,
  );
  const clearStamp = useCallback(() => setStamp(null), []);

  const send = useCallback(
    async (cmd: Command): Promise<GameEvent[] | null> => {
      // Online, the order goes through the host, which puts it in everyone's sequence.
      const net = netRef.current;
      const run = netRun.current;
      const r = net ? await net.session.submit(cmd) : await worker.command(cmd);
      // (That online game has been left meanwhile: the answer says nothing about this one.)
      if (net && run !== netRun.current) return null;
      if (r.ok) {
        noteLosses(lastLosses.current, r.events);
        gameRef.current = r.view;
        setGame(r.view);
        // Its visit, if that is still to come, would only offer the same step again.
        if (cmd.type === 'WorkOnMonument') {
          const other = (x: CineStop) => x.wonder?.town !== cmd.settlementId;
          cineQueue.current = cineQueue.current.filter(other);
          setVisits((v) => (v.every(other) ? v : v.filter(other)));
        }
        const sound = commandSound(cmd);
        audio.play(sound);
        const realm = r.view.playerFactionId;
        if (
          realm &&
          (sound === 'build' || sound === 'recruit' || sound === 'treaty' || sound === 'war')
        )
          setStamp((s) => ({ n: (s?.n ?? 0) + 1, ...lastPointer.current, realm }));
        // (Troops that leave a garrison were highlighted, perhaps turns ago, and march, like an army
        // that is told to.)
        const leave = cmd.type === 'FormArmy' && cmd.path;
        if (leave) tutorialHit({ kind: 'pick' });
        tutorialHit({ kind: 'command', type: leave ? 'MoveArmy' : cmd.type });
        return r.events;
      }
      flash(r.reason);
      audio.play('error');
      return null;
    },
    [worker, flash, tutorialHit],
  );

  const sendRef = useRef(send);
  sendRef.current = send;

  // ---- Armies (Phase 3) ----
  const me = game?.playerFactionId ?? null;

  useEffect(() => {
    turnRef.current = game?.turn ?? 0;
  }, [game]);
  useEffect(() => {
    if (selected) tutorialHit({ kind: 'select' });
  }, [selected, tutorialHit]);
  useEffect(() => {
    if (dialog) tutorialHit({ kind: 'dialog', id: dialog });
  }, [dialog, tutorialHit]);

  // Settings (Phase 8): applied at once; the worker redraws markers in the chosen palette.
  useEffect(() => {
    document.documentElement.style.setProperty('--ui-scale', String(settings.uiPct / 100));
    document.documentElement.dataset.theme = settings.theme;
    document.documentElement.dataset.font = settings.readableFont ? 'readable' : 'period';
    viewRef.current?.setScrollSpeed(settings.scrollPct);
    viewRef.current?.setGraphics?.(settings.graphics);
  }, [
    settings.uiPct,
    settings.scrollPct,
    settings.graphics,
    settings.theme,
    settings.readableFont,
    mapReady,
  ]);
  // Owner request (31 December 2026): the names written across the map: every realm the player has
  // heard of on its land, and seas, rivers, ranges and regions (display only).
  // (After the page has taken its typefaces, which the names are written in.)
  const courses = game ? riverTracks.map((r) => courseIn(r, game.year).id).join('|') : '';
  useEffect(() => {
    if (!game || !mapReady) return;
    const unknown = new Set(game.unknown);
    const realmOf: (string | null)[] = new Array(regions.regions.length + 1).fill(null);
    for (const id of scenario.settlements) {
      const idx = regionIndexOf.get(id);
      const owner = game.owners[id];
      if (idx && owner && factionById.has(owner) && !unknown.has(id)) realmOf[idx] = owner;
    }
    viewRef.current?.setNames?.({ realmOf, names: REALM_NAMES }, placeLabels(game.year));
    // (`me`: two players at one computer may know equally many towns, but not the same ones.)
  }, [ownersKey, me, courses, mapReady, settings.readableFont]);
  useEffect(() => {
    viewRef.current?.setNamesShown?.(settings.mapNames);
  }, [settings.mapNames, mapReady]);
  const hasGame = game !== null;
  useEffect(() => {
    void worker.setColourBlind(settings.colourBlind).then(async () => {
      if (hasGame) setGame(await worker.view());
    });
  }, [settings.colourBlind, worker, hasGame]);

  // Army banners follow every change.
  useEffect(() => {
    if (!game || !mapReady) return;
    let live = true;
    void worker.armies().then((list) => {
      if (live) {
        armiesRef.current = list;
        // Phase 14b: banners carry the realm's emblem.
        viewRef.current?.setArmies(
          list.map((a) => ({
            ...a,
            emblem: emblemUrl(a.owner),
            ...(struckRef.current[a.id] ? { struck: struckRef.current[a.id] } : {}),
          })),
        );
      }
    });
    void worker.agents().then((list) => {
      if (!live) return;
      viewRef.current?.setAgents(list);
      // Speed pass 5: walks are added up until the map has drawn them.
      void worker.mapShown();
    });
    void worker.fog().then((vis) => {
      // Phase 11: the title screen and the realm choice show the whole world.
      const whole = screenRef.current === 'title' || screenRef.current === 'choose';
      if (live) fogRef.current = whole ? null : vis;
      if (live)
        viewRef.current?.setFog(
          screenRef.current === 'title' || screenRef.current === 'choose' ? null : vis,
        );
    });
    return () => {
      live = false;
    };
  }, [game, mapReady, worker, screen]);

  const openBattle = useCallback(
    async (order: BattleOrder, title: string) => {
      const preview = await worker.battlePreview(order);
      if (!preview) return;
      const kind =
        order.kind === 'army' || order.kind === 'fleet'
          ? 'army'
          : order.kind === 'sally'
            ? 'sally'
            : 'settlement';
      setBattle({ order, target: { kind, title }, preview });
    },
    [worker],
  );

  const orderFor = useCallback(
    (
      armyId: string,
      target: { kind: 'army' | 'settlement'; id: string; ownerName: string },
    ): { order: BattleOrder; title: string } =>
      target.kind === 'army'
        ? {
            order: { kind: 'army', armyId, targetArmyId: target.id },
            title: t('battle.titleArmy', { owner: target.ownerName }),
          }
        : {
            order: { kind: 'settlement', armyId, settlementId: target.id, assault: true },
            title: t('battle.titleSettlement', { name: nameOf(target.id) }),
          },
    [],
  );

  /** What is said or offered once an army has set out on the way that was planned for it. */
  const afterMarch = useCallback(
    async (
      armyId: string,
      plan: { target: RouteTarget | null; ownTown: string | null },
      col: number,
      row: number,
    ) => {
      const detail = await worker.armyDetail(armyId);
      // (Where they got in at once there is no such army any more.)
      if (plan.ownTown)
        flash(t(detail ? 'army.joinsGarrison' : 'army.joinedGarrison', { town: plan.ownTown }));
      // Owner request: stopped by an enemy army's zone on the way? Say so: it can still attack.
      if (!plan.target) {
        const near = await worker.adjacentEnemies(armyId);
        if (near.length && detail && detail.movement > 0)
          flash(t('army.intercepted', { owner: near[0]!.ownerName }));
        return;
      }
      // Arrived next to the target with movement left: offer the attack straight away.
      if (!detail || detail.movement <= 0) return;
      const again = await worker.planRoute(armyId, col, row);
      if (again && again.blocked === null && again.adjacentNow && again.target) {
        const o = orderFor(armyId, again.target);
        await openBattle(o.order, o.title);
      }
    },
    [worker, flash, orderFor, openBattle],
  );

  /** Takes an army beside a fleet of its own aboard. */
  const embark = useCallback(
    async (armyId: string, fleetId: string) => {
      if (await send({ type: 'EmbarkArmy', factionId: me ?? '', armyId, fleetId }))
        flash(t('fleet.boarded'));
    },
    [send, me, flash],
  );
  /** An army has marched to the shore beside a fleet of its own: aboard, if it got there. */
  const thenBoard = useCallback(
    async (armyId: string, col: number, row: number) => {
      const board = await worker.boardPlan(armyId, col, row);
      const detail = await worker.armyDetail(armyId);
      if (board?.kind !== 'board' || board.movePath.length > 0 || !detail || detail.movement <= 0) {
        flash(t('fleet.board.later'));
        return;
      }
      await embark(armyId, board.fleetId);
    },
    [worker, flash, embark],
  );

  /** Right-click with an army selected: march, merge, or attack. */
  const orderArmy = useCallback(
    async (armyId: string, col: number, row: number) => {
      // Right-click on one's own fleet: board it, marching to the shore beside it first if needed.
      const board = await worker.boardPlan(armyId, col, row);
      if (board) {
        if (board.kind === 'blocked') {
          flash(t(`fleet.board.${board.reason}`));
          return;
        }
        if (board.movePath.length > 0) {
          const moved = await send({
            type: 'MoveArmy',
            factionId: me ?? '',
            armyId,
            path: board.movePath,
          });
          viewRef.current?.setPathPreview(null);
          if (moved) await thenBoard(armyId, col, row);
          return;
        }
        await embark(armyId, board.fleetId);
        return;
      }
      const plan = await worker.planRoute(armyId, col, row);
      if (!plan) return;
      if (plan.blocked === 'notAtWar') {
        flash(t('battle.notAtWar', { owner: plan.target.ownerName }));
        return;
      }
      if (plan.blocked === 'noRoute') {
        flash(t('battle.noRoute'));
        return;
      }
      if (plan.target && plan.adjacentNow) {
        const o = orderFor(armyId, plan.target);
        await openBattle(o.order, o.title);
        return;
      }
      if (plan.movePath.length === 0) return;
      const ok = await send({
        type: 'MoveArmy',
        factionId: me ?? '',
        armyId,
        path: plan.movePath,
        // Owner request (Phase 17c-3): ordered into an own town, the troops join its garrison.
        ...(plan.ownTown ? { garrison: true } : {}),
      });
      viewRef.current?.setPathPreview(null);
      if (ok) await afterMarch(armyId, plan, col, row);
    },
    [worker, flash, orderFor, openBattle, afterMarch, thenBoard, embark, send, me],
  );

  // ---- Owner request (30 December 2026): troops highlighted in a garrison march with a right-click
  // on the map, as an army does. (There used to be a button to form an army of them first.)
  /** Orders the troops of a garrison; if that is refused, they stay highlighted. */
  const orderTroops = useCallback(
    async (p: Troops, way?: { path: number[]; garrison: boolean }) => {
      // (They are known by their places in the garrison. If it has changed since they were
      // highlighted, these would be others: the order says who was meant, and is refused then.)
      if (picks.get() !== p) {
        flash(t('garrison.changed'));
        return null;
      }
      picks.set(null);
      const events = await send({
        type: 'FormArmy',
        factionId: me ?? '',
        settlementId: p.town,
        units: [...p.units],
        seen: p.seen.map(({ unit, men }) => ({ unit, men })),
        ...(way ? { path: way.path, ...(way.garrison ? { garrison: true } : {}) } : {}),
      });
      // (Unless the player has gone on to another town meanwhile, or highlighted others.)
      if (!events && !picks.get() && openTown.current === p.town) picks.set(p);
      return events;
    },
    [picks, send, me, flash],
  );
  /** They form up in their town, or join the army that stands there: it is chosen, and its id. */
  const formUp = useCallback(
    async (p: Troops): Promise<string | null> => {
      if (!(await orderTroops(p))) return null;
      const id = await worker.armyInTown(p.town);
      if (id) {
        setSelected(null);
        setArmySel(id);
      }
      return id;
    },
    [orderTroops, worker],
  );
  /** They march off at once; the army they are now is chosen. Its id, whatever became of it. */
  const marchOut = useCallback(
    async (p: Troops, path: number[], garrison: boolean): Promise<string | null> => {
      const events = await orderTroops(p, { path, garrison });
      const out = events?.find((e) => e.type === 'MarchedOut');
      if (!out || out.type !== 'MarchedOut') return null;
      viewRef.current?.setPathPreview(null);
      const list = await worker.armies();
      const mine = list.filter((a) => a.owner === me && !('ghost' in a) && !('fleet' in a));
      const end = path[path.length - 1]!;
      const now =
        mine.find((a) => a.id === out.armyId) ??
        // Joined the army at the end of their way. (Gone into a town, they are nobody's to choose:
        // the window of the town they left stays open.)
        (garrison ? undefined : mine.find((a) => a.row * map.cols + a.col === end));
      if (now) {
        setSelected(null);
        setArmySel(now.id);
      }
      // (Those who have marched too far this turn stand ready in the town until the next.)
      const home = mapMeta.settlements[p.town];
      const waits = now?.id === out.armyId && now.col === home?.col && now.row === home.row;
      flash(t(waits ? 'army.waits' : 'army.formed', { settlement: nameOf(p.town) }));
      return out.armyId;
    },
    [orderTroops, worker, me, map.cols, flash],
  );
  /**
   * Towns whose troops are just being sent off, when that was last done, and where to, until the
   * pointer leaves that square (see the right-click).
   */
  const sending = useRef(new Set<string>());
  const sentAt = useRef(-Infinity);
  const sentTo = useRef<{ col: number; row: number } | null>(null);
  /** The town whose highlighted troops have gone, until others are highlighted there. */
  const goneFrom = useRef<string | null>(null);
  useEffect(() => {
    sentTo.current = null;
    goneFrom.current = null;
  }, [selected]);
  /** Right-click with troops of a garrison highlighted. */
  const sendTroops = useCallback(
    async (p: PickedTroops, col: number, row: number) => {
      const home = mapMeta.settlements[p.town];
      if (!home || sending.current.has(p.town)) return;
      sending.current.add(p.town);
      const settlement = nameOf(p.town);
      /** For what begins on the town's own square, which has room for one army only. */
      const roomInTown = async () => {
        if (!(await worker.armyInTown(p.town))) return true;
        flash(t('garrison.armyHere', { settlement }));
        return false;
      };
      try {
        // The town itself: they stand ready there, or join the army that does.
        if (col === home.col && row === home.row) {
          const joins = (await worker.armyInTown(p.town)) !== null;
          if (await formUp(p))
            flash(t(joins ? 'army.joinedInTown' : 'army.formedInTown', { settlement }));
          return;
        }
        // One's own fleet: aboard, marching to the shore beside it first if needed (as they do from
        // a town whose square is taken by an army).
        const board = await worker.boardPlan(p, col, row);
        if (board) {
          if (board.kind === 'blocked') {
            flash(t(`fleet.board.${board.reason}`));
            return;
          }
          const id = board.movePath.length
            ? await marchOut(p, board.movePath, false)
            : await formUp(p);
          if (id) await thenBoard(id, col, row);
          return;
        }
        const plan = await worker.planRoute(p, col, row);
        if (!plan) {
          flash(t('garrison.changed'));
          return;
        }
        if (plan.blocked !== null) {
          flash(
            plan.blocked === 'notAtWar'
              ? t('battle.notAtWar', { owner: plan.target.ownerName })
              : // (Troops of a garrison have no window of their own to sail from yet.)
                settlementById.get(p.town)?.isPort
                ? t('garrison.noRoute', { settlement })
                : t('battle.noRoute'),
          );
          return;
        }
        // An enemy at the gates: they form up only if the attack is ordered.
        if (plan.target && plan.adjacentNow) {
          if (!(await roomInTown())) return;
          if (plan.spent) {
            flash(t('army.spent'));
            return;
          }
          const o = orderFor('', plan.target);
          if (o.order.kind === 'army' || o.order.kind === 'settlement')
            await openBattle({ ...o.order, from: p }, o.title);
          return;
        }
        if (plan.movePath.length === 0) return;
        const id = await marchOut(p, plan.movePath, plan.ownTown !== null);
        if (id) await afterMarch(id, plan, col, row);
      } finally {
        sending.current.delete(p.town);
        sentAt.current = performance.now();
      }
    },
    [worker, flash, formUp, marchOut, thenBoard, orderFor, openBattle, afterMarch],
  );
  /** The highlighted troops, if their town is the one that is open. */
  const troopsNow = (): PickedTroops | null => {
    const p = picks.get();
    return p && p.town === selected && econ?.id === selected && econ.isMine ? p : null;
  };

  /** Phase 17c-2 (J4): the dangerous voyage the player was warned about (fleet:col:row). */
  const dangerArmed = useRef<string | null>(null);
  /** Right-click with a fleet selected: sail, attack an adjacent enemy fleet, or land the army. */
  const orderFleet = useCallback(
    async (fleetId: string, col: number, row: number) => {
      const o = await worker.fleetOrder(fleetId, col, row);
      if (o.kind === 'none') {
        flash(t(o.reason === 'notAtWar' ? 'battle.notAtWar' : `fleet.${o.reason}`, { owner: '' }));
        return;
      }
      // Phase 17c-2 (J4): waters beyond the realm's ships. Warn first; a second right-click on
      // the same place sails anyway (and the fleet is lost there).
      if (o.kind === 'move' && o.dangerFrom !== undefined) {
        const key = `${fleetId}:${col}:${row}`;
        if (dangerArmed.current !== key) {
          dangerArmed.current = key;
          flash(t('fleet.beyondWarn'));
          return;
        }
      }
      dangerArmed.current = null;
      // Phase 17a (M12): attacking a fleet opens the attack window with the odds, as on land.
      const attackWindow = async (target: string, ownerName: string) =>
        openBattle(
          { kind: 'fleet', fleetId, targetFleetId: target },
          t('battle.titleFleet', { owner: ownerName }),
        );
      if (o.kind === 'attack') {
        await attackWindow(o.target, o.targetOwnerName);
        return;
      }
      const events = await send(o.command);
      viewRef.current?.setPathPreview(null);
      if (events?.some((e) => e.type === 'FleetStorm' && e.beyond)) {
        setFleetSel(null);
        flash(t('fleet.lostBeyond'));
        return;
      }
      // Joined another fleet: keep the joined fleet selected.
      const merged = events?.find((e) => e.type === 'FleetsMerged');
      if (merged && merged.type === 'FleetsMerged') {
        setFleetSel(merged.fleetId);
        flash(t('fleet.merged'));
      } else if (o.kind === 'move' && o.merge && events) flash(t('fleet.mergeLater'));
      // Sailed up beside a town: land the army now if the fleet got there this turn.
      if (o.kind === 'move' && o.landAt !== undefined && events) {
        const again = await worker.fleetOrder(fleetId, col, row);
        if (again.kind === 'land') {
          await send(again.command);
          setFleetSel(null);
        } else flash(t('fleet.landLater'));
      }
      // Sailed up to an enemy fleet: attack it now if there is movement left.
      if (o.kind === 'move' && o.attack && events) {
        const again = await worker.fleetOrder(fleetId, col, row);
        if (again.kind === 'attack') await attackWindow(again.target, again.targetOwnerName);
        else flash(t('fleet.attackLater'));
      }
    },
    [worker, send, flash, openBattle],
  );

  const moveAgent = useCallback(
    async (id: string, col: number, row: number) => {
      const plan = await worker.planAgentRoute(id, col, row);
      if (!plan || plan.movePath.length === 0) return;
      // (What it cannot walk this turn it keeps, and walks on by itself.)
      await send({
        type: 'MoveAgent',
        factionId: me ?? '',
        agentId: id,
        path: plan.movePath,
        onward: true,
      });
      viewRef.current?.setPathPreview(null);
    },
    [worker, send, me],
  );

  clickRef.current = (c: MapClick) => {
    if (screen === 'choose') {
      // Phase 11: a click on the map picks the realm that holds the place.
      if (c.button !== 0 || !game) return;
      const sid =
        c.kind === 'settlement'
          ? c.id
          : regionSettlement[map.region[c.row * map.cols + c.col] ?? 0];
      const owner = sid ? game.owners[sid] : undefined;
      if (owner && realmChoices.some((r) => r.id === owner)) setChoice(owner);
      return;
    }
    if (screen !== 'game') return;
    if (dialog || battle) return;
    if (c.button === 2) {
      const { col, row } = intoTown(c);
      const sea = onWater(c);
      if (agent?.mine && agentSel) void moveAgent(agentSel, col, row);
      else if (army?.isMine && armySel) void orderArmy(armySel, c.col, c.row);
      else if (fleet?.isMine && fleetSel) void orderFleet(fleetSel, sea.col, sea.row);
      else if (selected && econ?.id === selected && econ.isMine && game?.playerFactionId) {
        const troops = troopsNow();
        if (troops) {
          sentTo.current = { col, row };
          void sendTroops(troops, col, row);
          return;
        }
        // (The second half of a double click that has just sent troops off sets no rally point,
        // nor does another click where they went: into a town near by nobody is seen going.)
        if (sending.current.has(selected) || performance.now() - sentAt.current < DOUBLE_CLICK_MS)
          return;
        if (sentTo.current?.col === col && sentTo.current.row === row) return;
        // (Nor one that was meant for highlighted troops who have gone.)
        if (goneFrom.current === selected) {
          goneFrom.current = null;
          flash(t('garrison.changed'));
          return;
        }
        // Owner request (Phase 17c-3): right-click with an own town selected sets where its newly
        // trained troops march; right-clicking the town itself clears it.
        const own = c.kind === 'settlement' && c.id === selected;
        void send({
          type: 'SetRally',
          factionId: game.playerFactionId,
          settlementId: selected,
          tile: own ? null : c.row * map.cols + c.col,
        }).then((r) => {
          if (r && !own) {
            flash(t('rally.set'));
            setRallyFlag({ col: c.col, row: c.row, key: Date.now() });
          }
        });
      }
      return;
    }
    if (c.button !== 0) return;
    // The map of relations: a click on a realm's land shows how things stand from there.
    if (mapMode === 'relations' && (c.kind === 'tile' || c.kind === 'settlement')) {
      const at = c.row * map.cols + c.col;
      const region = c.kind === 'settlement' && c.id ? regionIndexOf.get(c.id) : map.region[at];
      const realm = fogRef.current?.[at] === 2 ? null : realmAt.current[region ?? 0];
      if (realm && !realm.startsWith('town:')) {
        if (me && realm !== me && shownTies?.ties[realm]?.tie === 'none')
          flash(t('map.relations.noContact', { realm: realmName(realm) }));
        else setTiesOf(realm === me ? null : realm);
      }
    }
    const isFleet = c.kind === 'army' && !!c.id?.startsWith('fleet_');
    setSelected(c.kind === 'settlement' ? c.id : null);
    setArmySel(c.kind === 'army' && !isFleet ? c.id : null);
    setFleetSel(isFleet ? c.id : null);
    setAgentSel(c.kind === 'agent' ? c.id : null);
  };

  /**
   * Shows the selected army's or fleet's standing order (if any) when nothing else is previewed; or the
   * selected town's road to its rally point (owner request, Phase 17c-3).
   */
  const showPlan = useCallback(() => {
    const p = agentSel
      ? agent?.id === agentSel
        ? agent.plan
        : null
      : fleetSel
        ? fleet?.id === fleetSel && fleet.isMine
          ? fleet.plan
          : null
        : army?.isMine
          ? army.plan
          : null;
    const rally =
      !armySel && !fleetSel && !agentSel && econ?.id === selected && !picks.get()
        ? econ?.rally
        : null;
    viewRef.current?.setPathPreview(
      p
        ? { tiles: p.tiles, reachable: 0, attack: false, turns: p.stepTurns }
        : rally && rally.tiles.length
          ? { tiles: rally.tiles, reachable: 0, attack: false, turns: rally.stepTurns }
          : null,
    );
  }, [army, armySel, fleet, fleetSel, agent, agentSel, econ, selected, picks]);
  /** What the note beside the pointer says of a region in the coloured views. */
  const noteAt = (region: number): MapNoteView | null => {
    const town = regionSettlement[region];
    const owner = town ? game?.owners[town] : undefined;
    if (!town || !owner) return null;
    const free = owner === 'independent';
    const realm = free ? t('map.independent') : realmName(owner);
    if (mapMode === 'faith') {
      const faith = faiths.find((x) => x.town === town)?.faith;
      if (!faith) return null;
      return {
        title: religionById.get(faith)?.name ?? faith,
        text: realm,
        color: faithColor(faith),
      };
    }
    if (mapMode === 'culture') {
      const culture = settlementById.get(town)?.culture ?? '';
      return {
        title: cultureById.get(culture)?.name ?? culture,
        text: realm,
        color: cultureColor(culture),
      };
    }
    if (free)
      return { title: regionInfo[region]?.name ?? '', text: realm, color: factionColor(null) };
    const x = shownTies?.ties[owner];
    const from = shownTies?.from;
    return {
      title: realm,
      text: !x
        ? ''
        : x.tie === 'own'
          ? owner === me
            ? t('map.note.mine')
            : ''
          : from !== me && from && x.tie !== 'none'
            ? t('map.note.to', { tie: t(`map.tie.${x.tie}`), realm: realmName(from) })
            : x.attitude !== null
              ? t('map.note.attitude', {
                  tie: t(`map.tie.${x.tie}`),
                  n: `${x.attitude > 0 ? '+' : x.attitude < 0 ? '−' : ''}${Math.abs(x.attitude)}`,
                })
              : t(`map.tie.${x.tie}`),
      color: mapMode === 'relations' && x ? tieColor(x.tie) : factionColor(owner),
    };
  };
  /** The square under the pointer, and whether a sea route to an earlier one is being worked out. */
  const hoverTile = useRef<MapHover | null>(null);
  const routeBusy = useRef(false);
  const hoverSeq = useRef(0);
  useEffect(() => {
    // (A route still being worked out for the earlier selection is dropped.)
    hoverSeq.current++;
    // A fleet just selected, or changed by an order or a new turn: the line to the square under
    // the pointer, without waiting for the pointer to move.
    if (fleetSel && fleet?.id === fleetSel && fleet.isMine && hoverTile.current)
      hoverRef.current(hoverTile.current);
    else showPlan();
  }, [showPlan, fleet, fleetSel]);

  // Live route preview while an own army is selected.
  /** Phase 17c-3: the player's map knowledge per tile (1 seen, 0 known, 2 never known). */
  const fogRef = useRef<Uint8Array | null>(null);
  const hoverRegion = useMemo(() => watched(0), []);
  /** The same while its realm is lit up; 0 while an order is being aimed. */
  const lit = useMemo(() => watched(0), []);
  const litNow = useRef<{ map: MapView | null; realm: string | null }>({ map: null, realm: null });
  /**
   * Owner request (31 December 2026): the realm under the pointer lights up. Not while the line of an
   * order follows the pointer, nor over land the player knows nothing of.
   */
  const lightUp = () => {
    const aiming =
      (agentSel && agent?.mine) ||
      (fleetSel && fleet?.isMine) ||
      (armySel ? army?.isMine : troopsNow());
    const free = (screen === 'game' || screen === 'choose') && !cine && !aiming;
    const region = free ? hoverRegion.get() : 0;
    const realm = realmAt.current[region] ?? null;
    lit.set(realm ? region : 0);
    const view = viewRef.current;
    if (litNow.current.map === view && litNow.current.realm === realm) return;
    litNow.current = { map: view, realm };
    view?.setLitRealm?.(realm);
  };
  // (Also when something is chosen or changes hands under a pointer that rests.)
  useEffect(lightUp);
  hoverRef.current = (tile) => {
    const seq = ++hoverSeq.current;
    const was = hoverTile.current;
    if (tile?.col !== was?.col || tile?.row !== was?.row) sentTo.current = null;
    hoverTile.current = tile;
    const at = tile ? tile.row * map.cols + tile.col : -1;
    // Phase 17c-3: land the realm has never heard of has no name.
    hoverRegion.set(tile && fogRef.current?.[at] !== 2 ? (map.region[at] ?? 0) : 0);
    lightUp();
    // One route at a time (speed pass 4: for agents and armies too): far ways take a while to work
    // out, and the squares the pointer has left meanwhile are skipped (they used to queue up: the
    // line lagged behind, and the next click waited for all of them).
    const routed = () => {
      routeBusy.current = false;
      if (seq !== hoverSeq.current) hoverRef.current(hoverTile.current);
    };
    if (tile && agentSel && agent?.mine) {
      if (routeBusy.current) return;
      routeBusy.current = true;
      const to = intoTown(tile.click);
      void worker
        .planAgentRoute(agentSel, to.col, to.row)
        .then((plan) => {
          if (seq !== hoverSeq.current) return;
          viewRef.current?.setPathPreview(
            plan
              ? {
                  tiles: plan.tiles,
                  reachable: plan.reachable,
                  attack: false,
                  turns: plan.stepTurns,
                }
              : null,
          );
        })
        .finally(routed);
      return;
    }
    // Owner report (26 December 2026): as for an army, the line shows whether or not the fleet has
    // movement left.
    if (tile && fleetSel && fleet?.isMine) {
      if (routeBusy.current) return;
      routeBusy.current = true;
      const to = onWater(tile.click);
      void worker
        .fleetOrder(fleetSel, to.col, to.row)
        .then((o) => {
          if (seq !== hoverSeq.current) return;
          if (o.kind === 'none') showPlan();
          else
            viewRef.current?.setPathPreview({
              tiles: o.tiles,
              reachable: 0,
              turns: o.kind === 'move' ? o.stepTurns : [1],
              attack: o.kind === 'attack' || (o.kind === 'move' && o.attack !== undefined),
              ...(o.kind === 'move' && o.dangerFrom !== undefined
                ? { dangerFrom: o.dangerFrom }
                : {}),
            });
        })
        .finally(routed);
      return;
    }
    // An army; or, owner request (30 December 2026), the highlighted troops of a garrison.
    const troops = armySel ? null : troopsNow();
    const who = armySel ? (army?.isMine ? armySel : null) : troops;
    if (!tile || !who) {
      showPlan();
      return;
    }
    if (routeBusy.current) return;
    routeBusy.current = true;
    const to = troops ? intoTown(tile.click) : tile.click;
    void worker
      .planRoute(who, to.col, to.row)
      .then(async (first) => {
        let plan = first;
        // Hovering one's own fleet: preview the march to the shore beside it.
        if (!plan || plan.blocked !== null) {
          const board = await worker.boardPlan(who, to.col, to.row);
          if (board?.kind === 'board' && board.shore)
            plan = await worker.planRoute(who, board.shore.col, board.shore.row);
        }
        if (seq !== hoverSeq.current) return;
        viewRef.current?.setPathPreview(
          plan && plan.blocked === null
            ? {
                tiles: plan.tiles,
                reachable: plan.reachable,
                attack: plan.target !== null,
                turns: plan.stepTurns,
              }
            : null,
        );
      })
      .finally(routed);
  };

  // The arrow follows the highlighting too, without waiting for the pointer to move.
  useEffect(
    () =>
      picks.watch(() => {
        if (picks.get()) {
          tutorialHit({ kind: 'pick' });
          goneFrom.current = null;
        }
        hoverRef.current(hoverTile.current);
      }),
    [picks, tutorialHit],
  );

  const fight = useCallback(
    async (b: PendingBattle, c: BattleChoice) => {
      setBattle(null);
      const f = me ?? '';
      let o = b.order;
      // Troops still in their garrison form up now that the attack is ordered.
      if ((o.kind === 'army' || o.kind === 'settlement') && o.from) {
        const id = await formUp(o.from);
        if (!id) return;
        o = { ...o, armyId: id };
      }
      const cmd: Command =
        o.kind === 'army'
          ? {
              type: 'AttackArmy',
              factionId: f,
              armyId: o.armyId,
              targetArmyId: o.targetArmyId,
              stance: c.stance,
            }
          : o.kind === 'fleet'
            ? {
                type: 'AttackFleet',
                factionId: f,
                fleetId: o.fleetId,
                targetFleetId: o.targetFleetId,
                stance: c.stance,
              }
            : o.kind === 'sally'
              ? { type: 'Sally', factionId: f, settlementId: o.settlementId, stance: c.stance }
              : {
                  type: 'AttackSettlement',
                  factionId: f,
                  armyId: o.armyId,
                  settlementId: o.settlementId,
                  stance: c.stance,
                  assault: c.assault,
                  onCapture: c.onCapture,
                };
      const events = await send(cmd);
      if (!events) return;
      const fought = events.find((e) => e.type === 'Battle');
      if (fought && fought.type === 'Battle') setReport(battleReport(fought, me, game?.turn ?? 0));
      for (const e of events) {
        if (e.type === 'SiegeBegun')
          flash(t('status.siegeBegun', { name: nameOf(e.settlementId) }));
        if (e.type === 'SettlementCaptured' && !fought)
          flash(militaryLines([e], me, [])[0]?.text ?? '');
      }
    },
    [me, send, flash, formUp, game?.turn],
  );

  // Phase 12b: where troops can be sent from the keyboard (nearest settlements first).
  const targetsFrom = useCallback(
    (from: { col: number; row: number }) => {
      if (!game) return [];
      return Object.keys(game.owners)
        .filter((id) => !game.dormant.includes(id) && mapMeta.settlements[id])
        .map((id) => {
          const tile = mapMeta.settlements[id]!;
          const dx = Math.abs(tile.col - from.col);
          const d = Math.max(Math.min(dx, map.cols - dx), Math.abs(tile.row - from.row));
          return { id, name: nameOf(id), d };
        })
        .filter((x) => x.d > 0)
        .sort((a, b) => a.d - b.d || a.name.localeCompare(b.name))
        .slice(0, 30)
        .map(({ id, name }) => ({ id, name }));
    },
    [game, map.cols],
  );
  const moveTargets = useMemo(() => (army?.isMine ? targetsFrom(army) : []), [army, targetsFrom]);
  // (The town window asks for them when troops are highlighted; it is not drawn again for them.)
  const targetsRef = useRef(targetsFrom);
  targetsRef.current = targetsFrom;

  const armyActions: ArmyActions = useMemo(
    () => ({
      onGarrison: () =>
        void (armySel && send({ type: 'GarrisonArmy', factionId: me ?? '', armyId: armySel })),
      embarkFleets,
      onEmbark: (fleetId: string) =>
        void (
          armySel &&
          send({ type: 'EmbarkArmy', factionId: me ?? '', armyId: armySel, fleetId }).then(() =>
            setArmySel(null),
          )
        ),
      onDisband: (index) =>
        void (
          armySel && send({ type: 'DisbandUnit', factionId: me ?? '', armyId: armySel, index })
        ),
      onSail: (to) => {
        if (!armySel) return;
        void send({
          type: 'SailArmy',
          factionId: me ?? '',
          armyId: armySel,
          toSettlement: to,
        }).then((ev) => ev && flash(t('status.sailed', { name: nameOf(to) })));
      },
      onGeneral: (characterId) =>
        void (
          armySel &&
          send({ type: 'AssignGeneral', factionId: me ?? '', armyId: armySel, characterId })
        ),
      onShowCharacter: (id) => void openFamily(id),
      moveTargets,
      onMoveTo: (sid: string) => {
        const tile = mapMeta.settlements[sid];
        if (armySel && tile) void orderArmy(armySel, tile.col, tile.row);
      },
    }),
    // (Without `embarkFleets` the panel offered the fleet of the army's last place after a march.)
    [armySel, me, send, flash, embarkFleets, moveTargets, orderArmy, openFamily],
  );

  /** Phase 12b: the outliner down the left edge, open unless the player folded it away. */
  const [outlinerOpen, setOutlinerOpen] = useState(() => {
    try {
      return window.localStorage.getItem(OUTLINER_KEY) !== 'shut';
    } catch {
      return true;
    }
  });
  const toggleOutliner = useCallback(() => {
    setOutlinerOpen((o) => {
      try {
        window.localStorage.setItem(OUTLINER_KEY, o ? 'shut' : 'open');
      } catch {
        // Storage blocked: the choice lasts for this visit.
      }
      return !o;
    });
  }, []);
  const [outline, setOutline] = useState<OutlinerView | null>(null);
  const outlineRevision = game?.revision ?? -1;
  const outlineFaction = game?.playerFactionId ?? null;
  useEffect(() => {
    if (!outlinerOpen || !outlineFaction || outlineRevision < 0) return;
    let live = true;
    void worker.outliner().then((o) => {
      if (live) setOutline((old) => ifNew<OutlinerView | null>(old, o));
    });
    return () => {
      live = false;
    };
  }, [worker, outlinerOpen, outlineRevision, outlineFaction]);
  // (The adviser is asked last: nothing else on the screen waits for the hints.)
  useEffect(() => {
    let live = true;
    if (!game?.playerFactionId || !settings.advisor || tutorial) {
      setAdvice(null);
      return;
    }
    void worker.advisor().then((a) => {
      if (!live) return;
      setAdvice(
        a && {
          counsellor: a.counsellor,
          hints: a.hints.map((h) => ({
            id: h.id,
            text: t(h.key, h.params),
            settlement: h.settlement,
          })),
        },
      );
    });
    return () => {
      live = false;
    };
  }, [game, worker, settings.advisor, tutorial]);
  useEffect(() => {
    // (An observer has no outliner.)
    const w = outlinerOpen && outlineFaction ? '248px' : '0px';
    document.documentElement.style.setProperty('--outliner-w', w);
  }, [outlinerOpen, outlineFaction]);

  /** Phase 12b: the message ledger of the realm being played. */
  const [ledgerLines, setLedgerLines] = useState<LedgerLineView[]>([]);
  const openLedger = useCallback(async () => {
    const f = game?.playerFactionId;
    if (!f) return;
    setLedgerLines(await worker.ledgerOf(f));
    setDialog('ledger');
  }, [worker, game?.playerFactionId]);

  /** Phase 13b: the Chronicle of the realm being played. */
  const [chronicle, setChronicle] = useState<ChronicleView | null>(null);
  /**
   * Phase 16b: keeps a realm's game in the Hall of Chronicles (at the campaign's end by itself,
   * or when the player chooses). Returns false if the browser could not store it.
   */
  const placeInHall = useCallback(
    async (realm: string, outcome: WorkerGameView['outcome']): Promise<boolean> => {
      try {
        const [facts, view] = await Promise.all([
          worker.hallFacts(realm),
          worker.chronicleOf(realm),
        ]);
        const towns = Object.entries(gameRef.current?.owners ?? {})
          .filter(([, o]) => o === realm)
          .map(([id]) => mapMeta.settlements[id])
          .filter((p) => p !== undefined)
          .map((p) => [p.col, p.row] as const);
        const picture = drawHallPicture(
          document.querySelector<HTMLCanvasElement>('canvas[data-minimap]'),
          towns,
          mapMeta.cols,
          mapMeta.rows,
          factionColor(realm),
        );
        await putHall(
          hallEntry(facts, outcome, picture, exportChronicle(view), new Date().toISOString()),
        );
        return true;
      } catch (e) {
        console.error('Hall of Chronicles', e);
        return false;
      }
    },
    [worker],
  );
  const [hallRows, setHallRows] = useState<HallRowView[]>([]);
  const openHall = useCallback(async () => {
    const all = await listHall();
    setHallRows(
      all.map((h) => ({
        id: h.id,
        realmName: h.realmName,
        outcome: h.outcome,
        picture: h.picture,
        span: t('hall.span', {
          from: h.startYear,
          to: h.endYear,
          turns: h.turns,
          difficulty: t(`difficulty.${h.difficulty}`),
        }),
        numbers:
          t('hall.numbers', { towns: h.towns, ambitions: h.ambitionsDone }) +
          (h.rank !== null && h.score !== null
            ? ` · ${t('hall.rank', { place: h.rank, score: h.score.toLocaleString('en') })}`
            : ''),
      })),
    );
    setDialog('hall');
  }, []);
  const hallPage = useCallback(async (id: string, download: boolean) => {
    const h = await getHall(id);
    if (!h) return;
    const url = URL.createObjectURL(new Blob([h.chronicleHtml], { type: 'text/html' }));
    if (download) {
      const a = document.createElement('a');
      a.href = url;
      a.download = `chronicle_${h.realm}_${h.endYear}.html`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } else window.open(url, '_blank');
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }, []);
  const openChronicle = useCallback(async () => {
    const f = game?.playerFactionId;
    if (!f) return;
    setChronicle(await worker.chronicleOf(f));
    setDialog('chronicle');
  }, [worker, game?.playerFactionId]);

  const openTech = useCallback(async () => {
    setTechs(await worker.tech());
    setDialog('tech');
  }, [worker]);

  const openReligion = useCallback(async () => {
    setReligion(await worker.religion());
    setDialog('religion');
  }, [worker]);
  // Keep the open Religion window up to date after each order.
  useEffect(() => {
    if (dialog === 'religion') void worker.religion().then(setReligion);
  }, [game, dialog, worker]);

  // Phase 19: the Wonders window, kept up to date while it is open.
  const openWonders = useCallback(async () => {
    setWonders(await worker.wonders());
    setDialog('wonders');
  }, [worker]);
  useEffect(() => {
    if (dialog === 'wonders') void worker.wonders().then(setWonders);
  }, [game, dialog, worker]);
  const closeMoment = useCallback(() => setMoments((m) => m.slice(1)), []);

  const openAmbitions = useCallback(async () => {
    setAmbitions(await worker.ambitions());
    setDialog('ambitions');
  }, [worker]);

  async function openFamily(pick: string | null = null) {
    const court = await worker.court();
    if (!court) return;
    setFamily({ court, pick });
    setDialog('family');
  }

  const actAgent = useCallback(
    async (o: AgentActionView) => {
      if (!agentSel) return;
      const events = await send({
        type: 'AgentAction',
        factionId: me ?? '',
        agentId: agentSel,
        action: o.action as 'bribeArmy',
        targetId: o.targetId,
        ...(o.chain ? { chain: o.chain } : {}),
      });
      const res = events?.find((e) => e.type === 'AgentResult');
      if (res && res.type === 'AgentResult') {
        const what = t(`agent.action.${o.action}`, {
          target: o.targetName,
          building: o.chain ?? '',
        });
        flash(
          t(
            res.success
              ? 'agent.result.success'
              : res.agentLost
                ? 'agent.result.lost'
                : 'agent.result.failure',
            {
              what,
            },
          ),
        );
      }
    },
    [agentSel, me, send, flash],
  );

  const designateHeir = useCallback(
    async (id: string) => {
      await send({ type: 'DesignateHeir', factionId: me ?? '', characterId: id });
      const court = await worker.court();
      if (court) setFamily({ court, pick: id });
    },
    [send, me, worker],
  );

  const takeField = useCallback(
    async (id: string) => {
      const ev = await send({ type: 'TakeTheField', factionId: me ?? '', characterId: id });
      if (!ev) return;
      setDialog(null);
      const person = await worker.character(id);
      const list = await worker.armies();
      const army = list.find((a) => person?.post?.kind === 'general' && a.id === person.post.id);
      if (army) {
        setSelected(null);
        setArmySel(army.id);
        viewRef.current?.centerOn(army.col, army.row);
      }
      flash(t('status.tookField', { name: person?.name ?? '' }));
    },
    [send, me, worker, flash],
  );

  const adopt = useCallback(
    async (id: string) => {
      await send({ type: 'AdoptCharacter', factionId: me ?? '', characterId: id });
      const court = await worker.court();
      if (court) setFamily({ court, pick: id });
    },
    [send, me, worker],
  );

  const refreshDiplomacy = useCallback(async () => {
    setRelations(await worker.relations());
    setOffers(await worker.offers());
    setSanctioned(await worker.sanctioned());
  }, [worker]);

  const openDiplomacy = useCallback(async () => {
    await refreshDiplomacy();
    setDialog('diplomacy');
  }, [refreshDiplomacy]);

  const diplomacyActions: DiplomacyActions = useMemo(
    () => ({
      onSelect: (id) => {
        setRealm(id);
        setDealPrev(null);
        void worker.dealOptions(id).then(setDealOpts);
      },
      onPreview: (target, items) => {
        void worker
          .dealPreview(target, resolveDealItems(items, me ?? '') as DealItemInput[])
          .then(setDealPrev);
      },
      onPropose: (target, items) => {
        void send({
          type: 'ProposeDeal',
          factionId: me ?? '',
          target,
          items: resolveDealItems(items, me ?? '') as never,
        }).then(async (ev) => {
          if (ev?.some((e) => e.type === 'DealAccepted'))
            flash(t('status.dealAccepted', { name: factionName(target) }));
          else if (ev?.some((e) => e.type === 'DealRefused'))
            flash(t('status.dealRefused', { name: factionName(target) }));
          else if (ev?.some((e) => e.type === 'OfferReceived'))
            flash(t('status.dealSent', { name: factionName(target) }));
          setDealPrev(null);
          await refreshDiplomacy();
          setDealOpts(await worker.dealOptions(target));
        });
      },
      onDeclareWar: (id) => {
        void send({ type: 'DeclareWar', factionId: me ?? '', target: id }).then(async (ev) => {
          if (ev) {
            flash(t('status.warDeclared', { name: factionName(id) }));
            // Phase 17a (M2): a war the player declares gets the same large card.
            const wars = warsOn(ev, me);
            if (wars.length) {
              setWarAlerts(wars);
              audio.play('war');
            }
          }
          await refreshDiplomacy();
          setDealOpts(await worker.dealOptions(id));
        });
      },
      onAnswer: (offerId, accept) => {
        void send({ type: 'AnswerOffer', factionId: me ?? '', offerId, accept }).then(() =>
          refreshDiplomacy(),
        );
      },
      onJoin: (warId) => {
        void send({ type: 'JoinSanctionedWar', factionId: me ?? '', warId }).then(() =>
          refreshDiplomacy(),
        );
      },
      onLeave: (warId) => {
        void send({ type: 'LeaveSanctionedWar', factionId: me ?? '', warId }).then(() =>
          refreshDiplomacy(),
        );
      },
      onDeclareSanctioned: (settlementId) => {
        void send({ type: 'DeclareSanctionedWar', factionId: me ?? '', settlementId }).then(() =>
          refreshDiplomacy(),
        );
      },
      onClose: () => setDialog(null),
    }),
    [worker, send, me, flash, refreshDiplomacy],
  );

  const actions: EconomyActions = useMemo(() => {
    const me = game?.playerFactionId ?? '';
    const sid = selected ?? '';
    return {
      onTax: (rate) => void send({ type: 'SetTaxRate', factionId: me, settlementId: sid, rate }),
      onMakeCapital: () => void send({ type: 'MoveCapital', factionId: me, settlementId: sid }),
      onClearRally: () =>
        void send({ type: 'SetRally', factionId: me, settlementId: sid, tile: null }),
      // Phase 15b: town policies.
      onPolicy: (policy) =>
        void send({
          type: 'SetPolicy',
          factionId: me,
          settlementId: sid,
          policy: policy as 'grow' | 'fortify' | 'money' | 'order' | 'none' | null,
        }),
      onRealmPolicy: (policy) =>
        void send({
          type: 'SetPolicy',
          factionId: me,
          settlementId: null,
          policy: policy as 'grow' | 'fortify' | 'money' | 'order' | null,
        }),
      onPolicySpend: (pct) => void send({ type: 'SetPolicySpend', factionId: me, pct }),
      // Owner request (December 2026): straight to Diplomacy with the town's realm selected.
      onNegotiate: (fid, name) =>
        void (async () => {
          const rel = await worker.relations();
          if (!rel?.rows.some((r) => r.id === fid)) {
            flash(t('settlement.negotiateOutOfReach', { realm: name }));
            return;
          }
          await refreshDiplomacy();
          setDialog('diplomacy');
          diplomacyActions.onSelect(fid);
        })(),
      onBuild: (chain) =>
        void send({ type: 'QueueBuilding', factionId: me, settlementId: sid, chain }),
      onCancelBuild: (index) =>
        void send({ type: 'CancelBuilding', factionId: me, settlementId: sid, index }),
      onDemolish: (chain) =>
        void send({ type: 'DemolishBuilding', factionId: me, settlementId: sid, chain }),
      onWonder: (action) =>
        void send({ type: 'WorkOnMonument', factionId: me, settlementId: sid, action }),
      onRecruit: (unit) =>
        void send({ type: 'RecruitUnit', factionId: me, settlementId: sid, unit }),
      onCancelRecruit: (index) =>
        void send({ type: 'CancelRecruit', factionId: me, settlementId: sid, index }),
      // Owner request (30 December 2026): the highlighted troops, from the keyboard.
      onMarchTo: (to) => {
        const p = picks.get();
        const tile = mapMeta.settlements[to];
        if (p && p.town === sid && tile) void sendTroops(p, tile.col, tile.row);
      },
      onMarchTargets: () => {
        const tile = mapMeta.settlements[sid];
        return tile ? targetsRef.current(tile) : [];
      },
      onTroopsGone: () => {
        goneFrom.current = sid;
        flash(t('garrison.changed'));
      },
      onGovernor: (characterId) =>
        void send({ type: 'AssignGovernor', factionId: me, settlementId: sid, characterId }),
      onRecruitAgent: (kind) =>
        void send({
          type: 'RecruitAgent',
          factionId: me,
          settlementId: sid,
          kind: kind as 'spy',
        }).then((ev) => ev && flash(t('status.agentRecruited', { name: nameOf(sid) }))),
      onShowCharacter: (id) => void openFamily(id),
      onSally: () => {
        void openBattle(
          { kind: 'sally', settlementId: sid },
          t('battle.titleSally', { name: nameOf(sid) }),
        );
      },
    };
  }, [
    game?.playerFactionId,
    selected,
    send,
    flash,
    worker,
    openBattle,
    refreshDiplomacy,
    diplomacyActions,
    picks,
    sendTroops,
  ]);

  const openLoad = useCallback(async () => {
    setSlots(await listSaves());
    setDialog('load');
  }, []);
  // Speed pass 5: the list is shown from what is kept beside the store. Behind the open window the
  // saves themselves are read, one after the other, and a row that is not right is put right.
  useEffect(() => {
    if (dialog !== 'load') return;
    let live = true;
    void recheckSaves(slots, () => live)
      .then((rows) => rows && live && setSlots(rows))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [dialog, slots]);

  const doSave = useCallback(
    async (slot: string) => {
      if (!game) return null;
      const { bytes, hash, turn, year, season } = await worker.save(__GAME_VERSION__);
      await putSave({
        slot,
        turn,
        year,
        season,
        hash,
        savedAt: new Date().toISOString(),
        bytes,
      });
      setDialog(null);
      const said = t('status.saved', { slot, turn });
      flash(said);
      return said;
    },
    [game, worker, flash],
  );

  /**
   * Loads a save; returns why it failed, or null. `failKey` '' leaves the message to the caller.
   * Speed pass 5: unless the worker has it `ready`, the browser unpacks it here, which is quicker.
   * What the browser cannot unpack goes to the worker as it is, to say what is wrong with it.
   */
  const loadBytes = useCallback(
    async (
      bytes: Uint8Array,
      label: string,
      failKey: string,
      ready = false,
    ): Promise<string | null> => {
      const online = netRef.current !== null;
      if (online) {
        // A save that cannot be read is no reason to leave the online game.
        const seen = await worker.verifySave(bytes);
        if (!seen.ok) {
          setDialog(null);
          if (failKey) flash(t(failKey, { reason: seen.reason }));
          return seen.reason;
        }
      }
      await leaveOnline();
      const text = ready ? null : await browserUnpack(bytes).catch(() => null);
      const r = await (text
        ? worker.load(Comlink.transfer(text, [text.buffer]), true)
        : worker.load(bytes));
      setDialog(null);
      if (!r.ok && r.reason === 'scenario' && r.scenarioId) {
        // Saved in the other scenario: keep the bytes, reload into that scenario, load there.
        await putSave({
          slot: RESUME_SLOT,
          turn: 0,
          year: 0,
          season: null,
          hash: '',
          savedAt: new Date().toISOString(),
          bytes,
        });
        switchScenario(r.scenarioId, { resume: label });
        // (Speed pass 5: the page is on its way there. A loading picture stays in front until then.)
        await new Promise((go) => setTimeout(go, LOADING_MOST_MS));
        return null;
      }
      if (!r.ok) {
        if (failKey) flash(t(failKey, { reason: r.reason }));
        return r.reason;
      }
      setGame(r.view);
      lastTurn.current = null;
      forgetGame();
      // (The tutorial's card goes on in a save of the tutorial, not in another game.)
      if (r.view.seed !== TUTORIAL_SEED) setTutorial(null);
      setHandover(null);
      setEndSeen(false);
      setSelected(null);
      setArmySel(null);
      setSummary(null);
      // Multiplayer: a saved game to host opens the lobby, where each player claims their seat.
      if (hostingSavedRef.current) {
        setHostingSaved(false);
        setDialog(null);
        await hostOnlineRef.current(mpNameRef.current, true);
        return null;
      }
      // Phase 11: a load from the title screen goes straight into the game, at the realm's capital.
      viewRef.current?.stopFlight?.();
      setScreen('game');
      setMapMode('land');
      const cap = r.view.playerFactionId
        ? mapMeta.settlements[factionById.get(r.view.playerFactionId)?.capital ?? '']
        : undefined;
      if (cap) viewRef.current?.centerOn(cap.col, cap.row, 10);
      flash(
        (online ? `${t('mp.n.youLeft')} ` : '') +
          t(r.migratedFrom ? 'status.loadedMigrated' : 'status.loaded', {
            slot: label,
            hash: r.hash,
            from: r.migratedFrom ?? 0,
          }),
      );
      return null;
    },
    [worker, flash, forgetGame],
  );

  // Phase 16a: the install offer and a waiting new version.
  const [pwa, setPwa] = useState({ canInstall: canInstall(), update: updateReady() });
  useEffect(
    () => onPwaChange(() => setPwa({ canInstall: canInstall(), update: updateReady() })),
    [],
  );

  // Phase 16a: a save that cannot be read is explained, and the newest good autosave offered.
  const [recover, setRecover] = useState<{
    name: string;
    reason: string;
    good: { row: SaveRow; label: string; turn: number } | null;
  } | null>(null);
  /** The name to show for the save that failed (`shownAs` in the list), and the newest good autosave. */
  const findGoodAutosave = useCallback(
    async (except: string, shownAs: string) => {
      const all = await autosaves();
      const label = (slot: string) =>
        slotLabel(
          slot,
          all.map((s) => s.slot),
        );
      // (An older autosave that cannot be read is not among them, and has no number here.)
      const name = label(except) === except ? shownAs : label(except);
      for (const { bytes, ...row } of all) {
        if (row.slot === except) continue;
        const v = await worker.verifySave(bytes);
        if (v.ok) return { name, good: { row, label: label(row.slot), turn: v.turn } };
      }
      return { name, good: null };
    },
    [worker],
  );

  const loadBytesRef = useRef(loadBytes);
  loadBytesRef.current = loadBytes;

  /** Speed pass 5: the date of the autosave that the worker has made ready, or is about to. */
  const preparedRef = useRef<string | null>(null);

  /** `row`: the save as a list showed it (it may lie in another place by now). */
  const doLoad = useCallback(
    async (slot: string, label = slot, row?: SaveRow) => {
      setOpening(null);
      const explain = async (place: string, reason: string) => {
        setDialog(null);
        setRecover({ reason, ...(await findGoodAutosave(place, label)) });
      };
      let stored: StoredSave | undefined;
      try {
        stored = await (row ? getListed(row) : getSave(slot));
      } catch (e) {
        // The browser itself cannot read it. (Before, nothing happened at all.)
        return explain(slot, e instanceof Error ? e.message : String(e));
      }
      if (!stored) {
        setDialog(null);
        flash(t('status.loadFailed', { reason: 'missing' }));
        return;
      }
      const ready = stored.savedAt === preparedRef.current;
      const failed = await loadBytes(stored.bytes, label, '', ready);
      if (failed) await explain(stored.slot, failed);
    },
    [loadBytes, flash, findGoodAutosave],
  );

  const doImport = useCallback(
    async (file: File) => {
      await loadBytes(new Uint8Array(await file.arrayBuffer()), file.name, 'status.importFailed');
    },
    [loadBytes],
  );

  const doExport = useCallback(async () => {
    if (!game) return null;
    const { bytes } = await worker.save(__GAME_VERSION__);
    const who = game.playerFactionId ?? 'observer';
    const file = `anno-mundi-${who}-${game.year}${game.season ? `-${game.season}` : ''}.json.gz`;
    downloadSave(bytes, file);
    const said = t('status.exported', { file });
    flash(said);
    return said;
  }, [game, worker, flash]);

  // ---- There is no map to show (MapTrouble): the games can still be taken along ----
  const [troubleSaves, setTroubleSaves] = useState<SaveRow[]>([]);
  const [troubleSaid, setTroubleSaid] = useState<string | null>(null);
  const inTrouble = trouble !== null;
  useEffect(() => {
    setTroubleSaid(null);
    if (!inTrouble) return;
    let live = true;
    void listSaves()
      .then((rows) => live && setTroubleSaves(rows))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [inTrouble]);
  const tellInTrouble = (work: Promise<string | null>) =>
    void work
      .catch((e: unknown) =>
        t('mapTrouble.notSaved', { reason: e instanceof Error ? e.message : String(e) }),
      )
      .then(setTroubleSaid);
  const tryMapAgain = () => {
    // Nothing is under way on this page yet, and a file that did not come may be one that the website
    // has in a newer version only: the page is loaded afresh.
    if (!hadMap.current && !gameShown && !netRef.current) return window.location.reload();
    setTrouble((now) => now && { ...now, trying: true });
    setMapTry((n) => n + 1);
  };
  const saveInTrouble = () =>
    tellInTrouble(
      (async () => {
        if (!game) return null;
        const realm = game.playerFactionId ? nameOfFaction(game.playerFactionId) : null;
        const season = game.season ? t(`top.season.${game.season}`) : null;
        const said = await doSave(defaultSaveName(game.year, season, realm, await saveNames()));
        setTroubleSaves(await listSaves());
        return said;
      })(),
    );
  const exportInTrouble = () => tellInTrouble(doExport());
  const downloadInTrouble = (row: SaveRow) =>
    tellInTrouble(
      (async () => {
        const stored = await getListed(row);
        if (!stored) throw new Error('missing');
        const name = slotLabel(
          row.slot,
          troubleSaves.map((s) => s.slot),
        );
        const file = `anno-mundi-${fileName(name)}-${row.year}-turn-${row.turn}.json.gz`;
        downloadSave(stored.bytes, file);
        return t('status.exported', { file });
      })(),
    );

  const doDelete = useCallback(async (row: SaveRow) => {
    await deleteListed(row);
    setSlots(await listSaves());
  }, []);

  // Keyboard (Phase 12b): every shortcut goes through the player's key map (keymap.ts).
  const pickSettlement = (id: string) => {
    setArmySel(null);
    setFleetSel(null);
    setAgentSel(null);
    setSelected(id);
    const tile = mapMeta.settlements[id];
    if (tile) viewRef.current?.centerOn(tile.col, tile.row);
    focusFirstIn('[data-testid="settlement-panel"]');
  };
  /**
   * An idle army; one that is aboard is reached through its fleet. Selected and shown at once,
   * without asking the worker: the map must not move under an order given right after.
   */
  const pickIdleArmy = (id: string) => {
    const a = game?.idleArmies.find((x) => x.id === id);
    if (!a) return;
    if (!a.aboard) {
      pickArmy(id, a);
      return;
    }
    setSelected(null);
    setArmySel(null);
    setAgentSel(null);
    setFleetSel(a.aboard.fleet);
    viewRef.current?.centerOn(a.col, a.row);
  };
  const pickIdleAgent = (id: string) => {
    setSelected(null);
    setArmySel(null);
    setFleetSel(null);
    setAgentSel(id);
    const at = game?.idleAgents.find((x) => x.id === id);
    if (at) viewRef.current?.centerOn(at.col, at.row);
  };
  const pickArmy = (id: string, at?: { col: number; row: number }) => {
    setSelected(null);
    setFleetSel(null);
    setAgentSel(null);
    setArmySel(id);
    if (at) viewRef.current?.centerOn(at.col, at.row);
    focusFirstIn('[data-testid="army-panel"]');
  };
  const cycle = <T,>(list: readonly T[], at: number, dir: 1 | -1): T | undefined =>
    list[at < 0 ? (dir > 0 ? 0 : list.length - 1) : (at + dir + list.length) % list.length];
  const toggleMap = (m: MapMode) => setMapMode((now) => (now === m ? 'land' : m));
  const runAction = (a: ActionId) => {
    const g = gameRef.current;
    const mine = g?.playerFactionId ?? null;
    switch (a) {
      case 'endTurn':
        void endTurn();
        break;
      case 'political':
        toggleMap('political');
        break;
      case 'relationsMap':
        toggleMap('relations');
        break;
      case 'cultureMap':
        toggleMap('culture');
        break;
      case 'trade':
        if (mine) setShowTrade((v) => !v);
        break;
      case 'idle':
        if (mine) setShowIdle((v) => !v);
        break;
      case 'family':
        if (mine) void openFamily();
        break;
      case 'diplomacy':
        if (mine) void openDiplomacy();
        break;
      case 'tech':
        if (mine) void openTech();
        break;
      case 'ambitions':
        if (mine) void openAmbitions();
        break;
      case 'religion':
        if (mine) void openReligion();
        break;
      case 'wonders':
        void openWonders();
        break;
      case 'faithMap':
        toggleMap('faith');
        break;
      case 'ledger':
        if (mine) void openLedger();
        break;
      case 'chronicle':
        if (mine) void openChronicle();
        break;
      case 'outliner':
        if (mine) toggleOutliner();
        break;
      case 'encyclopedia':
        setDialog('encyclopedia');
        break;
      case 'keys':
        keysFromSettings.current = false;
        setDialog('keys');
        break;
      case 'settings':
        setDialog('settings');
        break;
      case 'save':
        if (g) setDialog('save');
        break;
      case 'debug':
        setDebug((d) => !d);
        break;
      case 'nextSettlement':
      case 'prevSettlement': {
        if (!g || !mine) break;
        const own = Object.keys(g.owners)
          .filter((id) => g.owners[id] === mine && !g.dormant.includes(id))
          .sort((x, y) => nameOf(x).localeCompare(nameOf(y)) || (x < y ? -1 : 1));
        const next = cycle(own, own.indexOf(selected ?? ''), a === 'nextSettlement' ? 1 : -1);
        if (next) pickSettlement(next);
        break;
      }
      case 'nextArmy':
      case 'prevArmy':
        if (!mine) break;
        void worker.armies().then((list) => {
          const own = list.filter((x) => x.owner === mine && !x.id.startsWith('fleet_'));
          const next = cycle(
            own,
            own.findIndex((x) => x.id === armySel),
            a === 'nextArmy' ? 1 : -1,
          );
          if (next) pickArmy(next.id, next);
          else flash(t('army.noneOwn'));
        });
        break;
      case 'nextIdle': {
        if (!g || !mine) break;
        const items = [
          ...g.idle.map((x) => ({ kind: 'settlement' as const, id: x.id, at: x.id })),
          ...g.idleArmies.map((x) =>
            x.aboard
              ? { kind: 'fleet' as const, id: x.id, at: x.aboard.fleet }
              : { kind: 'army' as const, id: x.id, at: x.id },
          ),
          ...g.idleAgents.map((x) => ({ kind: 'agent' as const, id: x.id, at: x.id })),
        ];
        const chosen = { settlement: selected, army: armySel, fleet: fleetSel, agent: agentSel };
        const at = items.findIndex((x) => x.at === chosen[x.kind]);
        const next = cycle(items, at, 1);
        if (!next) flash(t('idle.nothing'));
        else if (next.kind === 'settlement') pickSettlement(next.id);
        else if (next.kind === 'agent') pickIdleAgent(next.id);
        else pickIdleArmy(next.id);
        break;
      }
      case 'moveArmy': {
        const field = document.getElementById('army-move-target');
        if ((army?.isMine || troopsNow()) && field) field.focus();
        else flash(t('army.pickFirst', { key: keyLabel(keyMapRef.current.nextArmy) }));
        break;
      }
      default:
        break;
    }
  };
  const keyHandler = useRef<(e: KeyboardEvent) => void>(() => {});
  keyHandler.current = (e: KeyboardEvent) => {
    // (Speed pass 5: a loading picture stays until the map has drawn the game. The game behind it
    // is there already, and must not take an impatient key for an order.)
    // (Nor behind the hand-over card: it would be the next player's, who has seen nothing yet.)
    // (Nor behind the message that there is no map.)
    if (screenRef.current !== 'game' || loading || handover || trouble) return;
    // Phase 12b: Escape closes an open tooltip card before anything else.
    if (e.key === 'Escape' && closeTopTip()) return;
    // Review Q18: Escape closes the Idle list too, once nothing is selected.
    if (
      e.key === 'Escape' &&
      showIdle &&
      !dialog &&
      !battle &&
      !report &&
      !(selected || armySel || agentSel || fleetSel)
    ) {
      setShowIdle(false);
      return;
    }
    handleGameKey(e, {
      map: keyMapRef.current,
      dialog,
      overlay: !!battle || !!report,
      selection: !!(selected || armySel || agentSel || fleetSel),
      summary: !!summary,
      run: runAction,
      closeOverlay: () => {
        if (battle) setBattle(null);
        else setReport(null);
      },
      closeDialog: () => {
        if (dialog === 'credits') setDialog(creditsBack.current);
        else if (dialog === 'keys' && keysFromSettings.current) setDialog('settings');
        else setDialog(null);
      },
      deselect: () => {
        setSelected(null);
        setArmySel(null);
        setFleetSel(null);
        setAgentSel(null);
      },
      closeSummary: () => setSummary(null),
    });
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => keyHandler.current(e);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const keyRows = useMemo(
    () =>
      ACTIONS.map((a) => ({
        id: a.id,
        group: a.group,
        label: t(a.label),
        key: keyLabel(keyMap[a.id]),
        also: ('aliases' in a ? a.aliases : []).map(keyLabel).join(' / '),
      })),
    [keyMap],
  );
  // Phase 16a: problem reports (opt-in): a notice when something goes wrong, and the report.
  const [errorNotice, setErrorNotice] = useState(false);
  const [problem, setProblem] = useState<{ text: string; url: string } | null>(null);
  // Phase 16b: achievements just earned (the notice) and the window's rows.
  const clearAchNotice = useCallback(() => setAchNotice([]), []);
  const achievementRows = useCallback((): AchievementRowView[] => {
    const earned = loadEarned();
    return achievementDefs.map((a) => {
      const e = earned[a.id];
      return {
        id: a.id,
        group: a.group,
        title: a.title,
        text: a.text,
        earned: e
          ? `${factionById.get(e.realm)?.name ?? e.realm}, ${e.year}, ${t(`difficulty.${e.difficulty}`)}`
          : null,
      };
    });
  }, []);
  const offerReports = settings.offerReports;
  useEffect(
    () =>
      onError(() => {
        if (offerReports) setErrorNotice(true);
      }),
    [offerReports],
  );
  const openReport = useCallback(async () => {
    setErrorNotice(false);
    const hash = game ? await worker.stateHash().catch(() => null) : null;
    const err = lastError();
    const text = buildReport(err, {
      version: __GAME_VERSION__,
      browser: browserName(navigator.userAgent),
      map: `3d · ${settings.graphics}`,
      scenario: scenario.id,
      seed: game?.seed ?? null,
      pacing: game?.pacing ?? null,
      turn: game?.turn ?? null,
      realm: game?.playerFactionId ?? null,
      stateHash: hash,
    });
    setProblem({ text, url: issueUrl(err, text) });
  }, [game, worker, settings.graphics]);

  const helpKeys = useMemo(
    () => Object.fromEntries(ACTION_IDS.map((id) => [id, keyLabel(keyMap[id])])),
    [keyMap],
  );
  const assignFromKey = useCallback((id: string, e: KeyboardEvent): string | null => {
    const key = keyFromEvent(e);
    const def = ACTIONS.find((a) => a.id === id);
    if (!key || !def) return null;
    const action = def.id;
    const current = keyMapRef.current;
    const label = t(def.label);
    if (current[action] === key) return t('keys.remap.same', { action: label, key: keyLabel(key) });
    const r = assignKey(current, action, key);
    if (!r) return t('keys.remap.reserved', { key: keyLabel(key) });
    keyMapRef.current = r.map;
    saveKeyMap(r.map);
    setKeyMap(r.map);
    const other = r.swapped ? ACTIONS.find((a) => a.id === r.swapped) : undefined;
    return other
      ? t('keys.remap.swapped', {
          action: label,
          key: keyLabel(key),
          other: t(other.label),
          old: keyLabel(current[action]),
        })
      : t('keys.remap.assigned', { action: label, key: keyLabel(key) });
  }, []);
  const resetKeys = useCallback(() => {
    keyMapRef.current = DEFAULT_KEYMAP;
    saveKeyMap(DEFAULT_KEYMAP);
    setKeyMap(DEFAULT_KEYMAP);
  }, []);

  useEffect(() => {
    if (!debug) return;
    const id = window.setInterval(() => {
      const v = viewRef.current;
      if (v) setStats({ ...v.getStats(), ppt: v.getCamera().ppt });
    }, 500);
    return () => window.clearInterval(id);
  }, [debug]);
  // The state hash is worked out only while the debug overlay shows it (speed pass).
  const [debugHash, setDebugHash] = useState<string | null>(null);
  const revisionNow = game?.revision ?? -1;
  useEffect(() => {
    if (!debug || revisionNow < 0) return;
    let live = true;
    void worker.stateHash().then((h) => {
      if (live) setDebugHash(h);
    });
    return () => {
      live = false;
    };
  }, [debug, revisionNow, worker]);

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
      color: factionColor(id),
      treasury: fs.treasury,
      incomePerTurn: fs.incomePerTurn,
      expensesPerTurn: fs.expensesPerTurn,
      parts: fs.parts,
    };
  }, [game]);

  // ---- Phase 11: the front door and the sound ----
  const screenRef = useRef(screen);
  screenRef.current = screen;
  const gameRef = useRef(game);
  gameRef.current = game;

  // Browsers allow sound only after the first click or key press.
  useEffect(() => {
    const unlock = () => {
      audio.unlock();
      setSoundOn(true);
    };
    window.addEventListener('pointerdown', unlock, { capture: true });
    window.addEventListener('keydown', unlock, { capture: true });
    return () => {
      window.removeEventListener('pointerdown', unlock, { capture: true });
      window.removeEventListener('keydown', unlock, { capture: true });
    };
  }, []);
  useEffect(() => audio.setSettings(audioSettings), [audioSettings]);
  const changeAudio = useCallback((next: AudioSettings) => {
    saveAudioSettings(next);
    setAudioSettingsState(next);
  }, []);
  // Every button answers with a sound; a button may name its own (data-sound).
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const el = (e.target as HTMLElement | null)?.closest('button, summary, [role="button"]');
      if (!el || (el as HTMLButtonElement).disabled) return;
      const named = el.getAttribute('data-sound');
      audio.play(
        named && (SOUND_EVENTS as readonly string[]).includes(named)
          ? (named as SoundEvent)
          : 'click',
      );
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, []);
  useEffect(() => {
    if (
      dialog === 'diplomacy' ||
      dialog === 'family' ||
      dialog === 'tech' ||
      dialog === 'ambitions' ||
      dialog === 'religion' ||
      dialog === 'wonders' ||
      dialog === 'ledger' ||
      dialog === 'chronicle' ||
      dialog === 'encyclopedia'
    )
      audio.play('open');
  }, [dialog]);
  useEffect(() => {
    if (story) audio.play('event');
  }, [story?.key]);
  // Phase 13b: the battle page shows the generals of the armies that fought, if they still exist
  // (otherwise the page falls back to the realm's ruler or its emblem).
  useEffect(() => {
    setReportGenerals(null);
    if (!report?.full) return;
    let live = true;
    const look = (id: string | null | undefined) =>
      id ? worker.armyDetail(id).then((d) => d?.general ?? null) : Promise.resolve(null);
    // Review B3: a town's own garrison was led by its governor (or an unnamed captain).
    const lookDefender = () =>
      report.defenderArmy
        ? look(report.defenderArmy)
        : report.settlement && report.defender.owner
          ? worker.governorView(report.settlement, report.defender.owner)
          : Promise.resolve(null);
    void Promise.all([look(report.attackerArmy), lookDefender()]).then(([attacker, defender]) => {
      if (live) setReportGenerals({ attacker, defender });
    });
    return () => {
      live = false;
    };
  }, [report, worker]);
  // A battle report opens with a short cue by its outcome and size.
  useEffect(() => {
    if (!report) return;
    const men = (side: BattleReportView['attacker']) => side.units.reduce((n, u) => n + u.men, 0);
    const big = men(report.attacker) + men(report.defender) >= 4000;
    audio.sting(
      report.mineWon === null ? 'draw' : report.mineWon ? 'win' : 'loss',
      big ? 'large' : 'small',
    );
  }, [report]);

  // Music follows the land under the camera (after a few seconds there) and the player's fortunes;
  // the background sound follows what the camera sees. Twice a second.
  const musicRegion = useRef<{ committed: Region | null; pending: Region | null; since: number }>({
    committed: null,
    pending: null,
    since: 0,
  });
  useEffect(() => {
    const id = window.setInterval(() => {
      const view = viewRef.current;
      if (!view) return;
      const cam = view.getCamera();
      const here = regionNear(cam.cx, cam.cy, map.cols);
      const g = gameRef.current;
      const mine = regionOfFaction(g?.playerFactionId ?? null);
      const scr = screenRef.current;
      const want: Region | null =
        scr === 'choose'
          ? (regionOfFaction(choiceRef.current) ?? here)
          : scr === 'tour'
            ? (regionOfFaction(tourRef.current?.faction ?? null) ?? here)
            : scr === 'title'
              ? (here ?? 'byzantine')
              : cam.ppt >= 5
                ? (here ?? mine)
                : (mine ?? here);
      const m = musicRegion.current;
      const now = performance.now();
      if (previewRef.current) {
        audio.setMusic(previewRef.current as Region, 'peace');
        m.committed = previewRef.current as Region;
        return;
      }
      if (want !== m.committed) {
        if (m.pending !== want) {
          m.pending = want;
          m.since = now;
        }
        // In the game the music waits a few seconds before following the camera elsewhere.
        if (scr !== 'game' || m.committed === null || now - m.since > 6000) m.committed = want;
      } else m.pending = null;
      audio.setMusic(m.committed, scr === 'game' ? moodOf(g) : 'title');
      // (Speed pass 5: background sound that nobody can hear is not worked out. The music follows the
      // land all the same, so that the right one plays when the sound is turned up again.)
      if (!audio.heard.ambience) return;
      audio.updateAmbience(
        listenerFor(
          map,
          cam,
          g?.season ?? null,
          g?.winterSeverity ?? 0,
          scr === 'game' ? armiesRef.current : [],
          scr === 'game' ? (g?.moods ?? {}) : {},
        ),
        scr === 'title' ? TITLE_LOOPS : undefined,
      );
    }, 500);
    return () => window.clearInterval(id);
  }, [map]);
  const previewRef = useRef(previewRegion);
  previewRef.current = dialog === 'settings' ? previewRegion : null;
  const choiceRef = useRef(choice);
  choiceRef.current = choice;
  const tourRef = useRef(tour);
  tourRef.current = tour;

  // The title screen: a slow flight over the world; the realm choice shows the political map.
  // (Speed pass 5: a layout effect. The title is there before the map now, and a save asked for
  // meanwhile could come between the drawing that knows of the map and the flight that it begins:
  // the game then opened on a flight round the world that never ended. A game ends it in any case,
  // unless it is the flight of its own cinematic.)
  useLayoutEffect(() => {
    if (!mapReady) return;
    const v = viewRef.current;
    v?.setCinematic?.(screen === 'title' ? 'title' : screen === 'tour' ? 'tour' : null);
    if (screen === 'title') v?.flyTo?.(TITLE_STOPS, { sec: 16, loop: true, locked: true });
    else if (screen === 'choose' || (screen === 'game' && !cineRef.current)) v?.stopFlight?.();
  }, [screen, mapReady]);
  useEffect(() => {
    if (screen !== 'title') return;
    let shown = true;
    // If the browser cannot read the newest one, Continue explains it and offers the next best.
    const newest = getSave(AUTOSAVE).catch(async () => {
      const [good] = await autosaves();
      if (good) setContinueInfo(`${dateText(good)} · ${t('top.turn', { turn: good.turn })}`);
      return null;
    });
    void newest.then(async (a) => {
      if (a === null) return;
      setContinueInfo(a ? `${dateText(a)} · ${t('top.turn', { turn: a.turn })}` : null);
      if (!a || a.savedAt === preparedRef.current) return;
      // Speed pass 5: Continue is the likely choice, so this save is unpacked here, bit by bit, and
      // read by the worker in moments when it is asked nothing. (If it cannot be: as before.)
      const pause = () => new Promise((go) => window.setTimeout(go));
      const text = await browserUnpack(a.bytes, pause).catch(() => null);
      if (!text || !shown) return;
      preparedRef.current = a.savedAt;
      void worker.prepare(
        Comlink.transfer(a.bytes, [a.bytes.buffer as ArrayBuffer]),
        Comlink.transfer(text, [text.buffer]),
      );
    });
    return () => {
      shown = false;
    };
  }, [screen, worker]);
  // Choosing a realm flies to its capital.
  useEffect(() => {
    if (screen !== 'choose' || !choice) return;
    const cap = mapMeta.settlements[factionById.get(choice)?.capital ?? ''];
    if (cap)
      viewRef.current?.flyTo?.([{ col: cap.col, row: cap.row, ppt: REALM_PPT }], { sec: 2.4 });
  }, [choice, screen, mapReady]);

  // A window lies over the captions: they wait behind it.
  const covered = !!(dialog || battle || report || (game?.outcome && !endSeen));
  // The wonders are visited after the turn's alarms: a war may want the coin more.
  // (Before the page is painted, or the turn's report would show for a blink first.)
  const alarmed = warAlerts.length + fallen.length + attacks.length > 0;
  useLayoutEffect(() => {
    if (!visits.length || cine || alarmed || covered || handover || screen !== 'game') return;
    setVisits([]);
    // (Not in the tutorial, whose own steps lead the way.)
    if (!tutorial || tutorial.hidden) playStops(visits);
  }, [visits, cine, alarmed, covered, handover, screen, tutorial, playStops]);
  // The words of a visit to a wonder follow the treasury. A moment ends by itself, but one with an
  // order to give waits for the answer.
  const coin = (me && game?.factions[me]?.treasury) || 0;
  const visited = cine?.wonder;
  const cineWords = useMemo(() => (visited ? wonderCaption(visited, coin) : null), [visited, coin]);
  const canOrder = !!cineWords?.order;
  useEffect(() => {
    if (!cine || canOrder || covered) return;
    const id = window.setTimeout(endCinematic, cine.ms);
    return () => window.clearTimeout(id);
  }, [cine, canOrder, covered, endCinematic]);
  const orderVisited = () => {
    if (!me || !cine || !visited?.next) return;
    if (cineOrdered.current === cine || performance.now() < cineDeaf.current) return;
    cineOrdered.current = cine;
    const given = t('cinematic.wonder.given', { town: visited.townName, wonder: visited.name });
    void send({
      type: 'WorkOnMonument',
      factionId: me,
      settlementId: visited.town,
      action: visited.next.action,
    })
      .then((ok) => ok && flash(given))
      .finally(() => {
        // (The answer first: the next visit depends on the coin that is left. Unless the player has
        // gone on already.)
        if (cineRef.current === cine) endCinematic();
      });
  };

  // Phase 14b: Escape skips a cinematic before any other key handler sees it.
  useEffect(() => {
    if (!cine || covered) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopImmediatePropagation();
      endCinematic();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [cine, covered, endCinematic]);

  const startTutorial = useCallback(() => {
    if (scenario.id !== TUTORIAL_SCENARIO) {
      leaveFor(`scenario=${TUTORIAL_SCENARIO}&tutorial=1`);
      return;
    }
    setDialog(null);
    setScreen('game');
    setMapMode('land');
    void behindPicture(async () => {
      await startGame(TUTORIAL_SEED, 2, TUTORIAL_FACTION);
      setTutorial(TUTORIAL_START);
    });
  }, [startGame]);

  /** Counts the loading pictures (Enter pressed twice on Continue: the later one counts). */
  const loadings = useRef(0);
  /**
   * Shows a loading picture while `work` brings a game up. Speed pass 5: it goes as soon as the map
   * has drawn that game (it used to stay for a fixed 0.8 to 1.8 s).
   */
  const withLoading = useCallback(async (work: () => Promise<void>) => {
    const mine = ++loadings.current;
    setLoading((v) => v ?? pickVignette());
    const after = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
    const least = after(LOADING_LEAST_MS);
    try {
      await work();
      if (mine !== loadings.current) return;
      const settled = new Promise<void>((done) => setSettling({ done }));
      await Promise.race([settled, after(LOADING_MOST_MS)]);
      await least;
    } finally {
      if (mine === loadings.current) {
        setSettling(null);
        setLoading(null);
      }
    }
  }, []);
  /**
   * The ways into a game that show no picture once the map is there: the tutorial, a save from the
   * list, a game that its host begins. Speed pass 5: as long as nothing is to be seen of the first
   * map they wait behind one too, or the game's bars and cards would stand round a black hole. (Not
   * a save that is to be hosted: it opens its lobby.)
   */
  const behindPicture = useCallback(
    (work: () => Promise<void>) =>
      hostRef.current?.dataset.map || hostingSavedRef.current ? work() : withLoading(work),
    [withLoading],
  );
  // (Below all that tells the map something: by the time this runs, it has been asked for.)
  useEffect(() => {
    if (!settling) return;
    // Nothing has come of it: a save that cannot be read leaves the title as it was, and a host who
    // cannot begin the game leaves the lobby.
    if (!gameShown) return settling.done();
    // There is no map: the message that says so is in front, and no picture stays for ever.
    if (trouble && !trouble.trying) return settling.done();
    if (!mapReady) return;
    let live = true;
    // (The map may build in bigger pieces from here on: nobody sees it.)
    void viewRef.current?.settled(true);
    // The worker answers in the order it is asked, so with this answer the map knows everything.
    void worker
      .seats()
      .catch(() => null)
      .then(() => viewRef.current?.settled(true))
      .then(() => {
        if (!live) return;
        // (It is not to come in softly any more: the picture in front of it goes now.)
        if (hostRef.current) hostRef.current.dataset.map = 'now';
        settling.done();
      });
    return () => {
      live = false;
    };
  }, [settling, gameShown, mapReady, worker, trouble]);
  // A new map comes in softly (global.css) once it has drawn a whole picture, with the borders of
  // the first game on it. That game is not waited for long: the map is worth seeing without it.
  const gameThere = game !== null;
  useEffect(() => {
    const host = hostRef.current;
    const view = viewRef.current;
    if (!mapReady || !host || !view) return;
    const show = () =>
      void view.settled(false).then(() => {
        if (viewRef.current !== view) return;
        host.dataset.map ??= 'softly';
        setTrouble((now) => (now?.kind === 'slow' ? null : now));
      });
    if (gameThere) return show();
    const limit = setTimeout(show, FIRST_GAME_MS);
    return () => clearTimeout(limit);
  }, [mapReady, gameThere]);
  // Nothing may stay dark without a word: a map that hangs is told of as one that failed is.
  const mapAwaited = trouble === null || trouble.trying;
  useEffect(() => {
    if (!mapAwaited) return;
    let waited = 0;
    const beat = setInterval(() => {
      if (document.hidden) return;
      waited = hostRef.current?.dataset.map ? 0 : waited + 1;
      if (waited >= SLOW_MAP_S) setTrouble({ kind: 'slow', reason: null, trying: false });
    }, 1000);
    return () => clearInterval(beat);
  }, [mapAwaited, mapTry]);

  const beginChronicle = useCallback(
    async (c: ChooserStart) => {
      const lead = c.factions[0]!;
      setTutorial(null);
      // (Speed pass 5: all of it behind the loading picture, so that it goes from a finished view.)
      await withLoading(async () => {
        await startGame(
          c.seed,
          c.pacing,
          lead,
          c.difficulty,
          c.campaign,
          c.factions.slice(1),
          c.historicalMaps,
          c.turnLimitSec,
        );
        setMapMode('land');
        // Review 4a: a single-player campaign opens with "Your chronicle begins".
        if (c.factions.length === 1) {
          const a = await worker.ambitions().catch(() => null);
          setOpening(
            (a?.rows ?? [])
              .filter((r) => r.open)
              .slice(0, 4)
              .map((r) => r.title),
          );
        } else setOpening(null);
        const card = realmCards.get(lead);
        if (c.tour && card && card.tour.length) {
          setTour({ faction: lead, stops: card.tour, index: 0 });
          setScreen('tour');
        } else setScreen('game');
      });
    },
    [startGame, withLoading, worker],
  );

  // ---- Multiplayer online (19 December 2026) ----

  /** A reason from the relay or the host, in plain words. */
  const netReason = useCallback((reason: string): string => {
    const known: Record<string, string> = {
      version: 'mp.r.version',
      full: 'mp.r.full',
      'game full': 'mp.r.full',
      'no game with this code': 'mp.r.noGame',
      'code in use': 'mp.r.codeInUse',
      'that seat is taken': 'mp.r.seatTaken',
      'another player has this realm': 'mp.r.realmTaken',
      'no connection': 'mp.r.noConnection',
      'not your realm': 'mp.r.notYourRealm',
      [TURN_OVER]: 'mp.r.turnOver',
      'the host did not answer': 'mp.r.noAnswer',
      'the host is away': 'mp.r.hostAway',
    };
    return known[reason] ? t(known[reason]) : reason;
  }, []);

  /** Everything a new or received game needs before play (as `startGame` does). */
  const enterOnlineGame = useCallback(async () => {
    const v = await worker.view();
    // (Left meanwhile, or the host could not begin it after all.)
    const net = netRef.current;
    if (!net || (net.role === 'guest' && !net.session.playing)) return;
    setGame(v);
    lastTurn.current = null;
    forgetGame();
    setHandover(null);
    setEndSeen(false);
    setSelected(null);
    setArmySel(null);
    setSummary(null);
    setOpening(null);
    setTutorial(null);
    setMapMode('land');
    setNetProblem(null);
    viewRef.current?.stopFlight?.();
    setScreen('game');
    const cap = v.playerFactionId
      ? mapMeta.settlements[factionById.get(v.playerFactionId)?.capital ?? '']
      : undefined;
    if (cap) viewRef.current?.centerOn(cap.col, cap.row, 10);
    flash(t('mp.n.started'));
  }, [worker, flash]);

  /**
   * Leaves the online game, if there is one; to the others it is as if this page were closed.
   * Whoever gives the game worker another game waits for the answer first (null: nothing to wait
   * for). Before, a campaign loaded in the middle of an online game was played on by that game,
   * turn after turn, and autosaved.
   */
  const leaveOnline = useCallback((): Promise<unknown> | null => {
    // (Goes up without a game too: one that is still being opened or joined comes too late now.)
    netRun.current++;
    const net = netRef.current;
    if (net) {
      retryRef.current?.stop();
      net.session.close();
      netStill.current = net.session.idle();
      netRef.current = null;
      lineLost.current = false;
      setNetRole(null);
      setLobby(null);
      setTurnStatus(null);
      setNetProblem(null);
    }
    return netStill.current;
  }, []);

  // The session's hooks reach the newest functions through a ref.
  const netHooksRef = useRef<Hooks<ResolveResult>>({});
  /** The online game being entered (the host's loading picture waits for it). */
  const entering = useRef<Promise<void> | null>(null);
  netHooksRef.current = {
    lobby: (l) => setLobby(l),
    started: () => {
      // (The host waits behind a picture already: `netBegin`.)
      const guest = netRef.current?.role === 'guest';
      entering.current = guest ? behindPicture(enterOnlineGame) : enterOnlineGame();
    },
    // Speed pass 5: once for all the orders that others gave in the last moment (net/session.ts).
    refresh: async () => {
      const v = await worker.viewSince(gameRef.current?.revision ?? -1);
      if (v) {
        // (At once, not with the next drawing: a new turn is told from what the page knows now.)
        gameRef.current = v;
        setGame(v);
      }
      // Owner request (22 December 2026): another player's proposal, answer or war shows at once:
      // a card for a new offer, and an open Diplomacy window brought up to date.
      void checkOffers();
      if (dialog === 'diplomacy') {
        void worker.relations().then(setRelations);
        void worker.sanctioned().then(setSanctioned);
        if (realm) void worker.dealOptions(realm).then(setDealOpts);
      }
    },
    status: (st) => setTurnStatus({ s: st, at: Date.now() }),
    resolved: (r) => {
      setBusy(true);
      void finishTurn(r).finally(() => setBusy(false));
    },
    succeed: (plan) => void takeOverRef.current(plan),
    notice: (n: Notice) => {
      if (n.kind === 'refused') {
        setNetProblem(netReason(n.reason));
        return;
      }
      if (n.kind === 'lost') {
        lineLost.current = true;
        setNetProblem(t('mp.n.reconnecting'));
        retryRef.current?.start();
        return;
      }
      // Speed pass 5: the line may be dead. It is opened anew, and the player hears of it only if
      // that does not work at the first try.
      if (n.kind === 'silent') return retryRef.current?.start();
      if (n.kind === 'cancelled') {
        setTurnStatus(null);
        setMapMode('political');
        setScreen('choose');
        setNetProblem(t('mp.n.cancelled'));
        return;
      }
      if (n.kind === 'hostLeft') setNetProblem(t('mp.n.hostLeft'));
      // (`resynced`: a whole game that could not be read was told of, and the next one is there.)
      if (n.kind === 'hostBack' || n.kind === 'resynced') setNetProblem(null);
      flash(t(`mp.n.${n.kind}`, 'name' in n ? { name: n.name } : {}));
    },
  };
  /** The hooks for a session about to begin. They fall silent when its game is left. */
  const netHooks = useCallback((): Hooks<ResolveResult> => {
    const run = netRun.current;
    const now = (): Hooks<ResolveResult> => (run === netRun.current ? netHooksRef.current : {});
    return {
      lobby: (l) => now().lobby?.(l),
      started: () => now().started?.(),
      refresh: () => now().refresh?.(),
      status: (st) => now().status?.(st),
      resolved: (r) => now().resolved?.(r),
      notice: (n) => now().notice?.(n),
      succeed: (plan) => now().succeed?.(plan),
    };
  }, []);

  // Speed pass 5: a window or panel just opened shows what others have ordered up to now.
  useEffect(
    () => netRef.current?.session.refresh(),
    [dialog, selected, armySel, fleetSel, agentSel],
  );

  /**
   * Owner request (24 December 2026): the host has gone for good and this player is next in line:
   * this laptop becomes the host, under the same code, and everyone carries on with its game.
   */
  const takeOverRef = useRef(async (_plan: Succession) => {});
  takeOverRef.current = async (plan: Succession) => {
    const net = netRef.current;
    const url = relayUrl();
    if (!net || net.role !== 'guest' || !url) return;
    let link;
    try {
      link = await connect(url, net.code, 'host', plan.key, TAKE_OVER_MS);
    } catch {
      // Another player took over first (or the host came back): this laptop stays a guest.
      return;
    }
    if (netRef.current !== net) {
      link.close();
      return;
    }
    const lobbyOptions = net.session.lobby?.options;
    const session = new HostSession<CommandResult, ResolveResult>({
      link,
      engine: workerEngine(worker),
      hooks: netHooks(),
      version: __GAME_VERSION__,
      clock: browserClock,
      hostName: mpName,
      options: lobbyOptions ?? {
        difficulty: 'normal',
        campaign: 'long',
        pacing: 2,
        seed: randomSeed(),
        historicalMaps: true,
        turnLimitSec: 0,
      },
      realmOk: () => false,
      key: plan.key,
      hostToken: tokenFor(net.code, newSecret),
      takeover: plan,
    });
    netRef.current = { role: 'host', session, code: net.code, key: plan.key };
    // (A try to open the old line may still be under way. It says nothing about this one: were it
    // to end after this line is lost too, that would count as found, and nobody would open it.)
    retryRef.current?.stop();
    net.session.close(true);
    setNetRole('host');
    setNetProblem(null);
    await session.resume(net.session.idle());
    if (netRef.current?.session === session) flash(t('mp.n.youHost'));
  };

  /** After a dropped connection: one try to open it again; true when nothing is left to try. */
  const reconnectRef = useRef(async (_failed: number) => true);
  reconnectRef.current = async (failed: number) => {
    const net = netRef.current;
    const url = relayUrl();
    if (!net || !url) return true;
    const found = await openAgain(url, net, browserClock, failed);
    if (netRef.current !== net) {
      if (found && found !== 'fine') found.link.close();
      return true;
    }
    if (!found) {
      // The network is still down.
      lineLost.current = true;
      setNetProblem(t('mp.n.reconnecting'));
      return false;
    }
    if (found !== 'fine' && net.role === 'host' && found.role === 'guest') {
      // Owner request (24 December 2026): while this host was away another player took over;
      // this laptop comes back as a guest, to its own seat (speed pass 5: with its own game, and
      // is sent only what it has missed).
      const playing = net.session.asGuest();
      net.session.close();
      const session = new GuestSession<CommandResult, ResolveResult>({
        link: found.link,
        engine: workerEngine(worker),
        hooks: netHooks(),
        version: __GAME_VERSION__,
        name: mpName,
        token: tokenFor(net.code, newSecret),
        clock: browserClock,
        ...(net.session.started ? { playing } : {}),
      });
      netRef.current = { role: 'guest', session, code: net.code };
      setNetRole('guest');
      setNetProblem(null);
      flash(t('mp.n.nowGuest'));
    } else {
      if (found !== 'fine') net.session.relink(found.link);
      if (lineLost.current) {
        const hostAway = net.role === 'guest' && net.session.hostAway;
        setNetProblem(hostAway ? t('mp.n.hostLeft') : null);
        flash(t('mp.n.reconnected'));
      }
    }
    lineLost.current = false;
    return true;
  };
  /** The player has been told that the line is lost. */
  const lineLost = useRef(false);
  // Speed pass 5: the first try comes at once, the next after growing waits, for some minutes.
  const retryRef = useRef<Retry | null>(null);
  retryRef.current ??= new Retry({
    clock: browserClock,
    attempt: (failed) => reconnectRef.current(failed),
    givenUp: () => setNetProblem(t('mp.n.lost')),
  });
  // The network is back, or the page is shown again: a lost line is tried at once, and one that may
  // have died without a word (a laptop put to sleep) is looked at.
  useEffect(() => {
    const look = (e: Event) => {
      if (e.type === 'visibilitychange' && document.hidden) return;
      retryRef.current?.again();
      netRef.current?.session.check();
    };
    window.addEventListener('online', look);
    document.addEventListener('visibilitychange', look);
    return () => {
      window.removeEventListener('online', look);
      document.removeEventListener('visibilitychange', look);
    };
  }, []);

  /** Opens a game for others to join: a new one, or the saved game just loaded (`resumed`). */
  const hostOnline = useCallback(
    async (name: string, resumed: boolean) => {
      const url = relayUrl();
      if (!url) return;
      keepName(name);
      setMpName(name);
      setNetBusy(true);
      setNetProblem(null);
      try {
        const run = netRun.current;
        const key = newSecret();
        let code = newGameCode();
        let link;
        // A code already in use (very rare) is simply replaced.
        for (let i = 0; ; i++) {
          try {
            link = await connect(url, code, 'host', key);
            break;
          } catch (e) {
            if (i >= 3 || (e as Error).message !== 'code in use') throw e;
            code = newGameCode();
          }
        }
        const seats = resumed ? await worker.seats() : null;
        const saved = resumed ? (await worker.view()).hotseat.session : null;
        // (The player has given up waiting and opened a game of their own.)
        if (run !== netRun.current) return link.close();
        const session = new HostSession<CommandResult, ResolveResult>({
          link,
          engine: workerEngine(worker),
          hooks: netHooks(),
          version: __GAME_VERSION__,
          clock: browserClock,
          hostName: name,
          options: {
            difficulty: 'normal',
            campaign: 'long',
            pacing: 2,
            seed: randomSeed(),
            historicalMaps: true,
            turnLimitSec: saved?.turnLimitSec ?? 0,
          },
          realmOk: (id) => factionById.has(id) && realmChoices.some((r) => r.id === id),
          ...(seats ? { resumed: seats.players } : {}),
          // Owner request (24 December 2026): shared with the players so the game outlives the host.
          key,
          hostToken: tokenFor(code, newSecret),
        });
        netRef.current = { role: 'host', session, code, key };
        setNetRole('host');
        setNetCode(code);
        setLobby(session.lobbyFor(session.mySeat));
        setHotseatChoice(false);
        setChoice(null);
        setMapMode('political');
        setScreen('choose');
      } catch (e) {
        setNetProblem(netReason((e as Error).message));
      } finally {
        setNetBusy(false);
      }
    },
    [worker, netHooks, netReason],
  );

  const joinOnline = useCallback(
    async (typed: string, name: string) => {
      const url = relayUrl();
      const code = cleanCode(typed);
      if (!url) return;
      if (!isGameCode(code)) {
        setNetProblem(t('mp.r.badCode'));
        return;
      }
      keepName(name);
      setMpName(name);
      setNetBusy(true);
      setNetProblem(null);
      try {
        const run = netRun.current;
        const link = await connect(url, code, 'guest');
        if (run !== netRun.current) return link.close();
        const session = new GuestSession<CommandResult, ResolveResult>({
          link,
          engine: workerEngine(worker),
          hooks: netHooks(),
          version: __GAME_VERSION__,
          name,
          token: tokenFor(code, newSecret),
          clock: browserClock,
        });
        netRef.current = { role: 'guest', session, code };
        setNetRole('guest');
        setNetCode(code);
        setHotseatChoice(false);
        setChoice(null);
        setMapMode('political');
        setScreen('choose');
        // The join link is used once: a reload does not join again.
        const u = new URL(window.location.href);
        if (u.searchParams.has('join')) {
          u.searchParams.delete('join');
          window.history.replaceState(null, '', u.toString());
        }
      } catch (e) {
        setNetProblem(netReason((e as Error).message));
      } finally {
        setNetBusy(false);
      }
    },
    [worker, netHooks, netReason],
  );

  hostOnlineRef.current = hostOnline;
  const hostSetOptions = useCallback((o: LobbyOptionsView) => {
    const n = netRef.current;
    if (n?.role === 'host') n.session.setOptions(o);
  }, []);
  const netPick = useCallback((realm: string) => {
    const n = netRef.current;
    if (!n) return;
    if (n.role === 'host') setNetProblem(n.session.pick(realm));
    else {
      setNetProblem(null);
      n.session.pick(realm);
    }
  }, []);
  const netClaim = useCallback((seat: number) => {
    const n = netRef.current;
    if (!n) return;
    if (n.role === 'host') setNetProblem(n.session.claim(seat));
    else {
      setNetProblem(null);
      n.session.claim(seat);
    }
  }, []);
  const netBegin = useCallback(() => {
    const n = netRef.current;
    if (n?.role !== 'host') return;
    void withLoading(async () => {
      await n.session.start();
      await entering.current;
    }).catch((e: unknown) => {
      // Speed pass 5: everyone is back in the lobby.
      setLoading(null);
      setNetProblem(t('mp.n.notBegun'));
      console.error('multiplayer (start):', e);
    });
  }, [withLoading]);
  // Leaving to the title ends the online session.
  useEffect(() => {
    if (screen === 'title' && netRef.current) void leaveOnline();
  }, [screen, leaveOnline]);

  // The tour of the realm: the camera visits each place while its caption shows.
  const endTour = useCallback(() => {
    viewRef.current?.stopFlight?.();
    const f = tourRef.current?.faction;
    setTour(null);
    setScreen('game');
    const cap = f ? mapMeta.settlements[factionById.get(f)?.capital ?? ''] : undefined;
    if (cap) viewRef.current?.centerOn(cap.col, cap.row, 10);
  }, []);
  useEffect(() => {
    // (Not behind the loading picture: the player sees it from its first step.)
    if (screen !== 'tour' || !tour || loading || trouble) return;
    const stop = tour.stops[tour.index];
    const tile = stop ? mapMeta.settlements[stop.settlement] : undefined;
    if (tile)
      viewRef.current?.flyTo?.(
        [{ col: tile.col, row: tile.row, ppt: 30, yaw: (tour.index % 2 ? 1 : -1) * 0.35 }],
        {
          sec: tour.index === 0 ? 4.5 : 3.5,
          locked: true,
        },
      );
    const id = window.setTimeout(() => {
      if (tour.index + 1 < tour.stops.length) setTour({ ...tour, index: tour.index + 1 });
      else endTour();
    }, 10_000);
    return () => window.clearTimeout(id);
  }, [screen, tour, endTour, loading, trouble]);
  const inGame = screen === 'game';

  // The card of a finished wonder comes after the turn's alarms and the camera's visits.
  const momentDue = !cine && !visits.length && !alarmed && !handover && inGame;
  const moment = momentDue && moments[0] && monumentById.has(moments[0]) ? moments[0] : null;

  // Speed pass 5: what now lies over the map, which draws fewer pictures behind a window's veil and
  // none under the hand-over card. Side panels and the town window leave it free to use. (The loading
  // picture counts as a veil: what arrives meanwhile is to reach the graphics chip behind it.)
  const mapCover: MapCover =
    handover && inGame
      ? 'all'
      : loading ||
          dialog ||
          battle ||
          report ||
          problem ||
          recover ||
          (game?.outcome && !endSeen && inGame) ||
          moment
        ? 'veil'
        : 'no';
  // (A layout effect: the map is drawn anew before the page is painted without the card.)
  useLayoutEffect(() => {
    if (mapReady) viewRef.current?.setCovered?.(mapCover);
  }, [mapCover, mapReady]);

  // Multiplayer: the time left this turn, online (the host's clock) or on one computer.
  const localLimit =
    !netRole && game?.hotseat.session?.mode === 'local' ? game.hotseat.session.turnLimitSec : 0;
  const localKey = game ? `${game.turn}:${game.hotseat.active}` : '';
  const [localStart, setLocalStart] = useState<number | null>(null);
  const waitingHandover = handover !== null;
  useEffect(() => {
    // Each player's clock starts when they take the computer (after the hand-over screen), and the
    // first one's when the game can be seen (speed pass 5: it is there behind the loading picture).
    setLocalStart(
      localLimit && inGame && !waitingHandover && !loading && !trouble ? Date.now() : null,
    );
  }, [localKey, localLimit, inGame, waitingHandover, loading, trouble]);
  const timeUpFor = useRef('');
  const localTimeUp = () => {
    if (localStart === null || timeUpFor.current === localKey) return;
    timeUpFor.current = localKey;
    flash(t('mp.n.timeUp'));
    void endTurn();
  };
  // Owner request (Phase 17c-3): the rally flag stays on its tile as the camera moves, then fades.
  useEffect(() => {
    if (!rallyFlag) return;
    const FLAG_MS = 1600;
    const start = performance.now();
    let frame = 0;
    const step = () => {
      const el = rallyFlagRef.current;
      const v = viewRef.current;
      const age = performance.now() - start;
      if (age >= FLAG_MS) {
        setRallyFlag(null);
        return;
      }
      if (el && v) {
        const p = v.screenPositionOfTile(rallyFlag.col, rallyFlag.row);
        el.style.transform = `translate(${p.x}px, ${p.y}px)`;
        el.style.opacity = String(Math.min(1, (FLAG_MS - age) / 400));
      }
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [rallyFlag]);

  /** The year, the rulers and the player's keys, which parts read behind their props' back. */
  const drawnFrom = useMemo(() => ({ game, keyMap }), [game, keyMap]);

  // (Speed pass 5: the game is there behind a loading picture before it can be seen. None of its
  // buttons can be reached with the keyboard until then.)
  const page = (
    <div className="app" inert={loading !== null || trouble !== null}>
      <div className="mapHost" ref={hostRef} />
      {rallyFlag && (
        <div className="rallyFlag" ref={rallyFlagRef} key={rallyFlag.key} data-testid="rally-flag">
          <svg width="22" height="30" viewBox="0 0 22 30" aria-hidden="true">
            <line x1="3" y1="2" x2="3" y2="29" stroke="#3a2a14" strokeWidth="2" />
            <path d="M4 3 L20 8 L4 13 Z" fill="#c8a03a" stroke="#3a2a14" strokeWidth="1" />
          </svg>
        </div>
      )}
      {screen === 'title' && dialog !== 'roll' && (
        <TitleScreen
          continueLabel={continueInfo}
          onTutorial={startTutorial}
          onContinue={() => void withLoading(() => doLoad(AUTOSAVE))}
          onNew={() => {
            setHotseatChoice(false);
            setChoice(null);
            setMapMode('political');
            setScreen('choose');
          }}
          onMultiplayer={() => {
            setNetProblem(null);
            setScreen('mp');
          }}
          onLoad={() => void openLoad()}
          onSettings={() => setDialog('settings')}
          onEncyclopedia={() => setDialog('encyclopedia')}
          onCredits={() => setDialog('roll')}
          onAchievements={() => setDialog('achievements')}
          onHall={() => void openHall()}
          soundWaiting={!soundOn}
          version={__GAME_VERSION__}
          onInstall={pwa.canInstall ? () => void install() : null}
        />
      )}
      {screen === 'mp' && (
        <MultiplayerMenu
          onlineReady={relayUrl() !== null}
          onHost={() => {
            setHostingSaved(false);
            setNetProblem(null);
            setScreen('mpHost');
          }}
          onHostSaved={() => {
            setHostingSaved(true);
            setNetProblem(null);
            setScreen('mpHost');
          }}
          onJoin={() => {
            setNetProblem(null);
            setScreen('mpJoin');
          }}
          onLocal={() => {
            setHotseatChoice(true);
            setChoice(null);
            setMapMode('political');
            setScreen('choose');
          }}
          onBack={() => setScreen('title')}
        />
      )}
      {screen === 'mpHost' && (
        <HostForm
          name={mpName}
          busy={netBusy}
          problem={netProblem}
          onHost={(name) => {
            if (hostingSaved) {
              keepName(name);
              setMpName(name);
              void openLoad();
            } else void hostOnline(name, false);
          }}
          onBack={() => {
            setHostingSaved(false);
            setScreen('mp');
          }}
        />
      )}
      {screen === 'mpJoin' && (
        <JoinForm
          code={new URLSearchParams(window.location.search).get('join') ?? ''}
          name={mpName}
          busy={netBusy}
          problem={netProblem}
          onJoin={(code, name) => void joinOnline(code, name)}
          onHostInstead={() => {
            setNetProblem(null);
            setHostingSaved(false);
            setScreen('mpHost');
          }}
          onBack={() => {
            setNetProblem(null);
            setScreen('mp');
          }}
        />
      )}
      {screen === 'choose' && (
        <RealmChooser
          hotseat={hotseatChoice}
          online={
            netRole
              ? {
                  role: netRole,
                  code: netCode,
                  inviteLink: inviteLink(netCode),
                  lobby,
                  realmName: (id) => factionById.get(id)?.name ?? id,
                  realmColor: (id) => factionColor(id),
                  onClaim: netClaim,
                  problem: netProblem,
                  onPick: netPick,
                  ...(netRole === 'host' ? { onOptions: hostSetOptions } : {}),
                  canStart:
                    netRole === 'host' &&
                    !!lobby &&
                    (
                      netRef.current as Extract<Net, { role: 'host' }> | null
                    )?.session.canStart() === true,
                  onBegin: netBegin,
                }
              : undefined
          }
          realms={realmChoices}
          selected={choice}
          onSelect={setChoice}
          defaultSeed={randomSeed()}
          onStart={(c) => void beginChronicle(c)}
          onBack={() => {
            setMapMode('land');
            if (netRef.current) {
              void leaveOnline();
              setScreen('mp');
            } else setScreen(hotseatChoice ? 'mp' : 'title');
          }}
          onMoreOptions={() => setDialog('new')}
          onTutorial={startTutorial}
        />
      )}
      {screen === 'tour' &&
        tour &&
        (() => {
          const stop = tour.stops[tour.index]!;
          const f = factionById.get(tour.faction);
          return (
            <TourCaption
              realm={f?.name ?? tour.faction}
              color={factionColor(tour.faction)}
              place={settlementById.get(stop.settlement)?.name ?? stop.settlement}
              caption={stop.caption}
              index={tour.index}
              total={tour.stops.length}
              onSkip={endTour}
            />
          );
        })()}
      {cine && inGame && (
        <CinematicCaption
          kicker={cineWords?.kicker ?? cine.kicker}
          color={cine.color}
          title={cineWords?.title ?? cine.title}
          text={cineWords?.text ?? cine.text}
          sky={cine.sky}
          count={cine.count}
          more={cine.more}
          action={cineWords?.order ? { label: cineWords.order, onDo: orderVisited } : undefined}
          onSkip={skipCinematic}
        />
      )}
      {game && inGame && (
        <TopBar
          game={game}
          goal={game?.goal ?? null}
          faction={factionSummary}
          map={{
            mode: mapMode,
            onMode: setMapMode,
            keys: {
              political: helpKeys['political'],
              relations: helpKeys['relationsMap'],
              faith: helpKeys['faithMap'],
              culture: helpKeys['cultureMap'],
              trade: helpKeys['trade'],
            },
            ...(me ? { trade: showTrade, onTrade: () => setShowTrade((v) => !v) } : {}),
          }}
          busy={busy}
          onEndTurn={() => void endTurn()}
          onSave={() => setDialog('save')}
          onLoad={() => void openLoad()}
          onNewGame={() => setDialog('new')}
          onExport={() => void doExport()}
          onDiplomacy={() => void openDiplomacy()}
          onFamily={() => void openFamily()}
          onTech={() => void openTech()}
          onAmbitions={() => void openAmbitions()}
          onReligion={() => void openReligion()}
          onWonders={() => void openWonders()}
          onLedger={() => void openLedger()}
          onChronicle={() => void openChronicle()}
          onEncyclopedia={() => setDialog('encyclopedia')}
          onSettings={() => setDialog('settings')}
          idleCount={game ? game.idle.length + game.idleArmies.length + game.idleAgents.length : 0}
          onIdle={() => setShowIdle((v) => !v)}
        />
      )}
      {selectedView && (
        <SettlementPanel
          key={selectedView.id}
          s={selectedView}
          econ={econ}
          actions={actions}
          picks={picks}
          onClose={() => setSelected(null)}
        />
      )}
      {agent && !selectedView && !army && (
        <AgentPanel
          key={agent.id}
          a={agent}
          onAct={(o) => void actAgent(o)}
          onTask={(task) =>
            void send({ type: 'SetAgentTask', factionId: me ?? '', agentId: agent.id, task })
          }
          onStop={() =>
            void send({ type: 'MoveAgent', factionId: me ?? '', agentId: agent.id, path: [] })
          }
          onClose={() => setAgentSel(null)}
        />
      )}
      {family && dialog === 'family' && (
        <FamilyTreeDialog
          key={family.pick ?? family.court.rulerId}
          court={family.court}
          initial={family.pick}
          onDesignate={(id) => void designateHeir(id)}
          onAdopt={(id) => void adopt(id)}
          onTakeField={(id) => void takeField(id)}
          onClose={() => setDialog(null)}
        />
      )}
      {army && !selectedView && (
        <ArmyPanel key={army.id} a={army} actions={armyActions} onClose={() => setArmySel(null)} />
      )}
      {fleet && !army && <FleetPanel key={fleet.id} f={fleet} onClose={() => setFleetSel(null)} />}
      {inGame && !handover && game && netRole && turnStatus && (
        <ClockBar
          players={turnStatus.s.players
            .filter((x) => x.realm !== null)
            .map((x) => ({
              name: x.name || (factionById.get(x.realm!)?.name ?? x.realm!),
              realm: factionById.get(x.realm!)?.name ?? x.realm!,
              color: factionColor(x.realm!),
              state: !x.here ? 'away' : x.ended ? 'done' : 'playing',
              you: x.seat === game.hotseat.seat,
            }))}
          msLeft={turnStatus.s.msLeft}
          at={turnStatus.at}
          waiting={turnStatus.s.players[game.hotseat.seat ?? -1]?.ended === true}
          problem={netProblem}
        />
      )}
      {inGame && !handover && game && !netRole && localLimit > 0 && (
        <ClockBar
          // (Another one for each start: this one has waited behind the loading picture, and would
          // reckon from when it first looked at the time.)
          key={localStart ?? 0}
          players={[]}
          msLeft={localStart === null ? null : localLimit * 1000}
          at={localStart ?? 0}
          onTimeUp={localTimeUp}
          waiting={false}
        />
      )}
      {handover && inGame && (
        <Handover
          name={handover.name}
          color={handover.color}
          playerNo={handover.playerNo}
          onReady={() => {
            setSummary(handover.summary);
            setHandover(null);
            if (game && settings.cinematics)
              setVisits(wonderStops(game, lastTurn.current?.wonders[game.playerFactionId ?? '']));
          }}
        />
      )}
      {game?.outcome && !endSeen && inGame && !handover && (
        <EndScreen
          outcome={game.outcome}
          me={game.playerFactionId}
          realmName={factionById.get(game.playerFactionId ?? '')?.name}
          earned={earnedThisGame.current}
          onContinue={() => setEndSeen(true)}
          // Online, a new game or another realm would start a game on this laptop alone.
          onNewGame={
            netRole
              ? undefined
              : () => {
                  setEndSeen(true);
                  setDialog('new');
                }
          }
          onChronicle={() => {
            setEndSeen(true);
            void openChronicle();
          }}
          onHall={() => {
            setEndSeen(true);
            void openHall();
          }}
          onTryNeighbour={
            netRole
              ? undefined
              : (id) => {
                  setEndSeen(true);
                  setHotseatChoice(false);
                  setChoice(id);
                  setMapMode('political');
                  setScreen('choose');
                }
          }
        />
      )}
      {warAlerts.length > 0 && inGame && !handover && !cine && (
        <WarDeclarations
          items={warAlerts}
          onShow={(w) => {
            // (The camera stays there: the wonders are in the turn's report, and come another time.)
            setVisits([]);
            if (w.at) viewRef.current?.centerOn(w.at.col, w.at.row);
            setWarAlerts([]);
          }}
          // The card goes when the window is there: a visit to a wonder would slip in between.
          onDiplomacy={() => void openDiplomacy().then(() => setWarAlerts([]))}
          onClose={() => setWarAlerts([])}
        />
      )}
      {offerAlerts.length > 0 &&
        warAlerts.length === 0 &&
        fallen.length === 0 &&
        attacks.length === 0 &&
        dialog !== 'diplomacy' &&
        inGame &&
        !handover &&
        !cine && (
          <OfferAlerts
            items={offerAlerts}
            onAnswer={(id, accept) => {
              setOfferAlerts((a) => a.filter((o) => o.id !== id));
              diplomacyActions.onAnswer(id, accept);
            }}
            onDiplomacy={() => {
              setOfferAlerts([]);
              void openDiplomacy();
            }}
            onClose={() => setOfferAlerts([])}
          />
        )}
      {fallen.length > 0 && warAlerts.length === 0 && inGame && !handover && !cine && (
        <RealmFallen
          items={fallen}
          onShow={(p) => {
            setVisits([]);
            viewRef.current?.centerOn(p.col, p.row);
            setFallen([]);
          }}
          onClose={() => setFallen([])}
        />
      )}
      {/* The war card comes first; the attack cards follow when it is closed. */}
      {attacks.length > 0 && warAlerts.length === 0 && inGame && !handover && !cine && (
        <AttackAlerts
          items={attacks}
          onShow={(a) => {
            setVisits([]);
            viewRef.current?.centerOn(a.col, a.row);
            if (a.settlement) setFlashes((f) => ({ ...f, [a.settlement!]: ATTACK_RED }));
          }}
          onReport={(a) => setReport(a.report)}
          onClose={() => setAttacks([])}
        />
      )}
      {notices.length > 0 && inGame && (
        <Notices
          items={notices}
          onClose={() => setNotices([])}
          onShow={(p) => viewRef.current?.centerOn(p.col, p.row)}
        />
      )}
      {story && !dialog && !battle && inGame && !cine && (
        <StoryDialog
          story={story}
          onChoose={(choice) =>
            void send(
              faithCardCommand(story.key, choice, me ?? '') ??
                (story.key.startsWith('crisis:')
                  ? {
                      type: 'PrepareForCrisis',
                      factionId: me ?? '',
                      crisis: story.key.slice('crisis:'.length),
                      choice,
                    }
                  : { type: 'ChooseEvent', factionId: me ?? '', key: story.key, choice }),
            )
          }
          onLater={() => setStoryLater((l) => [...l, story.key])}
        />
      )}
      {summary && !selectedView && !army && !agent && inGame && !cine && (
        <TurnSummary
          title={summary.title}
          lines={summary.lines}
          onClose={() => setSummary(null)}
          onOpenReport={(i) => setReport(summary.reports[i] ?? null)}
          onShowPlace={(id) => pickSettlement(id)}
          contacts={game?.contacts}
          standing={game?.standing}
        />
      )}
      {battle && (
        <BattleDialog
          target={battle.target}
          p={battle.preview}
          onFight={(c) => void fight(battle, c)}
          onCancel={() => setBattle(null)}
        />
      )}
      {report && (
        <BattleReport
          r={report}
          generals={reportGenerals ?? undefined}
          onClose={() => setReport(null)}
        />
      )}
      {dialog === 'diplomacy' && relations && (
        <DiplomacyWindow
          view={relations}
          selected={realm}
          options={realm ? dealOpts : null}
          preview={dealPrev}
          offers={offers}
          sanctioned={sanctioned}
          actions={diplomacyActions}
        />
      )}
      {inGame && !cine && (
        <Legend terrain={legendTerrain} openOceanColor={rgb(OPEN_OCEAN)} riverColor={RIVER} />
      )}
      {inGame && (
        // Kept mounted during a cinematic (the map draws into it), only hidden.
        <div style={cine ? { visibility: 'hidden' } : undefined}>
          <MinimapCanvas canvasRef={attachMinimap} />
        </div>
      )}
      {(inGame || screen === 'choose') && <PointerLabel at={hoverRegion} dormant={game?.dormant} />}
      {inGame && !cine && <HelpLine keys={helpKeys} />}
      {(inGame || screen === 'choose') && <StatusLine message={status} />}
      {banner && inGame && (
        <TurnBanner
          key={banner.id}
          title={banner.title}
          subtitle={banner.subtitle}
          onDone={clearBanner}
        />
      )}
      {debug && game && <DebugOverlay game={game} stats={stats} hash={debugHash} />}
      {dialog === 'tech' && techs && <TechWindow v={techs} onClose={() => setDialog(null)} />}
      {(mapMode === 'faith' || mapMode === 'relations' || mapMode === 'culture') &&
        inGame &&
        !cine && (
          <MapKey
            id={mapMode}
            title={
              mapMode === 'faith'
                ? t('religion.map')
                : mapMode === 'relations' && shownTies
                  ? t('map.relations.of', { realm: realmName(shownTies.from) })
                  : t(`map.${mapMode}`)
            }
            note={
              mapMode !== 'relations'
                ? undefined
                : !shownTies
                  ? me
                    ? undefined
                    : t('map.relations.none')
                  : `${
                      shownTies.from === me
                        ? t('map.relations.note')
                        : t(me ? 'map.relations.other' : 'map.relations.otherAll')
                    } ${t('map.relations.towns')}`
            }
            rows={mapKey}
            back={
              mapMode === 'relations' && tiesOf && me
                ? {
                    label: t('map.relations.back'),
                    onBack: () => setTiesOf(null),
                  }
                : undefined
            }
            offLabel={mapMode === 'faith' ? t('religion.map.off') : t('map.off')}
            onClose={() => setMapMode('land')}
          />
        )}
      {inGame && !cine && mapMode !== 'land' && (
        <PointerNote at={lit} say={noteAt} over={hostRef} />
      )}
      {dialog === 'religion' && religion && (
        <ReligionWindow
          v={religion}
          onAction={(action, target, answer) =>
            void send({
              type: 'FaithAction',
              factionId: me ?? '',
              action: action as 'donate',
              ...(target ? { target } : {}),
              ...(answer ? { answer: answer as 'support' } : {}),
            })
          }
          onRuling={(o) =>
            void send(rulingCommand(o, me ?? '')).then((events) => {
              // What had an uncertain result is told at once, in the turn summary's words.
              const told = events ? diplomacyLines(events, me, nameOf) : [];
              if (told.length) flash(told.map((l) => l.text).join(' '));
            })
          }
          onShowTown={(id) => {
            setDialog(null);
            pickSettlement(id);
          }}
          onFaithMap={() => {
            setDialog(null);
            setMapMode('faith');
          }}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === 'wonders' && wonders && (
        <WondersWindow
          rows={wonders.rows}
          hidden={wonders.hidden}
          onShow={(id) => {
            setDialog(null);
            pickSettlement(id);
          }}
          onClose={() => setDialog(null)}
        />
      )}
      {moment && <WonderMoment key={moment} w={momentView(moment)} onClose={closeMoment} />}
      {dialog === 'ambitions' && ambitions && (
        <AmbitionsWindow v={ambitions} onClose={() => setDialog(null)} />
      )}
      {stamp && (
        <SealStamp key={stamp.n} x={stamp.x} y={stamp.y} realm={stamp.realm} onDone={clearStamp} />
      )}
      {dialog === 'ledger' && <Ledger lines={ledgerLines} onClose={() => setDialog(null)} />}
      {dialog === 'chronicle' && chronicle && (
        <Chronicle
          v={chronicle}
          onClose={() => setDialog(null)}
          onPlaceInHall={() => placeInHall(chronicle.realm, game?.outcome ?? null)}
        />
      )}
      {tutorial && !tutorial.hidden && game && !handover && inGame && !cine && (
        <TutorialCard
          v={tutorialView(tutorial, game.turn)}
          onHide={() => setTutorial({ ...tutorial, hidden: true })}
          onFinish={() => setTutorial(null)}
        />
      )}
      {opening && game?.goal && !tutorial && !handover && inGame && !cine && (
        <OpeningCard
          goal={game.goal}
          ambitions={opening}
          idle={game.idle.length}
          onGovernors={() =>
            void send({
              type: 'SetPolicy',
              factionId: game.playerFactionId ?? '',
              settlementId: null,
              policy: 'grow',
            })
          }
          onAmbitions={() => {
            setOpening(null);
            void openAmbitions();
          }}
          onClose={() => setOpening(null)}
        />
      )}
      {errorNotice && !problem && (
        <ErrorNotice onReport={() => void openReport()} onClose={() => setErrorNotice(false)} />
      )}
      {problem && (
        <ReportDialog
          text={problem.text}
          url={problem.url}
          onDownload={game ? () => void doExport() : undefined}
          onClose={() => setProblem(null)}
        />
      )}
      {pwa.update && <UpdateBanner onReload={applyUpdate} />}
      {achNotice.length > 0 && (
        <AchievementNotice
          items={achNotice}
          onDone={clearAchNotice}
          onOpen={() => {
            clearAchNotice();
            setDialog('achievements');
          }}
        />
      )}
      {dialog === 'hall' && (
        <HallWindow
          rows={hallRows}
          onRead={(id) => void hallPage(id, false)}
          onDownload={(id) => void hallPage(id, true)}
          onRemove={(id) =>
            void deleteHall(id).then(() => setHallRows((rows) => rows.filter((r) => r.id !== id)))
          }
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === 'achievements' && (
        <AchievementsWindow rows={achievementRows()} onClose={() => setDialog(null)} />
      )}
      {recover && (
        <RecoverDialog
          name={recover.name}
          reason={recover.reason}
          good={recover.good}
          onCancel={() => setRecover(null)}
          onRecover={() => {
            const good = recover.good;
            setRecover(null);
            if (good)
              void behindPicture(() => doLoad(good.row.slot, good.label, good.row)).then(() =>
                flash(t('status.recovered', { name: good.label })),
              );
          }}
        />
      )}
      {advice && game && !handover && inGame && !cine && !dialog && (
        <AdvisorCard
          v={{ ...advice, hints: advice.hints.filter((h) => !dismissed.includes(h.id)) }}
          onDismiss={(id) => setDismissed((d) => [...d, id])}
          onShow={(sid) => {
            setArmySel(null);
            setFleetSel(null);
            setAgentSel(null);
            setSelected(sid);
            const tile = mapMeta.settlements[sid];
            if (tile) viewRef.current?.centerOn(tile.col, tile.row);
          }}
          onOff={() => changeSettings({ ...settings, advisor: false })}
        />
      )}
      {game &&
        !handover &&
        game.playerFactionId &&
        inGame &&
        !cine &&
        (outline || !outlinerOpen) && (
          <Outliner
            v={outline ?? NOTHING_LISTED}
            open={outlinerOpen}
            onToggle={toggleOutliner}
            selectedId={selected ?? armySel ?? fleetSel ?? agentSel}
            onPick={(kind, id, col, row) => {
              setSelected(kind === 'settlement' ? id : null);
              setArmySel(kind === 'army' ? id : null);
              setFleetSel(kind === 'fleet' ? id : null);
              setAgentSel(kind === 'agent' ? id : null);
              viewRef.current?.centerOn(col, row);
            }}
          />
        )}
      {showIdle && game && !handover && game.playerFactionId && inGame && (
        <IdleSettlements
          items={game.idle}
          armies={game.idleArmies}
          agents={game.idleAgents}
          onPickAgent={pickIdleAgent}
          onPickArmy={pickIdleArmy}
          onPick={(id) => {
            setArmySel(null);
            setFleetSel(null);
            setAgentSel(null);
            setSelected(id);
            const tile = mapMeta.settlements[id];
            if (tile) viewRef.current?.centerOn(tile.col, tile.row);
          }}
          onClose={() => setShowIdle(false)}
        />
      )}
      {dialog === 'keys' && (
        <KeysWindow
          rows={keyRows}
          onAssign={assignFromKey}
          onReset={resetKeys}
          onClose={() => setDialog(keysFromSettings.current ? 'settings' : null)}
        />
      )}
      {dialog === 'credits' && (
        <CreditsWindow
          data={DATA_CREDITS}
          runtime={RUNTIME_CREDITS}
          tools={TOOL_CREDITS}
          version={__GAME_VERSION__}
          onClose={() => setDialog(creditsBack.current)}
        />
      )}
      {dialog === 'roll' && (
        <CreditsRoll
          sections={rollSections(t)}
          version={__GAME_VERSION__}
          onLicences={() => {
            creditsBack.current = 'roll';
            setDialog('credits');
          }}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === 'settings' && (
        <SettingsDialog
          value={settings}
          onChange={changeSettings}
          nudge={inGame && game?.playerFactionId ? game.nudgeOn : undefined}
          onNudge={(on) =>
            game?.playerFactionId &&
            void send({ type: 'SetEventNudge', factionId: game.playerFactionId, on })
          }
          sound={audioSettings}
          onSound={changeAudio}
          regions={REGIONS.map((id) => ({ id, name: t(`region.${id}`) }))}
          preview={previewRegion}
          onPreview={setPreviewRegion}
          onClose={() => setDialog(null)}
          onCredits={() => {
            creditsBack.current = 'settings';
            setDialog('credits');
          }}
          onAchievements={() => setDialog('achievements')}
          onReport={() => {
            setDialog(null);
            void openReport();
          }}
          onKeys={() => {
            keysFromSettings.current = true;
            setDialog('keys');
          }}
        />
      )}
      {dialog === 'encyclopedia' && (
        <Encyclopedia sections={encyclopedia()} onClose={() => setDialog(null)} />
      )}
      {dialog === 'save' && game && saveSlots && (
        <SaveDialog
          defaultName={defaultSaveName(
            game.year,
            game.season ? t(`top.season.${game.season}`) : null,
            game.playerFactionId ? nameOfFaction(game.playerFactionId) : null,
            saveSlots,
          )}
          taken={saveSlots}
          onSave={(s) => void doSave(s)}
          onCancel={() => setDialog(null)}
        />
      )}
      {dialog === 'load' && (
        <LoadDialog
          slots={slots}
          onLoad={(row, label) =>
            void behindPicture(() =>
              doLoad(row.slot, row.slot === AUTOSAVE ? row.slot : label, row),
            )
          }
          onDelete={(row) => void doDelete(row)}
          onImport={(f) => void behindPicture(() => doImport(f))}
          onCancel={() => setDialog(null)}
        />
      )}
      {dialog === 'new' && (
        <NewGameDialog
          scenarios={scenarios.map((sc) => ({ id: sc.id, name: sc.name }))}
          scenarioId={scenario.id}
          onScenario={(id) => switchScenario(id)}
          defaultSeed={randomSeed()}
          factions={playableFactions}
          defaultFaction={game?.playerFactionId ?? scenario.defaultFaction}
          onTutorial={startTutorial}
          onStart={(seed, pacing, factionId, difficulty, campaign, others, historicalMaps) => {
            setDialog(null);
            setTutorial(null);
            setScreen('game');
            setMapMode('land');
            const begin = () =>
              startGame(seed, pacing, factionId, difficulty, campaign, others, historicalMaps);
            // (Where this window lies over a game, that game has been seen already.)
            void (gameShown ? begin() : behindPicture(begin));
          }}
          onCancel={() => setDialog(null)}
        />
      )}
    </div>
  );
  return (
    <DrawnFrom value={drawnFrom}>
      {page}
      {loading && <LoadingVignette v={loading} message={t('front.loading')} />}
      {trouble && (
        <MapTrouble
          {...trouble}
          onTry={tryMapAgain}
          game={
            game && gameShown ? { onSave: saveInTrouble, onDownload: exportInTrouble } : undefined
          }
          saves={troubleSaves}
          onDownload={downloadInTrouble}
          said={troubleSaid}
        />
      )}
    </DrawnFrom>
  );
}
