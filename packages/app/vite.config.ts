import { execSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import react from '@vitejs/plugin-react';
import { defineConfig, type HtmlTagDescriptor, type Plugin } from 'vite';
import { gameDataFiles } from './gameDataPlugin.ts';
import { sacredPlaces } from './sacredPlacesPlugin.ts';

const root = fileURLToPath(new URL('../..', import.meta.url));

function gameVersion(): string {
  if (process.env['GITHUB_SHA']) return process.env['GITHUB_SHA'].slice(0, 7);
  try {
    return execSync('git rev-parse --short HEAD', { cwd: root }).toString().trim();
  } catch {
    return 'dev';
  }
}

/** Full licence texts of every bundled library (Phase 8 credits), served as licenses.txt. */
function licenceTexts(): string {
  const pkg = JSON.parse(readFileSync(`${root}package.json`, 'utf8')) as {
    dependencies: Record<string, string>;
  };
  const parts = Object.keys(pkg.dependencies)
    .sort()
    .map((name) => {
      const meta = JSON.parse(readFileSync(`${root}node_modules/${name}/package.json`, 'utf8')) as {
        version: string;
        license: string;
      };
      const text = readFileSync(`${root}node_modules/${name}/LICENSE`, 'utf8').trim();
      return `${name} ${meta.version} (${meta.license})\n${'='.repeat(60)}\n${text}\n`;
    });
  return `Anno Mundi bundles these libraries. Their licences follow.\n\n${parts.join('\n')}`;
}

function licences(): Plugin {
  return {
    name: 'anno-licences',
    configureServer(server) {
      server.middlewares.use('/licenses.txt', (_req, res) => {
        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        res.end(licenceTexts());
      });
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'licenses.txt', source: licenceTexts() });
    },
  };
}

/**
 * Phase 16a: writes sw.js (the offline service worker) after the build, with the build's version
 * and the list of files the game needs to start. Pictures (art/) and music (audio/) are left out:
 * the worker stores them as they are used.
 */
function serviceWorker(): Plugin {
  let outDir = '';
  let base = '';
  return {
    name: 'anno-service-worker',
    apply: 'build',
    configResolved(c) {
      ({ base } = c);
      outDir = c.build.outDir;
    },
    writeBundle() {
      const files: string[] = [];
      // Pictures and music (other than the list of recordings) are stored as they are used.
      const keep = (rel: string) =>
        rel !== 'sw.js' &&
        !rel.endsWith('.txt') &&
        (rel.startsWith('audio/') ? rel.endsWith('.json') : !rel.startsWith('art/'));
      const walk = (dir: string) => {
        for (const name of readdirSync(dir)) {
          const full = join(dir, name);
          const rel = relative(outDir, full).split('\\').join('/');
          if (statSync(full).isDirectory()) walk(full);
          else if (keep(rel)) files.push(`./${rel}`);
        }
      };
      walk(outDir);
      files.sort();
      const src = readFileSync(fileURLToPath(new URL('./sw/sw.js', import.meta.url)), 'utf8')
        .replace('__VERSION__', gameVersion())
        .replace('__SHELL__', JSON.stringify(['./', ...files]));
      writeFileSync(join(outDir, 'sw.js'), src);
      // Speed pass 5: a browser stores a version only with the page that belongs to it (`isOwnPage` in
      // sw.js). If the page named a file that is not in the list, no player would ever get this version
      // or a later one: such a build must not go out.
      const page = readFileSync(join(outDir, 'index.html'), 'utf8');
      const location = new URL(`${base}sw.js`, 'https://site.invalid/').href;
      const self = { location, addEventListener() {} };
      if (!runInNewContext(`${src};isOwnPage(page)`, { URL, self, page }))
        throw new Error('index.html names a file under assets/ that sw.js does not store');
    },
  };
}

