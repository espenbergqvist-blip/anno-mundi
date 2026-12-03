/**
 * Templates (Phase 15b; Build Prompt v3, Pillar F item 4): named building orders and army make-ups,
 * kept in this browser (like the key map), so they carry from game to game. Applying one issues
 * ordinary commands; what cannot be done is skipped and said why.
 */
export interface Template {
  id: string;
  name: string;
  kind: 'build' | 'army';
  /** Building chains in order (build), or unit ids, one per unit (army). */
  items: string[];
}

const KEY = 'anno-mundi.templates';
export const MAX_TEMPLATES = 40;

function valid(v: unknown): v is Template {
  const t = v as Template;
  return (
    !!t &&
    typeof t.id === 'string' &&
    typeof t.name === 'string' &&
    (t.kind === 'build' || t.kind === 'army') &&
    Array.isArray(t.items) &&
    t.items.every((x) => typeof x === 'string')
  );
}

export function loadTemplates(): Template[] {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return [];
    const list = JSON.parse(raw) as unknown;
    return Array.isArray(list) ? list.filter(valid).slice(0, MAX_TEMPLATES) : [];
  } catch {
    return [];
  }
}

export function saveTemplates(list: readonly Template[]): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX_TEMPLATES)));
  } catch {
    // Storage blocked: templates last for this visit only.
  }
}

/** Adds a template (a new one with the same name and kind replaces the old). */
export function addTemplate(list: readonly Template[], t: Omit<Template, 'id'>): Template[] {
  const name = t.name.trim().slice(0, 40) || 'Template';
  const rest = list.filter((x) => !(x.kind === t.kind && x.name === name));
  const id = `${t.kind}:${name}`;
  return [...rest, { ...t, name, id }].slice(-MAX_TEMPLATES);
}

export const removeTemplate = (list: readonly Template[], id: string) =>
  list.filter((x) => x.id !== id);

/** The units an army template still needs, given the units a town has and is training. */
export function missingUnits(template: readonly string[], have: readonly string[]): string[] {
  const left = new Map<string, number>();
  for (const u of have) left.set(u, (left.get(u) ?? 0) + 1);
  const out: string[] = [];
  for (const u of template) {
    const n = left.get(u) ?? 0;
    if (n > 0) left.set(u, n - 1);
    else out.push(u);
  }
  return out;
}
