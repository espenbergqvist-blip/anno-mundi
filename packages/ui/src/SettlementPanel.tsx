import { useState, type ReactNode } from 'react';
import { AgentIcon, BuildingIcon, CrownIcon, SizeIcon, Tile } from './BuildingIcon.tsx';
import type { EconomyActions } from './EconomyTabs.tsx';
import { t } from './i18n.ts';
import { UnitIcon } from './UnitIcon.tsx';
import styles from './ui.module.css';
import type { SettlementEconomyView, SettlementView } from './views.ts';

const pct = (bp: number) => (bp / 100).toFixed(bp % 100 === 0 ? 0 : 1);
const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`);

function orderLabel(total: number): string {
  if (total >= 8000) return t('econ.order.normal');
  if (total >= 6000) return t('econ.order.slow');
  if (total >= 3000) return t('econ.order.riot');
  return t('econ.order.revolt');
}

/** A headline number whose breakdown appears when the mouse rests on it. */
function Hover({
  label,
  value,
  cls,
  children,
  testId,
}: {
  label: string;
  value: ReactNode;
  cls?: string;
  children: ReactNode;
  testId?: string;
}) {
  return (
    <div className={styles.hoverInfo} tabIndex={0} data-testid={testId}>
      <div className={styles.stat}>
        <small>{label}</small>
        <b className={cls}>{value}</b>
      </div>
      <div className={styles.hoverCard} role="tooltip">
        {children}
      </div>
    </div>
  );
}

export interface SettlementPanelProps {
  s: SettlementView;
  econ: SettlementEconomyView | null;
  actions: EconomyActions;
  onClose: () => void;
}

/**
 * The city on one page (owner request): headline numbers with hover
 * breakdowns, and icon grids for buildings, troops and agents. Queued items
 * fill with green as they progress; click a queued item to cancel it.
 */
export function SettlementPanel({ s, econ: e, actions, onClose }: SettlementPanelProps) {
  const [picked, setPicked] = useState<ReadonlySet<number>>(new Set());
  const mine = !!e?.isMine;
  const owner = e
    ? e.independentName
      ? t('settlement.independentNamed', { name: e.independentName })
      : e.ownerName
    : '';
  const tier = e?.tier ?? s.tier;
  const typeName = t(`econ.tier.${s.type}.${tier}`);
  const toggle = (i: number) =>
    setPicked((p) => {
      const n = new Set(p);
      if (n.has(i)) n.delete(i);
      else n.add(i);
      return n;
    });
  return (
    <aside className={styles.city} aria-label={s.name} data-testid="settlement-panel">
      <button
        type="button"
        className={styles.close}
        onClick={onClose}
        aria-label={t('settlement.close')}
      >
        ×
      </button>
      <h2 className={styles.cityName}>
        {s.name}
        {s.isCapital && (
          <span title={t('settlement.capital')} aria-label={t('settlement.capital')}>
            <CrownIcon />
          </span>
        )}
        <span
          title={t('city.size', { name: typeName, tier })}
          className={styles.sizeBadge}
          data-testid="city-size"
        >
          <SizeIcon tier={tier} />
        </span>
        {s.isPort && <span title={t('settlement.port')}>⚓</span>}
        <span className={styles.hoverInfo} tabIndex={0} data-testid="provenance">
          <span className={styles.infoMark} aria-label={t('provenance.title')}>
            ⓘ
          </span>
          <span className={styles.hoverCard} role="tooltip">
            <b>{s.localNames.map((n) => n.name).join(' · ') || s.modernName}</b>
            <br />
            {t('settlement.modernName')}: {s.modernName} · {s.regionName}
            <br />
            {t('provenance.title')}: {t(`provenance.status.${s.provenance.status}`)}
            {s.provenance.note.includes('[U]') ? ` · ${t('provenance.uncertain')}` : ''}
            <br />
            <small>{s.provenance.note}</small>
          </span>
        </span>
      </h2>
      {e && (
        <p className={styles.cityOwner}>
          <span className={styles.swatch} style={{ background: e.ownerColor }} />
          {owner} · {typeName}
          {e.rioting && <b className={styles.bad}> · {t('econ.rioting')}</b>}
        </p>
      )}
      {!e ? (
        <p className={styles.note}>…</p>
      ) : (
        <>
          {(mine || e.governor) && (
            <div className={styles.postRow} data-testid="governor-row">
              <span>{t('governor.label')}:</span>
              {mine && actions.onGovernor && e.governorCandidates ? (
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
          )}
          <div className={styles.statGrid}>
            <div className={styles.stat}>
              <small>{t('econ.population')}</small>
              <b>{e.population.toLocaleString('en')}</b>
              <small className={e.growthBpYear < 0 ? styles.bad : styles.good}>
                {t('econ.growthValue', {
                  sign: e.growthBpYear >= 0 ? '+' : '',
                  pct: pct(e.growthBpYear),
                })}
              </small>
            </div>
            <Hover
              label={t('econ.order')}
              value={`${pct(e.order.total)}%`}
              cls={
                e.order.total >= 8000
                  ? styles.good
                  : e.order.total >= 6000
                    ? styles.warn
                    : styles.bad
              }
              testId="order-headline"
            >
              <b>{orderLabel(e.order.total)}</b>
              {e.order.parts.map((p) => (
                <div key={p.key} className={styles.hoverLine}>
                  <span>{t(`econ.order.${p.key}`)}</span>
                  <span className={p.value < 0 ? styles.bad : ''}>
                    {signed(Number(pct(p.value)))}%
                  </span>
                </div>
              ))}
            </Hover>
            <Hover
              label={t('econ.income')}
              value={signed(e.income.net)}
              cls={e.income.net < 0 ? styles.bad : styles.good}
              testId="income-headline"
            >
              {(['tax', 'trade', 'farming', 'mining', 'corruption', 'upkeep'] as const).map((k) =>
                e.income[k] ? (
                  <div key={k} className={styles.hoverLine}>
                    <span>{t(`econ.income.${k}`)}</span>
                    <span className={k === 'corruption' || k === 'upkeep' ? styles.bad : ''}>
                      {k === 'corruption' || k === 'upkeep' ? `−${e.income[k]}` : `+${e.income[k]}`}
                    </span>
                  </div>
                ) : null,
              )}
            </Hover>
          </div>
          {mine && (
            <div className={styles.taxRow}>
              <small>{t('econ.tax')}</small>
              {([0, 1, 2, 3] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  className={e.taxRate === r ? styles.chipOn : styles.chip}
                  onClick={() => actions.onTax(r)}
                  aria-pressed={e.taxRate === r}
                  data-testid={`tax-${r}`}
                >
                  {t(`econ.tax.${r}`)}
                </button>
              ))}
            </div>
          )}
          <Hover
            label={t('econ.faiths')}
            value={e.religions
              .slice(0, 3)
              .map((r) => `${r.name} ${pct(r.bp)}%`)
              .join(' · ')}
            testId="faiths"
          >
            {e.religions.map((r) => (
              <div key={r.id} className={styles.hoverLine}>
                <span>{r.name}</span>
                <span>{pct(r.bp)}%</span>
              </div>
            ))}
            {e.faithPressure && e.faithPressure.length > 0 && (
              <>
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
              </>
            )}
          </Hover>
          {e.siege && (
            <div className={styles.siegeBox} data-testid="siege-box">
              <b>{t('garrison.siege', { by: e.siege.byName })}</b> ·{' '}
              <small>
                {t('garrison.siegeInfo', {
                  supplies: e.siege.suppliesLeft,
                  equipment: e.siege.equipment,
                })}
              </small>
              {e.siege.canSally && actions.onSally && (
                <button type="button" className={styles.smallButton} onClick={actions.onSally}>
                  {t('garrison.sally')}
                </button>
              )}
            </div>
          )}

          <h3 className={styles.sectionTitle}>{t('city.buildings')}</h3>
          <div className={styles.grid} data-testid="buildings-grid">
            {e.buildings.map((b) => (
              <Tile
                key={b.chain}
                icon={<BuildingIcon chain={b.chain} category={b.category} />}
                badge={b.level}
                title={`${b.levelName} (${b.name}, ${t('city.level', { n: b.level })})`}
              />
            ))}
            {e.buildQueue.map((q, i) => (
              <Tile
                key={`q${i}`}
                icon={<BuildingIcon chain={q.chain} category={q.category} />}
                badge={q.level}
                progress={progressOf(q.turnsLeft, q.totalTurns)}
                title={
                  t('city.building', { name: q.levelName, left: q.turnsLeft }) +
                  (mine ? ` — ${t('city.clickCancel')}` : '')
                }
                onClick={mine ? () => actions.onCancelBuild(i) : undefined}
                testId={`queued-build-${i}`}
              />
            ))}
          </div>
          {mine && e.buildOptions.length > 0 && (
            <>
              <h4 className={styles.gridTitle}>{t('city.build')}</h4>
              <div className={styles.grid}>
                {e.buildOptions.map((o) => (
                  <Tile
                    key={o.chain}
                    icon={<BuildingIcon chain={o.chain} category={o.category} />}
                    badge={o.level}
                    dim={!o.ok}
                    title={`${o.levelName} — ${t('build.cost', { coin: o.cost })}${o.ok ? ` · ${t('build.turns', { turns: o.turns })}` : ''}${o.reason ? ` · ${o.reason}` : ''}`}
                    onClick={o.ok ? () => actions.onBuild(o.chain) : undefined}
                    testId={`build-${o.chain}`}
                  />
                ))}
              </div>
            </>
          )}

          <h3 className={styles.sectionTitle}>{t('garrison.units')}</h3>
          <div className={styles.grid} data-testid="garrison-grid">
            {e.garrison.length === 0 && (
              <small className={styles.note}>{t('garrison.empty')}</small>
            )}
            {e.garrison.map((g, i) => (
              <Tile
                key={`${g.unit}${i}`}
                icon={<UnitIcon tags={g.tags ?? []} size={18} />}
                badge={g.men}
                selected={picked.has(i)}
                title={`${g.name} — ${t('garrison.men', { men: g.men })}${mine && actions.onFormArmy ? ` — ${t('city.clickPick')}` : ''}`}
                onClick={mine && actions.onFormArmy ? () => toggle(i) : undefined}
                testId={`garrison-${i}`}
              />
            ))}
            {e.recruitQueue.map((q, i) => (
              <Tile
                key={`r${i}`}
                icon={<UnitIcon tags={q.tags ?? []} size={18} />}
                progress={progressOf(q.turnsLeft, q.totalTurns)}
                title={
                  t('city.recruiting', { name: q.name, left: q.turnsLeft }) +
                  (mine ? ` — ${t('city.clickCancel')}` : '')
                }
                onClick={mine ? () => actions.onCancelRecruit(i) : undefined}
                testId={`queued-unit-${i}`}
              />
            ))}
          </div>
          {mine && actions.onFormArmy && e.garrison.length > 0 && (
            <p className={styles.gridActions}>
              <button
                type="button"
                className={styles.smallButton}
                disabled={picked.size === 0}
                onClick={() => {
                  actions.onFormArmy?.([...picked].sort((a, b) => a - b));
                  setPicked(new Set());
                }}
                data-testid="form-army"
              >
                {t('city.formArmy', { n: picked.size })}
              </button>{' '}
              <button
                type="button"
                className={styles.smallButton}
                onClick={() => setPicked(new Set(e.garrison.map((_, i) => i)))}
                data-testid="pick-all"
              >
                {t('city.pickAll')}
              </button>
            </p>
          )}
          {mine && e.recruitOptions.length > 0 && (
            <>
              <h4 className={styles.gridTitle}>{t('garrison.options')}</h4>
              <div className={styles.grid}>
                {e.recruitOptions.map((o) => (
                  <Tile
                    key={o.unit}
                    icon={<UnitIcon tags={o.tags} size={18} />}
                    dim={!o.ok}
                    title={`${o.name} (${t('garrison.men', { men: o.men })}) — ${t('build.cost', { coin: o.cost })} · ${t('garrison.upkeep', { coin: o.upkeep })}${o.reason ? ` · ${o.reason}` : ''}`}
                    onClick={o.ok ? () => actions.onRecruit(o.unit) : undefined}
                    testId={`recruit-${o.unit}`}
                  />
                ))}
              </div>
            </>
          )}
          {mine && actions.onRecruitAgent && e.agentOptions && e.agentOptions.length > 0 && (
            <>
              <h4 className={styles.gridTitle}>{t('agent.recruitTitle')}</h4>
              <div className={styles.grid}>
                {e.agentOptions.map((o) => {
                  const name =
                    o.kind === 'cleric' && o.clericName ? o.clericName : t(`agent.kind.${o.kind}`);
                  return (
                    <Tile
                      key={o.kind}
                      icon={<AgentIcon kind={o.kind} />}
                      dim={!o.ok}
                      title={`${name} — ${t('build.cost', { coin: o.cost })} · ${t('garrison.upkeep', { coin: o.upkeep })}${o.reason ? ` · ${o.reason}` : ''}`}
                      onClick={o.ok ? () => actions.onRecruitAgent?.(o.kind) : undefined}
                      testId={`recruit-agent-${o.kind}`}
                    />
                  );
                })}
              </div>
            </>
          )}
        </>
      )}
    </aside>
  );
}

/** Share done of a build or recruitment: 2 turns into a 3-turn build is 2/3… shown as the part finished. */
function progressOf(turnsLeft: number, total: number | undefined): number {
  const all = Math.max(1, total ?? turnsLeft);
  return Math.max(0, Math.min(1, (all - turnsLeft) / all));
}
