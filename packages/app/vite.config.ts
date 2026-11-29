import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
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

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  base: './',
  plugins: [react(), licences()],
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
