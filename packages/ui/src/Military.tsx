import { useState } from 'react';
import { CharacterPortrait } from './portraits/PortraitOf.tsx';
import { siegeFoodText, t } from './i18n.ts';
import { UnitIcon } from './UnitIcon.tsx';
import { RealmMark } from './emblems/RealmMark.tsx';
import { Tip } from './tips/Tip.tsx';
import { StormBadge } from './StormBadge.tsx';
import { Breakdown, signed, Term } from './tips/Term.tsx';
import styles from './ui.module.css';
import type {
  ArmyActions,
  FleetView,
  ArmyView,
  BattleChoice,
  BattleDialogTarget,
  BattlePreviewView,
  DiplomacyRowView,
  StanceView,
  UnitRowView,
} from './views.ts';

const pct = (bp: number) => `${Math.round(bp / 100)}%`;

function Swatch({ color, id }: { color: string; id?: string }) {
  return <RealmMark id={id} color={color} size={20} />;
}

function UnitList({
  units,
  onDisband,
}: {
  units: UnitRowView[];
  onDisband?: ((i: number) => void) | undefined;
}) {
  return (
    <ul className={styles.list}>
      {units.map((u, i) => (
        <li key={`${u.unit}${i}`}>
          <UnitIcon tags={u.tags} name={u.name} unit={u.unit} />
          <span className={styles.grow}>
            {u.name}
            {u.exp > 0 && <small className={styles.exp}> {'★'.repeat(Math.min(3, u.exp))}</small>}
          </span>
          <small>{t('army.menOf', { men: u.men, full: u.fullMen })}</small>
          {onDisband && (
            <button
              type="button"
              className={styles.smallButton}
              onClick={() => onDisband(i)}
              title={t('army.disbandHint')}
            >
              {t('army.disband')}
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}

/** Side panel for a selected army. */
/** Phase 12b: the keyboard way to march (M focuses the list; Tab, then Enter, marches). */
function MoveTo({
  targets,
  onMove,
}: {
  targets: { id: string; name: string }[];
  onMove: (id: string) => void;
}) {
  const [to, setTo] = useState(targets[0]?.id ?? '');
  const pick = targets.some((x) => x.id === to) ? to : (targets[0]?.id ?? '');
  return (
    <form
      className={styles.moveTo}
      onSubmit={(e) => {
        e.preventDefault();
        if (pick) onMove(pick);
      }}
      data-testid="army-move"
    >
      <label htmlFor="army-move-target">{t('army.moveTo')}</label>
      <select
        id="army-move-target"
        value={pick}
        onChange={(e) => setTo(e.target.value)}
        data-testid="army-move-target"
      >
        {targets.map((x) => (
          <option key={x.id} value={x.id}>
            {x.name}
          </option>
        ))}
      </select>
      <button type="submit" className={styles.smallButton} data-testid="army-move-go">
        {t('army.moveGo')}
      </button>
    </form>
  );
}

export function ArmyPanel({
  a,
  actions,
  onClose,
}: {
  a: ArmyView;
  actions: ArmyActions;
  onClose: () => void;
}) {
  const movePct = Math.round((a.movement * 100) / Math.max(1, a.fullMovement));
  return (
    <aside className={styles.settlement} aria-label={t('army.title')} data-testid="army-panel">
      <button
        type="button"
        className={styles.close}
        onClick={onClose}
        aria-label={t('settlement.close')}
      >
        ×
      </button>
      <h2>
        <Swatch color={a.ownerColor} id={a.owner} />
        {t('army.titleOf', { owner: a.ownerName })}
      </h2>
      <p className={styles.subtitle}>
        {t('army.summary', { units: a.units.length, max: a.maxUnits, men: a.men })}
        {a.settlementName && <> · {t('army.inSettlement', { name: a.settlementName })}</>}
      </p>
      <dl className={styles.facts}>
        <dt>{t('army.movement')}</dt>
        <dd>
          <span className={styles.meter}>
            <span style={{ width: `${movePct}%` }} />
          </span>{' '}
          {movePct}%
        </dd>
        <dt>{t('army.captain')}</dt>
        <dd>
          {a.general?.attrParts && a.general.attrs.command === a.command ? (
            <Tip
              testId="army-command"
              card={() => (
                <Breakdown
                  title={t('character.attr.command')}
                  term="command"
                  total={String(a.command)}
                  note={a.general!.name}
                  lines={a.general!.attrParts!.command.map((p) => ({
                    label:
                      p.label === '@base'
                        ? t('explain.base')
                        : p.label === '@limit'
                          ? t('explain.limit')
                          : p.label,
                    term: p.label.startsWith('@') ? undefined : 'traits',
                    value: p.label === '@base' ? String(p.value) : signed(p.value),
                    bad: p.label !== '@base' && p.value < 0,
                  }))}
                />
              )}
            >
              {t('army.command', { n: a.command })}
            </Tip>
          ) : (
            <Term id="command">{t('army.command', { n: a.command })}</Term>
          )}
        </dd>
      </dl>
      <div className={styles.postRow} data-testid="army-general">
        {a.general && <CharacterPortrait c={a.general} size={34} />}
        <span>{t('army.general')}:</span>
        {a.isMine && actions.onGeneral && a.generalCandidates ? (
          <select
            value={a.general?.id ?? ''}
            onChange={(e) => actions.onGeneral?.(e.target.value || null)}
            aria-label={t('army.general')}
          >
            <option value="">{t('army.captainOnly', { n: a.command })}</option>
            {a.general && <option value={a.general.id}>{a.general.name}</option>}
            {a.generalCandidates
              .filter((c) => c.id !== a.general?.id)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {t('army.candidate', { name: c.name, n: c.command })}
                </option>
              ))}
          </select>
        ) : (
          <span>{a.general?.name ?? t('army.captainOnly', { n: a.command })}</span>
        )}
        {a.general && actions.onShowCharacter && (
          <button
            type="button"
            className={styles.smallButton}
            onClick={() => actions.onShowCharacter?.(a.general!.id)}
          >
            {t('character.show')}
          </button>
        )}
      </div>
      {a.isMine && <p className={styles.note}>{t('army.howToMove')}</p>}
      {a.isMine && actions.onMoveTo && (actions.moveTargets?.length ?? 0) > 0 && (
        <MoveTo targets={actions.moveTargets!} onMove={actions.onMoveTo} />
      )}
      <h3 className={styles.sectionTitle}>{t('army.units')}</h3>
      <UnitList units={a.units} onDisband={a.isMine ? actions.onDisband : undefined} />
      {a.isMine && a.canGarrison && (
        <p>
          <button
            type="button"
            className={styles.smallButton}
            onClick={actions.onGarrison}
            data-testid="garrison-army"
          >
            {t('army.garrison')}
          </button>
        </p>
      )}
      {a.isMine && (actions.embarkFleets?.length ?? 0) > 0 && (
        <>
          <h3 className={styles.sectionTitle}>{t('fleet.board')}</h3>
          <ul className={styles.list}>
            {actions.embarkFleets!.map((f) => (
              <li key={f.id}>
                <span className={styles.grow}>
                  {t('fleet.boardRow', { ships: f.ships, capacity: f.capacity })}
                </span>
                <button
                  type="button"
                  className={styles.smallButton}
                  onClick={() => actions.onEmbark?.(f.id)}
                  data-testid={`embark-${f.id}`}
                >
                  {t('fleet.boardButton')}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      {a.isMine && a.sail.length > 0 && (
        <>
          <h3 className={styles.sectionTitle}>{t('army.sail')}</h3>
          <p className={styles.note}>{t('army.sailHint')}</p>
          <ul className={styles.list}>
            {a.sail.map((s) => (
              <li key={s.to} className={s.ok ? '' : styles.dim}>
                <span className={styles.grow}>
                  {s.name} <small>· {s.ownerName}</small>
                  {s.reason && (
                    <>
                      <br />
                      <small>{s.reason}</small>
                    </>
                  )}
                </span>
                <button
                  type="button"
                  className={styles.smallButton}
                  disabled={!s.ok}
                  onClick={() => actions.onSail(s.to)}
                >
                  {t('army.sailTo')}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      {a.isMine && actions.onSaveArmyTemplate && (
        <SaveArmyTemplate onSave={actions.onSaveArmyTemplate} />
      )}
    </aside>
  );
}

const STANCES: StanceView[] = ['aggressive', 'balanced', 'defensive', 'hold'];

/** Pre-battle dialog: both sides, the ground, the odds, and the player's choices. */
export function BattleDialog({
  target,
  p,
  onFight,
  onCancel,
}: {
  target: BattleDialogTarget;
  p: BattlePreviewView;
  onFight: (c: BattleChoice) => void;
  onCancel: () => void;
}) {
  const [stance, setStance] = useState<StanceView>('balanced');
  // Phase 17b (N5): walls without enough siege works can't be stormed yet.
  const blocked = !!p.stormNeeds && p.stormNeeds.turns > 0;
  const [assault, setAssault] = useState((!p.walled || !!p.stormOnly) && !blocked);
  const [onCapture, setCapture] = useState<'occupy' | 'sack' | 'massacre'>('occupy');
  const isTown = target.kind === 'settlement';
  const besiegeOnly = isTown && p.walled && !assault;
  const odds = p.odds.find((o) => o.stance === stance);
  // Owner request (23 December 2026): when the walls can be stormed, as an hourglass badge.
  const storm = p.stormNeeds && (
    <StormBadge
      info={{
        turns: p.stormNeeds.turns,
        have: p.stormNeeds.have,
        needed: p.stormNeeds.needed,
        perTurn: p.stormNeeds.perTurn ?? 0,
        byYou: true,
      }}
    />
  );
  return (
    <div className={styles.backdrop} role="dialog" aria-modal="true" aria-label={target.title}>
      <div className={styles.dialogWide} data-testid="battle-dialog">
        <h2>{target.title}</h2>
        {p.reason && <p className={styles.bad}>{p.reason}</p>}
        <div className={styles.sides}>
          {[p.attacker, p.defender].map((side, i) => (
            <section key={i}>
              <h3 className={styles.sectionTitle}>
                <Swatch color={side.color} id={side.owner} />
                {side.name} · {t(i === 0 ? 'battle.attacker' : 'battle.defender')}
              </h3>
              {side.leader && (
                <p className={styles.leaderLine}>
                  {side.leader.name
                    ? t('battle.leader', {
                        name: side.leader.name,
                        pct: side.leader.damagePct,
                        morale: side.leader.morale,
                      })
                    : t('battle.leaderCaptain', {
                        pct: side.leader.damagePct,
                        morale: side.leader.morale,
                      })}
                </p>
              )}
              {side.units.length ? (
                <UnitList units={side.units} />
              ) : (
                <p className={styles.note}>{t('battle.noDefenders')}</p>
              )}
            </section>
          ))}
        </div>
        {!besiegeOnly && p.battle && p.matchups && p.matchups.length > 0 && (
          <div data-testid="battle-matchups">
            <b>{t('matchup.title')}</b>
            <ul className={styles.matchups}>
              {p.matchups.slice(0, 4).map((m) => (
                <li key={`${m.kind}-${m.mine}`} className={m.mine ? styles.good : styles.bad}>
                  {t(`matchup.${m.kind}.${m.mine ? 'mine' : 'theirs'}`)}
                </li>
              ))}
            </ul>
          </div>
        )}
        <p className={styles.note}>
          {p.terrain && t('battle.ground', { terrain: t(`terrain.${p.terrain}`) })}
          {p.river && <> · {t('battle.river')}</>}
          {p.walled && <> · {t('battle.walls', { pct: p.wallPct })}</>}
          {isTown && p.walled && p.stormOnly && storm && <> · {storm}</>}
          {p.siege && (
            <>
              {' '}
              ·{' '}
              {t('battle.siegeState', {
                food: siegeFoodText(p.siege),
                equipment: p.siege.equipment,
              })}
            </>
          )}
        </p>
        {isTown && p.walled && p.stormOnly && !blocked && (
          <p className={styles.note} data-testid="storm-only">
            {t('battle.stormAfterSiege')}
          </p>
        )}
        {isTown && p.walled && !p.stormOnly && (
          <fieldset className={styles.choice}>
            <legend>{t('battle.how')}</legend>
            <label>
              <input type="radio" checked={!assault} onChange={() => setAssault(false)} />{' '}
              {p.siege ? t('battle.keepSiege') : t('battle.besiege')}
            </label>
            <label>
              <input
                type="radio"
                checked={assault}
                disabled={blocked}
                onChange={() => setAssault(true)}
              />{' '}
              {t('battle.assault')}
            </label>
            {storm}
          </fieldset>
        )}
        {!besiegeOnly && p.battle && (
          <fieldset className={styles.choice}>
            <legend>{t('battle.stance')}</legend>
            {STANCES.map((s) => {
              const o = p.odds.find((x) => x.stance === s);
              return (
                <label key={s} title={t(`battle.stanceHint.${s}`)}>
                  <input
                    type="radio"
                    name="stance"
                    checked={stance === s}
                    onChange={() => setStance(s)}
                  />{' '}
                  {t(`battle.stance.${s}`)}
                  {o?.winBp !== null && o?.winBp !== undefined && (
                    <small> · {t('battle.win', { pct: pct(o.winBp) })}</small>
                  )}
                </label>
              );
            })}
            {/* Review Q16: say so when the plan cannot change who wins. */}
            {p.odds.length > 1 &&
              p.odds.every((o) => o.winBp !== null && o.winBp === p.odds[0]!.winBp) && (
                <small data-testid="stance-same">{t('battle.stanceSame')}</small>
              )}
          </fieldset>
        )}
        {isTown && (
          <fieldset className={styles.choice}>
            <legend>{t('battle.onCapture')}</legend>
            <label title={t('battle.occupyHint')}>
              <input
                type="radio"
                checked={onCapture === 'occupy'}
                onChange={() => setCapture('occupy')}
              />{' '}
              {t('battle.occupy')}
            </label>
            <label title={t('battle.sackHint')}>
              <input
                type="radio"
                checked={onCapture === 'sack'}
                onChange={() => setCapture('sack')}
              />{' '}
              {t('battle.sack')}
            </label>
            {/* Owner request (23 December 2026). */}
            <label title={t('battle.massacreHint')}>
              <input
                type="radio"
                checked={onCapture === 'massacre'}
                onChange={() => setCapture('massacre')}
                data-testid="capture-massacre"
              />{' '}
              {t('battle.massacre')}
            </label>
            {onCapture === 'massacre' && (
              <small className={styles.bad} data-testid="massacre-warning">
                {t('battle.massacreHint')}
              </small>
            )}
          </fieldset>
        )}
        {!besiegeOnly && odds && odds.winBp !== null && (
          <p className={styles.odds} data-testid="battle-odds">
            {t('battle.odds', {
              pct: pct(odds.winBp),
              mine: odds.attackerLoss,
              theirs: odds.defenderLoss,
            })}
          </p>
        )}
        {!p.battle && !besiegeOnly && !p.reason && (
          <p className={styles.odds}>{t('battle.undefended')}</p>
        )}
        <div className={styles.dialogButtons}>
          <button type="button" className={styles.button} onClick={onCancel}>
            {t('dialog.cancel')}
          </button>
          <button
            type="button"
            className={styles.primary}
            disabled={p.reason !== null}
            onClick={() => onFight({ stance, assault: isTown ? assault : true, onCapture })}
            data-testid="battle-go"
          >
            {besiegeOnly
              ? p.siege
                ? t('battle.keepSiege')
                : t('battle.besiege')
              : target.kind === 'sally'
                ? t('battle.sally')
                : t('battle.attack')}
          </button>
        </div>
      </div>
    </div>
  );
}

export function DiplomacyDialog({
  rows,
  onDeclareWar,
  onProposePeace,
  onClose,
}: {
  rows: DiplomacyRowView[];
  onDeclareWar: (id: string) => void;
  onProposePeace: (id: string) => void;
  onClose: () => void;
}) {
  const [confirm, setConfirm] = useState<string | null>(null);
  const sorted = [...rows].sort(
    (a, b) => Number(b.atWar) - Number(a.atWar) || a.name.localeCompare(b.name),
  );
  return (
    <div
      className={styles.backdrop}
      role="dialog"
      aria-modal="true"
      aria-label={t('diplomacy.title')}
    >
      <div className={styles.dialogWide} data-testid="diplomacy">
        <h2>{t('diplomacy.title')}</h2>
        <p className={styles.note}>{t('diplomacy.intro')}</p>
        <ul className={styles.slotList}>
          {sorted.map((r) => (
            <li key={r.id}>
              <Swatch color={r.color} id={r.id} />
              <span className={styles.grow}>
                <b>{r.name}</b>{' '}
                <small>
                  · {t('diplomacy.settlements', { n: r.settlements })} ·{' '}
                  {t('diplomacy.strength', { pct: r.strengthPct })}
                </small>
                <br />
                <small className={r.atWar ? styles.bad : ''}>
                  {r.atWar
                    ? t('diplomacy.atWar', {
                        years: r.years,
                        mine: r.lost?.mine ?? 0,
                        theirs: r.lost?.theirs ?? 0,
                      })
                    : t('diplomacy.atPeace')}
                </small>
              </span>
              {r.atWar ? (
                <button
                  type="button"
                  className={styles.smallButton}
                  onClick={() => onProposePeace(r.id)}
                  title={t(r.willAcceptPeace ? 'diplomacy.peaceLikely' : 'diplomacy.peaceUnlikely')}
                >
                  {t('diplomacy.proposePeace')}
                </button>
              ) : confirm === r.id ? (
                <button
                  type="button"
                  className={styles.danger}
                  onClick={() => {
                    setConfirm(null);
                    onDeclareWar(r.id);
                  }}
                  data-testid={`declare-confirm-${r.id}`}
                >
                  {t('diplomacy.confirmWar')}
                </button>
              ) : (
                <button
                  type="button"
                  className={styles.smallButton}
                  onClick={() => setConfirm(r.id)}
                  data-testid={`declare-${r.id}`}
                >
                  {t('diplomacy.declareWar')}
                </button>
              )}
            </li>
          ))}
        </ul>
        <div className={styles.dialogButtons}>
          <button type="button" className={styles.button} onClick={onClose}>
            {t('dialog.close')}
          </button>
        </div>
      </div>
    </div>
  );
}

export function FleetPanel({ f, onClose }: { f: FleetView; onClose: () => void }) {
  return (
    <aside className={styles.settlement} aria-label={t('fleet.title')} data-testid="fleet-panel">
      <button
        type="button"
        className={styles.close}
        onClick={onClose}
        aria-label={t('settlement.close')}
      >
        ×
      </button>
      <h2>{t('fleet.titleOf', { owner: f.ownerName })}</h2>
      <p className={styles.subtitle}>
        {t('fleet.summary', { ships: f.ships.length, capacity: f.capacity })}
        {f.inPort && <> · {t('fleet.inPort', { name: f.inPort })}</>}
      </p>
      <dl className={styles.facts}>
        <dt>{t('army.movement')}</dt>
        <dd>
          {f.movement} / {f.fullMovement}
        </dd>
        <dt>{t('fleet.carrying')}</dt>
        <dd>
          {f.carrying
            ? t('fleet.carryingArmy', { units: f.carrying.units, men: f.carrying.men })
            : t('fleet.empty')}
        </dd>
        <dt>{t('fleet.ocean')}</dt>
        <dd>
          {f.deepWater ? t('fleet.deepYes') : t('fleet.deepNo')}
          {f.deepWater && f.closedOceans.length > 0 && (
            <>
              {' · '}
              {t('fleet.closedOceans', {
                list: f.closedOceans.map((o) => t(`ocean.${o}`)).join(t('list.and')),
              })}
            </>
          )}
        </dd>
      </dl>
      <ul className={styles.list}>
        {f.ships.map((sh, i) => (
          <li key={i}>
            <UnitIcon tags={sh.tags} name={sh.name} unit={sh.unit} />
            <span className={styles.grow}>
              {sh.name} <small>· {t('fleet.crew', { men: sh.men, full: sh.fullMen })}</small>
            </span>
          </li>
        ))}
      </ul>
      {f.isMine && (
        <p className={styles.note}>{t(f.carrying ? 'fleet.hintCarrying' : 'fleet.hint')}</p>
      )}
    </aside>
  );
}

/** Phase 15b: name and keep this army's make-up as a template. */
function SaveArmyTemplate({ onSave }: { onSave: (name: string) => void }) {
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState('');
  const [done, setDone] = useState(false);
  if (!naming)
    return (
      <p>
        <button
          type="button"
          className={styles.linkButton}
          onClick={() => setNaming(true)}
          data-testid="army-template-save"
        >
          {t('template.saveArmy')}
        </button>
        {done && <small className={styles.note}> {t('template.savedArmy')}</small>}
      </p>
    );
  return (
    <form
      className={styles.moveTo}
      onSubmit={(ev) => {
        ev.preventDefault();
        onSave(name);
        setNaming(false);
        setName('');
        setDone(true);
      }}
    >
      <input
        value={name}
        onChange={(ev) => setName(ev.target.value)}
        placeholder={t('template.namePlaceholder')}
        aria-label={t('template.name')}
        maxLength={40}
        autoFocus
        data-testid="army-template-name"
      />
      <button type="submit" className={styles.smallButton} data-testid="army-template-ok">
        {t('template.save')}
      </button>
    </form>
  );
}
