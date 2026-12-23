/**
 * Owner request (23 December 2026): when the walls of a besieged town can be stormed, shown as a
 * picture rather than a sentence: an hourglass with the turns left, or a siege ladder (green) when
 * the walls are ready. Resting the mouse on it opens a card with the siege works in detail.
 */
import { Icon } from './icons/Icon.tsx';
import { t } from './i18n.ts';
import { Tip } from './tips/Tip.tsx';
import { Breakdown } from './tips/Term.tsx';
import styles from './ui.module.css';

export interface StormInfo {
  /** Turns until the walls can be stormed; 0 when they can be stormed now. */
  turns: number;
  /** Siege works built (with engines counted) and needed; needed 0 when no works are needed. */
  have: number;
  needed: number;
  /** Works added each turn of siege. */
  perTurn: number;
  /** The player leads the siege (else: the player's town, or a siege by others). */
  byYou: boolean;
}

function who(info: StormInfo): 'mine' | 'theirs' {
  return info.byYou ? 'mine' : 'theirs';
}

/** The card's words, also used as the plain tooltip where a card can't open (the Outliner). */
export function stormSummary(info: StormInfo): string {
  const lines = [
    info.turns <= 0
      ? t(`storm.ready.${who(info)}`)
      : t(info.turns === 1 ? `storm.inOne.${who(info)}` : `storm.in.${who(info)}`, {
          turns: info.turns,
        }),
  ];
  if (info.needed > 0) {
    lines.push(t('storm.works', { have: Math.min(info.have, info.needed), needed: info.needed }));
    if (info.turns > 0) lines.push(t('storm.perTurn', { n: info.perTurn }));
  }
  return lines.join('\n');
}

/** The picture alone: an hourglass and a number, or a green ladder when ready. */
export function StormMark({ info, size = 20 }: { info: StormInfo; size?: number }) {
  const ready = info.turns <= 0;
  return (
    <span
      className={ready ? styles.stormReady : styles.stormWait}
      data-testid="storm-mark"
      data-turns={info.turns}
    >
      <Icon name={ready ? 'status_siege' : 'trait_hourglass'} size={size} />
      {!ready && <b>{info.turns}</b>}
    </span>
  );
}

/** The picture with its detail card on hover (or focus, or a click to pin it). */
export function StormBadge({ info, testId = 'storm-in' }: { info: StormInfo; testId?: string }) {
  const ready = info.turns <= 0;
  const have = Math.min(info.have, info.needed);
  return (
    <Tip
      testId={testId}
      label={stormSummary(info).replace(/\n/g, '. ')}
      card={() => (
        <Breakdown
          title={t(`storm.title.${who(info)}`)}
          total={
            ready
              ? t('storm.now')
              : t(info.turns === 1 ? 'storm.turnsOne' : 'storm.turns', { n: info.turns })
          }
          lines={
            info.needed > 0
              ? [
                  { label: t('storm.lineWorks'), value: `${have} / ${info.needed}` },
                  ...(ready
                    ? []
                    : [
                        { label: t('storm.linePerTurn'), value: `+${info.perTurn}` },
                        { label: t('storm.lineLeft'), value: String(info.needed - have) },
                      ]),
                ]
              : []
          }
          note={
            <>
              {info.needed > 0 && (
                <span className={styles.meter}>
                  <span style={{ width: `${Math.trunc((have * 100) / info.needed)}%` }} />
                </span>
              )}
              <div>{info.needed > 0 ? t(`storm.hint.${who(info)}`) : t('storm.noWorks')}</div>
            </>
          }
        />
      )}
    >
      <StormMark info={info} />
    </Tip>
  );
}
