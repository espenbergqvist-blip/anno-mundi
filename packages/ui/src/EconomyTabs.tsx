import { useState } from 'react';
import { orderLabel, siegeFoodText, t } from './i18n.ts';
import { StormBadge } from './StormBadge.tsx';
import { UnitIcon } from './UnitIcon.tsx';
import styles from './ui.module.css';
import type { SettlementEconomyView } from './views.ts';

export interface EconomyActions {
  onTax: (rate: 0 | 1 | 2 | 3) => void;
  onBuild: (chain: string) => void;
  onCancelBuild: (index: number) => void;
  /** Phase 8 (owner request): tear down the top level of a building. */
  onDemolish?: ((chain: string) => void) | undefined;
  onRecruit: (unit: string) => void;
  onCancelRecruit: (index: number) => void;
  /** Phase 3: march the chosen garrison units out as a new army. */
  onFormArmy?: ((units: number[]) => void) | undefined;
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
  /** Phase 15b: templates kept in this browser; applying one says what was queued and skipped. */
  templates?: { id: string; name: string; kind: 'build' | 'army' }[] | undefined;
  onApplyTemplate?: ((id: string) => Promise<string>) | undefined;
  onSaveBuildTemplate?: ((name: string) => void) | undefined;
  onDeleteTemplate?: ((id: string) => void) | undefined;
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
              {(['tax', 'trade', 'farming', 'mining'] as const).map((k) =>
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
                source: t(`faith.source.${p.source}`),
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

export function GarrisonTab({ e, actions }: { e: SettlementEconomyView; actions: EconomyActions }) {
  const [unticked, setUnticked] = useState<ReadonlySet<number>>(new Set());
  const ticked = e.garrison.map((_, i) => i).filter((i) => !unticked.has(i));
  const toggle = (i: number) =>
    setUnticked((u) => {
      const n = new Set(u);
      if (n.has(i)) n.delete(i);
      else n.add(i);
      return n;
    });
  return (
    <div data-testid="tab-garrison">
      <NotMine e={e} />
      {e.siege && (
        <div className={styles.siegeBox} data-testid="siege-box">
          <b>{t('garrison.siege', { by: e.siege.byName })}</b>
          <br />
          <small>
            {t('garrison.siegeInfo', {
              food: siegeFoodText(e.siege),
              equipment: e.siege.equipment,
            })}
            <br />
            <StormBadge
              info={{
                turns: e.siege.stormIn ?? 0,
                have: e.siege.worksHave ?? 0,
                needed: e.siege.worksNeeded ?? 0,
                perTurn: e.siege.worksPerTurn ?? 0,
                byYou: !!e.siege.byYou,
              }}
            />
          </small>
          {e.siege.canSally && actions.onSally && (
            <p>
              <button type="button" className={styles.smallButton} onClick={actions.onSally}>
                {t('garrison.sally')}
              </button>
            </p>
          )}
        </div>
      )}
      <h3 className={styles.sectionTitle}>{t('garrison.units')}</h3>
      {e.garrison.length === 0 ? (
        <p className={styles.note}>{t('garrison.empty')}</p>
      ) : (
        <ul className={styles.list}>
          {e.garrison.map((g, i) => (
            <li key={`${g.unit}${i}`}>
              {e.isMine && actions.onFormArmy && (
                <input
                  type="checkbox"
                  checked={!unticked.has(i)}
                  onChange={() => toggle(i)}
                  aria-label={g.name}
                />
              )}
              <UnitIcon tags={g.tags ?? []} name={g.name} unit={g.unit} />
              <span className={styles.grow}>{g.name}</span>
              <small>{t('garrison.men', { men: g.men })}</small>
            </li>
          ))}
        </ul>
      )}
      {e.isMine && actions.onFormArmy && e.garrison.length > 0 && (
        <p>
          <button
            type="button"
            className={styles.smallButton}
            disabled={ticked.length === 0}
            onClick={() => {
              actions.onFormArmy?.(ticked);
              setUnticked(new Set());
            }}
            data-testid="form-army"
          >
            {t('garrison.formArmy')}
          </button>
          <br />
          <small className={styles.note}>{t('garrison.formHint')}</small>
        </p>
      )}
      {e.recruitQueue.length > 0 && (
        <>
          <h3 className={styles.sectionTitle}>{t('garrison.queue')}</h3>
          <ul className={styles.list}>
            {e.recruitQueue.map((q, i) => (
              <li key={`${q.unit}${i}`}>
                <span className={styles.grow}>
                  {q.name} <small>({t('build.turns', { turns: q.turnsLeft })})</small>
                </span>
                {e.isMine && (
                  <button
                    type="button"
                    className={styles.smallButton}
                    onClick={() => actions.onCancelRecruit(i)}
                  >
                    {t('build.cancel')}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
      {e.isMine && (
        <>
          <h3 className={styles.sectionTitle}>{t('garrison.options')}</h3>
          <ul className={styles.list}>
            {e.recruitOptions.map((o) => (
              <li key={o.unit} className={o.ok ? undefined : styles.dim}>
                <UnitIcon tags={o.tags} name={o.name} unit={o.unit} />
                <span className={styles.grow}>
                  {o.name} <small>· {t('garrison.men', { men: o.men })}</small>
                  <br />
                  <small>
                    {t('build.cost', { coin: o.cost })} · {t('garrison.upkeep', { coin: o.upkeep })}
                    {o.reason ? ` · ${o.reason}` : ''}
                  </small>
                </span>
                <button
                  type="button"
                  className={styles.smallButton}
                  disabled={!o.ok}
                  onClick={() => actions.onRecruit(o.unit)}
                  data-testid={`recruit-${o.unit}`}
                >
                  {t('garrison.recruit')}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      {e.isMine && actions.onRecruitAgent && e.agentOptions && e.agentOptions.length > 0 && (
        <>
          <h3 className={styles.sectionTitle}>{t('agent.recruitTitle')}</h3>
          <ul className={styles.list}>
            {e.agentOptions.map((o) => (
              <li key={o.kind} className={o.ok ? undefined : styles.dim}>
                <span className={styles.grow}>
                  {o.kind === 'cleric' && o.clericName ? o.clericName : t(`agent.kind.${o.kind}`)}
                  <br />
                  <small>
                    {t('build.cost', { coin: o.cost })} · {t('garrison.upkeep', { coin: o.upkeep })}
                    {o.reason ? ` · ${o.reason}` : ''}
                  </small>
                </span>
                <button
                  type="button"
                  className={styles.smallButton}
                  disabled={!o.ok}
                  onClick={() => actions.onRecruitAgent?.(o.kind)}
                  data-testid={`recruit-agent-${o.kind}`}
                >
                  {t('garrison.recruit')}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
