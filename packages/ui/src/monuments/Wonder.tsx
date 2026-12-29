/**
 * Phase 19 (Wonders of the World): the wonder card in the town window, the Wonders window with all
 * 150, and the full-screen card when one is finished. Pictures are drawn when first seen.
 */
import { useEffect, useRef, useState } from 'react';
import { t } from '../i18n.ts';
import { effectText } from '../SettlementPanel.tsx';
import { hashString } from '../portraits/color.ts';
import ui from '../ui.module.css';
import css from './wonder.module.css';
import type { CardState, MonumentRank } from './card.ts';
import { loadMonumentArt } from './load.ts';
import { keptWonder, wonderPicture } from './pictures.ts';
import type { WonderEffectView, WonderState, WonderView } from './view.ts';

export type WonderAction = 'build' | 'repair' | 'undo';

/** The picture of a monument as it stands (without news: as it was meant to be). */
export function cardState(w: Pick<WonderView, 'stage' | 'damaged' | 'standing' | 'works'>) {
  const stage = w.stage ?? 3;
  const building = w.works?.kind === 'build';
  const s: CardState = {
    stage: (building ? Math.min(2, stage + 1) : stage) as CardState['stage'],
  };
  if (w.damaged) s.damaged = true;
  if (w.standing && stage < 3) s.old = true;
  if (w.works) s.busy = true;
  return s;
}

