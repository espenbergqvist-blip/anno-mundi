import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SOUND_EVENTS } from '@anno/audio';

// Phase 16b: every sound the interface asks for by name must exist. An unknown name in a
// data-sound attribute would quietly fall back to the plain click, so a typo would go unnoticed.
const ROOTS = ['../../ui/src', '.'].map((p) => join(import.meta.dirname, p));

function sources(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir).sort()) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...sources(p));
    else if (/\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name)) out.push(p);
  }
  return out;
}

describe('sounds the interface asks for', () => {
  const files = ROOTS.flatMap(sources);
  const named = new Map<string, string>();
  for (const f of files) {
    const text = readFileSync(f, 'utf8');
    for (const m of text.matchAll(/data-sound=\{?["']([^"']+)["']/g)) named.set(m[1]!, f);
    for (const m of text.matchAll(/audio\.play\(\s*["']([^"']+)["']/g)) named.set(m[1]!, f);
  }

  it('finds the named sounds (the scan itself works)', () => {
    expect(files.length).toBeGreaterThan(20);
    expect([...named.keys()]).toEqual(expect.arrayContaining(['open', 'close', 'endTurn']));
  });

  it('every data-sound and every audio.play name is a sound event', () => {
    const known = new Set<string>(SOUND_EVENTS);
    const unknown = [...named].filter(([n]) => !known.has(n)).map(([n, f]) => `${n} in ${f}`);
    expect(unknown).toEqual([]);
  });
});
