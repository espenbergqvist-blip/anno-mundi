import { describe, expect, it } from 'vitest';
import { addTemplate, missingUnits, removeTemplate } from './templates.ts';

describe('templates (Phase 15b)', () => {
  it('a new template with the same name and kind replaces the old one', () => {
    let list = addTemplate([], { name: 'Trade town', kind: 'build', items: ['markets'] });
    list = addTemplate(list, { name: 'Trade town', kind: 'build', items: ['markets', 'ports'] });
    list = addTemplate(list, { name: 'Trade town', kind: 'army', items: ['a'] });
    expect(list).toHaveLength(2);
    expect(list.find((t) => t.kind === 'build')!.items).toEqual(['markets', 'ports']);
    expect(removeTemplate(list, 'army:Trade town')).toHaveLength(1);
  });

  it('names are trimmed and never empty', () => {
    expect(addTemplate([], { name: '   ', kind: 'build', items: [] })[0]!.name).toBe('Template');
  });

  it('recruit to template: only the units still missing', () => {
    expect(missingUnits(['spear', 'spear', 'bow', 'horse'], ['spear', 'bow', 'bow'])).toEqual([
      'spear',
      'horse',
    ]);
    expect(missingUnits(['spear'], ['spear', 'spear'])).toEqual([]);
  });
});
