/**
 * Phase 12b (owner decision: a slim panel down the left edge that folds away): everything the
 * player commands in one list, with what needs attention marked. Clicking a line jumps there.
 */
import { useState } from 'react';
import { t } from './i18n.ts';
import { StormMark, stormSummary, type StormInfo } from './StormBadge.tsx';
import { Icon } from './icons/Icon.tsx';
import { iconForAgent } from './icons/iconFor.ts';
import styles from './ui.module.css';

interface Place {
  id: string;
  col: number;
  row: number;
  near?: string;
}
export interface OutlinerView {
  armies: (Place & {
    name: string;
    men: number;
    units: number;
    near: string;
    status: 'sieging' | 'marching' | 'idle' | 'moved';
    /** Besieging armies: siege works and turns until the walls can be stormed. */
    storm?: { stormIn: number; worksNeeded: number; worksHave: number; worksPerTurn: number };
  })[];
  fleets: (Place & {
    ships: number;
    carrying: boolean;
    near: string;
    status: 'marching' | 'idle';
  })[];
  agents: (Place & {
    name: string;
    kind: string;
    near: string;
    status: 'marching' | 'idle';
  })[];
  settlements: (Place & {
    name: string;
    tier: number;
    population: number;
    idle: boolean;
    besieged: boolean;
    rioting: boolean;
    /** Phase 15b: on a policy (runs itself). */
    automated?: boolean;
  })[];
}
export type OutlinerKind = 'army' | 'fleet' | 'agent' | 'settlement';
type Section = 'armies' | 'fleets' | 'agents' | 'settlements';

/** Settlements needing attention first (besieged, rioting, idle), then the largest. */
export function sortSettlements(list: OutlinerView['settlements']): OutlinerView['settlements'] {
  const rank = (x: OutlinerView['settlements'][number]) =>
    x.besieged ? 0 : x.rioting ? 1 : x.idle ? 2 : 3;
  return [...list].sort(
    (a, b) => rank(a) - rank(b) || b.population - a.population || (a.id < b.id ? -1 : 1),
  );
}

