/**
 * The Religion window (Phase 18b, R3): your faith and who leads it, your standing and why, what
 * you can ask or offer, holy sites and their pilgrims, religious orders and figures, and the
 * leaders of other faiths.
 */
import { useState } from 'react';
import { t } from './i18n.ts';
import { RulingSections, type RulingOrder, type RulingSectionView } from './Rulings.tsx';
import { effectText } from './SettlementPanel.tsx';
import styles from './ui.module.css';

export interface FaithOptionView {
  action: string;
  target: string | null;
  cost: number;
  /** Why not now (from the rules), or null. */
  reason: string | null;
  readyYear: number | null;
}
export interface ReligionView {
  faith: {
    id: string;
    name: string;
    form: string;
    institution: string;
    riteName: string;
    riteText: string;
  };
  leader: {
    office: string;
    title: string;
    name: string;
    age: number;
    since: number;
    temper: string;
    piety: number;
    seat: string;
    status: string;
    elected: boolean;
    censures: boolean;
    self: boolean;
    favours: string | null;
    wish: string | null;
    odds: { who: string | null; pct: number }[];
  } | null;
  standing: number;
  yearly: { kind: string; value: number }[];
  causes: { kind: string; amount: number; year: number }[];
  needs: { warn: number; interdict: number; lift: number };
  censure: number;
  order: { kind: string; value: number }[];
  bishops: boolean;
  blessedUntil: number | null;
  dispensationUntil: number | null;
  escortUntil: number | null;
  relicAt: string | null;
  journey: { site: string; year: number } | null;
  actions: FaithOptionView[];
  townActions: (FaithOptionView & { towns: { id: string; name: string; share: number }[] })[];
  enemies: (FaithOptionView & { name: string })[];
  access: { now: string; options: string[]; relevant: boolean };
  sites: {
    id: string;
    name: string;
    settlement: string;
    town: string;
    holder: string | null;
    mine: boolean;
    ours: boolean;
    faiths: string[];
    rank: number;
    damage: number;
    coin: number;
    shutByWar: number;
    shutByPolicy: number;
    from: string[];
    open: boolean;
    repair: FaithOptionView | null;
    journey: FaithOptionView | null;
  }[];
  orders: {
    id: string;
    name: string;
    kind: string;
    asks: string;
    effects: { kind: string; value: number }[];
    here: boolean;
    option: FaithOptionView;
  }[];
  maxOrders: number;
  figures: {
    id: string;
    name: string;
    title: string;
    faith: string;
    ours: boolean;
    place: string;
    settlement: string;
    stance: string;
    effect: { kind: string; value: number };
    until: number;
    answers: (FaithOptionView & { answer: string })[];
  }[];
  others: {
    id: string;
    faith: string;
    office: string;
    title: string;
    name: string;
    age: number;
    temper: string;
    seat: string;
    status: string;
  }[];
  /** Phase 18d: what divides the faithful, and the crown's answers. */
  rulings: RulingSectionView[];
}

const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');
const pct = (bp: number) => `${signed(Math.round(bp / 100))}%`;

/** Why an action is not open now, in plain words. */
function why(o: FaithOptionView): string | null {
  if (!o.reason) return null;
  if (o.readyYear) return t('religion.again', { year: o.readyYear });
  const need = /^needs standing (-?\d+)/.exec(o.reason);
  if (need) return t('religion.needStanding', { n: need[1]! });
  if (/^needs \d+ coin/.test(o.reason)) return t('religion.needCoin');
  return t('religion.notNow', { reason: o.reason });
}

