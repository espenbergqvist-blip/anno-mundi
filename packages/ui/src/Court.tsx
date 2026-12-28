import { useState } from 'react';
import { agentKindLabel, t } from './i18n.ts';
import { RealmMark } from './emblems/RealmMark.tsx';
import { Icon } from './icons/Icon.tsx';
import { personOf, Portrait, portraitUrl } from './portraits/PortraitOf.tsx';
import type { PortraitCrop } from './portraits/portrait.ts';
import { iconForTrait } from './icons/iconFor.ts';
import { Tip } from './tips/Tip.tsx';
import { Breakdown, signed } from './tips/Term.tsx';
import styles from './ui.module.css';
import type {
  AgentActionView,
  AgentView,
  ClericTaskKind,
  CharacterView,
  CourtView,
} from './views.ts';

const ATTRS = ['command', 'administration', 'piety', 'influence'] as const;

/**
 * A person's portrait (Phase 13a); a coloured initial stands in if the realm is unknown to the
 * portrait engine.
 */
export function Initial({
  c,
  size = 34,
  crop = 'head',
}: {
  c: CharacterView;
  size?: number;
  crop?: PortraitCrop;
}) {
  const p = personOf(c);
  if (portraitUrl(p, crop)) return <Portrait p={p} size={size} crop={crop} title={c.name} />;
  return (
    <span
      className={c.alive ? styles.initial : styles.initialDead}
      style={{ background: c.color, width: size, height: size, lineHeight: `${size}px` }}
      aria-hidden="true"
    >
      {c.name.slice(0, 1)}
    </span>
  );
}

function lifeText(c: CharacterView): string {
  return c.alive
    ? t('character.age', { age: c.age })
    : t('character.lived', { born: c.birthYear, died: c.deathYear ?? '?' });
}

function renownText(r: number): string {
  if (r <= -3) return t('character.renown.feared');
  if (r < 0) return t('character.renown.stern');
  if (r === 0) return t('character.renown.neutral');
  if (r < 3) return t('character.renown.respected');
  return t('character.renown.honoured');
}