/**
 * Speed pass 4: the page asked for the map's files only when its own large script had been read and
 * run, and then for one after the other. This small script names them at once, so that they arrive
 * beside it. Who has chosen the 2D map is spared the files of the 3D map. (The names and the kind
 * of request must be those of the later requests, or a file would be fetched twice.)
 * Speed pass 5: so are the large script itself, which the page's small first script asks for, the
 * game's data, which both need before anything else, and the script of the 2D map for those who
 * have chosen it (and for them alone).
 */
function earlyFiles(): Plugin {
  return {
    name: 'anno-early-files',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(_html, ctx) {
        const names = Object.keys(ctx.bundle ?? {});
        const find = (re: RegExp): string => {
          const name = names.find((n) => re.test(n));
          if (!name) throw new Error(`early files: nothing matches ${re}`);
          return `./${name}`;
        };
        const script = (re: RegExp) => {
          for (const f of Object.values(ctx.bundle ?? {}))
            if (f.type === 'chunk' && f.isDynamicEntry && re.test(f.facadeModuleId ?? '')) return f;
          throw new Error(`early files: no script of its own for ${re}`);
        };
        const map3d = script(/render3d/);
        const map2d = script(/render\/src\/mapView\.ts$/);
        const main = script(/app\/src\/main\.tsx$/);
        const link = (attrs: Record<string, string | boolean>): HtmlTagDescriptor => ({
          tag: 'link',
          attrs: { ...attrs, crossorigin: true },
          injectTo: 'head',
        });
        const first = [main.fileName, ...main.imports.filter((f) => f !== ctx.chunk?.fileName)];
        const always = [find(/tiles\.bin.*\.gz$/)];
        const for3d = [
          find(/relief\.bin.*\.gz$/),
          find(/coast\.bin.*\.gz$/),
          find(/mountains\.bin.*\.gz$/),
        ];
        /** A map's script and those it brings along, but for the ones that come in any case. */
        const scripts = (m: typeof main) =>
          JSON.stringify(
            [m.fileName, ...m.imports]
              .filter((f) => !first.includes(f) && f !== ctx.chunk?.fileName)
              .map((f) => `./${f}`),
          );
        const code = `(()=>{let m;try{m=JSON.parse(localStorage.getItem('anno-mundi.settings')||'{}').map}catch{}
const add=(h,r)=>{const l=document.createElement('link');l.rel=r;if(r==='preload')l.as='fetch';l.crossOrigin='anonymous';l.fetchPriority='low';l.href=h;document.head.append(l)};
for(const h of ${JSON.stringify(always)})add(h,'preload');
if(m!=='2d')for(const h of ${JSON.stringify(for3d)})add(h,'preload');
for(const h of m==='2d'?${scripts(map2d)}:${scripts(map3d)})add(h,'modulepreload')})()`;
        return [
          ...first.map((f) => link({ rel: 'modulepreload', href: `./${f}` })),
          link({ rel: 'preload', as: 'fetch', href: find(/assets\/data-.*\.json$/) }),
          { tag: 'script', children: code, injectTo: 'head' },
        ];
      },
    },
  };
}

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  base: './',
  plugins: [
    react(),
    licences(),
    serviceWorker(),
    gameDataFiles('page'),
    sacredPlaces(),
    earlyFiles(),
  ],
  define: { __GAME_VERSION__: JSON.stringify(gameVersion()) },
  server: { port: 5173, fs: { allow: [root] } },
  preview: { port: 4173 },
  worker: { format: 'es', plugins: () => [gameDataFiles('worker'), sacredPlaces()] },
  build: {
    outDir: fileURLToPath(new URL('../../dist', import.meta.url)),
    emptyOutDir: true,
    assetsInlineLimit: 0,
    // One style sheet, named by the page itself: the large script is fetched by a small first one
    // (entry.ts), and its styles would otherwise be asked for only then.
    cssCodeSplit: false,
    chunkSizeWarningLimit: 1500,
  },
});
