import { useEffect, useState } from 'react';
import { t } from './i18n.ts';
import { RealmMark } from './emblems/RealmMark.tsx';
import { RulerPortrait, rulerName } from './portraits/PortraitOf.tsx';
import styles from './ui.module.css';

// ---- View types (the worker's shapes) ----

export interface RelationRowView {
  id: string;
  name: string;
  color: string;
  religion: string;
  stance: 'war' | 'neutral' | 'ceasefire' | 'peace' | 'alliance' | 'overlordship';
  overlord: string | null;
  attitude: number;
  attitudeParts: { key: string; value: number }[];
  /** Phase 15a: how their ruler holds grudges and remembers kindness. */
  temperament: {
    grudges: 'forgiving' | 'steady' | 'vengeful';
    gratitude: 'loyal' | 'steady' | 'fickle';
  };
  /** What they remember about you, most recent first (value: attitude points now). */
  memories: { kind: string; value: number; year: number; place: string | null }[];
  /** Phase 15a: places their ambitions ask them to take. */
  wants: string[];
  reputation: number;
  reputationLabel: string;
  tradeRights: boolean;
  theyGrantAccess: boolean;
  weGrantAccess: boolean;
  mapInfo: boolean;
  marriages: number;
  payments: { from: string; to: string; amount: number; untilYear: number | null }[];
  yearsAtWar: number;
  ceasefireUntilYear: number | null;
  settlements: number;
  allies: string[];
}

export interface RelationsView {
  me: string;
  reputation: number;
  reputationLabel: string;
  authority: { name: string; standing: number } | null;
  overlord: string | null;
  rows: RelationRowView[];
}

export interface DealOptionsView {
  target: string;
  targetName: string;
  myTreasury: number;
  mySingles: { id: string; name: string; female: boolean; age: number }[];
  theirSingles: { id: string; name: string; female: boolean; age: number }[];
  myTowns: { id: string; name: string }[];
  theirTowns: { id: string; name: string }[];
  thirdParties: { id: string; name: string; atWarWithMe: boolean; atWarWithThem: boolean }[];
  theirAllies: { id: string; name: string }[];
  myAllies: { id: string; name: string }[];
}

const sgn = (n: number) => (n > 0 ? `+${n}` : `${n}`);

export interface DealPreviewView {
  problems: (string | null)[];
  likelihood: 'unlikely' | 'possible' | 'likely' | null;
  attitude: number;
  reason: string | null;
  /** Review 3b: what the deal is worth to them, item by item, with attitude and fear (computer realms). */
  worth?: { items: number[]; attitude: number; fear: number; total: number } | null;
  /** Review 3b: coin added to the offer that would turn a refusal into a yes, if any. */
  tipCoin?: number | null;
}

export interface OfferView {
  id: string;
  from: string;
  fromName: string;
  color: string;
  items: { key: string; params: Record<string, string | number> }[];
  expiresYear: number;
}

export interface SanctionedWarView {
  id: string;
  byName: string;
  callTerm: string | null;
  religion: string;
  target: string;
  targetOwner: string;
  endsYear: number;
  joiners: string[];
  canJoin: boolean;
  canLeave: boolean;
  isTarget: boolean;
}

export interface SanctionedView {
  wars: SanctionedWarView[];
  declare: { targets: { id: string; name: string }[] } | null;
  myFaith: string | null;
}

/** A deal item as the simulation expects it. */
export type DealItemInput =
  | { kind: 'peace' }
  | { kind: 'ceasefire' }
  | { kind: 'alliance' }
  | { kind: 'tradeRights' }
  | { kind: 'access'; grantor: string }
  | { kind: 'mapInfo' }
  | { kind: 'payment'; from: string; amount: number; years: number }
  | { kind: 'overlordship'; overlord: string }
  | { kind: 'marriage'; a: string; b: string }
  | { kind: 'settlement'; from: string; settlementId: string }
  | { kind: 'joinWar'; who: string; against: string }
  | { kind: 'breakAlliance'; who: string; with: string };

