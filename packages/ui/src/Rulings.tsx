/**
 * Phase 18d (R8–R11): the part of the Religion window about what divides the faithful: holy wars,
 * movements, the strain between churches, rival claimants, people of other faiths, and the crown's
 * own faith. Every part is a list of matters, each with its facts and the answers open now.
 */
import { useState } from 'react';
import { t } from './i18n.ts';
import styles from './ui.module.css';

export interface Say {
  key: string;
  params?: Record<string, string | number>;
}
export interface RulingChoiceView {
  /** 'join', 'leave', 'declare', or one of the rulings of the rules. */
  ruling: string;
  target: string;
  choice: string | null;
  label: Say;
  /** What it does, in words and numbers. */
  hint: Say | null;
  cost: number;
  /** Why not now (from the rules), or null. */
  reason: string | null;
  readyYear: number | null;
  /** The answer in force. */
  on: boolean;
  /** Something to choose first: another realm, or the town itself. */
  pick: { what: 'other' | 'target'; options: { id: string; name: string }[] } | null;
}
export interface RulingRowView {
  id: string;
  title: Say;
  lines: Say[];
  choices: RulingChoiceView[];
}
export interface RulingSectionView {
  id: 'wars' | 'movements' | 'schism' | 'claimants' | 'policies' | 'convert';
  rows: RulingRowView[];
}
export type RulingOrder = {
  ruling: string;
  target: string;
  choice: string | null;
  other: string | null;
};

export const say = (x: Say) => t(x.key, x.params);

function blocked(c: RulingChoiceView): string | null {
  if (!c.reason || c.on) return null;
  if (c.readyYear) return t('religion.again', { year: c.readyYear });
  if (/^needs \d+ coin/.test(c.reason)) return t('religion.needCoin');
  const standing = /^needs standing (-?\d+)/.exec(c.reason);
  if (standing) return t('religion.needStanding', { n: standing[1]! });
  return t('religion.notNow', { reason: c.reason });
}

function Choice({
  row,
  c,
  onRuling,
}: {
  row: string;
  c: RulingChoiceView;
  onRuling: (o: RulingOrder) => void;
}) {
  const [pick, setPick] = useState('');
  const picked = c.pick?.options.some((o) => o.id === pick) ? pick : (c.pick?.options[0]?.id ?? '');
  const why = blocked(c);
  const testid = `ruling-${row}-${c.choice ?? c.ruling}`;
  return (
    <li>
      <span className={styles.grow}>
        {c.hint && <small>{say(c.hint)}</small>}
        {why && <small className={styles.warn}> {why}</small>}
      </span>
      {c.pick && (
        <select
          className={styles.townPick}
          value={picked}
          aria-label={say(c.label)}
          onChange={(e) => setPick(e.target.value)}
          data-testid={`${testid}-pick`}
        >
          {c.pick.options.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </select>
      )}
      <button
        type="button"
        className={c.on ? styles.chipOn : styles.smallButton}
        aria-pressed={c.on}
        disabled={!c.on && c.reason !== null}
        onClick={() =>
          !c.on &&
          onRuling({
            ruling: c.ruling,
            target: c.pick?.what === 'target' ? picked : c.target,
            choice: c.choice,
            other: c.pick?.what === 'other' ? picked : null,
          })
        }
        data-testid={testid}
      >
        {say(c.label)}
        {c.cost > 0 && !c.on ? ` (${t('religion.coin', { n: c.cost })})` : ''}
      </button>
    </li>
  );
}

export function RulingSections({
  sections,
  onRuling,
}: {
  sections: RulingSectionView[];
  onRuling: (o: RulingOrder) => void;
}) {
  return (
    <>
      {sections
        .filter((x) => x.rows.length > 0)
        .map((x) => (
          <section key={x.id} className={styles.ambition} data-testid={`faith-${x.id}`}>
            <h4>{t(`rulings.${x.id}`)}</h4>
            <p className={styles.note}>{t(`rulings.${x.id}.text`)}</p>
            {x.rows.map((r) => (
              <details key={r.id} open={x.rows.length <= 2} data-testid={`ruling-${r.id}`}>
                <summary>
                  <b>{say(r.title)}</b>
                </summary>
                {r.lines.map((l, i) => (
                  <p key={i} className={styles.note}>
                    {say(l)}
                  </p>
                ))}
                {r.choices.length > 0 && (
                  <ul className={styles.list}>
                    {r.choices.map((c) => (
                      <Choice
                        key={`${c.ruling}:${c.choice ?? ''}`}
                        row={r.id}
                        c={c}
                        onRuling={onRuling}
                      />
                    ))}
                  </ul>
                )}
              </details>
            ))}
          </section>
        ))}
    </>
  );
}
