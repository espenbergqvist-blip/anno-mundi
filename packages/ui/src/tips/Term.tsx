/**
 * Phase 12b: glossary terms and number breakdowns for the nested tooltip cards.
 *
 * Glossary text lives in locales as `term.<id>.title` and `term.<id>.body`. A body may name other
 * terms as [[id]] or [[id|shown text]]; each becomes a <Term> with its own card, so cards nest.
 */
import { Fragment, type ReactNode } from 'react';
import { hasKey, t } from '../i18n.ts';
import styles from '../ui.module.css';
import { Tip } from './Tip.tsx';

/** Splits glossary text into plain text and [[id|text]] links (pure, for tests). */
export function parseTermLinks(text: string): (string | { id: string; text: string })[] {
  const out: (string | { id: string; text: string })[] = [];
  const re = /\[\[([a-zA-Z0-9_.:-]+)(?:\|([^\]]+))?\]\]/g;
  let last = 0;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    if (m.index > last) out.push(text.slice(last, m.index));
    out.push({ id: m[1]!, text: m[2] ?? t(`term.${m[1]}.title`) });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/** Text with its [[term]] links made live. */
export function TermText({ text }: { text: string }) {
  return (
    <>
      {parseTermLinks(text).map((p, i) =>
        typeof p === 'string' ? (
          <Fragment key={i}>{p}</Fragment>
        ) : (
          <Term key={i} id={p.id}>
            {p.text}
          </Term>
        ),
      )}
    </>
  );
}

/** A word with a glossary card. Unknown terms are shown as plain text. */
export function Term({ id, children }: { id: string; children?: ReactNode }) {
  const shown = children ?? t(`term.${id}.title`);
  if (!hasKey(`term.${id}.body`)) return <>{shown}</>;
  return (
    <Tip
      className={styles.term}
      testId={`term-${id}`}
      card={() => (
        <>
          <div className={styles.tipTitle}>{t(`term.${id}.title`)}</div>
          <p className={styles.tipBody}>
            <TermText text={t(`term.${id}.body`)} />
          </p>
        </>
      )}
    >
      {shown}
    </Tip>
  );
}

export interface BreakdownLine {
  /** Shown text, or a glossary term to show with its own card. */
  label: string;
  term?: string | undefined;
  /** The signed amount, already formatted (e.g. "+5%", "−120"). */
  value: string;
  bad?: boolean | undefined;
  /** Lines of its own, shown in a nested card (e.g. the buildings behind "Buildings +9%"). */
  sub?: BreakdownLine[] | undefined;
}

/** "+12 order: garrison +5, temple +4, ruler trait +3": the card explaining one number. */
export function Breakdown({
  title,
  total,
  lines,
  note,
  term,
}: {
  title: string;
  total: string;
  lines: BreakdownLine[];
  note?: ReactNode;
  /** The glossary term for the number itself. */
  term?: string | undefined;
}) {
  return (
    <div className={styles.breakdown}>
      <div className={styles.tipTitle}>
        {term ? <Term id={term}>{title}</Term> : title}
        <span className={styles.breakdownTotal}>{total}</span>
      </div>
      {lines.map((l, i) => (
        <div key={i} className={styles.breakdownLine}>
          <span>
            {l.sub && l.sub.length > 0 ? (
              <Tip
                className={styles.term}
                testId={`breakdown-sub-${l.term ?? i}`}
                card={() => <Breakdown title={l.label} total={l.value} lines={l.sub!} />}
              >
                {l.label}
              </Tip>
            ) : l.term ? (
              <Term id={l.term}>{l.label}</Term>
            ) : (
              l.label
            )}
          </span>
          <span className={l.bad ? styles.bad : undefined}>{l.value}</span>
        </div>
      ))}
      {note && <div className={styles.tipNote}>{note}</div>}
    </div>
  );
}

/** Signed with a true minus sign. */
export function signed(n: number, suffix = ''): string {
  return `${n > 0 ? '+' : n < 0 ? '−' : '±'}${Math.abs(n).toLocaleString('en')}${suffix}`;
}
