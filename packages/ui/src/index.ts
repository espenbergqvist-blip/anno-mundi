import './theme.css';
export {
  AgentPanel,
  ArmyPanel,
  DiplomacyWindow,
  FleetPanel,
  HelpLine,
  IdleSettlements,
  Legend,
  MinimapCanvas,
  Notices,
  Outliner,
  ReligionWindow,
  SettlementPanel,
  TopBar,
  TurnSummary,
  WondersWindow,
} from './quiet.ts';
export { DrawnFrom, useWatched, watched, type Watched } from './steady.ts';
export { pickedAt, pickedStill, pickMany, togglePick, type PickedTroops } from './picks.ts';
export type { TopBarProps } from './TopBar.tsx';
export { effectText, type SettlementPanelProps } from './SettlementPanel.tsx';
export type { LegendProps } from './Legend.tsx';
export {
  SaveDialog,
  LoadDialog,
  RecoverDialog,
  ReportDialog,
  ErrorNotice,
  slotLabel,
  NewGameDialog,
  SettingsDialog,
  type NewGameDialogProps,
  type SettingsView,
  UI_SIZES,
  type UiPct,
} from './Dialogs.tsx';
export {
  StatusLine,
  RegionLabel,
  type NoticeView,
  Handover,
  CreditsWindow,
  TutorialCard,
  OpeningCard,
  type TutorialView,
  type CreditRowView,
  DebugOverlay,
  TurnBanner,
} from './Overlays.tsx';
export type { EconomyActions } from './EconomyTabs.tsx';
export { t, hasKey, setPseudoLocale, setKeyNames } from './i18n.ts';
export { KeysWindow, type KeyRowView } from './Keys.tsx';
export { Encyclopedia } from './Encyclopedia.tsx';
export type * from './views.ts';
export { BattleDialog, DiplomacyDialog } from './Military.tsx';
export { BattleReport, BattleDiagram } from './battle/BattlePage.tsx';
export { battleFrames, menByFrame, sideGroups } from './battle/diagram.ts';
export { CharacterCard, FamilyTreeDialog, Initial } from './Court.tsx';
export { agentKindLabel } from './i18n.ts';
export { AdvisorCard, type AdvisorView } from './Advisor.tsx';
export { UpdateBanner } from './UpdateBanner.tsx';
export { UnitIcon, unitKind } from './UnitIcon.tsx';
export { Icon } from './icons/Icon.tsx';
export { Tip, closeTopTip } from './tips/Tip.tsx';
export { SealStamp, CountUp, reducedMotion } from './motion/Motion.tsx';
export { AttackAlerts, type AttackAlertView } from './AttackAlert.tsx';
export {
  WarDeclarations,
  RealmFallen,
  type WarAlertView,
  type FallenCardView,
} from './WarAlert.tsx';
export { OfferAlerts } from './OfferAlert.tsx';
export { Term, TermText, Breakdown, parseTermLinks, type BreakdownLine } from './tips/Term.tsx';
export { sortSettlements, type OutlinerView, type OutlinerKind } from './Outliner.tsx';
export { Ledger, filterLedger, LEDGER_GROUPS, type LedgerLineView } from './Ledger.tsx';
export { Chronicle, exportChronicle, chroniclePerson } from './Chronicle.tsx';
export {
  buildChronicle,
  buildObituary,
  annalYears,
  entryClause,
  realmPhrase,
  variantKey,
  CHRONICLE_VARIANTS,
  type ChronicleView,
  type ChronicleEntryView,
  type ChroniclePerson,
  type ChronicleChapter,
  type Obituary,
} from './chronicleText.ts';
export { chronicleHtml } from './chronicleExport.ts';
export * from './icons/iconFor.ts';
export { GLYPHS, GLYPH_GROUPS, GENERIC_GLYPH } from './icons/glyphs.ts';
export { ME, resolveDealItems } from './Diplomacy.tsx';
export type * from './Diplomacy.tsx';
export { StoryDialog, type StoryView } from './Story.tsx';
export { EventPicture } from './illustrations/EventPicture.tsx';
export { eventPictureSvg } from './illustrations/illustration.ts';
export type { EventPicture as EventPictureSpec } from './illustrations/settings.ts';
export { TechWindow, type TechView } from './Tech.tsx';
export { type ReligionView } from './Religion.tsx';
export {
  MAP_MODES,
  MapKey,
  MapNote,
  type MapKeyRow,
  type MapMode,
  type MapNoteView,
} from './MapViews.tsx';
export {
  type RulingChoiceView,
  type RulingOrder,
  type RulingRowView,
  type RulingSectionView,
  type Say,
} from './Rulings.tsx';
export {
  WonderCard,
  WonderMoment,
  datesText as wonderDates,
  stateText as wonderStateText,
  type WonderAction,
} from './monuments/Wonder.tsx';
export { stepPrice, wonderCaption, type WonderCaption } from './monuments/moment.ts';
export type { WonderEffectView, WonderNews, WonderState, WonderView } from './monuments/view.ts';
export { AmbitionsWindow, type AmbitionsView } from './Ambitions.tsx';
export { EndScreen } from './EndScreen.tsx';
export {
  TitleScreen,
  RealmChooser,
  TourCaption,
  CinematicCaption,
  LoadingVignette,
  type RealmChoiceView,
  type RealmCardView,
  type ChooserStart,
  type OnlineChooserProps,
  type VignetteView,
} from './FrontDoor.tsx';
export { MapTrouble, type MapTroubleKind, type MapTroubleProps } from './MapTrouble.tsx';
export * from './Multiplayer.tsx';
export { CreditsRoll, type CreditsRollSection } from './CreditsRoll.tsx';
export { HallWindow, type HallRowView } from './Hall.tsx';
export { AchievementNotice, AchievementsWindow, type AchievementRowView } from './Achievements.tsx';

// Phase 12a: realm emblems.
export { emblemSpec, emblemSvg, type EmblemInput, type EmblemSpec } from './emblems/emblem.ts';
export { Emblem } from './emblems/Emblem.tsx';
export { RealmMark, realmEmblem, setEmblemSource, setEmblemYear } from './emblems/RealmMark.tsx';

// Phase 13a: portraits (manuscript miniature).
export {
  CharacterPortrait,
  Portrait,
  RulerPortrait,
  portraitUrl,
  rulerName,
  setPortraitSource,
  setPortraitYear,
  setRulerSource,
  type PortraitPerson,
  type RulerInfo,
} from './portraits/PortraitOf.tsx';
export { portraitSpec, portraitSvg, type PortraitInput } from './portraits/portrait.ts';
