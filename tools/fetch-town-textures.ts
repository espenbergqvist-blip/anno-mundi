/**
 * npm run fetch-town-textures — downloads the photographed building surfaces (Poly Haven, CC0)
 * and writes them at 512 px into packages/render3d/assets/town/ (Phase 14a). The order is the
 * layer order the town shader uses (see SURFACES in packages/render3d/src/townSurfaces.ts).
 * Resizing uses macOS `sips`; on other systems, resize the cached 1k files by hand.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './lib/loadData.ts';
import { polyHavenDiffuse } from './lib/polyhaven.ts';

export const TOWN_TEXTURES = [
  ['plaster', 'plastered_wall_02'],
  ['tiles', 'clay_roof_tiles_02'],
  ['thatch', 'reed_roof_04'],
  ['stone', 'stone_wall_04'],
  ['planks', 'old_planks_02'],
  ['mud', 'clay_plaster'],
  ['slate', 'roof_slates_02'],
  ['brick', 'church_bricks_02'],
] as const;

const out = join(ROOT, 'packages/render3d/assets/town');
mkdirSync(out, { recursive: true });
for (const [i, [name, id]] of TOWN_TEXTURES.entries()) {
  const src = await polyHavenDiffuse(id);
  const dst = join(out, `${i}_${name}.jpg`);
  execFileSync('sips', ['-Z', '512', '-s', 'formatOptions', '82', src, '--out', dst], {
    stdio: 'ignore',
  });
  console.log(dst);
}