export function CharacterCard({
  c,
  onDesignate,
  onAdopt,
  onTakeField,
}: {
  c: CharacterView;
  onDesignate?: ((id: string) => void) | undefined;
  onAdopt?: ((id: string) => void) | undefined;
  onTakeField?: ((id: string) => void) | undefined;
}) {
  return (
    <div className={styles.card} data-testid={`character-${c.id}`}>
      <div className={styles.cardHead}>
        <Initial c={c} size={56} crop="bust" />
        <div>
          <b>{c.name}</b>
          {c.isRuler && <span className={styles.tag}>{t('character.ruler')}</span>}
          {c.isHeir && <span className={styles.tag}>{t('character.heir')}</span>}
          {!c.family && <span className={styles.tag}>{t('character.captain')}</span>}
          <br />
          <small>
            {lifeText(c)}
            {c.post &&
              ` · ${c.post.kind === 'governor' ? t('character.governorOf', { name: c.post.name }) : t('character.general')}`}
          </small>
        </div>
      </div>
      <dl className={styles.attrs}>
        {ATTRS.map((a) => (
          <div key={a}>
            <dt>{t(`character.attr.${a}`)}</dt>
            <dd>
              {c.attrParts ? (
                <Tip
                  testId={`attr-${a}`}
                  label={`${t(`character.attr.${a}`)} ${c.attrs[a]}`}
                  card={() => (
                    <Breakdown
                      title={t(`character.attr.${a}`)}
                      term={a}
                      total={String(c.attrs[a])}
                      lines={c.attrParts![a].map((p) => ({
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
                  {c.attrs[a]}
                </Tip>
              ) : (
                c.attrs[a]
              )}
            </dd>
          </div>
        ))}
        <div>
          <dt>{t('character.attr.renown')}</dt>
          <dd title={String(c.attrs.renown)}>{renownText(c.attrs.renown)}</dd>
        </div>
      </dl>
      {c.traits.length > 0 && (
        <ul className={styles.traitList}>
          {c.traits.map((tr) => (
            <li
              key={tr.id}
              title={t(`trait.${tr.id}.desc`)}
              className={styles[`trait_${tr.category}`]}
            >
              <Icon
                name={iconForTrait({ id: tr.id, category: tr.category, name: tr.label })}
                size={14}
                className={styles.statIcon}
              />
              {tr.label}
            </li>
          ))}
        </ul>
      )}
      {c.retinue.length > 0 && (
        <p className={styles.note}>
          {t('character.retinue')}: {c.retinue.map((r) => r.name).join(', ')}
        </p>
      )}
      {c.generated && <p className={styles.note}>{t('character.generated')}</p>}
      {(c.canDesignate || c.canAdopt || c.canTakeField) && (
        <p>
          {c.canTakeField && onTakeField && (
            <button
              type="button"
              className={styles.smallButton}
              onClick={() => onTakeField(c.id)}
              data-testid="take-field"
              title={t('character.takeFieldHint')}
            >
              {t('character.takeField')}
            </button>
          )}{' '}
          {c.canDesignate && onDesignate && (
            <button type="button" className={styles.smallButton} onClick={() => onDesignate(c.id)}>
              {t('character.designate')}
            </button>
          )}{' '}
          {c.canAdopt && onAdopt && (
            <button type="button" className={styles.smallButton} onClick={() => onAdopt(c.id)}>
              {t('character.adopt')}
            </button>
          )}
        </p>
      )}
    </div>
  );
}

/** The family tree window: generations as rows, the ruler's in the middle; click a person for their card. */
export function FamilyTreeDialog({
  court,
  initial,
  onDesignate,
  onAdopt,
  onTakeField,
  onClose,
}: {
  court: CourtView;
  initial?: string | null | undefined;
  onDesignate: (id: string) => void;
  onAdopt: (id: string) => void;
  onTakeField?: ((id: string) => void) | undefined;
  onClose: () => void;
}) {
  const [picked, setPicked] = useState<string>(initial ?? court.rulerId);
  const byGen = new Map<number, (CharacterView & { gen: number })[]>();
  for (const p of court.people) byGen.set(p.gen, [...(byGen.get(p.gen) ?? []), p]);
  const gens = [...byGen.keys()].sort((a, b) => a - b);
  const all = [...court.people, ...court.captains];
  const current = all.find((p) => p.id === picked) ?? court.people[0]!;
  return (
    <div className={styles.backdrop} role="dialog" aria-modal="true" aria-label={t('family.title')}>
      <div className={styles.dialogTree} data-testid="family-tree">
        <h2>
          <RealmMark id={court.faction} color={court.color} size={30} />
          {t('family.titleOf', { faction: court.factionName })}
        </h2>
        <p className={styles.note}>
          {t(`family.law.${court.law}`)}
          {court.femaleRulers ? ` ${t('family.femaleRulers')}` : ''}
        </p>
        <div className={styles.treeLayout}>
          <div className={styles.tree}>
            {gens.map((g) => (
              <div key={g} className={styles.generation}>
                <div className={styles.genLabel}>{t(`family.gen.${g}`)}</div>
                <div className={styles.genRow}>
                  {byGen.get(g)!.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      className={p.id === picked ? styles.personOn : styles.person}
                      onClick={() => setPicked(p.id)}
                      title={p.name}
                    >
                      <Initial c={p} size={40} />
                      <span className={styles.personName}>{p.name}</span>
                      <small>
                        {p.alive ? p.age : `† ${p.deathYear}`}
                        {p.isRuler ? ' ♛' : p.isHeir ? ' ◆' : ''}
                        {!p.ofDynasty && p.spouseId ? ` ${t('family.spouse')}` : ''}
                      </small>
                    </button>
                  ))}
                </div>
              </div>
            ))}
            {court.captains.length > 0 && (
              <div className={styles.generation}>
                <div className={styles.genLabel}>{t('family.captains')}</div>
                <div className={styles.genRow}>
                  {court.captains.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      className={p.id === picked ? styles.personOn : styles.person}
                      onClick={() => setPicked(p.id)}
                    >
                      <Initial c={p} size={40} />
                      <span className={styles.personName}>{p.name}</span>
                      <small>{p.adoptable ? t('family.adoptable') : p.age}</small>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
          <CharacterCard
            c={current}
            onDesignate={onDesignate}
            onAdopt={onAdopt}
            onTakeField={onTakeField}
          />
        </div>
        <p className={styles.note}>{t('family.legend')}</p>
        <div className={styles.dialogButtons}>
          <button type="button" className={styles.button} onClick={onClose}>
            {t('dialog.close')}
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Owner request (27 December 2026): what a cleric does every turn for the rest of its life. Resting
 * the mouse on a task tells what it brings; pressing the chosen one again ends it.
 */
function ClericTasks({
  tasks,
  room,
  onTask,
}: {
  tasks: NonNullable<AgentView['tasks']>;
  room: boolean;
  onTask: (task: ClericTaskKind | null) => void;
}) {
  return (
    <>
      <h3 className={styles.sectionTitle}>{t('agent.tasks')}</h3>
      <ul className={styles.list}>
        {(['calm', 'spread'] as const).map((k) => {
          const chosen = tasks.chosen === k;
          const { chance, reason } = tasks[k];
          return (
            <li key={k}>
              <span className={styles.grow}>
                <Tip
                  testId={`agent-effect-${k}`}
                  card={t(`agent.taskEffect.${k}`, {
                    order: tasks.order,
                    years: tasks.years,
                    max: tasks.calmMax,
                    usual: tasks.usual,
                    doubled: tasks.doubled,
                  })}
                >
                  {t(k === 'spread' && tasks.lord ? 'agent.task.spreadLord' : `agent.task.${k}`)}
                </Tip>
                <br />
                <small>
                  {!room
                    ? t('agent.taskNoRoom')
                    : chance !== null
                      ? k === 'spread'
                        ? t('agent.spreadNow', { pct: tasks.doubled })
                        : t('agent.calmChance', {
                            pct: Math.round(chance / 100),
                            share: tasks.followers,
                          })
                      : reason}
                  {k === 'calm' &&
                    tasks.calmNow > 0 &&
                    ` · ${t('agent.calmNow', { now: tasks.calmNow, max: tasks.calmMax })}`}
                </small>
              </span>
              <button
                type="button"
                className={styles.smallButton}
                aria-pressed={chosen}
                onClick={() => onTask(chosen ? null : k)}
                data-testid={`agent-task-${k}`}
              >
                {t(chosen ? 'agent.taskChosen' : 'agent.taskChoose')}
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}

/** Side panel for a selected agent: skill, movement, and every action within reach with its chance. */
export function AgentPanel({
  a,
  onAct,
  onTask,
  onStop,
  onClose,
}: {
  a: AgentView;
  onAct: (o: AgentActionView) => void;
  onTask: (task: ClericTaskKind | null) => void;
  onStop: () => void;
  onClose: () => void;
}) {
  const movePct = Math.round((a.movement * 100) / Math.max(1, a.fullMovement));
  return (
    <aside
      className={styles.settlement}
      aria-label={t('agent.title')}
      data-testid="agent-panel"
      data-agent={a.id}
    >
      <button
        type="button"
        className={styles.close}
        onClick={onClose}
        aria-label={t('settlement.close')}
      >
        ×
      </button>
      <h2>
        <RealmMark id={a.owner} color={a.ownerColor} size={22} />
        {a.name}
      </h2>
      <div className={styles.agentPortrait}>
        <Portrait
          p={{
            id: a.id,
            female: false,
            age: a.age,
            faction: a.owner,
            rank: 'agent',
          }}
          size={64}
          crop="bust"
          title={a.name}
        />
      </div>
      <p className={styles.subtitle}>
        {agentKindLabel(a)} · {a.ownerName}
      </p>
      <dl className={styles.facts}>
        <dt>{t('agent.skill')}</dt>
        <dd>{a.skill} / 10</dd>
        <dt>{t('agent.age')}</dt>
        <dd data-testid="agent-age">{a.age}</dd>
        <dt>{t('army.movement')}</dt>
        <dd>{movePct}%</dd>
        {a.tradeYear !== undefined && (
          <>
            <dt>{t('agent.trade')}</dt>
            <dd data-testid="merchant-trade">
              {t('agent.tradeValue', { coin: a.tradeYear, upkeep: a.upkeepYear ?? 0 })}
            </dd>
          </>
        )}
      </dl>
      {a.plan && (
        <p className={styles.note} data-testid="agent-journey">
          {t(a.plan.turns === 1 ? 'agent.journeyOne' : 'agent.journey', {
            to: a.plan.to,
            turns: a.plan.turns,
          })}{' '}
          <button type="button" className={styles.button} onClick={onStop} data-testid="agent-stop">
            {t('agent.stop')}
          </button>
        </p>
      )}
      {a.mission && (
        <p className={styles.note} data-testid="agent-mission">
          {t(
            !a.mission.room
              ? 'agent.mission.full'
              : a.mission.places < a.mission.most
                ? 'agent.mission.more'
                : 'agent.mission.works',
            {
              town: a.mission.town,
              pct: a.mission.bp / 100,
              places: a.mission.places,
              most: a.mission.most,
            },
          )}
        </p>
      )}
      <p className={styles.note}>{t(`agent.about.${a.kind}`)}</p>
      {a.mine && <p className={styles.note}>{t(a.tasks ? 'agent.howToCleric' : 'agent.howTo')}</p>}
      {a.mine && a.tasks && (
        <ClericTasks tasks={a.tasks} room={a.mission?.room ?? true} onTask={onTask} />
      )}
      {a.mine && !a.tasks && (
        <>
          <h3 className={styles.sectionTitle}>{t('agent.actions')}</h3>
          {a.options.length === 0 ? (
            <p className={styles.note}>{t('agent.nothingNear')}</p>
          ) : (
            <ul className={styles.list}>
              {a.options.map((o) => (
                <li
                  key={`${o.action}${o.targetId}${o.chain ?? ''}`}
                  className={o.reason ? styles.dim : ''}
                >
                  <span className={styles.grow}>
                    {t(`agent.action.${o.action}`, {
                      target: o.targetName,
                      building: o.chain ?? '',
                    })}
                    <br />
                    <small>
                      {o.chance !== null && t('agent.chance', { pct: Math.round(o.chance / 100) })}
                      {o.cost > 0 && ` · ${t('build.cost', { coin: o.cost })}`}
                      {o.reason && ` · ${o.reason}`}
                    </small>
                  </span>
                  <button
                    type="button"
                    className={styles.smallButton}
                    disabled={o.reason !== null}
                    onClick={() => onAct(o)}
                    data-testid={`agent-act-${o.action}`}
                  >
                    {t('agent.go')}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </aside>
  );
}
