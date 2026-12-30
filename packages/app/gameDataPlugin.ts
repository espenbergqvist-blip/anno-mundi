import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { normalizePath, runnerImport, type Plugin } from 'vite';
import { publishGameData } from './publishGameData.ts';
import type * as GameDataModule from './src/gameData.ts';

const here = (f: string) => normalizePath(fileURLToPath(new URL(f, import.meta.url)));

interface DataFile {
  name: string;
  text: string;
}

/** Runs gameData.ts, which reads and checks /data, and writes down what comes out. */
async function make(): Promise<{ shared: DataFile; rules: DataFile }> {
  const { module } = await runnerImport<typeof GameDataModule>(here('./src/gameData.ts'), {
    root: here('../..'),
    logLevel: 'warn',
    // Our own packages are TypeScript: Vite must read them too, not Node.
    environments: { inline: { resolve: { noExternal: [/^@anno\//] } } },
  });
  const { shared, rules } = publishGameData(module.gameData);
  // The name tells the content, as with every other file in assets/: it is stored for good.
  const file = (name: string, text: string): DataFile => ({
    name: `${name}-${createHash('sha256').update(text).digest('hex').slice(0, 8)}.json`,
    text,
  });
  return { shared: file('data', shared), rules: file('lanes', rules) };
}
let made: ReturnType<typeof make> | null = null;

/**
 * Speed pass 5: the published game reads its data already checked. The page and the worker used
 * to carry all of /data in their scripts and check it at every start; now the build does that once
 * (and fails if it cannot), writes assets/data-*.json and assets/lanes-*.json, and lets both read
 * them. The page and the worker are bundled apart: each needs this plugin, the page's one writes
 * the files. In development nothing changes.
 */
export function gameDataFiles(part: 'page' | 'worker'): Plugin {
  return {
    name: `anno-game-data-${part}`,
    apply: 'build',
    enforce: 'pre',
    async buildStart() {
      if (part === 'page') made = null;
      await (made ??= make());
    },
    async load(id) {
      const file = id.split('?')[0]!;
      if (file === here('./src/gameData.ts'))
        return `export { gameData } from './gameDataFile.ts';`;
      if (file !== here('./src/dataFiles.ts')) return null;
      const { shared, rules } = await (made ??= make());
      const texts = JSON.parse(readFileSync(here('../../locales/en.json'), 'utf8')) as Record<
        string,
        string
      >;
      const names = { shared: shared.name, rules: rules.name, failed: texts['app.loadFailed'] };
      return `export const DATA_FILES = ${JSON.stringify(names)};`;
    },
    async generateBundle() {
      if (part !== 'page') return;
      const { shared, rules } = await (made ??= make());
      for (const f of [shared, rules])
        this.emitFile({ type: 'asset', fileName: `assets/${f.name}`, source: f.text });
    },
  };
}
