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
