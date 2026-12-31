import { readFileSync } from 'node:fs';
import type { Plugin } from 'vite';

const FILE = /data\/presentation\/sacred_places\.json$/;

/**
 * The famous holy buildings come with the 3D map's builder of towns. Their names and the notes on how
 * far each was checked are for the readers of the data: the published game is spared them. (The file
 * itself is checked by tools/validate.ts, which runs before every build.)
 */
export function sacredPlaces(): Plugin {
  return {
    name: 'anno-sacred-places',
    apply: 'build',
    enforce: 'pre',
    load(id) {
      const file = id.split('?')[0]!;
      if (!FILE.test(file)) return null;
      const all = JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>[];
      const lean = all.map((p) =>
        Object.fromEntries(Object.entries(p).filter(([k]) => k !== 'provenance' && k !== 'name')),
      );
      return JSON.stringify(lean);
    },
  };
}