export function ReligionWindow({
  v,
  onAction,
  onRuling,
  onShowTown,
  onFaithMap,
  onClose,
}: {
  v: ReligionView;
  onAction: (action: string, target?: string, answer?: string) => void;
  onRuling: (o: RulingOrder) => void;
  onShowTown: (id: string) => void;
  onFaithMap: () => void;
  onClose: () => void;
}) {
  const [picked, setPicked] = useState<Record<string, string>>({});
  const button = (o: FaithOptionView, label: string, target?: string, testid = o.action) => {
    const reason = why(o);
    return (
      <button
        type="button"
        className={styles.smallButton}
        disabled={reason !== null}
        onClick={() => onAction(o.action, target ?? o.target ?? undefined)}
        data-testid={`faith-${testid}`}
      >
        {label}
        {o.cost > 0 ? ` (${t('religion.coin', { n: o.cost })})` : ''}
      </button>
    );
  };
  const actionText = (a: string) =>
    t(`religion.do.${a}.text`, { rite: v.faith.riteText, institution: v.faith.institution });
  const actionName = (a: string) =>
    a === 'rite'
      ? v.faith.riteName
      : a === 'bishops'
        ? t(v.bishops ? 'religion.do.bishops.back' : 'religion.do.bishops')
        : t(`religion.do.${a}`);
  const sum = v.yearly.reduce((n, p) => n + p.value, 0);
  const band =
    v.standing >= 40
      ? 'high'
      : v.standing >= 0
        ? 'fair'
        : v.standing > v.needs.warn
          ? 'poor'
          : 'bad';
  const mine = v.sites.filter((x) => x.mine);
  const far = v.sites.filter((x) => !x.mine);
  const siteRow = (x: ReligionView['sites'][number]) => (
    <li key={x.id} data-testid={`site-${x.id}`}>
      <span className={styles.grow}>
        <button
          type="button"
          className={styles.linkButton}
          onClick={() => onShowTown(x.settlement)}
        >
          {x.name}
        </button>{' '}
        <span title={t('religion.rank', { n: x.rank })}>{'★'.repeat(x.rank)}</span>{' '}
        <small>
          {t('religion.site.where', {
            town: x.town,
            holder: x.holder ?? t('religion.independent'),
          })}
          {x.faiths.length > 1
            ? ` · ${t('religion.site.shared', { list: x.faiths.join(', ') })}`
            : ''}
          {x.mine && x.coin > 0
            ? ` · ${t('religion.site.coin', { n: x.coin, from: x.from.join(', ') })}`
            : ''}
          {x.damage > 0 ? ` · ${t('religion.site.damage', { n: x.damage })}` : ''}
          {x.mine && x.shutByWar > 0 ? ` · ${t('religion.site.war', { n: x.shutByWar })}` : ''}
          {!x.mine && !x.open ? ` · ${t('religion.site.shut')}` : ''}
        </small>
      </span>
      {x.repair && button(x.repair, t('religion.do.repair'), x.id, `repair-${x.id}`)}
      {x.journey &&
        !why(x.journey) &&
        button(x.journey, t('religion.do.journey'), x.id, `journey-${x.id}`)}
    </li>
  );
  const blockedJourney =
    v.sites.find((x) => x.journey && why(x.journey) && x.open)?.journey ?? null;
  return (
    <div
      className={styles.backdrop}
      role="dialog"
      aria-modal="true"
      aria-label={t('religion.title')}
    >
      <div className={styles.dialogTree} data-testid="religion">
        <h2>{t('religion.titleOf', { faith: v.faith.name })}</h2>
        <p className={styles.note}>
          {t(`religion.form.${v.faith.form}`, { institution: v.faith.institution })}{' '}
          <button
            type="button"
            className={styles.linkButton}
            onClick={onFaithMap}
            data-testid="faith-map"
          >
            {t('religion.map')}
          </button>
        </p>

        <section className={styles.ambition} data-testid="faith-leader">
          {v.leader ? (
            <>
              <h4>
                {v.leader.title} {v.leader.name}
              </h4>
              <small>
                {t('religion.leader.facts', {
                  office: v.leader.office,
                  age: v.leader.age,
                  since: v.leader.since,
                  seat: v.leader.seat,
                  piety: v.leader.piety,
                })}
                {v.leader.status !== 'free' ? ` · ${t(`religion.status.${v.leader.status}`)}` : ''}
              </small>
              <p className={styles.note}>
                {v.leader.self
                  ? t('religion.leader.self')
                  : `${t(`religion.temper.${v.leader.temper}`)} ${
                      v.leader.wish ? t(`religion.wish.${v.leader.wish}`) : ''
                    }`}
                {v.leader.favours
                  ? ` ${t('religion.leader.favours', { who: v.leader.favours })}`
                  : ''}
              </p>
              {v.leader.elected && v.leader.odds.length > 1 && (
                <p className={styles.note}>
                  {t('religion.odds', {
                    list: v.leader.odds
                      .map((o) => `${o.who ?? t('religion.odds.neutral')} ${o.pct}%`)
                      .join(', '),
                  })}
                </p>
              )}
            </>
          ) : (
            <>
              <h4>{t('religion.noLeader')}</h4>
              <p className={styles.note}>
                {t('religion.noLeader.text', { institution: v.faith.institution })}
              </p>
            </>
          )}
        </section>

        <section className={styles.ambition} data-testid="faith-standing">
          <h4>
            {t('religion.standing', {
              with: v.leader && !v.leader.self ? v.leader.name : v.faith.institution,
            })}{' '}
            <span className={v.standing < 0 ? styles.bad : styles.good}>{signed(v.standing)}</span>
          </h4>
          <small>
            {t(`religion.band.${band}`)}
            {v.leader?.censures && v.censure === 0
              ? ` ${t('religion.censureRule', { warn: signed(v.needs.warn), interdict: signed(v.needs.interdict) })}`
              : ''}
          </small>
          {v.censure > 0 && (
            <p className={styles.alert} data-testid="faith-censure">
              {t(`religion.censure.${v.censure}`)}{' '}
              {t('religion.censure.way', { n: signed(v.needs.lift) })}
            </p>
          )}
          <table className={styles.breakdown}>
            <tbody>
              {v.yearly.map((p) => (
                <tr key={p.kind}>
                  <td>{t(`religion.part.${p.kind}`)}</td>
                  <td className={p.value < 0 ? styles.bad : undefined}>{signed(p.value)}</td>
                </tr>
              ))}
              <tr className={styles.total}>
                <td>{t('religion.yearly')}</td>
                <td>{signed(sum)}</td>
              </tr>
            </tbody>
          </table>
          {v.causes.length > 0 && (
            <p className={styles.note}>
              {t('religion.lately')}{' '}
              {v.causes
                .slice(0, 5)
                .map((c) => `${t(`religion.cause.${c.kind}`)} ${signed(c.amount)} (${c.year})`)
                .join(' · ')}
            </p>
          )}
          {(v.order.length > 0 || v.blessedUntil) && (
            <p className={styles.note}>
              {v.order
                .map((o) =>
                  t('religion.orderNow', { why: t(`religion.order.${o.kind}`), n: pct(o.value) }),
                )
                .join(' · ')}
              {v.blessedUntil ? ` ${t('religion.until', { year: v.blessedUntil })}` : ''}
            </p>
          )}
        </section>

        <section className={styles.ambition}>
          <h4>{t('religion.actions')}</h4>
          {v.journey && <p className={styles.note}>{t('religion.away', v.journey)}</p>}
          <ul className={styles.list}>
            {v.actions.map((o) => (
              <li key={o.action}>
                <span className={styles.grow}>
                  <b>{actionName(o.action)}</b> <small>{actionText(o.action)}</small>
                  {why(o) && <small className={styles.warn}> {why(o)}</small>}
                </span>
                {button(o, t('religion.doIt'))}
              </li>
            ))}
            {v.townActions.map((o) => {
              const to = picked[o.action] ?? o.towns[0]?.id ?? '';
              return (
                <li key={o.action}>
                  <span className={styles.grow}>
                    <b>{actionName(o.action)}</b> <small>{actionText(o.action)}</small>
                    {why(o) && <small className={styles.warn}> {why(o)}</small>}
                  </span>
                  <select
                    className={styles.townPick}
                    value={to}
                    aria-label={t('religion.inTown', { what: actionName(o.action) })}
                    onChange={(e) => setPicked((p) => ({ ...p, [o.action]: e.target.value }))}
                    data-testid={`faith-${o.action}-town`}
                  >
                    {o.towns.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.name} ({Math.round(x.share / 100)}%)
                      </option>
                    ))}
                  </select>
                  {button(o, t('religion.doIt'), to)}
                </li>
              );
            })}
            {v.enemies.map((o) => (
              <li key={o.target}>
                <span className={styles.grow}>
                  <b>{t('religion.do.mediate', { who: o.name })}</b>{' '}
                  <small>{t('religion.do.mediate.text')}</small>
                  {why(o) && <small className={styles.warn}> {why(o)}</small>}
                </span>
                {button(o, t('religion.doIt'), o.target ?? undefined, `mediate-${o.target}`)}
              </li>
            ))}
          </ul>
        </section>

        <RulingSections sections={v.rulings} onRuling={onRuling} />

        {v.figures.length > 0 && (
          <section className={styles.ambition} data-testid="faith-figures">
            <h4>{t('religion.figures')}</h4>
            <ul className={styles.list}>
              {v.figures.map((x) => (
                <li key={x.id}>
                  <span className={styles.grow}>
                    <b>{x.name}</b>{' '}
                    <small>
                      {t('religion.figure.facts', {
                        title: x.title,
                        place: x.place,
                        faith: x.faith,
                      })}
                      {x.effect.value > 0
                        ? ` · ${effectText(x.effect.kind, x.effect.value)}`
                        : x.effect.value < 0
                          ? ` · ${t('religion.figure.unrest', { n: pct(x.effect.value) })}`
                          : ''}
                      {x.stance !== 'new' ? ` · ${t(`religion.stance.${x.stance}`)}` : ''}
                    </small>
                  </span>
                  {x.answers
                    .filter((a) => a.reason !== 'already so')
                    .map((a) => (
                      <button
                        key={a.answer}
                        type="button"
                        className={styles.smallButton}
                        disabled={a.reason !== null}
                        onClick={() => onAction('figure', x.id, a.answer)}
                      >
                        {t(`faithCard.answer.${a.answer}`)}
                      </button>
                    ))}
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className={styles.ambition} data-testid="faith-sites">
          <h4>{t('religion.sites')}</h4>
          {mine.length > 0 && (
            <>
              <ul className={styles.list}>{mine.map(siteRow)}</ul>
              <div className={styles.taxRow}>
                <span>{t('religion.access')}</span>
                {v.access.options.map((a) => (
                  <button
                    key={a}
                    type="button"
                    className={a === v.access.now ? styles.chipOn : styles.chip}
                    aria-pressed={a === v.access.now}
                    onClick={() => a !== v.access.now && onAction('access', a)}
                    title={t(`religion.access.${a}.hint`)}
                    data-testid={`faith-access-${a}`}
                  >
                    {t(`religion.access.${a}`)}
                  </button>
                ))}
              </div>
              <p className={styles.note}>{t(`religion.access.${v.access.now}.hint`)}</p>
            </>
          )}
          {far.length > 0 && (
            <>
              <p className={styles.note}>{t('religion.sites.far')}</p>
              <ul className={styles.list}>{far.slice(0, 12).map(siteRow)}</ul>
            </>
          )}
          {v.sites.length === 0 && <p className={styles.note}>{t('religion.sites.none')}</p>}
          {blockedJourney && !v.journey && (
            <p className={styles.note}>
              {t('religion.do.journey.text')} {why(blockedJourney)}
            </p>
          )}
        </section>

        {v.orders.length > 0 && (
          <section className={styles.ambition} data-testid="faith-orders">
            <h4>
              {t('religion.orders', { n: v.orders.filter((o) => o.here).length, max: v.maxOrders })}
            </h4>
            <ul className={styles.list}>
              {v.orders.map((o) => (
                <li key={o.id}>
                  <span className={styles.grow}>
                    <b>{o.name}</b>{' '}
                    <small>
                      {o.here
                        ? t('religion.order.here')
                        : t('religion.order.asks', { asks: o.asks })}{' '}
                      · {o.effects.map((e) => effectText(e.kind, e.value)).join(' · ')}
                      {!o.here && why(o.option) ? ` · ${why(o.option)}` : ''}
                    </small>
                  </span>
                  {button(
                    o.option,
                    t(o.here ? 'religion.do.expelOrder' : 'religion.do.grantOrder'),
                    o.id,
                    `order-${o.id}`,
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        {v.others.length > 0 && (
          <section className={styles.ambition} data-testid="faith-others">
            <h4>{t('religion.others')}</h4>
            <ul className={styles.list}>
              {v.others.map((o) => (
                <li key={o.id}>
                  <span className={styles.grow}>
                    <b>
                      {o.title} {o.name}
                    </b>{' '}
                    <small>
                      {t('religion.other.facts', {
                        faith: o.faith,
                        office: o.office,
                        age: o.age,
                        seat: o.seat,
                      })}{' '}
                      · {t(`religion.temper.${o.temper}`)}
                      {o.status !== 'free' ? ` · ${t(`religion.status.${o.status}`)}` : ''}
                    </small>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
        <button type="button" className={styles.button} onClick={onClose}>
          {t('settlement.close')}
        </button>
      </div>
    </div>
  );
}

/** The key to the faith map: each faith's colour, with the number of towns that follow it. */
export function FaithLegend({
  rows,
  onClose,
}: {
  rows: { id: string; name: string; color: string; towns: number }[];
  onClose: () => void;
}) {
  return (
    <section
      className={styles.faithLegend}
      aria-label={t('religion.map')}
      data-testid="faith-legend"
    >
      <h3>{t('religion.map')}</h3>
      <div className={styles.legendGrid}>
        {rows.map((r) => (
          <div key={r.id} style={{ display: 'contents' }}>
            <span className={styles.legendSwatch} style={{ background: r.color }} />
            <span>
              {r.name} <small>({r.towns})</small>
            </span>
          </div>
        ))}
      </div>
      <button
        type="button"
        className={styles.smallButton}
        onClick={onClose}
        data-testid="faith-map-off"
      >
        {t('religion.map.off')}
      </button>
    </section>
  );
}
