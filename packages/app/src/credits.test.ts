import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  DATA_CREDITS,
  PACKAGE_CREDIT,
  RUNTIME_CREDITS,
  TOOL_CREDITS,
  rollSections,
} from './credits.ts';

const root = new URL('../../../', import.meta.url);
const json = (path: string) =>
  JSON.parse(readFileSync(new URL(path, root), 'utf8')) as Record<string, unknown>;

/** Phase 8 acceptance: the credits list every licensed asset and dependency. */
describe('credits and licences', () => {
  const pkg = json('package.json') as {
    dependencies: Record<string, string>;
    devDependencies: Record<string, string>;
  };
  const rows = [...RUNTIME_CREDITS, ...TOOL_CREDITS];

  it('every dependency is credited, with the licence of the installed package', () => {
    const all = [...Object.keys(pkg.dependencies), ...Object.keys(pkg.devDependencies)].sort();
    for (const name of all) {
      const credit = PACKAGE_CREDIT[name];
      expect(credit, `${name} is not credited`).toBeDefined();
      const row = rows.find((r) => r.name === credit);
      expect(row, `${name}: no row "${credit}"`).toBeDefined();
      const installed = json(`node_modules/${name}/package.json`)['license'];
      expect(row!.licence, name).toBe(installed);
    }
  });

  it('bundled libraries are the runtime dependencies', () => {
    for (const name of Object.keys(pkg.dependencies))
      expect(RUNTIME_CREDITS.map((r) => r.name)).toContain(PACKAGE_CREDIT[name]);
  });

  it('every dataset in docs/ASSET_LICENSES.md that needs credit is credited', () => {
    const doc = readFileSync(new URL('docs/ASSET_LICENSES.md', root), 'utf8');
    expect(doc).toContain('Köppen');
    expect(DATA_CREDITS.some((d) => d.name.includes('Köppen') && d.licence === 'CC BY 4.0')).toBe(
      true,
    );
    expect(DATA_CREDITS.some((d) => d.name.startsWith('Natural Earth'))).toBe(true);
    expect(DATA_CREDITS.some((d) => d.name.startsWith('ETOPO'))).toBe(true);
  });

  it('the credits roll names every data set, picture, font, sound and package once', () => {
    const sections = rollSections((k) => k);
    const names = sections.flatMap((x) => x.rows.map((r) => r.name));
    for (const r of [...DATA_CREDITS, ...RUNTIME_CREDITS, ...TOOL_CREDITS])
      expect(
        names.filter((n) => n === r.name),
        r.name,
      ).toHaveLength(1);
    expect(DATA_CREDITS.every((d) => d.group)).toBe(true);
    expect(sections.map((x) => x.id)).toEqual([
      'made',
      'history',
      'map',
      'art',
      'font',
      'sound',
      'runtime',
      'tools',
    ]);
  });
});
