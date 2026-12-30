import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  AgentIcon,
  BuildingIcon,
  CrownIcon,
  SizeIcon,
  Tile,
  buildingKey,
} from './BuildingIcon.tsx';
import type { EconomyActions } from './EconomyTabs.tsx';
import { agentKindLabel, faithSource, orderLabel, siegeFoodText, t } from './i18n.ts';
import { MoveTo } from './Military.tsx';
import { pickedAt, pickedStill, pickMany, togglePick, type PickedTroops } from './picks.ts';
import { useWatched, type Watched } from './steady.ts';
import { StormBadge } from './StormBadge.tsx';
import { UnitIcon, unitKind } from './UnitIcon.tsx';
import { RealmMark } from './emblems/RealmMark.tsx';
import { Icon } from './icons/Icon.tsx';
import { Tip } from './tips/Tip.tsx';
import { Breakdown } from './tips/Term.tsx';
import { STAT_GLYPHS } from './icons/iconFor.ts';
import { WonderCard } from './monuments/Wonder.tsx';
import styles from './ui.module.css';
import type { SettlementEconomyView, SettlementView } from './views.ts';

const pct = (bp: number) => (bp / 100).toFixed(bp % 100 === 0 ? 0 : 1);
const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`);

/** A headline number whose breakdown appears when the mouse rests on it. */
function Hover({
  label,
  value,
  cls,
  children,
  testId,
  icon,
}: {
  icon?: string;
  label: string;
  value: ReactNode;
  cls?: string;
  children: ReactNode;
  testId?: string;
}) {
  // Phase 12b: the breakdown opens as a nested tooltip card (hover, focus, or click to pin).
  return (
    <Tip className={styles.hoverInfo} testId={testId} card={children} label={`${label} ${value}`}>
      <div className={styles.stat}>
        <small>
          {icon && <Icon name={icon} size={14} className={styles.statIcon} />}
          {label}
        </small>
        <b className={cls}>{value}</b>
      </div>
    </Tip>
  );
}

export interface SettlementPanelProps {
  s: SettlementView;
  econ: SettlementEconomyView | null;
  actions: EconomyActions;
  /** The troops highlighted in the garrison: the map's right-click sends them off. */
  picks: Watched<PickedTroops | null>;
  onClose: () => void;
}

const NOBODY: readonly number[] = [];

/**
 * The city on one page (owner request): headline numbers with hover
 * breakdowns, and icon grids for buildings, troops and agents. Queued items
 * fill with green as they progress; click a queued item to cancel it.
 */
export function SettlementPanel({ s, econ: e, actions, picks, onClose }: SettlementPanelProps) {
  const pick = useWatched(picks);
  const picked = pick?.town === s.id ? pick.units : NOBODY;
  const setPicked = (units: readonly number[]) =>
    picks.set(pickedAt(s.id, units, e?.garrison ?? []));
  // The highlighted are known by their places in the garrison. When it changes (a unit has finished
  // its training, say) they stay highlighted, as long as they are still there; when the window
  // closes or shows another town, nobody is.
  const garrison = e?.id === s.id ? e.garrison : undefined;
  const garrisonKey = garrison?.map((g) => `${g.unit}:${g.men}`).join() ?? '';
  const before = useRef(garrison);
  useLayoutEffect(() => {
    const was = before.current;
    before.current = garrison;
    const p = picks.get();
    if (!p) return;
    const here = p.town === s.id && was && garrison;
    const still = here ? pickedStill(p, was, garrison) : null;
    picks.set(still);
    if (here && !still) actions.onTroopsGone?.();
  }, [picks, garrisonKey, s.id]);
  useEffect(() => () => picks.set(null), [picks]);
  const [demolishChain, setDemolish] = useState<string | null>(null);
  const mine = !!e?.isMine;
  const demolishing = e?.buildings.find((b) => b.chain === demolishChain) ?? null;
  const owner = e
    ? e.independentName
      ? t('settlement.independentNamed', { name: e.independentName })
      : e.ownerName
    : '';
  const tier = e?.tier ?? s.tier;
  const typeName = t(`econ.tier.${s.type}.${tier}`);
  /** As many of the garrison as may march together. */
  const most = Math.min(e?.garrison.length ?? 0, e?.armyMax ?? 0);
  const full = !!e && picked.length >= e.armyMax;
  // Asked for once, when the first unit is highlighted (keyboard players choose from a list).
  const marching = picked.length > 0;
  /** May they form up in the town itself, or join the army that stands there? */
  const roomHere = !!e && (e.armyHere ?? 0) + picked.length <= e.armyMax;
  const hereAs = !roomHere ? null : e.armyHere === null ? 'army.formUpHere' : 'army.joinHere';
  const targets = useMemo(
    () =>
      marching
        ? [
            // Nearest first: the town itself.
            ...(hereAs ? [{ id: s.id, name: t(hereAs, { name: s.name }) }] : []),
            ...(actions.onMarchTargets?.() ?? []),
          ]
        : [],
    [marching, actions, hereAs, s],
  );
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
        {(e?.isCapital ?? s.isCapital) && (
          <span title={t('settlement.capital')}>
            <CrownIcon label={t('settlement.capital')} />
          </span>
        )}
        <span
          title={t('city.size', { name: typeName, tier })}
          className={styles.sizeBadge}
          data-testid="city-size"
        >
          <SizeIcon tier={tier} label={t('city.size', { name: typeName, tier })} />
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
        <div className={styles.cityOwner}>
          <span className={styles.cityOwnerText}>
            <RealmMark id={e.owner} color={e.ownerColor} size={20} />
            {owner} · {typeName}
            {e.rioting && <b className={styles.bad}> · {t('econ.rioting')}</b>}
          </span>
          {!mine && !e.independentName && e.owner !== 'independent' && (
            <span className={styles.cityRelation}>
              {e.relation && (
                <span
                  className={`${styles.relationChip} ${styles[`relation_${e.relation}`] ?? ''}`}
                  data-testid="relation"
                >
                  {t(`relation.${e.relation}`)}
                </span>
              )}
              {actions.onNegotiate && (
                <button
                  type="button"
                  className={`${styles.button} ${styles.negotiate}`}
                  onClick={() => actions.onNegotiate?.(e.owner, e.ownerName)}
                  data-testid="negotiate"
                >
                  {t('settlement.negotiate')}
                </button>
              )}
            </span>
          )}
        </div>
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
            {/* Review 3a: why the town grows or shrinks, part by part. */}
            <Tip
              className={styles.hoverInfo}
              testId="growth-headline"
              label={`${t('econ.population')} ${e.population}`}
              card={
                <Breakdown
                  title={t('econ.growth')}
                  total={`${e.growthBpYear >= 0 ? '+' : ''}${pct(e.growthBpYear)}%`}
                  lines={[
                    ...(e.growthParts ?? []).map((p) => ({
                      label: t(`econ.growth.${p.key}`),
                      value: `${signed(Number(pct(p.value)))}%`,
                      bad: p.value < 0,
                    })),
                    // Owner request (26 December 2026): people moving between towns, left
                    // out when nobody moves.
                    ...(e.moving
                      ? [
                          {
                            label: t('econ.moving'),
                            value: t('econ.movingValue', { n: signed(e.moving.net) }),
                            bad: e.moving.net < 0,
                          },
                          ...e.moving.towns.map((x) => ({
                            label: t(x.people > 0 ? 'econ.movingFrom' : 'econ.movingTo', {
                              town: x.name,
                            }),
                            value: signed(x.people),
                            bad: x.people < 0,
                          })),
                        ]
                      : []),
                  ]}
                  note={
                    e.moving &&
                    (e.moving.net > 0
                      ? t('econ.movingWhyIn', { n: e.moving.fillTo.toLocaleString('en') })
                      : t('econ.movingWhyOut'))
                  }
                />
              }
            >
              <div className={styles.stat}>
                <small>
                  <Icon name={STAT_GLYPHS.people} size={14} className={styles.statIcon} />
                  {t('econ.population')}
                </small>
                <b>{e.population.toLocaleString('en')}</b>
                <small className={e.growthBpYear < 0 ? styles.bad : styles.good}>
                  {t('econ.growthValue', {
                    sign: e.growthBpYear >= 0 ? '+' : '',
                    pct: pct(e.growthBpYear),
                  })}
                </small>
                {e.moving && (
                  <small
                    className={e.moving.net > 0 ? styles.good : styles.bad}
                    data-testid="moving"
                  >
                    {t(e.moving.net > 0 ? 'econ.movingInShort' : 'econ.movingOutShort', {
                      n: signed(e.moving.net),
                    })}
                  </small>
                )}
              </div>
            </Tip>
            <Hover
              icon={STAT_GLYPHS.order}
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
              <Breakdown
                title={t('econ.order')}
                term="order"
                total={`${pct(e.order.total)}%`}
                note={
                  orderLabel(e.order) +
                  (e.order.riotBp
                    ? ` · ${t('econ.riotChance', { pct: pct(e.order.riotBp) })}`
                    : '') +
                  (e.order.revoltBp
                    ? ` · ${t('econ.revoltChance', { pct: pct(e.order.revoltBp) })}`
                    : '') +
                  (e.order.petrifiedTurns
                    ? ` · ${t(e.order.petrifiedTurns === 1 ? 'econ.petrifiedOne' : 'econ.petrified', { n: e.order.petrifiedTurns })}`
                    : e.order.outnumbered
                      ? ` · ${t('econ.outnumbered')}`
                      : '')
                }
                lines={e.order.parts.map((p) => ({
                  label: t(`econ.order.${p.key}`),
                  term: p.key,
                  value: `${signed(Number(pct(p.value)))}%`,
                  bad: p.value < 0,
                  sub: p.sub?.map((b) => ({
                    label: b.label === '@tech' ? t('explain.tech') : b.label,
                    value: `${signed(Number(pct(b.value)))}%`,
                    bad: b.value < 0,
                  })),
                }))}
              />
            </Hover>
            <Hover
              icon={STAT_GLYPHS.coin}
              label={t('econ.income')}
              value={signed(e.income.net)}
              cls={e.income.net < 0 ? styles.bad : styles.good}
              testId="income-headline"
            >
              <Breakdown
                title={t('econ.income')}
                term="income"
                total={signed(e.income.net)}
                lines={(
                  [
                    'tax',
                    'trade',
                    'farming',
                    'mining',
                    'pilgrims',
                    'visitors',
                    'corruption',
                    'upkeep',
                    'wonder',
                  ] as const
                )
                  .filter((k) => e.income[k])
                  .map((k) => {
                    const cost = k === 'corruption' || k === 'upkeep' || k === 'wonder';
                    return {
                      label: t(`econ.income.${k}`),
                      term: k === 'tax' ? 'tax_income' : k,
                      value: cost ? `−${e.income[k]}` : `+${e.income[k]}`,
                      bad: cost,
                    };
                  })}
              />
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
          {mine && e.policy && actions.onPolicy && <PolicyRow p={e.policy} actions={actions} />}
          {mine && e.capitalMove && actions.onMakeCapital && (
            <div className={styles.taxRow}>
              <button
                type="button"
                className={styles.chip}
                onClick={actions.onMakeCapital}
                disabled={!!e.capitalMove.blocked}
                title={e.capitalMove.blocked ?? t('settlement.makeCapitalHint')}
                data-testid="make-capital"
              >
                <CrownIcon />{' '}
                {t('settlement.makeCapital', {
                  cost: e.capitalMove.cost.toLocaleString('en'),
                })}
              </button>
            </div>
          )}
          {mine && (
            // Owner request (Phase 17c-3): where newly trained troops go.
            <div className={styles.taxRow} data-testid="rally">
              {e.rally ? (
                <>
                  <span>
                    {e.rally.near ? t('rally.near', { place: e.rally.near }) : t('rally.somewhere')}
                    {e.rally.tiles.length === 0 ? ` · ${t('rally.noRoad')}` : ''}
                  </span>
                  {actions.onClearRally && (
                    <button
                      type="button"
                      className={styles.chip}
                      onClick={actions.onClearRally}
                      data-testid="rally-clear"
                    >
                      {t('rally.clear')}
                    </button>
                  )}
                </>
              ) : (
                <span className={styles.note}>{t('rally.none')}</span>
              )}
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
            {/* Review Q7: pulls too small to show as a number are left out. */}
            {e.faithPressure && e.faithPressure.some((p) => Number(pct(p.bp)) !== 0) && (
              <>
                <b>{t('faith.pressure')}</b>
                {e.faithPressure
                  .filter((p) => Number(pct(p.bp)) !== 0)
                  .map((p, i) => (
                    <div key={i}>
                      {t('faith.pull', {
                        faith: p.faith,
                        pct: pct(p.bp),
                        source: faithSource(p),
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
                <button type="button" className={styles.smallButton} onClick={actions.onSally}>
                  {t('garrison.sally')}
                </button>
              )}
            </div>
          )}

          {e.wonder && (
            <>
              <h3 className={styles.sectionTitle}>{t(`wonder.rank.${e.wonder.rank}`)}</h3>
              <WonderCard brief w={e.wonder} onAction={mine ? actions.onWonder : undefined} />
            </>
          )}
          <h3 className={styles.sectionTitle}>{t('city.buildings')}</h3>
          {demolishing && (
            <div className={styles.demolishBar} role="group" data-testid="demolish-confirm">
              <span>
                {t(demolishing.level > 1 ? 'city.demolishAskLevel' : 'city.demolishAsk', {
                  name: demolishing.levelName,
                  refund: demolishing.demolishRefund ?? 0,
                })}
              </span>
              <button
                type="button"
                className={styles.demolishYes}
                onClick={() => {
                  actions.onDemolish?.(demolishing.chain);
                  setDemolish(null);
                }}
                data-testid="demolish-yes"
              >
                {t('city.demolishYes')}
              </button>
              <button
                type="button"
                className={styles.smallButton}
                onClick={() => setDemolish(null)}
                data-testid="demolish-no"
              >
                {t('city.demolishNo')}
              </button>
            </div>
          )}
          <div className={styles.grid} data-testid="buildings-grid">
            {e.buildings.map((b) => (
              <Tile
                key={b.chain}
                icon={
                  <BuildingIcon chain={b.chain} category={b.category} level={b.level} size={26} />
                }
                badge={b.level}
                title={`${b.levelName} (${b.name})`}
                info={
                  <BuildingInfo
                    name={b.levelName}
                    chain={b.chain}
                    chainName={b.name}
                    category={b.category}
                    level={b.level}
                    effects={b.effects}
                    extra={
                      mine && actions.onDemolish
                        ? b.demolishBlocked
                          ? t('city.demolishBlocked', { reason: b.demolishBlocked })
                          : t('city.clickDemolish')
                        : undefined
                    }
                  />
                }
                onClick={
                  mine && actions.onDemolish && !b.demolishBlocked
                    ? () => setDemolish(b.chain)
                    : undefined
                }
                testId={`built-${b.chain}`}
              />
            ))}
          </div>
          {e.buildQueue.length > 0 && (
            <div className={styles.buildRow} data-testid="construction-row">
              <h4 className={styles.gridTitle}>{t('city.underConstruction')}</h4>
              <div className={styles.grid}>
                {e.buildQueue.map((q, i) => (
                  <Tile
                    key={`q${i}`}
                    icon={
                      <BuildingIcon
                        chain={q.chain}
                        category={q.category}
                        level={q.level}
                        size={26}
                      />
                    }
                    badge={t('city.turnsShort', { n: q.turnsLeft })}
                    corner="🔨"
                    progress={progressOf(q.turnsLeft, q.totalTurns, i === 0)}
                    title={t('city.building', { name: q.levelName, left: q.turnsLeft })}
                    info={
                      <BuildingInfo
                        name={q.levelName}
                        chain={q.chain}
                        chainName={q.name}
                        category={q.category}
                        level={q.level}
                        effects={q.effects}
                        extra={`${t('city.building', { name: q.levelName, left: q.turnsLeft })}${i > 0 ? ` ${t('city.waiting')}` : ''}${mine ? ` — ${t('city.clickCancel')}` : ''}`}
                      />
                    }
                    onClick={mine ? () => actions.onCancelBuild(i) : undefined}
                    testId={`queued-build-${i}`}
                  />
                ))}
              </div>
            </div>
          )}
          {mine && e.buildOptions.length > 0 && (
            <>
              <h4 className={styles.gridTitle}>{t('city.build')}</h4>
              <div className={styles.grid}>
                {e.buildOptions.map((o) => (
                  <Tile
                    key={o.chain}
                    icon={
                      <BuildingIcon
                        chain={o.chain}
                        category={o.category}
                        level={o.level}
                        size={26}
                      />
                    }
                    badge={o.level}
                    dim={!o.ok}
                    title={o.levelName}
                    info={
                      <BuildingInfo
                        name={o.levelName}
                        chain={o.chain}
                        chainName={o.name}
                        category={o.category}
                        level={o.level}
                        effects={o.effects}
                        extra={`${t('build.cost', { coin: o.cost })}${o.ok ? ` · ${t('build.turns', { turns: o.turns })} — ${t('city.clickBuild')}` : ''}${o.reason ? ` · ${o.reason}` : ''}`}
                      />
                    }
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
              <small className={`${styles.note} ${styles.gridNote}`}>{t('garrison.empty')}</small>
            )}
            {e.garrison.map((g, i) => (
              <Tile
                key={`${g.unit}${i}`}
                icon={<UnitIcon tags={g.tags ?? []} size={30} name={g.name} unit={g.unit} />}
                badge={g.men}
                selected={mine ? picked.includes(i) : undefined}
                dim={full && !picked.includes(i)}
                title={g.name}
                info={
                  <UnitInfo
                    name={g.name}
                    tags={g.tags ?? []}
                    extra={`${t('garrison.men', { men: g.men })}${
                      g.leftPct === undefined
                        ? ''
                        : ` — ${t('garrison.marched', { pct: g.leftPct })}`
                    }${
                      !mine
                        ? ''
                        : ` — ${
                            picked.includes(i)
                              ? t('city.clickUnpick')
                              : full
                                ? t('city.pickFull', { n: picked.length })
                                : t('city.clickPick')
                          }`
                    }`}
                  />
                }
                onClick={mine ? () => setPicked(togglePick(picked, i, e.armyMax)) : undefined}
                testId={`garrison-${i}`}
              />
            ))}
          </div>
          {e.recruitQueue.length > 0 && (
            <div className={styles.buildRow} data-testid="training-row">
              <h4 className={styles.gridTitle}>{t('city.inTraining')}</h4>
              <div className={styles.grid}>
                {e.recruitQueue.map((q, i) => {
                  const name = q.agent ? agentKindLabel(q.agent) : q.name;
                  return (
                    <Tile
                      key={`r${i}`}
                      icon={
                        q.agent ? (
                          <AgentIcon kind={q.agent.kind} />
                        ) : (
                          <UnitIcon tags={q.tags ?? []} size={30} name={q.name} unit={q.unit} />
                        )
                      }
                      badge={t('city.turnsShort', { n: q.turnsLeft })}
                      corner="⚒"
                      progress={progressOf(q.turnsLeft, q.totalTurns, true)}
                      title={name}
                      info={
                        <UnitInfo
                          name={name}
                          tags={q.tags ?? []}
                          extra={`${t('city.recruiting', { name, left: q.turnsLeft })}${mine ? ` — ${t('city.clickCancel')}` : ''}`}
                        />
                      }
                      onClick={mine ? () => actions.onCancelRecruit(i) : undefined}
                      testId={`queued-unit-${i}`}
                    />
                  );
                })}
              </div>
            </div>
          )}
          {mine && e.garrison.length > 0 && (
            // Owner request (30 December 2026): no button to form an army. Highlighted troops
            // march with a right-click on the map; the arrow shows their way.
            <div className={styles.gridActions}>
              <button
                type="button"
                className={styles.smallButton}
                onClick={() => setPicked(pickMany(picked, e.garrison.length, e.armyMax))}
                data-testid="pick-all"
              >
                {picked.length >= most
                  ? t('city.pickNone')
                  : most < e.garrison.length
                    ? t('city.pickMost', { n: most })
                    : t('city.pickAll')}
              </button>
              <div
                className={`${styles.note} ${styles.pickHint}`}
                aria-live="polite"
                data-testid="pick-hint"
              >
                {!marching
                  ? t('city.pickHow')
                  : t(
                      !roomHere
                        ? 'city.picked'
                        : e.armyHere === null
                          ? 'city.pickedForm'
                          : 'city.pickedJoin',
                      { n: picked.length, name: s.name },
                    )}
              </div>
              {marching && targets.length > 0 && (
                // Only for the keyboard: it shows itself when it has the focus (key "March").
                // (Safari gives a clicked button no focus, but what holds it, if that can have it.)
                <div className={styles.keyOnly} tabIndex={-1}>
                  <MoveTo targets={targets} onMove={(id) => actions.onMarchTo?.(id)} />
                </div>
              )}
            </div>
          )}
          {mine && e.recruitOptions.length > 0 && (
            <>
              <h4 className={styles.gridTitle}>{t('garrison.options')}</h4>
              <div className={styles.grid}>
                {e.recruitOptions.map((o) => (
                  <Tile
                    key={o.unit}
                    icon={<UnitIcon tags={o.tags} size={30} name={o.name} unit={o.unit} />}
                    dim={!o.ok}
                    title={o.name}
                    info={
                      <UnitInfo
                        name={o.name}
                        tags={o.tags}
                        extra={`${t('garrison.men', { men: o.men })} · ${t('build.cost', { coin: o.cost })} · ${t('garrison.upkeep', { coin: o.upkeep })} · ${t('build.turns', { turns: o.turns })}${o.reason ? ` · ${o.reason}` : ` — ${t('city.clickRecruit')}`}`}
                      />
                    }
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
                      title={name}
                      info={
                        <>
                          <b>{name}</b>
                          {t(`agent.about.${o.kind}`)}
                          <br />
                          <small>
                            {t('build.cost', { coin: o.cost })} ·{' '}
                            {t('garrison.upkeep', { coin: o.upkeep })}
                            {o.reason ? ` · ${o.reason}` : ''}
                          </small>
                        </>
                      }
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

/**
 * Share of a build or recruitment already done, shown as green fill. Items
 * waiting behind the first in the queue show a thin sliver so they still read
 * as "under construction".
 */
function progressOf(turnsLeft: number, total: number | undefined, active: boolean): number {
  const all = Math.max(1, total ?? turnsLeft);
  const done = Math.max(0, Math.min(1, (all - turnsLeft) / all));
  return active ? Math.max(0.08, done) : 0.04;
}

/** Effect of a building level in plain words. */
export function effectText(kind: string, value: number): string {
  const p = (bp: number) =>
    bp % 100 === 0 ? String(bp / 100) : (bp / 100).toFixed(2).replace(/0+$/, '');
  return t(`effect.${kind}`, { pct: p(value), n: value });
}

/** Hover card for a building: what it is and what it does (owner request). */
function BuildingInfo({
  name,
  chain,
  chainName,
  category,
  level,
  effects,
  extra,
}: {
  name: string;
  chain: string;
  chainName: string;
  category?: string | undefined;
  level: number;
  effects?: { kind: string; value: number }[] | undefined;
  extra?: string;
}) {
  return (
    <>
      <b>{name}</b>
      <small>
        {chainName} · {t('city.level', { n: level })}
      </small>
      <br />
      {t(`building.role.${buildingKey(chain, category)}`)}
      {effects && effects.length > 0 && (
        <ul>
          {effects.map((e) => (
            <li key={e.kind}>{effectText(e.kind, e.value)}</li>
          ))}
        </ul>
      )}
      {/* Review Q8: the cost line used to run straight on from the description. */}
      {extra && !(effects && effects.length > 0) && <br />}
      {extra && <small>{extra}</small>}
    </>
  );
}

/** Hover card for a unit. */
function UnitInfo({
  name,
  tags,
  extra,
}: {
  name: string;
  tags: readonly string[];
  extra?: string;
}) {
  return (
    <>
      <b>{name}</b>
      {t(`unitKind.${unitKind(tags)}`)} — {t(`unitRole.${unitKind(tags)}`)}
      {extra && (
        <>
          <br />
          <small>{extra}</small>
        </>
      )}
    </>
  );
}

const POLICY_IDS = ['grow', 'fortify', 'money', 'order'] as const;

/**
 * Phase 15b: the town's standing order. "Realm's" follows the realm-wide default; "By hand" keeps
 * the town out of it. The realm-wide default and the spending share are set here too.
 */
function PolicyRow({
  p,
  actions,
}: {
  p: { own: string | null; realm: string | null; spendPct: number };
  actions: EconomyActions;
}) {
  const [open, setOpen] = useState(false);
  const [spend, setSpend] = useState(p.spendPct);
  // The share is sent when the slider is let go, not at every step of the drag.
  const commit = () => {
    if (spend !== p.spendPct) actions.onPolicySpend?.(spend);
  };
  const current = p.own === 'none' ? null : (p.own ?? p.realm);
  return (
    <div className={styles.policyBox} data-testid="policy">
      <div className={styles.taxRow}>
        <small title={t('policy.hint')}>{t('policy.title')}</small>
        <select
          value={p.own ?? 'realm'}
          onChange={(ev) =>
            actions.onPolicy?.(ev.target.value === 'realm' ? null : ev.target.value)
          }
          aria-label={t('policy.title')}
          data-testid="policy-town"
        >
          <option value="realm">
            {t('policy.followRealm', {
              policy: p.realm ? t(`policy.name.${p.realm}`) : t('policy.byHand'),
            })}
          </option>
          <option value="none">{t('policy.byHand')}</option>
          {POLICY_IDS.map((id) => (
            <option key={id} value={id}>
              {t(`policy.choice.${id}`)}
            </option>
          ))}
        </select>
        <button
          type="button"
          className={styles.linkButton}
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          data-testid="policy-realm-toggle"
        >
          {t('policy.realmSettings')}
        </button>
      </div>
      <small className={styles.note}>
        {current ? t(`policy.does.${current}`) : t('policy.does.none')}
      </small>
      {open && (
        <div className={styles.taxRow}>
          <small>{t('policy.realmDefault')}</small>
          <select
            value={p.realm ?? 'none'}
            onChange={(ev) =>
              actions.onRealmPolicy?.(ev.target.value === 'none' ? null : ev.target.value)
            }
            aria-label={t('policy.realmDefault')}
            data-testid="policy-realm"
          >
            <option value="none">{t('policy.byHand')}</option>
            {POLICY_IDS.map((id) => (
              <option key={id} value={id}>
                {t(`policy.choice.${id}`)}
              </option>
            ))}
          </select>
          <label className={styles.policySpend}>
            <small>{t('policy.spend', { pct: spend })}</small>
            <input
              type="range"
              min={0}
              max={100}
              step={10}
              value={spend}
              onChange={(ev) => setSpend(Number(ev.target.value))}
              onPointerUp={commit}
              onKeyUp={commit}
              onBlur={commit}
              aria-label={t('policy.spendLabel')}
              data-testid="policy-spend"
            />
          </label>
        </div>
      )}
    </div>
  );
}
