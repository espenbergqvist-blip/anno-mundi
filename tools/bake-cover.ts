/**
 * npm run bake-cover — what covers the land of the 3D map (woods, dryness, sand, and the colours of
 * every climate by season; render3d/src/landCover.ts), worked out beforehand, because a slow computer
 * needs seconds for it at the start.
 *
 * Display only. Run it again after any change to landCover.ts or landPalette.ts, after bake-coast,
 * bake-relief or bake-relief-fine, and when towns move (landCoverFile.test.ts says so if it was
 * forgotten). Output: packages/render3d/assets/terrain/cover.bin.gz. Without it the page works it out.
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { buildHeights } from '../packages/render3d/src/heights.ts';
import { landCover, packCover } from '../packages/render3d/src/landCover.ts';
import { fineShoreSteps } from '../packages/render3d/src/landform.ts';
import { atOnce } from '../packages/render/src/pause.ts';
import { ASSETS, mapInput } from './lib/pageMap.ts';

const { map } = mapInput();
const field = buildHeights(map);
atOnce(fineShoreSteps(map, field.form!));
const gz = gzipSync(packCover(landCover(map, field)), { level: 9 });
writeFileSync(join(ASSETS, 'cover.bin.gz'), gz);
console.log(`[cover] ${(gz.length / 1024 / 1024).toFixed(2)} MB compressed`);
