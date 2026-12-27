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
export function orderLabel(order: {
  total: number;
  contentBp?: number;
  petrifiedTurns?: number;
  outnumbered?: boolean;
}): string {
  const total = order.total;
  if (order.contentBp !== undefined && total >= order.contentBp) return t('econ.order.content');
  if (total >= 8000) return t('econ.order.normal');
  if (total >= 6000) return t('econ.order.slow');
  // Petrified (after a massacre) or held by more soldiers than it has people: however low the
  // order, the town can't revolt.
  if (total >= 3000 || order.petrifiedTurns || order.outnumbered) return t('econ.order.riot');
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

/** "place of worship", "governor", or for priests their title and number: "Priest × 2". */
export function faithSource(p: {
  source: string;
  people?: { n: number; kind: string | null };
}): string {
  if (!p.people) return t(`faith.source.${p.source}`);
  const kind = p.people.kind ?? t('agent.kind.cleric');
  return p.people.n === 1 ? kind : t('faith.source.clerics', { kind, n: p.people.n });
}

/** An agent's kind in words; a cleric is called what its faith calls it. */
export function agentKindLabel(a: { kind: string; clericName: string | null }): string {
  return a.kind === 'cleric' && a.clericName ? a.clericName : t(`agent.kind.${a.kind}`);
}
