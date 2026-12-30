import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { gameDataFiles } from '../gameDataPlugin.ts';
import { publishGameData } from '../publishGameData.ts';
import { gameData } from './gameData.ts';
import * as checked from './staticData.ts';

/**
 * Speed pass 5: the published game reads its data from files made at build time instead of
 * checking /data at every start. Nothing may be different for it.
 */
const files = publishGameData(gameData);

/** As text, field order included; maps and sets too. The notes nobody sees are left out. */
function text(v: unknown): string {
  return JSON.stringify(v, (key, x: unknown) => {
    if (key === 'fieldProvenance') return undefined;
    if (x instanceof Map) return { map: [...x] };
    if (x instanceof Set) return { set: [...x] };
    if (ArrayBuffer.isView(x)) return { bytes: [...(x as Uint8Array)] };
    return x === undefined ? 'undefined' : x;
  });
}

/** staticData.ts as the published page or worker has it: read from the files, by the same code. */
async function published(part: 'page' | 'worker'): Promise<typeof checked> {
  vi.resetModules();
  vi.doMock('./dataFiles.ts', () => ({
    DATA_FILES: { shared: 'data-1.json', rules: 'lanes-1.json', failed: '' },
  }));
  vi.doMock('./gameData.ts', () => import('./gameDataFile.ts'));
  const asked: string[] = [];
  vi.stubGlobal('fetch', (url: URL) => {
    const name = url.pathname.split('/').pop()!;
    asked.push(name);
    return Promise.resolve(new Response(name === 'data-1.json' ? files.shared : files.rules));
  });
  const { loadGameData } = await import('./loadGameData.ts');
  await loadGameData(part === 'worker');
  expect(asked).toEqual(part === 'worker' ? ['data-1.json', 'lanes-1.json'] : ['data-1.json']);
  return import('./staticData.ts');
}
/** The exports whose content differs from what the checkers give. */
function different(a: typeof checked): string[] {
  const names = Object.keys(checked) as (keyof typeof checked)[];
  expect(Object.keys(a).sort()).toEqual([...names].sort());
  expect(names.length).toBeGreaterThan(50);
  return names.filter((n) => typeof checked[n] !== 'function' && text(a[n]) !== text(checked[n]));
}

afterEach(() => {
  vi.doUnmock('./dataFiles.ts');
  vi.doUnmock('./gameData.ts');
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe('the published game data', { timeout: 60_000 }, () => {
  it('is for the worker what the checkers give, list by list, in the same order', async () => {
    const worker = await published('worker');
    expect(worker.settlements).not.toBe(checked.settlements);
    expect(different(worker)).toEqual([]);
    expect(worker.regions.seaLanes.length).toBeGreaterThan(10_000);
    // The world the rules play in, built from either.
    expect(text(worker.buildGameWorld()) === text(checked.buildGameWorld())).toBe(true);
    // (That the comparison would notice.)
    expect('fieldProvenance' in checked.settlements[0]!).toBe(true);
    expect('fieldProvenance' in worker.settlements[0]!).toBe(false);
    worker.units[0]!.name += ' ';
    expect(different(worker)).toContain('units');
  });

  it('is the same for the page, but for the neighbours and sea lanes, which are not there', async () => {
    const page = await published('page');
    expect(different(page)).toEqual(['regions']);
    expect(page.regions.adjacency).toBe(null);
    expect(page.regions.seaLanes).toBe(null);
    const { regions } = checked;
    expect(text(page.regions)).toBe(text({ ...regions, adjacency: null, seaLanes: null }));
  });

  it('must be read before it is asked for', async () => {
    vi.resetModules();
    await expect(import('./gameDataFile.ts')).rejects.toThrow('asked for before it was read');
  });

  it('refuses whatever JSON would change on the way', () => {
    const withValue = (value: unknown) =>
      publishGameData({ ...gameData, resources: [{ value }] as never });
    expect(() => withValue(3)).not.toThrow();
    for (const bad of [undefined, NaN, Infinity, -0, new Map(), new Date(0), () => 1])
      expect(() => withValue(bad)).toThrow('shared.resources[0].value');
  });

  /** The build itself: it runs gameData.ts apart from everything else, and must get the same. */
  it('is what the build writes and names in the scripts', { timeout: 120_000 }, async () => {
    const written = new Map<string, string>();
    const emitFile = (f: { fileName: string; source: string }) => written.set(f.fileName, f.source);
    const page = gameDataFiles('page');
    const worker = gameDataFiles('worker');
    type Hook = (this: { emitFile: typeof emitFile }, id?: string) => Promise<string | null>;
    const run = (hook: unknown, id?: string) => (hook as Hook).call({ emitFile }, id);
    await run(page.buildStart);
    await run(page.generateBundle);
    await run(worker.generateBundle);
    const names = [...written.keys()];
    expect(names).toHaveLength(2);
    expect(names[0]).toMatch(/^assets\/data-[0-9a-f]{8}\.json$/);
    expect(names[1]).toMatch(/^assets\/lanes-[0-9a-f]{8}\.json$/);
    expect(written.get(names[0]!) === files.shared).toBe(true);
    expect(written.get(names[1]!) === files.rules).toBe(true);
    const at = (f: string) => join(import.meta.dirname, f);
    for (const part of [page, worker]) {
      const named = await run(part.load, at('dataFiles.ts'));
      for (const n of names) expect(named).toContain(`"${n.split('/')[1]}"`);
      expect(named).toContain('could not be loaded: {reason}');
      expect(await run(part.load, at('gameData.ts'))).toContain('./gameDataFile.ts');
      expect(await run(part.load, at('staticData.ts'))).toBe(null);
    }
  });
});

/** They are not in the published data, so a window that showed them would work only here. */
it('nothing in the game reads the source notes per field of a town', () => {
  const root = join(import.meta.dirname, '../../..');
  const readers = readdirSync(join(root, 'packages'), { recursive: true, encoding: 'utf8' })
    .filter((f) => /[\\/]src[\\/].*(?<!\.test)\.tsx?$/.test(f) && !f.includes('node_modules'))
    .filter((f) => readFileSync(join(root, 'packages', f), 'utf8').includes('fieldProvenance'))
    .map((f) => f.split('\\').join('/'));
  expect(readers.sort()).toEqual(['sim/src/data/schemas.ts', 'sim/src/testing/fixtures.ts']);
});
