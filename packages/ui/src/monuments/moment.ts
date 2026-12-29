/**
 * Words on a wonder's next step, for its card and for the moment the camera visits it at the start
 * of a turn (owner, 29 December 2026: "make it easier to stay on top of the wonders and build them
 * at a steady rate").
 */
import { t } from '../i18n.ts';
import type { WonderNews, WonderView } from './view.ts';

type Step = NonNullable<WonderView['next']>;

/** "Begin the main work", "Repair it". */
export const stepOrder = (w: Pick<WonderView, 'standing'>, n: Step): string =>
  t(
    n.action === 'repair'
      ? 'wonder.do.repair'
      : `wonder.do.${w.standing ? 'old' : 'new'}.${n.stage}`,
  );

/** "67,500 coin, 10 turns"; without the turns while something is still missing. */
export const stepPrice = (n: Step): string =>
  t(n.turns ? 'wonder.price' : 'wonder.priceOnly', {
    cost: n.cost.toLocaleString('en'),
    turns: n.turns,
  });

export interface WonderCaption {
  kicker: string;
  title: string;
  text: string;
  /** What the button says that orders the next step; null when it can't be ordered now. */
  order: string | null;
}

/** The caption of a visit, for a treasury of `coin` (an order just given may have emptied it). */
export function wonderCaption(n: WonderNews, coin: number): WonderCaption {
  const next = n.next;
  const can = !!next?.ok && coin >= next.cost;
  const step = next?.action === 'repair' ? 'repair' : (next?.stage ?? n.stage);
  const title =
    n.what === 'finished' || n.what === 'repaired'
      ? t(`cinematic.wonder.${n.what}`, { wonder: n.name })
      : t(`cinematic.wonder.${n.what === 'stage' ? `stage.${n.stage}` : `ready.${step}`}`, {
          wonder: n.name,
        });
  const parts: string[] = [];
  if (!next)
    parts.push(
      n.what === 'finished'
        ? t('wonder.moment.text', { name: n.name, town: n.townName })
        : t('cinematic.wonder.whole'),
    );
  else if (can) {
    if (n.what === 'waiting') parts.push(t('cinematic.wonder.waits'));
    else if (n.what !== 'ready') parts.push(t('cinematic.wonder.go'));
    parts.push(t('cinematic.wonder.coin', { coin: coin.toLocaleString('en') }));
  } else {
    const why = next.why ?? { key: 'wonder.why.coin', params: {} };
    parts.push(
      t('cinematic.wonder.cost', { cost: next.cost.toLocaleString('en') }),
      t(why.key, why.params),
    );
  }
  return {
    kicker: `${t(`wonder.rank.${n.rank}`)} · ${n.townName}`,
    title,
    text: parts.join(' '),
    order:
      next && can
        ? t('cinematic.wonder.do', { what: stepOrder(n, next), price: stepPrice(next) })
        : null,
  };
}
