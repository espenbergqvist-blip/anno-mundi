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

/**
 * Review Q17: texts name keys as {key.diplomacy}, filled from the player's own key map, so a
 * rebound key never leaves stale help text. The app sets the names whenever the map changes.
 */
let keyNames: Readonly<Record<string, string>> = {};
export function setKeyNames(names: Readonly<Record<string, string>>): void {
  keyNames = names;
}

/** Looks up a player-facing string and fills {placeholders}. Missing keys show the key itself. */
export function t(key: string, params: Readonly<Record<string, string | number>> = {}): string {
  const template = strings[key] ?? key;
  const out = template.replace(/\{([\w.]+)\}/g, (_, name: string) =>
    name.startsWith('key.')
      ? (keyNames[name.slice(4)] ?? name.slice(4, 5).toUpperCase())
      : String(params[name] ?? `{${name}}`),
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

/**
 * Owner request (23 December 2026): when the walls can be stormed. `mine` words it for the
 * besieger ("you can storm"), otherwise for the town's side ("the besiegers can storm").
 */
export function stormInText(turns: number, mine: boolean): string {
  const who = mine ? 'mine' : 'theirs';
  if (turns <= 0) return t(`siege.stormNow.${who}`);
  return turns === 1 ? t(`siege.stormInOne.${who}`) : t(`siege.stormIn.${who}`, { turns });
}

/** The siege window's line on siege works and when the walls can be stormed. */
export function stormLine(siege: {
  equipment: number;
  stormIn?: number;
  worksNeeded?: number;
  byYou?: boolean;
}): string {
  const when = stormInText(siege.stormIn ?? 0, !!siege.byYou);
  if (!siege.worksNeeded) return when.charAt(0).toUpperCase() + when.slice(1);
  return `${t('siege.works', { have: Math.min(siege.equipment, siege.worksNeeded), needed: siege.worksNeeded })} · ${when}`;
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
