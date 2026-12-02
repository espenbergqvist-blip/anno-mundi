import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseTermLinks } from './Term.tsx';

const en = JSON.parse(
  readFileSync(new URL('../../../../locales/en.json', import.meta.url), 'utf8'),
) as Record<string, string>;

describe('glossary terms', () => {
  it('splits text into plain parts and [[term]] links', () => {
    const parts = parseTermLinks('Raise [[order|public order]] or pay [[upkeep]].');
    expect(parts[0]).toBe('Raise ');
    expect(parts[1]).toEqual({ id: 'order', text: 'public order' });
    expect(parts[3]).toMatchObject({ id: 'upkeep' });
    expect(parts[4]).toBe('.');
  });
  it('every term named in a glossary text has its own title and text', () => {
    const missing: string[] = [];
    for (const [k, v] of Object.entries(en))
      if (k.startsWith('term.') && k.endsWith('.body'))
        for (const m of v.matchAll(/\[\[([^\]|]+)/g))
          if (!en[`term.${m[1]}.title`] || !en[`term.${m[1]}.body`]) missing.push(`${k} → ${m[1]}`);
    expect(missing).toEqual([]);
  });
});
