import { describe, expect, it } from 'vitest';
import en from '../../../locales/en.json';
import {
  ACTIONS,
  ACTION_IDS,
  DEFAULT_KEYMAP,
  RESERVED_KEYS,
  actionForKey,
  assignKey,
  bindingLabel,
  isAssignable,
  keyFromEvent,
  keyLabel,
  parseKeyMap,
} from './keymap.ts';

const strings: Record<string, string> = en;

describe('key map (Phase 12b)', () => {
  it('gives every action its own default key, none of them reserved or a fixed second key', () => {
    const keys = ACTION_IDS.map((id) => DEFAULT_KEYMAP[id]);
    expect(new Set(keys).size).toBe(keys.length);
    for (const k of keys) expect(isAssignable(k), k).toBe(true);
    const aliases = ACTIONS.flatMap((a) => ('aliases' in a ? [...a.aliases] : []));
    expect(new Set(aliases).size).toBe(aliases.length);
    for (const k of aliases) expect(keys).not.toContain(k);
  });

  it('names every action in the locale file', () => {
    for (const a of ACTIONS) expect(strings[a.label], a.id).toBeTruthy();
    expect(ACTIONS.length).toBe(new Set(ACTION_IDS).size);
  });

  it('keeps the old shortcuts as defaults', () => {
    expect(actionForKey(DEFAULT_KEYMAP, 't')).toBe('endTurn');
    expect(actionForKey(DEFAULT_KEYMAP, 'p')).toBe('political');
    expect(actionForKey(DEFAULT_KEYMAP, 'f')).toBe('family');
    expect(actionForKey(DEFAULT_KEYMAP, 'g')).toBe('diplomacy');
    expect(actionForKey(DEFAULT_KEYMAP, 'k')).toBe('tech');
    expect(actionForKey(DEFAULT_KEYMAP, 'e')).toBe('encyclopedia');
    expect(actionForKey(DEFAULT_KEYMAP, 'h')).toBe('keys');
    expect(actionForKey(DEFAULT_KEYMAP, '?')).toBe('keys');
    expect(actionForKey(DEFAULT_KEYMAP, 'F3')).toBe('debug');
    expect(actionForKey(DEFAULT_KEYMAP, '`')).toBe('debug');
    expect(actionForKey(DEFAULT_KEYMAP, 'ArrowUp')).toBe('panUp');
    expect(actionForKey(DEFAULT_KEYMAP, '=')).toBe('zoomIn');
    expect(actionForKey(DEFAULT_KEYMAP, '9')).toBe(null);
    expect(actionForKey(DEFAULT_KEYMAP, null)).toBe(null);
  });

  it('spells keys one way: letters in lower case, modifier keys alone are no key', () => {
    expect(keyFromEvent({ key: 'T' })).toBe('t');
    expect(keyFromEvent({ key: 'F3' })).toBe('F3');
    expect(keyFromEvent({ key: 'Shift' })).toBe(null);
    expect(keyFromEvent({ key: 'Dead' })).toBe(null);
    expect(keyLabel('t')).toBe('T');
    expect(keyLabel('PageUp')).toBe('Page Up');
    expect(keyLabel('ArrowLeft')).toBe('←');
    expect(bindingLabel(DEFAULT_KEYMAP, 'panUp')).toBe('W / ↑');
  });

  it('refuses reserved keys', () => {
    for (const k of RESERVED_KEYS) expect(assignKey(DEFAULT_KEYMAP, 'endTurn', k)).toBe(null);
    expect(assignKey(DEFAULT_KEYMAP, 'endTurn', 'ArrowUp')).toBe(null);
    expect(assignKey(DEFAULT_KEYMAP, 'endTurn', 'T')).toBe(null);
  });

  it('gives a free key without touching the others', () => {
    const r = assignKey(DEFAULT_KEYMAP, 'endTurn', '9')!;
    expect(r.swapped).toBe(null);
    expect(r.map.endTurn).toBe('9');
    expect(actionForKey(r.map, 't')).toBe(null);
    for (const id of ACTION_IDS) if (id !== 'endTurn') expect(r.map[id]).toBe(DEFAULT_KEYMAP[id]);
  });

  it('swaps keys when the new key belongs to another action', () => {
    const r = assignKey(DEFAULT_KEYMAP, 'endTurn', 'p')!;
    expect(r.swapped).toBe('political');
    expect(r.map.endTurn).toBe('p');
    expect(r.map.political).toBe('t');
    const keys = ACTION_IDS.map((id) => r.map[id]);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('validates a stored key map and falls back to the defaults', () => {
    expect(parseKeyMap(null)).toBe(DEFAULT_KEYMAP);
    expect(parseKeyMap('t')).toBe(DEFAULT_KEYMAP);
    expect(parseKeyMap([1, 2])).toBe(DEFAULT_KEYMAP);
    // Unknown actions are dropped; bad keys take their default.
    const m = parseKeyMap({ endTurn: '9', family: 'Escape', tech: 7, nonsense: '9' });
    expect(m.endTurn).toBe('9');
    expect(m.family).toBe('f');
    expect(m.tech).toBe('k');
    expect('nonsense' in m).toBe(false);
    // A swapped pair is kept.
    const swapped = assignKey(DEFAULT_KEYMAP, 'endTurn', 'p')!.map;
    expect(parseKeyMap(JSON.parse(JSON.stringify(swapped)))).toEqual(swapped);
    // A map stored before the maps of relations and cultures came, with 1 given away: nothing is lost.
    const old: Record<string, string> = { ...DEFAULT_KEYMAP, endTurn: '1' };
    delete old['relationsMap'];
    delete old['cultureMap'];
    const kept = parseKeyMap(old);
    expect(kept.endTurn).toBe('1');
    expect(kept.cultureMap).toBe('2');
    expect(kept.relationsMap).toBe('3');
    // Two actions on one key: the defaults come back whole.
    expect(parseKeyMap({ endTurn: 'p' })).toBe(DEFAULT_KEYMAP);
  });
});