export function Outliner({
  v,
  open,
  onToggle,
  onPick,
  selectedId,
}: {
  v: OutlinerView;
  open: boolean;
  onToggle: () => void;
  onPick: (kind: OutlinerKind, id: string, col: number, row: number) => void;
  selectedId?: string | null | undefined;
}) {
  const [shut, setShut] = useState<Record<Section, boolean>>({
    armies: false,
    fleets: false,
    agents: false,
    settlements: false,
  });
  const [attentionOnly, setAttentionOnly] = useState(false);
  if (!open)
    return (
      <button
        type="button"
        className={styles.outlinerTab}
        onClick={onToggle}
        aria-expanded={false}
        data-testid="outliner-open"
        title={t('outliner.openHint')}
      >
        {t('outliner.title')} ▸
      </button>
    );
  const armies = attentionOnly ? v.armies.filter((a) => a.status === 'idle') : v.armies;
  const fleets = attentionOnly ? v.fleets.filter((f) => f.status === 'idle') : v.fleets;
  const settlements = sortSettlements(v.settlements).filter(
    (s) => !attentionOnly || s.besieged || s.rioting || s.idle,
  );
  const head = (key: Section, n: number) => (
    <button
      type="button"
      className={styles.outlinerHead}
      aria-expanded={!shut[key]}
      onClick={() => setShut({ ...shut, [key]: !shut[key] })}
      data-testid={`outliner-head-${key}`}
    >
      {shut[key] ? '▸' : '▾'} {t(`outliner.${key}`, { n })}
    </button>
  );
  const row = (
    kind: OutlinerKind,
    p: Place,
    icon: string,
    label: string,
    detail: string,
    flags: { key: string; glyph: string }[],
    // Owner request (23 December 2026): a besieging army shows when it can storm the walls.
    storm?: StormInfo | undefined,
  ) => (
    <li key={p.id}>
      <button
        type="button"
        className={selectedId === p.id ? styles.outlinerRowOn : styles.outlinerRow}
        onClick={() => onPick(kind, p.id, p.col, p.row)}
        data-testid={`outliner-${kind}-${p.id}`}
      >
        <Icon name={icon} size={16} className={styles.statIcon} />
        <span className={styles.grow}>
          {label}
          <small>{detail}</small>
        </span>
        {storm && (
          <span title={stormSummary(storm)} data-testid={`outliner-storm-${p.id}`}>
            <StormMark info={storm} size={15} />
          </span>
        )}
        {flags.map((f) => (
          <Icon
            key={f.key}
            name={f.glyph}
            size={14}
            className={styles.outlinerFlag}
            title={t(`outliner.flag.${f.key}`)}
          />
        ))}
      </button>
    </li>
  );
  return (
    <nav className={styles.outliner} aria-label={t('outliner.title')} data-testid="outliner">
      <div className={styles.outlinerTop}>
        <h3>{t('outliner.title')}</h3>
        <button
          type="button"
          className={styles.close}
          onClick={onToggle}
          aria-label={t('outliner.close')}
          aria-expanded={true}
          data-testid="outliner-close"
        >
          ◂
        </button>
      </div>
      <label className={styles.outlinerAttention}>
        <input
          type="checkbox"
          checked={attentionOnly}
          onChange={() => setAttentionOnly(!attentionOnly)}
          data-testid="outliner-attention"
        />
        {t('outliner.attention')}
      </label>
      <div className={styles.outlinerBody}>
        {head('armies', armies.length)}
        {!shut.armies && (
          <ul className={styles.outlinerList}>
            {armies.map((a) =>
              row(
                'army',
                a,
                'unit_spear',
                a.name || t('outliner.army'),
                t('outliner.armyDetail', { men: a.men.toLocaleString('en'), near: a.near }),
                a.status === 'idle'
                  ? [{ key: 'idle', glyph: 'status_movement' }]
                  : a.status === 'sieging'
                    ? [{ key: 'sieging', glyph: 'status_siege' }]
                    : a.status === 'marching'
                      ? [{ key: 'marching', glyph: 'status_movement' }]
                      : [],
                a.storm && {
                  turns: a.storm.stormIn,
                  have: a.storm.worksHave,
                  needed: a.storm.worksNeeded,
                  perTurn: a.storm.worksPerTurn,
                  byYou: true,
                },
              ),
            )}
          </ul>
        )}
        {v.fleets.length > 0 && head('fleets', fleets.length)}
        {v.fleets.length > 0 && !shut.fleets && (
          <ul className={styles.outlinerList}>
            {fleets.map((f) =>
              row('fleet', f, 'unit_cog', t('outliner.fleet', { n: f.ships }), f.near, [
                ...(f.status === 'idle' ? [{ key: 'idle', glyph: 'status_movement' }] : []),
                ...(f.carrying ? [{ key: 'carrying', glyph: 'unit_spear' }] : []),
              ]),
            )}
          </ul>
        )}
        {v.agents.length > 0 && head('agents', v.agents.length)}
        {v.agents.length > 0 && !shut.agents && (
          <ul className={styles.outlinerList}>
            {v.agents.map((a) =>
              row(
                'agent',
                a,
                iconForAgent(a.kind),
                a.name,
                `${t(`agent.kind.${a.kind}`)} · ${a.near}`,
                a.status === 'marching' ? [{ key: 'marching', glyph: 'status_movement' }] : [],
              ),
            )}
          </ul>
        )}
        {head('settlements', settlements.length)}
        {!shut.settlements && (
          <ul className={styles.outlinerList}>
            {settlements.map((s) =>
              row('settlement', s, 'stat_people', s.name, s.population.toLocaleString('en'), [
                ...(s.besieged ? [{ key: 'besieged', glyph: 'status_siege' }] : []),
                ...(s.rioting ? [{ key: 'rioting', glyph: 'status_unrest' }] : []),
                ...(s.automated ? [{ key: 'automated', glyph: 'trait_seal' }] : []),
                ...(s.idle && !s.automated ? [{ key: 'building', glyph: 'bld_workshop' }] : []),
              ]),
            )}
          </ul>
        )}
      </div>
    </nav>
  );
}
