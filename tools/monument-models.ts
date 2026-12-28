/**
 * npx tsx tools/monument-models.ts — pictures of the monument models on their own (Phase 19).
 *   --out <dir>   where to write (default docs/mockups/phase19)
 *   --only <ids>  comma-separated monument ids
 *   --states      each model under way (two stages), finished and damaged
 *   --cols <n>    pictures per row
 *   --port <n>    its own local port, when several run at once (default 4391)
 */
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '..');
const arg = (n: string): string | undefined => {
  const i = process.argv.indexOf(n);
  return i > 0 ? process.argv[i + 1] : undefined;
};
const OUT = arg('--out') ?? join(ROOT, 'docs/mockups/phase19');
const states = process.argv.includes('--states');
const cols = Number(arg('--cols') ?? (states ? 5 : 2));
const PORT = Number(arg('--port') ?? 4391);
const PAGE = `
import * as THREE from 'three';
import { mergeParts, swayMaterial } from '/packages/render3d/src/geometry.ts';
import { setTownSurfaces, withTownSurfaces } from '/packages/render3d/src/townSurfaces.ts';
import { MONUMENT_MODELS, monumentParts } from '/packages/render3d/src/monuments/index.ts';
const { only, states, cols } = window.__opt;
const ids = Object.keys(MONUMENT_MODELS).filter((x) => !only || only.includes(x));
const W = states ? 440 : 640, H = states ? 330 : 460;
const mat = swayMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.02 }, true);
withTownSurfaces(mat, 1);
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1.5); renderer.setSize(W, H);
renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.14;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
await setTownSurfaces(true);
const grid = document.createElement('div'); grid.style.cssText = 'display:grid;gap:8px;grid-template-columns:repeat(' + cols + ',' + W + 'px)'; document.body.append(grid);
window.__info = [];
for (const id of ids) for (const s of states ? [{ stage: 1 }, { stage: 2 }, { stage: 3 }, { stage: 3, damaged: true }, { stage: 1, old: true, busy: true }] : [{ stage: 3 }]) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x9cbcd0);
  scene.add(new THREE.HemisphereLight(0xcfe2f7, 0x6b5c40, 1.7));
  const g = mergeParts(monumentParts({ id, ...s })); g.computeBoundingBox();
  const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; scene.add(m);
  const R = MONUMENT_MODELS[id].r; const top = g.boundingBox.max.y;
  const land = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.MeshStandardMaterial({ color: 0x6f8248, roughness: 1 })); land.rotation.x = -Math.PI / 2; land.position.y = -0.0005; land.receiveShadow = true; scene.add(land);
  const sun = new THREE.DirectionalLight(0xffedd2, 3.3); sun.position.set(-R * 3, R * 4, R * 2.6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -R * 1.7, right: R * 1.7, top: R * 1.7, bottom: -R * 1.7, near: 0.01, far: R * 12 }); sun.shadow.normalBias = R * 0.004; sun.shadow.bias = -0.0005; scene.add(sun);
  const cam = new THREE.PerspectiveCamera(30, W / H, 0.01, 50); const d = Math.max(R * 3.7, top * 4.4);
  cam.position.set(d * 0.34, d * 0.62, d * 0.82); cam.lookAt(0, top * 0.34, 0);
  renderer.render(scene, cam);
  const fig = document.createElement('div'); const img = new Image(W, H); img.src = renderer.domElement.toDataURL(); await img.decode(); fig.append(img); grid.append(fig);
  window.__info.push(id + ' ' + JSON.stringify(s) + ' ' + Math.round(g.getAttribute('position').count / 3) + ' triangles, height ' + top.toFixed(3) + ', width ' + (g.boundingBox.max.x - g.boundingBox.min.x).toFixed(3));
}
window.__done = true;
`;
const server = await createServer({
  root: ROOT,
  configFile: false,
  logLevel: 'error',
  server: { port: PORT, strictPort: true },
  optimizeDeps: {
    include: ['three', 'three/examples/jsm/utils/BufferGeometryUtils.js'],
    noDiscovery: true,
  },
  plugins: [
    {
      name: 'monument-page',
      configureServer(s) {
        s.middlewares.use((req, res, next) => {
          if (req.url !== '/monuments.html') return next();
          const only = arg('--only')?.split(',') ?? null;
          res.setHeader('content-type', 'text/html');
          void s
            .transformIndexHtml(
              req.url,
              `<!doctype html><meta charset="utf-8"><body style="margin:8px;background:#17120e"><script>window.__opt=${JSON.stringify({ only, states, cols })}</script><script type="module" src="/monuments-page.ts"></script>`,
            )
            .then((h) => res.end(h));
        });
      },
      resolveId: (id) =>
        id === '/monuments-page.ts' ? join(ROOT, 'tools/monuments-page.ts') : null,
      load: (id) => (id === join(ROOT, 'tools/monuments-page.ts') ? PAGE : null),
    },
  ],
});
await server.listen();
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({
  channel: 'chromium',
  args: ['--use-angle=metal', '--ignore-gpu-blocklist'],
});
const pg = await browser.newPage({
  viewport: { width: cols * (states ? 448 : 648) + 12, height: 700 },
  deviceScaleFactor: 1.2,
});
// An error on the page ends the run at once instead of waiting for the time limit.
const failed = new Promise<never>((_, no) => {
  pg.on('pageerror', (e) => no(e));
  pg.on(
    'console',
    (m) => m.type() === 'error' && !m.text().includes('404') && no(new Error(m.text())),
  );
});
await pg.goto(`http://localhost:${PORT}/monuments.html`);
await Promise.race([
  pg.waitForFunction('window.__done === true', undefined, { timeout: 40_000 }),
  failed,
]);
console.log(((await pg.evaluate('window.__info')) as string[]).join('\n'));
await pg.screenshot({
  path: join(OUT, states ? 'model_states.png' : 'models.png'),
  fullPage: true,
});
await browser.close();
await server.close();
