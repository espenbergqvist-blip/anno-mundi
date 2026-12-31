/**
 * Phase 12b: the key map. Every keyboard shortcut in the game is an action with one key the player
 * can change (Settings → Keys…), kept in this browser only (never in saves). A few keys are fixed:
 * Escape, Tab, Enter and Space move round the windows, and the arrow keys, = _ ? ` are second keys
 * for the actions listed in `aliases`.
 */
import { t } from '@anno/ui';

export type ActionGroup = 'map' | 'game' | 'windows' | 'select';

export interface ActionDef {
  id: string;
  group: ActionGroup;
  /** The key used until the player changes it (see `keyFromEvent` for the spelling). */
  defaultKey: string;
  /** Locale key of the action's name. */
  label: string;
  /** Fixed second keys that always work and cannot be given to another action. */
  aliases?: readonly string[];
}

export const ACTIONS = [
  { id: 'panUp', group: 'map', defaultKey: 'w', label: 'keys.action.panUp', aliases: ['ArrowUp'] },
  {
    id: 'panLeft',
    group: 'map',
    defaultKey: 'a',
    label: 'keys.action.panLeft',
    aliases: ['ArrowLeft'],
  },
  {
    id: 'panDown',
    group: 'map',
    defaultKey: 's',
    label: 'keys.action.panDown',
    aliases: ['ArrowDown'],
  },
  {
    id: 'panRight',
    group: 'map',
    defaultKey: 'd',
    label: 'keys.action.panRight',
    aliases: ['ArrowRight'],
  },
  { id: 'zoomIn', group: 'map', defaultKey: '+', label: 'keys.action.zoomIn', aliases: ['='] },
  { id: 'zoomOut', group: 'map', defaultKey: '-', label: 'keys.action.zoomOut', aliases: ['_'] },
  { id: 'rotateLeft', group: 'map', defaultKey: '[', label: 'keys.action.rotateLeft' },
  { id: 'rotateRight', group: 'map', defaultKey: ']', label: 'keys.action.rotateRight' },
  { id: 'tiltUp', group: 'map', defaultKey: 'PageUp', label: 'keys.action.tiltUp' },
  { id: 'tiltDown', group: 'map', defaultKey: 'PageDown', label: 'keys.action.tiltDown' },
  { id: 'political', group: 'map', defaultKey: 'p', label: 'keys.political' },
  { id: 'faithMap', group: 'map', defaultKey: 'q', label: 'keys.faithMap' },
  { id: 'relationsMap', group: 'map', defaultKey: '1', label: 'keys.relationsMap' },
  { id: 'cultureMap', group: 'map', defaultKey: '2', label: 'keys.cultureMap' },
  { id: 'trade', group: 'map', defaultKey: 'r', label: 'keys.trade' },
  { id: 'endTurn', group: 'game', defaultKey: 't', label: 'keys.endTurn' },
  { id: 'save', group: 'game', defaultKey: 'v', label: 'keys.action.save' },
  { id: 'settings', group: 'game', defaultKey: 'c', label: 'keys.action.settings' },
  { id: 'keys', group: 'game', defaultKey: 'h', label: 'keys.help', aliases: ['?'] },
  { id: 'debug', group: 'game', defaultKey: 'F3', label: 'keys.debug', aliases: ['`'] },
  { id: 'family', group: 'windows', defaultKey: 'f', label: 'keys.family' },
  { id: 'diplomacy', group: 'windows', defaultKey: 'g', label: 'keys.diplomacy' },
  { id: 'tech', group: 'windows', defaultKey: 'k', label: 'keys.tech' },
  { id: 'ambitions', group: 'windows', defaultKey: 'j', label: 'keys.ambitions' },
  { id: 'religion', group: 'windows', defaultKey: 'x', label: 'keys.religion' },
  { id: 'wonders', group: 'windows', defaultKey: 'z', label: 'keys.wonders' },
  { id: 'encyclopedia', group: 'windows', defaultKey: 'e', label: 'keys.encyclopedia' },
  { id: 'idle', group: 'windows', defaultKey: 'i', label: 'keys.idle' },
  { id: 'ledger', group: 'windows', defaultKey: 'l', label: 'keys.action.ledger' },
  { id: 'chronicle', group: 'windows', defaultKey: 'y', label: 'keys.action.chronicle' },
  { id: 'outliner', group: 'windows', defaultKey: 'o', label: 'keys.action.outliner' },
  { id: 'nextSettlement', group: 'select', defaultKey: '.', label: 'keys.action.nextSettlement' },
  { id: 'prevSettlement', group: 'select', defaultKey: ',', label: 'keys.action.prevSettlement' },
  { id: 'nextArmy', group: 'select', defaultKey: 'n', label: 'keys.action.nextArmy' },
  { id: 'prevArmy', group: 'select', defaultKey: 'b', label: 'keys.action.prevArmy' },
  { id: 'nextIdle', group: 'select', defaultKey: 'u', label: 'keys.action.nextIdle' },
  { id: 'moveArmy', group: 'select', defaultKey: 'm', label: 'keys.action.moveArmy' },
] as const satisfies readonly ActionDef[];

export type ActionId = (typeof ACTIONS)[number]['id'];
export type KeyMap = Readonly<Record<ActionId, string>>;

export const ACTION_IDS: readonly ActionId[] = ACTIONS.map((a) => a.id);
const DEFS: ReadonlyMap<string, ActionDef> = new Map(ACTIONS.map((a) => [a.id, a]));

