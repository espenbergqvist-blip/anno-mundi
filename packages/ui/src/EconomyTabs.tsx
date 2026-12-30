import { faithSource, orderLabel, t } from './i18n.ts';
import styles from './ui.module.css';
import type { SettlementEconomyView } from './views.ts';

export interface EconomyActions {
  onTax: (rate: 0 | 1 | 2 | 3) => void;
  onBuild: (chain: string) => void;
  onCancelBuild: (index: number) => void;
  /** Phase 8 (owner request): tear down the top level of a building. */
  onDemolish?: ((chain: string) => void) | undefined;
  /** Phase 19: work on the town's wonder. */
  onWonder?: ((action: 'build' | 'repair' | 'undo') => void) | undefined;
  onRecruit: (unit: string) => void;
  onCancelRecruit: (index: number) => void;
  /**
   * Owner request (30 December 2026): the highlighted troops of the garrison march to a settlement
   * chosen with the keyboard (with the mouse: a right-click on the map), and where they can go.
   */
  onMarchTo?: ((settlementId: string) => void) | undefined;
  onMarchTargets?: (() => { id: string; name: string }[]) | undefined;
  /** Highlighted troops have gone from the garrison, so that nobody is highlighted any more. */
  onTroopsGone?: (() => void) | undefined;
  onSally?: (() => void) | undefined;
  /** Phase 4. */
  onGovernor?: ((characterId: string | null) => void) | undefined;
  onRecruitAgent?: ((kind: string) => void) | undefined;
  onShowCharacter?: ((id: string) => void) | undefined;
  /** Owner request (December 2026): move the realm's capital here. */
  onMakeCapital?: (() => void) | undefined;
  /** Owner request (Phase 17c-3): new troops stay home again. */
  onClearRally?: (() => void) | undefined;
  /** Owner request (December 2026): open Diplomacy with this settlement's realm selected. */
  onNegotiate?: ((factionId: string, name: string) => void) | undefined;
  /** Phase 15b: this town's policy (null: follow the realm's), the realm's default, and the spending share. */
  onPolicy?: ((policy: string | null) => void) | undefined;
  onRealmPolicy?: ((policy: string | null) => void) | undefined;
  onPolicySpend?: ((pct: number) => void) | undefined;
}

