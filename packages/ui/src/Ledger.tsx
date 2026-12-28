/**
 * Phase 12b: the message ledger. Every summary line of the last 100 turns (kept in the save),
 * filtered by who it concerns and by kind, sorted either way, searchable.
 */
import { useMemo, useState } from 'react';
import { t } from './i18n.ts';
import { Icon } from './icons/Icon.tsx';
import styles from './ui.module.css';
import type { SummaryLineView } from './views.ts';

export interface LedgerLineView {
  turn: number;
  year: number;
  season: 'summer' | 'winter' | null;
  kind: string;
  text: string;
  mine: boolean;
  realms?: string[] | undefined;
  global?: boolean | undefined;
}

type Kind = SummaryLineView['kind'];
/** Kinds of message by group, for the filter. */
export const LEDGER_GROUPS: Record<'war' | 'realm' | 'court', readonly Kind[]> = {
  war: ['battle', 'capture', 'war', 'peace', 'siege', 'band'],
  realm: [
    'income',
    'building',
    'wonder',
    'unit',
    'tier',
    'riot',
    'revolt',
    'bankruptcy',
    'starvation',
  ],
  court: ['family', 'succession', 'trait', 'agent'],
};
type Group = keyof typeof LEDGER_GROUPS | 'all';
type Whose = 'mine' | 'world' | 'all';

const GLYPH: Record<string, string> = {
  battle: 'status_war',
  capture: 'status_siege',
  war: 'status_war',
  peace: 'status_peace',
  siege: 'status_siege',
  band: 'unit_levy',
  income: 'stat_coin',
  building: 'bld_workshop',
  unit: 'unit_spear',
  tier: 'stat_people',
  riot: 'status_unrest',
  revolt: 'status_unrest',
  bankruptcy: 'stat_coin',
  starvation: 'status_famine',
  family: 'trait_crown',
  succession: 'trait_crown',
  trait: 'trait_star',
  agent: 'agent_spy',
};

/** The lines a filter shows, newest or oldest first (pure, for tests). */
export function filterLedger(
  lines: readonly LedgerLineView[],
  f: { whose: Whose; group: Group; query: string; newest: boolean },
): LedgerLineView[] {
  const q = f.query.trim().toLowerCase();
  const kinds = f.group === 'all' ? null : new Set<string>(LEDGER_GROUPS[f.group]);
  const out = lines.filter(
    (l) =>
      (f.whose === 'all' || (f.whose === 'mine') === l.mine) &&
      (!kinds || kinds.has(l.kind)) &&
      (!q || l.text.toLowerCase().includes(q)),
  );
  // Stable order within a turn: the order the lines were written.
  const idx = new Map(lines.map((l, i) => [l, i]));
  out.sort((a, b) =>
    a.turn !== b.turn
      ? f.newest
        ? b.turn - a.turn
        : a.turn - b.turn
      : (idx.get(a) ?? 0) - (idx.get(b) ?? 0),
  );
  return out;
}

const PAGE = 200;

export function Ledger({ lines, onClose }: { lines: LedgerLineView[]; onClose: () => void }) {
  const [whose, setWhose] = useState<Whose>('all');
  const [group, setGroup] = useState<Group>('all');
  const [query, setQuery] = useState('');
  const [newest, setNewest] = useState(true);
  const [limit, setLimit] = useState(PAGE);
  const shown = useMemo(
    () => filterLedger(lines, { whose, group, query, newest }),
    [lines, whose, group, query, newest],
  );
  const chip = <T extends string>(
    row: string,
    value: T,
    current: T,
    set: (v: T) => void,
    label: string,
  ) => (
    <button
      key={value}
      type="button"
      className={current === value ? styles.filterOn : styles.filterChip}
      aria-pressed={current === value}
      onClick={() => set(value)}
      data-testid={`ledger-${row}-${value}`}
    >
      {label}
    </button>
  );
  let lastTurn = -1;
  return (
    <div className={styles.backdrop} role="dialog" aria-label={t('ledger.title')}>
      <div className={styles.dialogTree} data-testid="ledger">
        <h2>{t('ledger.title')}</h2>
        <p className={styles.note}>{t('ledger.how', { n: lines.length })}</p>
        <div className={styles.summaryFilters} role="group" aria-label={t('ledger.whose')}>
          {(['all', 'mine', 'world'] as const).map((w) =>
            chip('whose', w, whose, setWhose, t(`ledger.whose.${w}`)),
          )}
        </div>
        <div className={styles.summaryFilters} role="group" aria-label={t('ledger.kind')}>
          {(['all', 'war', 'realm', 'court'] as const).map((g) =>
            chip('kind', g, group, setGroup, t(`ledger.kind.${g}`)),
          )}
        </div>
        <div className={styles.taxRow}>
          <input
            type="search"
            className={styles.ledgerSearch}
            value={query}
            placeholder={t('ledger.search')}
            aria-label={t('ledger.search')}
            onChange={(e) => setQuery(e.target.value)}
            data-testid="ledger-search"
          />
          <button
            type="button"
            className={styles.button}
            onClick={() => setNewest(!newest)}
            data-testid="ledger-sort"
          >
            {newest ? t('ledger.newest') : t('ledger.oldest')}
          </button>
        </div>
        {shown.length === 0 && <p className={styles.note}>{t('ledger.none')}</p>}
        <ul className={styles.ledgerList} data-testid="ledger-list">
          {shown.slice(0, limit).map((l, i) => {
            const head = l.turn !== lastTurn;
            lastTurn = l.turn;
            return (
              <li key={i} className={l.mine ? styles.ledgerMine : undefined}>
                {head && (
                  <div className={styles.ledgerDate}>
                    {l.season
                      ? `${t(`top.season.${l.season}`)} ${t('top.year', { year: l.year })}`
                      : t('top.year', { year: l.year })}
                  </div>
                )}
                <Icon
                  name={GLYPH[l.kind] ?? 'generic'}
                  size={16}
                  className={styles.statIcon}
                  title={t(`ledger.k.${l.kind}`)}
                />
                {l.text}
              </li>
            );
          })}
        </ul>
        {shown.length > limit && (
          <button type="button" className={styles.button} onClick={() => setLimit(limit + PAGE)}>
            {t('ledger.more', { n: shown.length - limit })}
          </button>
        )}
        <button
          type="button"
          className={styles.button}
          onClick={onClose}
          data-testid="ledger-close"
        >
          {t('dialog.close')}
        </button>
      </div>
    </div>
  );
}