/** The painted picture, loaded and drawn only when it comes into view. */
export function WonderPicture({
  id,
  region,
  rank,
  state,
  label,
  now = false,
}: {
  id: string;
  region: string;
  rank: MonumentRank;
  state: CardState;
  label: string;
  /** Draw at once instead of waiting until it is scrolled into view. */
  now?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(now);
  const [src, setSrc] = useState<string | null>(() => (now ? keptWonder(id, rank, state) : null));
  const key = JSON.stringify(state);
  useEffect(() => {
    const el = box.current;
    if (near || !el) return;
    if (typeof IntersectionObserver === 'undefined') return setNear(true);
    const io = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && setNear(true), {
      rootMargin: '200px',
    });
    io.observe(el);
    return () => io.disconnect();
  }, [near]);
  useEffect(() => {
    if (!near) return;
    const drawn = JSON.parse(key) as CardState;
    const kept = keptWonder(id, rank, drawn);
    if (kept) return setSrc(kept);
    let live = true;
    void loadMonumentArt(id, region)
      .then((ok) => {
        if (live && ok) setSrc(wonderPicture(id, rank, drawn));
      })
      // Offline: the card keeps its words, and the picture comes the next time.
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [near, id, region, rank, key]);
  return (
    <div ref={box} className={css.picture} data-testid={`wonder-picture-${id}`}>
      {src ? (
        <img src={src} alt={label} />
      ) : (
        <div className={css.blank} style={{ opacity: 0.5 + (hashString(id) % 10) / 40 }} />
      )}
    </div>
  );
}

const yearText = (y: number) =>
  y < 0 ? t('wonder.bce', { year: -y }) : t('wonder.ce', { year: y });

/** "Built 1173–1372, by …" in plain words; "about" where the dates are uncertain. */
export function datesText(
  w: Pick<WonderView, 'begun' | 'finished' | 'approx' | 'builder'>,
): string {
  const about = w.approx ? 'About' : '';
  const when =
    w.begun !== null && w.finished !== null
      ? t(`wonder.dates.span${about}`, { from: yearText(w.begun), to: yearText(w.finished) })
      : w.finished !== null
        ? t(`wonder.dates.done${about}`, { year: yearText(w.finished) })
        : w.begun !== null
          ? t(`wonder.dates.begun${about}`, { year: yearText(w.begun) })
          : t('wonder.dates.unknown');
  return w.builder ? t('wonder.dates.by', { when, builder: w.builder }) : when;
}

/** One line on how the monument stands. */
export function stateText(w: WonderView): string {
  if (w.state === 'unknown') return t('wonder.state.unknown');
  if (w.works) {
    const what =
      w.works.kind === 'repair'
        ? t('wonder.stage.repair')
        : t(`wonder.stage.${Math.min(3, (w.stage ?? 0) + 1)}`);
    return t(w.works.halted ? 'wonder.state.halted' : 'wonder.state.working', {
      what,
      n: w.works.left,
    });
  }
  if (w.damaged) return t('wonder.state.damaged');
  if (w.stage === 3) return t('wonder.state.finished');
  if (w.standing) return t('wonder.state.old', { n: w.stage ?? 1 });
  return w.stage ? t('wonder.state.part', { n: w.stage }) : t('wonder.state.none');
}

function Effects({ list, rank }: { list: readonly WonderEffectView[]; rank: MonumentRank }) {
  return (
    <ul className={css.effects}>
      {list.map((e) => (
        <li key={e.kind} className={e.rests ? css.rests : undefined}>
          {effectText(e.kind, e.home)}
          {e.far > 0 && (
            <small> {t(`wonder.reach.${rank}`, { what: effectText(e.kind, e.far) })}</small>
          )}
          {e.rests && <small> {t('wonder.rests')}</small>}
        </li>
      ))}
    </ul>
  );
}

function Progress({ w }: { w: WonderView }) {
  if (w.stage === null) return null;
  const share = w.works ? (w.works.total - w.works.left) / w.works.total : 0;
  const at = w.works?.kind === 'build' ? w.stage : -1;
  return (
    <div className={css.stages} role="img" aria-label={stateText(w)}>
      {[0, 1, 2].map((i) => (
        <span key={i} title={t(`wonder.stage.${i + 1}`)}>
          <i style={{ width: `${i < w.stage! ? 100 : i === at ? Math.round(share * 100) : 0}%` }} />
        </span>
      ))}
    </div>
  );
}

/** Everything about one monument, with the holder's next step. */
export function WonderCard({
  w,
  onAction,
  onShow,
  now = true,
  brief = false,
}: {
  w: WonderView;
  onAction?: ((action: WonderAction) => void) | undefined;
  onShow?: (() => void) | undefined;
  now?: boolean;
  /** In the town window: the effects and the history fold away under one line. */
  brief?: boolean;
}) {
  const n = w.next;
  const brings = (
    <>
      {w.now.length > 0 && w.stage !== 3 && (
        <>
          <h5>{t('wonder.effectsNow')}</h5>
          <Effects list={w.now} rank={w.rank} />
        </>
      )}
      <h5>{t(w.stage === 3 && !w.damaged ? 'wonder.effectsNow' : 'wonder.effectsDone')}</h5>
      <Effects list={w.effects} rank={w.rank} />
    </>
  );
  return (
    <section className={`${css.card} ${css[w.rank]}`} data-testid={`wonder-${w.id}`}>
      <WonderPicture
        id={w.id}
        region={w.region}
        rank={w.rank}
        state={cardState(w)}
        label={`${w.name}. ${stateText(w)}`}
        now={now}
      />
      <h4 className={css.name}>{w.name}</h4>
      {w.localName && (
        <p className={css.local} lang={w.lang ?? undefined}>
          {w.localName}
        </p>
      )}
      <p className={css.rank}>
        {t(`wonder.rank.${w.rank}`)} · {w.townName}
        {w.holder && !w.mine && ` · ${t('wonder.heldBy', { realm: w.holder.name })}`}
      </p>
      <Progress w={w} />
      <p className={css.state} data-testid="wonder-state">
        {stateText(w)}
      </p>
      {w.mine && w.works?.undo && onAction && (
        <button
          type="button"
          className={ui.smallButton}
          onClick={() => onAction('undo')}
          data-testid="wonder-undo"
        >
          {t('wonder.undo')}
        </button>
      )}
      {n && (
        <>
          {onAction && (
            <button
              type="button"
              className={ui.primary}
              disabled={!n.ok}
              onClick={() => onAction(n.action)}
              data-testid="wonder-build"
            >
              {t(
                n.action === 'repair'
                  ? 'wonder.do.repair'
                  : `wonder.do.${w.standing ? 'old' : 'new'}.${n.stage}`,
              )}
            </button>
          )}
          <p className={css.price}>
            {t(n.turns ? 'wonder.price' : 'wonder.priceOnly', {
              cost: n.cost.toLocaleString('en'),
              turns: n.turns,
            })}
            {n.credit > 0 && ` ${t('wonder.credit', { n: n.credit.toLocaleString('en') })}`}
          </p>
          {n.why && (
            <p className={css.whyNot} data-testid="wonder-why">
              {t(n.why.key, n.why.params)}
            </p>
          )}
        </>
      )}
      {!brief && brings}
      <details className={css.more}>
        <summary>{t(brief ? 'wonder.moreAll' : 'wonder.more')}</summary>
        {brief && brings}
        <p>{datesText(w)}</p>
        <p>{w.history}</p>
        <p>{w.why}</p>
        <p>
          {t('wonder.money', {
            cost: w.cost.toLocaleString('en'),
            upkeep: w.upkeep.toLocaleString('en'),
          })}
        </p>
      </details>
      {onShow && (
        <button type="button" className={ui.smallButton} onClick={onShow} data-testid="wonder-show">
          {t('wonder.show')}
        </button>
      )}
    </section>
  );
}

const STATES: readonly WonderState[] = [
  'ready',
  'working',
  'finished',
  'damaged',
  'waiting',
  'other',
  'unknown',
];
const RANKS: readonly MonumentRank[] = ['realm', 'regional', 'local'];

/** The Wonders window: every monument the player knows of, with filters and "show on map". */
export function WondersWindow({
  rows,
  hidden,
  onShow,
  onClose,
}: {
  rows: readonly WonderView[];
  hidden: Readonly<Record<string, number>>;
  onShow: (town: string) => void;
  onClose: () => void;
}) {
  const [region, setRegion] = useState('all');
  const [rank, setRank] = useState('all');
  const [state, setState] = useState('all');
  const [open, setOpen] = useState<string | null>(null);
  const regions = [...new Set([...rows.map((r) => r.region), ...Object.keys(hidden)])].sort();
  const order = (w: WonderView) => (w.mine ? 0 : 1);
  const shown = rows
    .filter(
      (w) =>
        (region === 'all' || w.region === region) &&
        (rank === 'all' || w.rank === rank) &&
        (state === 'all' || (state === 'mine' ? w.mine : w.state === state)),
    )
    .sort(
      (a, b) =>
        order(a) - order(b) ||
        RANKS.indexOf(a.rank) - RANKS.indexOf(b.rank) ||
        (a.name < b.name ? -1 : 1),
    );
  const unseen = Object.keys(hidden)
    .filter((r) => region === 'all' || r === region)
    .reduce((n, r) => n + hidden[r]!, 0);
  const pick = (
    label: string,
    value: string,
    set: (v: string) => void,
    options: readonly [string, string][],
    id: string,
  ) => (
    <label>
      {label}{' '}
      <select value={value} onChange={(e) => set(e.target.value)} data-testid={id}>
        {options.map(([v, text]) => (
          <option key={v} value={v}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
  const chosen = rows.find((w) => w.id === open);
  return (
    <div className={ui.backdrop} role="dialog" aria-modal="true" aria-label={t('wonder.title')}>
      <div className={ui.dialogTree} data-testid="wonders">
        <button
          type="button"
          className={ui.close}
          onClick={onClose}
          aria-label={t('wonder.close')}
          data-testid="wonders-close"
        >
          ×
        </button>
        <h2>{t('wonder.title')}</h2>
        <p className={ui.note}>
          {t('wonder.summary', {
            mine: rows.filter((w) => w.mine).length,
            done: rows.filter((w) => w.mine && w.stage === 3).length,
            total: rows.length + Object.values(hidden).reduce((a, b) => a + b, 0),
          })}
        </p>
        <div className={css.filters}>
          {pick(
            t('wonder.filter.region'),
            region,
            setRegion,
            [
              ['all', t('wonder.all')],
              ...regions.map((r) => [r, t(`wonder.region.${r}`)] as [string, string]),
            ],
            'wonders-region',
          )}
          {pick(
            t('wonder.filter.rank'),
            rank,
            setRank,
            [
              ['all', t('wonder.all')],
              ...RANKS.map((r) => [r, t(`wonder.rank.${r}`)] as [string, string]),
            ],
            'wonders-rank',
          )}
          {pick(
            t('wonder.filter.state'),
            state,
            setState,
            [
              ['all', t('wonder.all')],
              ['mine', t('wonder.filter.mine')],
              ...STATES.map((s) => [s, t(`wonder.filter.${s}`)] as [string, string]),
            ],
            'wonders-state',
          )}
          <span className={ui.note} data-testid="wonders-count">
            {t('wonder.count', { n: shown.length })}
          </span>
        </div>
        {chosen && (
          <div className={css.open} data-testid="wonder-open">
            <WonderCard w={chosen} onShow={() => onShow(chosen.town)} />
            <button type="button" className={ui.button} onClick={() => setOpen(null)}>
              {t('wonder.back')}
            </button>
          </div>
        )}
        <div className={css.grid} hidden={!!chosen} data-testid="wonders-grid">
          {shown.map((w) => (
            <button
              key={w.id}
              type="button"
              className={`${css.tile} ${css[w.rank]}`}
              onClick={() => setOpen(w.id)}
              data-testid={`wonder-tile-${w.id}`}
            >
              <WonderPicture
                id={w.id}
                region={w.region}
                rank={w.rank}
                state={cardState(w)}
                label=""
              />
              <b>{w.name}</b>
              <small>
                {w.townName}
                {w.holder && ` · ${w.holder.name}`}
              </small>
              <small className={css.state}>{stateText(w)}</small>
            </button>
          ))}
        </div>
        {!chosen && unseen > 0 && (
          <p className={ui.note} data-testid="wonders-hidden">
            {t('wonder.hidden', { n: unseen })}
          </p>
        )}
      </div>
    </div>
  );
}

/** A wonder of the player's has been finished: the whole screen is its own, until it is closed. */
export function WonderMoment({
  w,
  onClose,
}: {
  w: Pick<
    WonderView,
    'id' | 'name' | 'localName' | 'lang' | 'region' | 'rank' | 'townName' | 'history'
  >;
  onClose: () => void;
}) {
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    button.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      onClose();
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, [onClose]);
  return (
    <div
      className={css.moment}
      role="dialog"
      aria-modal="true"
      aria-label={w.name}
      data-testid="wonder-moment"
      onClick={onClose}
    >
      <div className={css.momentBox} onClick={(e) => e.stopPropagation()}>
        <p className={css.rank}>{t(`wonder.moment.${w.rank}`)}</p>
        <WonderPicture
          id={w.id}
          region={w.region}
          rank={w.rank}
          state={{ stage: 3 }}
          label={w.name}
          now
        />
        <h2>{w.name}</h2>
        {w.localName && (
          <p className={css.local} lang={w.lang ?? undefined}>
            {w.localName}
          </p>
        )}
        <p>{t('wonder.moment.text', { name: w.name, town: w.townName })}</p>
        <p className={ui.note}>{w.history}</p>
        <button
          ref={button}
          type="button"
          className={ui.primary}
          onClick={onClose}
          data-testid="wonder-moment-close"
        >
          {t('wonder.moment.close')}
        </button>
      </div>
    </div>
  );
}