export interface DiplomacyActions {
  onSelect: (id: string) => void;
  onPreview: (target: string, items: DealItemInput[]) => void;
  onPropose: (target: string, items: DealItemInput[]) => void;
  onDeclareWar: (id: string) => void;
  onAnswer: (offerId: string, accept: boolean) => void;
  onJoin: (warId: string) => void;
  onLeave: (warId: string) => void;
  onDeclareSanctioned: (settlementId: string) => void;
  onClose: () => void;
}

function Swatch({ color, id }: { color: string; id?: string }) {
  return <RealmMark id={id} color={color} size={20} />;
}

function attitudeClass(a: number) {
  return a >= 30 ? styles.good : a <= -30 ? styles.bad : '';
}

/** The diplomacy window: realms, relations, the deal builder, offers and Sanctioned Wars. */
export function DiplomacyWindow({
  view,
  selected,
  options,
  preview,
  offers,
  sanctioned,
  actions,
}: {
  view: RelationsView;
  selected: string | null;
  options: DealOptionsView | null;
  preview: DealPreviewView | null;
  offers: OfferView[];
  sanctioned: SanctionedView | null;
  actions: DiplomacyActions;
}) {
  const row = view.rows.find((r) => r.id === selected) ?? null;
  return (
    <div
      className={styles.backdrop}
      role="dialog"
      aria-modal="true"
      aria-label={t('diplomacy.title')}
    >
      <div className={styles.dialogTree} data-testid="diplomacy">
        <h2>{t('diplomacy.title')}</h2>
        <p className={styles.note}>
          {t('diplomacy.myReputation', {
            label: t(`reputation.${view.reputationLabel}`),
            n: view.reputation,
          })}
          {view.authority &&
            ` · ${t('diplomacy.standing', { name: view.authority.name, n: view.authority.standing })}`}
          {view.overlord && ` · ${t('diplomacy.myOverlord', { name: view.overlord })}`}
        </p>
        <p className={styles.note} data-testid="reach-note">
          {t('diplomacy.reach')}
        </p>
        {offers.length > 0 && (
          <section className={styles.offerBox} data-testid="offers">
            <h3 className={styles.sectionTitle}>{t('diplomacy.offers')}</h3>
            {offers.map((o) => (
              <div key={o.id} className={styles.offer}>
                <Swatch color={o.color} id={o.from} />
                <b>{o.fromName}</b> {t('diplomacy.offers.proposes')}{' '}
                {o.items.map((i) => t(i.key, i.params)).join('; ')}
                <span className={styles.grow} />
                <button
                  type="button"
                  className={styles.smallButton}
                  onClick={() => actions.onAnswer(o.id, true)}
                  data-testid={`accept-${o.id}`}
                >
                  {t('diplomacy.accept')}
                </button>{' '}
                <button
                  type="button"
                  className={styles.smallButton}
                  onClick={() => actions.onAnswer(o.id, false)}
                >
                  {t('diplomacy.decline')}
                </button>
              </div>
            ))}
          </section>
        )}
        <div className={styles.diploLayout}>
          <ul className={styles.realmList}>
            {view.rows.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  className={r.id === selected ? styles.realmOn : styles.realm}
                  onClick={() => actions.onSelect(r.id)}
                  data-testid={`realm-${r.id}`}
                >
                  <Swatch color={r.color} id={r.id} />
                  <RulerPortrait faction={r.id} size={26} />
                  <span className={styles.grow}>{r.name}</span>
                  <small className={r.stance === 'war' ? styles.bad : ''}>
                    {t(`stance.${r.stance}`)}
                  </small>
                  <small className={attitudeClass(r.attitude)}>
                    {' '}
                    {r.attitude > 0 ? '+' : ''}
                    {r.attitude}
                  </small>
                </button>
              </li>
            ))}
          </ul>
          <div>
            {row ? (
              <RealmPanel row={row} options={options} preview={preview} actions={actions} />
            ) : (
              <p className={styles.note}>{t('diplomacy.pick')}</p>
            )}
          </div>
        </div>
        {sanctioned && (sanctioned.wars.length > 0 || sanctioned.declare) && (
          <section data-testid="sanctioned">
            <h3 className={styles.sectionTitle}>{t('sanctioned.title')}</h3>
            {sanctioned.wars.map((w) => (
              <div key={w.id} className={styles.offer}>
                <span className={styles.grow}>
                  <b>
                    {t('sanctioned.line', {
                      target: w.target,
                      owner: w.targetOwner,
                      by: w.byName,
                      year: w.endsYear,
                    })}
                  </b>
                  <br />
                  <small>
                    {w.callTerm ? t('sanctioned.term', { term: w.callTerm }) : ''}
                    {w.joiners.length
                      ? ` ${t('sanctioned.joiners', { list: w.joiners.join(', ') })}`
                      : ''}
                    {w.isTarget ? ` ${t('sanctioned.youAreTarget')}` : ''}
                  </small>
                </span>
                {w.canJoin && (
                  <button
                    type="button"
                    className={styles.smallButton}
                    onClick={() => actions.onJoin(w.id)}
                  >
                    {t('sanctioned.join')}
                  </button>
                )}
                {w.canLeave && (
                  <button
                    type="button"
                    className={styles.smallButton}
                    onClick={() => actions.onLeave(w.id)}
                    title={t('sanctioned.leaveHint')}
                  >
                    {t('sanctioned.leave')}
                  </button>
                )}
              </div>
            ))}
            {sanctioned.declare && (
              <DeclareSanctioned
                targets={sanctioned.declare.targets}
                onDeclare={actions.onDeclareSanctioned}
              />
            )}
          </section>
        )}
        <p className={styles.note}>{t('diplomacy.help')}</p>
        <div className={styles.dialogButtons}>
          <button type="button" className={styles.button} onClick={actions.onClose}>
            {t('dialog.close')}
          </button>
        </div>
      </div>
    </div>
  );
}

