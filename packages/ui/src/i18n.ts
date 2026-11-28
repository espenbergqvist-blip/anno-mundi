import en from '../../../locales/en.json';

const strings: Readonly<Record<string, string>> = en;

/** Looks up a player-facing string and fills {placeholders}. Missing keys show the key itself. */
export function t(key: string, params: Readonly<Record<string, string | number>> = {}): string {
  const template = strings[key] ?? key;
  return template.replace(/\{(\w+)\}/g, (_, name: string) => String(params[name] ?? `{${name}}`));
}

export function hasKey(key: string): boolean {
  return key in strings;
}
