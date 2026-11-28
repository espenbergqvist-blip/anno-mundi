/** npm run check-map — re-checks the baked map against data (fast; runs in CI). */
import { loadBakedMap } from './lib/bakedMap.ts';
import { loadData } from './lib/loadData.ts';
import { runMapChecks } from './lib/mapChecks.ts';

const { layers, meta } = loadBakedMap();
const { checks, seas } = runMapChecks(layers, meta, loadData());
for (const c of checks) console.log(`${c.pass ? 'PASS' : 'FAIL'} ${c.id}: ${c.detail}`);
for (const s of seas)
  console.log(`     ${s.name}: ${s.openOceanTiles} open-ocean tiles of ${s.waterTiles}`);
if (checks.some((c) => !c.pass)) process.exit(1);
