/** npm run validate-data — schema, cross-reference, wording and map checks on /data. */
import { validateAll } from './lib/validateData.ts';

const { problems, summary } = validateAll();
for (const s of summary) console.log(`  ${s}`);
if (problems.length) {
  console.error(`\nvalidate-data: ${problems.length} problem(s)`);
  for (const p of problems) console.error(`  ✗ ${p}`);
  process.exit(1);
}
console.log('validate-data: all data valid');