const pct = (bp: number) => (bp / 100).toFixed(bp % 100 === 0 ? 0 : 1);
const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`);

function NotMine({ e }: { e: SettlementEconomyView }) {
  if (e.isMine) return null;
  return (
    <p className={styles.note}>
      {t('econ.notMine', {
        owner: e.independentName
          ? t('settlement.independentNamed', { name: e.independentName })
          : e.ownerName,
      })}
    </p>
  );
}

function GovernorRow({ e, actions }: { e: SettlementEconomyView; actions: EconomyActions }) {
  if (!e.isMine && !e.governor) return null;
  return (
    <div className={styles.postRow} data-testid="governor-row">
      <span>{t('governor.label')}:</span>
      {e.isMine && actions.onGovernor && e.governorCandidates ? (
        <select
          value={e.governor?.id ?? ''}
          onChange={(ev) => actions.onGovernor?.(ev.target.value || null)}
          aria-label={t('governor.label')}
        >
          <option value="">{t('governor.none')}</option>
          {e.governor && !e.governorCandidates.some((c) => c.id === e.governor!.id) && (
            <option value={e.governor.id}>{e.governor.name}</option>
          )}
          {e.governorCandidates.map((c) => (
            <option key={c.id} value={c.id}>
              {t('governor.candidate', { name: c.name, n: c.administration })}
            </option>
          ))}
        </select>
      ) : (
        <span>{e.governor?.name ?? t('governor.none')}</span>
      )}
      {e.governor && actions.onShowCharacter && (
        <button
          type="button"
          className={styles.smallButton}
          onClick={() => actions.onShowCharacter?.(e.governor!.id)}
        >
          {t('character.show')}
        </button>
      )}
    </div>
  );
}

export function EconomyTab({ e, actions }: { e: SettlementEconomyView; actions: EconomyActions }) {
  const orderClass =
    e.order.total >= 8000 ? styles.good : e.order.total >= 6000 ? styles.warn : styles.bad;
  return (
    <div data-testid="tab-economy">
      <NotMine e={e} />
      <GovernorRow e={e} actions={actions} />
      {e.rioting && <p className={styles.alert}>{t('econ.rioting')}</p>}
      <dl className={styles.facts}>
        <dt>{t('econ.population')}</dt>
        <dd>
          {e.population.toLocaleString('en')} · {t(`econ.tier.${e.type}.${e.tier}`)}
        </dd>
        <dt>{t('econ.growth')}</dt>
        <dd>
          {t('econ.growthValue', { sign: e.growthBpYear > 0 ? '+' : '', pct: pct(e.growthBpYear) })}
        </dd>
      </dl>
      {e.isMine && (
        <div className={styles.taxRow}>
          <span>{t('econ.tax')}</span>
          {([0, 1, 2, 3] as const).map((r) => (
            <button
              key={r}
              type="button"
              className={r === e.taxRate ? styles.chipOn : styles.chip}
              aria-pressed={r === e.taxRate}
              onClick={() => actions.onTax(r)}
              data-testid={`tax-${r}`}
            >
              {t(`econ.tax.${r}`)}
            </button>
          ))}
        </div>
      )}
      <h3 className={styles.sectionTitle}>
        {t('econ.order')}:{' '}
        <span className={orderClass} data-testid="order-total">
          {pct(e.order.total)}%
        </span>{' '}
        <small>{orderLabel(e.order)}</small>
      </h3>
      <table className={styles.breakdown}>
        <tbody>
          {e.order.parts.map((p) => (
            <tr key={p.key}>
              <td>{t(`econ.order.${p.key}`)}</td>
              <td className={p.value < 0 ? styles.bad : undefined}>
                {p.key === 'base'
                  ? `${pct(p.value)}%`
                  : `${p.value > 0 ? '+' : ''}${pct(p.value)}%`}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {e.owner !== 'independent' && (
        <>
          <h3 className={styles.sectionTitle}>{t('econ.income')}</h3>
          <table className={styles.breakdown} data-testid="income">
            <tbody>
              {(['tax', 'trade', 'farming', 'mining', 'pilgrims'] as const).map((k) =>
                e.income[k] ? (
                  <tr key={k}>
                    <td>{t(`econ.income.${k}`)}</td>
                    <td>+{e.income[k]}</td>
                  </tr>
                ) : null,
              )}
              {e.income.corruption > 0 && (
                <tr>
                  <td>{t('econ.income.corruption')}</td>
                  <td className={styles.bad}>−{e.income.corruption}</td>
                </tr>
              )}
              {e.income.upkeep > 0 && (
                <tr>
                  <td>{t('econ.income.upkeep')}</td>
                  <td className={styles.bad}>−{e.income.upkeep}</td>
                </tr>
              )}
              <tr className={styles.total}>
                <td>{t('econ.income.net')}</td>
                <td>{signed(e.income.net)}</td>
              </tr>
            </tbody>
          </table>
        </>
      )}
      <h3 className={styles.sectionTitle}>{t('econ.religion')}</h3>
      <div className={styles.shares}>
        {e.religions.map((r) => (
          <div key={r.id}>
            <span>{r.name}</span> <b>{pct(r.bp)}%</b>
          </div>
        ))}
      </div>
      {e.faithPressure && e.faithPressure.length > 0 && (
        <div className={styles.note} data-testid="faith-pressure">
          <b>{t('faith.pressure')}</b>
          {e.faithPressure.map((p, i) => (
            <div key={i}>
              {t('faith.pull', {
                faith: p.faith,
                pct: pct(p.bp),
                source: faithSource(p),
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function BuildingsTab({
  e,
  actions,
}: {
  e: SettlementEconomyView;
  actions: EconomyActions;
}) {
  return (
    <div data-testid="tab-buildings">
      <NotMine e={e} />
      <h3 className={styles.sectionTitle}>{t('build.queue')}</h3>
      {e.buildQueue.length === 0 ? (
        <p className={styles.note}>{t('build.queueEmpty')}</p>
      ) : (
        <ul className={styles.list}>
          {e.buildQueue.map((q, i) => (
            <li key={`${q.chain}${q.level}`}>
              <span className={styles.grow}>
                {q.levelName} <small>({t('build.turns', { turns: q.turnsLeft })})</small>
              </span>
              {e.isMine && (
                <button
                  type="button"
                  className={styles.smallButton}
                  onClick={() => actions.onCancelBuild(i)}
                  data-testid={`cancel-build-${i}`}
                >
                  {t('build.cancel')}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {e.isMine && (
        <>
          <h3 className={styles.sectionTitle}>{t('build.options')}</h3>
          <ul className={styles.list}>
            {e.buildOptions.map((o) => (
              <li key={o.chain} className={o.ok ? undefined : styles.dim}>
                <span className={styles.grow}>
                  {o.levelName} <small>· {o.name}</small>
                  <br />
                  <small>
                    {t('build.cost', { coin: o.cost })}
                    {o.ok
                      ? ` · ${t('build.turns', { turns: o.turns })}`
                      : o.reason
                        ? ` · ${o.reason}`
                        : ''}
                  </small>
                </span>
                <button
                  type="button"
                  className={styles.smallButton}
                  disabled={!o.ok}
                  onClick={() => actions.onBuild(o.chain)}
                  data-testid={`build-${o.chain}`}
                >
                  {t('build.start')}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      <h3 className={styles.sectionTitle}>{t('build.built')}</h3>
      <ul className={styles.list}>
        {e.buildings.map((b) => (
          <li key={b.chain}>
            <span className={styles.grow}>
              {b.levelName} <small>· {b.name}</small>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