export const DEFAULT_KEYMAP: KeyMap = Object.fromEntries(
  ACTIONS.map((a) => [a.id, a.defaultKey]),
) as Record<ActionId, string>;

/** Keys for moving round the windows: never shortcuts. */
export const RESERVED_KEYS: readonly string[] = ['Escape', 'Tab', 'Enter', ' '];
const ALIAS_KEYS: ReadonlyMap<string, ActionId> = new Map(
  ACTIONS.flatMap((a) =>
    ((a as ActionDef).aliases ?? []).map((k) => [k, a.id as ActionId] as const),
  ),
);
/** Keys that are never a key of their own (pressed together with another one). */
const IGNORED = new Set([
  'Shift',
  'Control',
  'Alt',
  'AltGraph',
  'Meta',
  'OS',
  'Fn',
  'CapsLock',
  'NumLock',
  'ScrollLock',
  'Dead',
  'Unidentified',
  'Process',
  'Compose',
]);

export function actionDef(id: string): ActionDef | undefined {
  return DEFS.get(id);
}

/** One spelling per key: single characters in lower case, named keys as the browser names them. */
export function keyFromEvent(e: { key: string }): string | null {
  const k = e.key;
  if (!k || IGNORED.has(k)) return null;
  return k.length === 1 ? k.toLowerCase() : k;
}

/** True when the player may give this key to an action. */
export function isAssignable(key: string): boolean {
  return (
    typeof key === 'string' &&
    key.length > 0 &&
    key.length <= 20 &&
    !IGNORED.has(key) &&
    !RESERVED_KEYS.includes(key) &&
    !ALIAS_KEYS.has(key) &&
    // One spelling only: letters are kept in lower case.
    (key.length > 1 || key === key.toLowerCase())
  );
}

/** The action a key (as spelt by `keyFromEvent`) stands for, or null. */
export function actionForKey(map: KeyMap, key: string | null): ActionId | null {
  if (!key) return null;
  for (const id of ACTION_IDS) if (map[id] === key) return id;
  return ALIAS_KEYS.get(key) ?? null;
}

/**
 * Gives `key` to action `id`. If another action had the key, the two swap keys (the other action
 * takes `id`'s old key), so no action is ever left without one. Null when the key cannot be used.
 */
export function assignKey(
  map: KeyMap,
  id: ActionId,
  key: string,
): { map: KeyMap; swapped: ActionId | null } | null {
  if (!isAssignable(key) || !DEFS.has(id)) return null;
  const other = ACTION_IDS.find((a) => a !== id && map[a] === key) ?? null;
  const next: Record<ActionId, string> = { ...map, [id]: key };
  if (other) next[other] = map[id];
  return { map: next, swapped: other };
}

/**
 * Validates a stored key map: unknown actions are dropped, missing or unusable keys take their
 * default, and if two actions would share a key the defaults come back whole. An action that is newer
 * than the stored map takes a free digit where the player has given its default key away.
 */
export function parseKeyMap(raw: unknown): KeyMap {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return DEFAULT_KEYMAP;
  const v = raw as Record<string, unknown>;
  const out = {} as Record<ActionId, string>;
  for (const id of ACTION_IDS) {
    const k = v[id];
    out[id] = typeof k === 'string' && isAssignable(k) ? k : DEFAULT_KEYMAP[id];
  }
  for (const id of ['relationsMap', 'cultureMap'] as const) {
    if (id in v || !ACTION_IDS.some((a) => a !== id && out[a] === out[id])) continue;
    const free = [...'1234567890'].find((d) => !ACTION_IDS.some((a) => out[a] === d));
    if (free) out[id] = free;
  }
  const used = new Set(Object.values(out));
  return used.size === ACTION_IDS.length ? out : DEFAULT_KEYMAP;
}

export const KEYMAP_STORAGE = 'anno-mundi.keys';

export function loadKeyMap(): KeyMap {
  try {
    const raw = window.localStorage.getItem(KEYMAP_STORAGE);
    return raw ? parseKeyMap(JSON.parse(raw)) : DEFAULT_KEYMAP;
  } catch {
    return DEFAULT_KEYMAP;
  }
}

export function saveKeyMap(map: KeyMap): void {
  try {
    window.localStorage.setItem(KEYMAP_STORAGE, JSON.stringify(map));
  } catch {
    // Storage blocked: the keys last for this visit only.
  }
}

const NAMED: Readonly<Record<string, string>> = {
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
  '-': '−',
};

/** How a key is written on screen: letters in capitals, named keys from the locale file. */
export function keyLabel(key: string): string {
  if (NAMED[key]) return NAMED[key];
  if (key.length === 1) return key.toUpperCase();
  const name = t(`keys.name.${key}`);
  return name === `keys.name.${key}` ? key : name;
}

/** An action's key and its fixed second key, e.g. "W / ↑". */
export function bindingLabel(map: KeyMap, id: ActionId): string {
  const aliases = DEFS.get(id)?.aliases ?? [];
  return [map[id], ...aliases].map(keyLabel).join(' / ');
}

/** The camera actions the map views handle themselves (pan, zoom, turn and tilt). */
export const CAMERA_ACTIONS = [
  'panUp',
  'panDown',
  'panLeft',
  'panRight',
  'zoomIn',
  'zoomOut',
  'rotateLeft',
  'rotateRight',
  'tiltUp',
  'tiltDown',
] as const satisfies readonly ActionId[];
