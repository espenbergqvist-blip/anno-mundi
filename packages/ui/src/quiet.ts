/**
 * The parts of the page that stay while others change, each drawn again only when what it shows has
 * changed (speed pass 5; see steady.ts). The page takes them from here.
 */
import { AgentPanel as AgentPanelPart } from './Court.tsx';
import { DiplomacyWindow as DiplomacyWindowPart } from './Diplomacy.tsx';
import { Legend as LegendPart } from './Legend.tsx';
import { ArmyPanel as ArmyPanelPart, FleetPanel as FleetPanelPart } from './Military.tsx';
import { WondersWindow as WondersWindowPart } from './monuments/Wonder.tsx';
import { Outliner as OutlinerPart } from './Outliner.tsx';
import {
  HelpLine as HelpLinePart,
  IdleSettlements as IdleSettlementsPart,
  MinimapCanvas as MinimapCanvasPart,
  Notices as NoticesPart,
  TurnSummary as TurnSummaryPart,
} from './Overlays.tsx';
import { ReligionWindow as ReligionWindowPart } from './Religion.tsx';
import { SettlementPanel as SettlementPanelPart } from './SettlementPanel.tsx';
import { steady } from './steady.ts';
import { TopBar as TopBarPart } from './TopBar.tsx';

export const TopBar = steady(TopBarPart);
export const Outliner = steady(OutlinerPart);
export const Legend = steady(LegendPart);
export const HelpLine = steady(HelpLinePart);
export const MinimapCanvas = steady(MinimapCanvasPart);
export const Notices = steady(NoticesPart);
export const TurnSummary = steady(TurnSummaryPart);
export const IdleSettlements = steady(IdleSettlementsPart);
export const SettlementPanel = steady(SettlementPanelPart);
export const ArmyPanel = steady(ArmyPanelPart);
export const FleetPanel = steady(FleetPanelPart);
export const AgentPanel = steady(AgentPanelPart);
export const DiplomacyWindow = steady(DiplomacyWindowPart);
export const ReligionWindow = steady(ReligionWindowPart);
export const WondersWindow = steady(WondersWindowPart);
