import en from '../../../locales/en.json';

const strings: Readonly<Record<string, string>> = en;

/**
 * Phase 12b (brief v3 Pillar C.9): a test language. 'long' makes every text 40% longer and wraps
 * it in ⟦ ⟧, so cut-off or overflowing text shows; set from `?pseudo=long` by the app.
 */
let pseudo: 'long' | null = null;
export function setPseudoLocale(mode: 'long' | null): void {
  pseudo = mode;
}

/** Looks up a player-facing string and fills {placeholders}. Missing keys show the key itself. */
export function t(key: string, params: Readonly<Record<string, string | number>> = {}): string {
  const template = strings[key] ?? key;
  const out = template.replace(/\{(\w+)\}/g, (_, name: string) =>
    String(params[name] ?? `{${name}}`),
  );
  return pseudo === 'long' ? `⟦${out}${'~'.repeat(Math.ceil(out.length * 0.4))}⟧` : out;
}

export function hasKey(key: string): boolean {
  return key in strings;
}

/** Phase 17b (N4): "Food lasts 3 more turns", or how soon a starving town gives in. */
/** How a town's order reads: content, calm, restless, unrest or rebellious. */
export function orderLabel(order: { total: number; contentBp?: number }): string {
  const total = order.total;
  if (order.contentBp !== undefined && total >= order.contentBp) return t('econ.order.content');
  if (total >= 8000) return t('econ.order.normal');
  if (total >= 6000) return t('econ.order.slow');
  if (total >= 3000) return t('econ.order.riot');
  return t('econ.order.revolt');
}

export function siegeFoodText(siege: { suppliesLeft: number; surrenderIn: number }): string {
  if (siege.suppliesLeft > 0)
    return siege.suppliesLeft === 1
      ? t('siege.foodOne')
      : t('siege.food', { turns: siege.suppliesLeft });
  return siege.surrenderIn === 1
    ? t('siege.starvingOne')
    : t('siege.starving', { turns: siege.surrenderIn });
}
