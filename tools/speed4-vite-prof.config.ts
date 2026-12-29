/**
 * Speed search 4: a readable build with source maps, so that a recording made in the browser can
 * be split by source file and by function. Written outside dist/ and never published:
 *   SPEED4_DIST=/some/folder npx vite build --config tools/speed4-vite-prof.config.ts
 */
import { mergeConfig } from 'vite';
import base from '../packages/app/vite.config.ts';

const outDir = process.env['SPEED4_DIST'];
if (!outDir) throw new Error('set SPEED4_DIST to a folder outside the project');
export default mergeConfig(base, {
  build: { outDir, emptyOutDir: true, sourcemap: true, minify: false },
  worker: { rolldownOptions: { output: { minify: false } } },
});