function DeclareSanctioned({
  targets,
  onDeclare,
}: {
  targets: { id: string; name: string }[];
  onDeclare: (id: string) => void;
}) {
  const [pick, setPick] = useState(targets[0]?.id ?? '');
  if (!targets.length) return null;
  return (
    <p className={styles.postRow}>
      {t('sanctioned.declare')}:
      <select value={pick} onChange={(e) => setPick(e.target.value)}>
        {targets.map((x) => (
          <option key={x.id} value={x.id}>
            {x.name}
          </option>
        ))}
      </select>
      <button type="button" className={styles.smallButton} onClick={() => onDeclare(pick)}>
        {t('sanctioned.declareGo')}
      </button>
    </p>
  );
}

function RealmPanel({
  row,
  options,
  preview,
  actions,
}: {
  row: RelationRowView;
  options: DealOptionsView | null;
  preview: DealPreviewView | null;
  actions: DiplomacyActions;
}) {
  const [confirmWar, setConfirmWar] = useState(false);
  return (
    <div data-testid="realm-panel">
      <div className={styles.rulerPortrait}>
        <RulerPortrait
          faction={row.id}
          size={72}
          crop="bust"
          title={rulerName(row.id) ?? undefined}
        />
        {rulerName(row.id) && <small>{rulerName(row.id)}</small>}
      </div>
      <h3>
        <Swatch color={row.color} id={row.id} />
        {row.name}
      </h3>
      <p className={styles.note}>
        {row.religion} · {t('diplomacy.settlements', { n: row.settlements })} ·{' '}
        {t('diplomacy.theirReputation', { label: t(`reputation.${row.reputationLabel}`) })}
      </p>
      <p>
        <b>{t(`stance.${row.stance}`)}</b>
        {row.stance === 'war' && ` · ${t('diplomacy.warYears', { n: row.yearsAtWar })}`}
        {row.ceasefireUntilYear !== null &&
          ` · ${t('diplomacy.until', { year: row.ceasefireUntilYear })}`}
        {row.overlord &&
          ` · ${t('diplomacy.overlordIs', { name: row.overlord === row.id ? row.name : t('diplomacy.you') })}`}
      </p>
      <ul className={styles.treaties}>
        {row.tradeRights && <li>{t('treaty.trade')}</li>}
        {row.theyGrantAccess && <li>{t('treaty.theyGrantAccess')}</li>}
        {row.weGrantAccess && <li>{t('treaty.weGrantAccess')}</li>}
        {row.mapInfo && <li>{t('treaty.mapInfo')}</li>}
        {row.marriages > 0 && <li>{t('treaty.marriages', { n: row.marriages })}</li>}
        {row.payments.map((p, i) => (
          <li key={i}>
            {t('treaty.payment', {
              from: p.from,
              to: p.to,
              amount: p.amount,
              year: p.untilYear ?? '—',
            })}
          </li>
        ))}
        {row.allies.length > 0 && <li>{t('treaty.allies', { list: row.allies.join(', ') })}</li>}
      </ul>
      <div className={styles.memories} data-testid={`memories-${row.id}`}>
        {row.wants.length > 0 && (
          <p className={styles.note} data-testid={`wants-${row.id}`}>
            {t('diplomacy.wants', { list: row.wants.join(', ') })}
          </p>
        )}
        <p className={styles.note}>
          {t(`temperament.grudges.${row.temperament.grudges}`)}{' '}
          {t(`temperament.gratitude.${row.temperament.gratitude}`)}
        </p>
        {row.memories.length > 0 && (
          <ul className={styles.list}>
            {row.memories.map((m, i) => (
              <li key={i}>
                <span className={styles.grow}>
                  {t(`memory.line.${m.kind}`, { place: m.place ?? '', year: m.year })}
                </span>
                <span className={m.value < 0 ? styles.bad : styles.good}>
                  {m.value > 0 ? '+' : ''}
                  {m.value}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <details>
        <summary>
          {t('diplomacy.attitude')}:{' '}
          <b className={attitudeClass(row.attitude)}>
            {row.attitude > 0 ? '+' : ''}
            {row.attitude}
          </b>
        </summary>
        <ul className={styles.list}>
          {row.attitudeParts.map((p) => (
            <li key={p.key}>
              <span className={styles.grow}>{t(`attitude.${p.key}`)}</span>
              <span className={p.value < 0 ? styles.bad : styles.good}>
                {p.value > 0 ? '+' : ''}
                {p.value}
              </span>
            </li>
          ))}
        </ul>
      </details>
      {row.stance !== 'war' &&
        (confirmWar ? (
          <p>
            <button
              type="button"
              className={styles.danger}
              onClick={() => actions.onDeclareWar(row.id)}
              data-testid={`declare-confirm-${row.id}`}
            >
              {t('diplomacy.confirmWar')}
            </button>{' '}
            <small className={styles.bad}>
              {row.stance !== 'neutral' ? t('diplomacy.breaksTreaty') : ''}
            </small>{' '}
            {/* Review Q15: say what a declaration can bring. */}
            <small>{t('diplomacy.warWarning')}</small>
          </p>
        ) : (
          <p>
            <button
              type="button"
              className={styles.smallButton}
              onClick={() => setConfirmWar(true)}
              data-testid={`declare-${row.id}`}
            >
              {t('diplomacy.declareWar')}
            </button>
          </p>
        ))}
      {options && (
        <DealBuilder key={row.id} row={row} options={options} preview={preview} actions={actions} />
      )}
    </div>
  );
}

/** Builds a deal item by item and shows the other side's likely answer as you go. */
function DealBuilder({
  row,
  options,
  preview,
  actions,
}: {
  row: RelationRowView;
  options: DealOptionsView;
  preview: DealPreviewView | null;
  actions: DiplomacyActions;
}) {
  const [items, setItems] = useState<DealItemInput[]>([]);
  // Review 8c: the most items the offer has held since it was last sent (rows kept open).
  const [rows, setRows] = useState(0);
  useEffect(() => setRows((r) => Math.max(r, items.length)), [items.length]);
  const [payFrom, setPayFrom] = useState<'me' | 'them'>('me');
  // Owner request (23 December 2026): the field may be empty while typing a new amount.
  const [amountText, setAmountText] = useState('500');
  const amount = Math.max(1, Math.trunc(Number(amountText) || 0));
  const [years, setYears] = useState(0);
  // Review B7: a marriage pairs one man and one woman, so only matching partners are offered.
  const partnersFor = (a: string) => {
    const me = options.mySingles.find((c) => c.id === a);
    return me ? options.theirSingles.filter((c) => c.female !== me.female) : [];
  };
  const firstMine =
    options.mySingles.find((c) => partnersFor(c.id).length > 0) ?? options.mySingles[0];
  const [marry, setMarry] = useState({
    a: firstMine?.id ?? '',
    b: partnersFor(firstMine?.id ?? '')[0]?.id ?? '',
  });
  const partners = partnersFor(marry.a);
  const sexMark = (female: boolean) => (female ? '♀' : '♂');
  const [town, setTown] = useState({
    give: options.myTowns[0]?.id ?? '',
    ask: options.theirTowns[0]?.id ?? '',
  });
  const [third, setThird] = useState(options.thirdParties[0]?.id ?? '');
  const atWar = row.stance === 'war';
  const has = (kind: string) => items.some((i) => i.kind === kind);
  const toggle = (item: DealItemInput) =>
    setItems((list) =>
      list.some((i) => same(i, item)) ? list.filter((i) => !same(i, item)) : [...list, item],
    );

  useEffect(() => {
    if (items.length) actions.onPreview(row.id, items);
  }, [items, row.id, actions]);

  return (
    <section className={styles.dealBox} data-testid="deal-builder">
      <h3 className={styles.sectionTitle}>{t('deal.title')}</h3>
      <div className={styles.dealGrid}>
        {atWar ? (
          <>
            <Check
              label={t('deal.item.peace')}
              on={has('peace')}
              onChange={() => toggle({ kind: 'peace' })}
              id="peace"
            />
            <Check
              label={t('deal.item.ceasefire')}
              on={has('ceasefire')}
              onChange={() => toggle({ kind: 'ceasefire' })}
              id="ceasefire"
            />
          </>
        ) : (
          <>
            <Check
              label={t('deal.item.alliance')}
              on={has('alliance')}
              onChange={() => toggle({ kind: 'alliance' })}
              id="alliance"
            />
            {!row.tradeRights && (
              <Check
                label={t('deal.item.tradeRights')}
                on={has('tradeRights')}
                onChange={() => toggle({ kind: 'tradeRights' })}
                id="tradeRights"
              />
            )}
            {!row.theyGrantAccess && (
              <Check
                label={t('deal.askAccess')}
                on={items.some((i) => i.kind === 'access' && i.grantor === row.id)}
                onChange={() => toggle({ kind: 'access', grantor: row.id })}
                id="askAccess"
              />
            )}
            {!row.weGrantAccess && (
              <Check
                label={t('deal.giveAccess')}
                on={items.some((i) => i.kind === 'access' && i.grantor !== row.id)}
                onChange={() => toggle({ kind: 'access', grantor: ME })}
                id="giveAccess"
              />
            )}
            {!row.mapInfo && (
              <Check
                label={t('deal.item.mapInfo')}
                on={has('mapInfo')}
                onChange={() => toggle({ kind: 'mapInfo' })}
                id="mapInfo"
              />
            )}
          </>
        )}
        <Check
          label={t('deal.askVassal')}
          on={items.some((i) => i.kind === 'overlordship' && i.overlord !== row.id)}
          onChange={() => toggle({ kind: 'overlordship', overlord: ME })}
          id="askVassal"
        />
        <Check
          label={t('deal.offerVassal')}
          on={items.some((i) => i.kind === 'overlordship' && i.overlord === row.id)}
          onChange={() => toggle({ kind: 'overlordship', overlord: row.id })}
          id="offerVassal"
        />
      </div>
      <div className={styles.postRow}>
        <span>{t('deal.payment')}:</span>
        <select value={payFrom} onChange={(e) => setPayFrom(e.target.value as 'me' | 'them')}>
          <option value="me">{t('deal.weGive')}</option>
          <option value="them">{t('deal.theyGive')}</option>
        </select>
        <input
          type="number"
          min={1}
          step={100}
          value={amountText}
          onChange={(e) => setAmountText(e.target.value)}
          className={styles.numberInput}
          aria-label={t('deal.amount')}
        />
        <select
          value={years}
          onChange={(e) => setYears(Number(e.target.value))}
          aria-label={t('deal.years')}
        >
          <option value={0}>{t('deal.once')}</option>
          {[2, 5, 10].map((y) => (
            <option key={y} value={y}>
              {t('deal.everyYear', { n: y })}
            </option>
          ))}
        </select>
        <button
          type="button"
          className={styles.smallButton}
          onClick={() =>
            toggle({ kind: 'payment', from: payFrom === 'me' ? ME : row.id, amount, years })
          }
        >
          {t('deal.add')}
        </button>
      </div>
      {firstMine && partnersFor(firstMine.id).length > 0 && (
        <div className={styles.postRow}>
          <span>{t('deal.marriage')}:</span>
          <select
            value={marry.a}
            onChange={(e) =>
              setMarry({ a: e.target.value, b: partnersFor(e.target.value)[0]?.id ?? '' })
            }
          >
            {options.mySingles.map((c) => (
              <option key={c.id} value={c.id}>
                {sexMark(c.female)} {c.name} ({c.age})
              </option>
            ))}
          </select>
          <span>×</span>
          <select value={marry.b} onChange={(e) => setMarry({ ...marry, b: e.target.value })}>
            {partners.map((c) => (
              <option key={c.id} value={c.id}>
                {sexMark(c.female)} {c.name} ({c.age})
              </option>
            ))}
          </select>
          <button
            type="button"
            className={styles.smallButton}
            disabled={!marry.b}
            onClick={() => toggle({ kind: 'marriage', a: marry.a, b: marry.b })}
          >
            {t('deal.add')}
          </button>
        </div>
      )}
      <div className={styles.postRow}>
        <span>{t('deal.settlement')}:</span>
        {options.myTowns.length > 0 && (
          <>
            <select
              value={town.give}
              onChange={(e) => setTown({ ...town, give: e.target.value })}
              aria-label={t('deal.give')}
            >
              {options.myTowns.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              className={styles.smallButton}
              onClick={() => toggle({ kind: 'settlement', from: ME, settlementId: town.give })}
            >
              {t('deal.give')}
            </button>
          </>
        )}
        {options.theirTowns.length > 0 && (
          <>
            <select
              value={town.ask}
              onChange={(e) => setTown({ ...town, ask: e.target.value })}
              aria-label={t('deal.ask')}
            >
              {options.theirTowns.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              className={styles.smallButton}
              onClick={() => toggle({ kind: 'settlement', from: row.id, settlementId: town.ask })}
            >
              {t('deal.ask')}
            </button>
          </>
        )}
      </div>
      {options.thirdParties.length > 0 && (
        <div className={styles.postRow}>
          <span>{t('deal.war')}:</span>
          <select value={third} onChange={(e) => setThird(e.target.value)}>
            {options.thirdParties.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            className={styles.smallButton}
            onClick={() => toggle({ kind: 'joinWar', who: row.id, against: third })}
          >
            {t('deal.askJoin')}
          </button>
        </div>
      )}
      {options.theirAllies.length > 0 && (
        <div className={styles.postRow}>
          <span>{t('deal.breakAlliance')}:</span>
          {options.theirAllies.map((x) => (
            <button
              key={x.id}
              type="button"
              className={styles.smallButton}
              onClick={() => toggle({ kind: 'breakAlliance', who: row.id, with: x.id })}
            >
              {x.name}
            </button>
          ))}
        </div>
      )}
      {(items.length > 0 || rows > 0) && (
        <>
          <h4>{t('deal.yourOffer')}</h4>
          <ul className={styles.list} data-testid="deal-items">
            {items.map((i, k) => (
              <li key={k} className={preview?.problems[k] ? styles.dim : ''}>
                <span className={styles.grow}>
                  {itemText(i, row)}
                  {preview?.problems[k] && (
                    <small className={styles.bad}> · {preview.problems[k]}</small>
                  )}
                </span>
                <button
                  type="button"
                  className={styles.smallButton}
                  onClick={() => setItems(items.filter((_, j) => j !== k))}
                >
                  ×
                </button>
              </li>
            ))}
            {/* Review 8c (14 December 2026): removing an item keeps the list's height, so the
                controls above do not slide under the pointer in a scrolled window. */}
            {Array.from({ length: Math.max(0, rows - items.length) }, (_, k) => (
              <li key={`gap${k}`} aria-hidden="true" className={styles.gapRow}>
                &nbsp;
              </li>
            ))}
          </ul>
          <p className={styles.odds} data-testid="deal-likelihood">
            {preview?.likelihood
              ? t(`deal.likelihood.${preview.likelihood}`)
              : t('deal.humanDecides')}
          </p>
          {preview?.worth && (
            <p className={styles.odds} data-testid="deal-worth">
              <small>
                {t('deal.worth', { total: sgn(preview.worth.total) })}{' '}
                {[
                  ...items.map(
                    (i, k) => `${itemText(i, row)} ${sgn(preview.worth!.items[k] ?? 0)}`,
                  ),
                  `${t('deal.worthAttitude')} ${sgn(preview.worth.attitude)}`,
                  ...(preview.worth.fear
                    ? [`${t('deal.worthFear')} ${sgn(preview.worth.fear)}`]
                    : []),
                ].join(' · ')}
                {preview.tipCoin
                  ? ` ${t('deal.tip', { coin: preview.tipCoin.toLocaleString('en') })}`
                  : ''}
              </small>
            </p>
          )}
          {/* Owner request (23 December 2026): say why an offer can't be sent. */}
          {preview?.reason && items.length > 0 && (
            <p className={styles.bad} data-testid="deal-blocked">
              {t('deal.blocked', { reason: preview.reason })}
            </p>
          )}
          <button
            type="button"
            className={styles.primary}
            disabled={!!preview?.reason || items.length === 0}
            onClick={() => {
              actions.onPropose(row.id, items);
              setItems([]);
              setRows(0);
            }}
            data-testid="deal-propose"
          >
            {t('deal.propose')}
          </button>
        </>
      )}
    </section>
  );
}

/** Stand-in for the player's own faction id; App replaces it before sending. */
export const ME = '__me__';
function resolveMe(i: DealItemInput, me: string): DealItemInput {
  return JSON.parse(JSON.stringify(i).split(ME).join(me)) as DealItemInput;
}
export function resolveDealItems(items: DealItemInput[], me: string): DealItemInput[] {
  return items.map((i) => resolveMe(i, me));
}

function same(a: DealItemInput, b: DealItemInput) {
  return JSON.stringify(a) === JSON.stringify(b);
}

function itemText(i: DealItemInput, row: RelationRowView): string {
  const who = (f: string) => (f === ME ? t('diplomacy.you') : f === row.id ? row.name : f);
  // Owner request (23 December 2026): "You pay", not "you pays".
  const key = (k: string, f: string) => (f === ME ? `${k}You` : k);
  switch (i.kind) {
    case 'access':
      return t('deal.item.access', { grantor: who(i.grantor) });
    case 'payment':
      return t(key(i.years === 0 ? 'deal.item.paymentOnce' : 'deal.item.paymentYearly', i.from), {
        from: who(i.from),
        amount: i.amount,
        years: i.years,
      });
    case 'overlordship':
      return t(key('deal.item.overlordship', i.overlord), { overlord: who(i.overlord) });
    case 'marriage':
      return t('deal.item.marriageShort');
    case 'settlement':
      return t(key('deal.item.settlementShort', i.from), { from: who(i.from) });
    case 'joinWar':
      return t(key('deal.item.joinWarShort', i.who), { who: who(i.who) });
    case 'breakAlliance':
      return t(key('deal.item.breakAllianceShort', i.who), { who: who(i.who) });
    default:
      return t(`deal.item.${i.kind}`);
  }
}

function Check({
  label,
  on,
  onChange,
  id,
}: {
  label: string;
  on: boolean;
  onChange: () => void;
  id: string;
}) {
  return (
    <label className={styles.dealCheck}>
      <input type="checkbox" checked={on} onChange={onChange} data-testid={`deal-${id}`} /> {label}
    </label>
  );
}
