import { execSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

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
  return {
    name: 'anno-service-worker',
    apply: 'build',
    configResolved(c) {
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
    },
  };
}

/**
 * Phase 19: the sea lanes and neighbour lists (the bulk of regions.json) are used by the rules
 * only, which run in the worker. The page's own copy leaves them out (null, so that any use of
 * them there would fail at once); the worker is bundled apart, without this plugin.
 */
function pageWithoutLanes(): Plugin {
  return {
    name: 'anno-page-without-lanes',
    apply: 'build',
    enforce: 'pre',
    transform(code, id) {
      if (!id.split('?')[0]!.endsWith('data/map/regions.json')) return null;
      const all = JSON.parse(code) as Record<string, unknown>;
      return {
        code: JSON.stringify({ ...all, adjacency: null, seaLanes: null }),
        map: { mappings: '' },
      };
    },
  };
}

/**
 * Speed pass 4: the page asked for the map's files only when its own large script had been read and
 * run, and then for one after the other. This small script names them at once, so that they arrive
 * beside it. Who has chosen the 2D map is spared the files of the 3D map. (The names and the kind
 * of request must be those of the later requests, or a file would be fetched twice.)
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
        const map3d = Object.values(ctx.bundle ?? {}).find(
          (f) => f.type === 'chunk' && f.isDynamicEntry && /render3d/.test(f.facadeModuleId ?? ''),
        );
        if (!map3d) throw new Error('early files: the 3D map has no script of its own');
        const always = [find(/tiles\.bin.*\.gz$/)];
        const for3d = [
          find(/relief\.bin.*\.gz$/),
          find(/coast\.bin.*\.gz$/),
          find(/mountains.*\.bin$/),
        ];
        const code = `(()=>{let m;try{m=JSON.parse(localStorage.getItem('anno-mundi.settings')||'{}').map}catch{}
const add=(h,r)=>{const l=document.createElement('link');l.rel=r;if(r==='preload')l.as='fetch';l.crossOrigin='anonymous';l.fetchPriority='low';l.href=h;document.head.append(l)};
for(const h of ${JSON.stringify(always)})add(h,'preload');
if(m!=='2d'){for(const h of ${JSON.stringify(for3d)})add(h,'preload');add(${JSON.stringify(`./${map3d.fileName}`)},'modulepreload')}})()`;
        return [{ tag: 'script', children: code, injectTo: 'head' }];
      },
    },
  };
}

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  base: './',
  plugins: [react(), licences(), serviceWorker(), pageWithoutLanes(), earlyFiles()],
  define: { __GAME_VERSION__: JSON.stringify(gameVersion()) },
  server: { port: 5173, fs: { allow: [root] } },
  preview: { port: 4173 },
  worker: { format: 'es' },
  build: {
    outDir: fileURLToPath(new URL('../../dist', import.meta.url)),
    emptyOutDir: true,
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 1500,
  },
});
