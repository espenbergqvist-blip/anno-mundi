/** Loads the monument pictures of one region when one of them is first shown (Phase 19, W11). */
import { registerMonumentArt, hasMonumentArt } from './card.ts';

const LOADERS: Readonly<Record<string, () => Promise<void>>> = {
  sample: async () => registerMonumentArt((await import('./artSample.ts')).SAMPLE_ART),
  oceania: async () => {
    registerMonumentArt((await import('./artOceania.ts')).OCEANIA_ART);
  },
  americas: async () => {
    registerMonumentArt((await import('./artAmericas.ts')).AMERICAS_ART);
  },
  sub_saharan_africa: async () => {
    registerMonumentArt((await import('./artSubSaharanAfrica.ts')).SUB_SAHARAN_AFRICA_ART);
  },
  north_africa: async () => {
    registerMonumentArt((await import('./artNorthAfrica.ts')).NORTH_AFRICA_ART);
  },
  middle_east: async () => {
    registerMonumentArt((await import('./artMiddleEast.ts')).MIDDLE_EAST_ART);
  },
  central_asia: async () => {
    registerMonumentArt((await import('./artCentralAsia.ts')).CENTRAL_ASIA_ART);
  },
  south_asia: async () => {
    registerMonumentArt((await import('./artSouthAsia.ts')).SOUTH_ASIA_ART);
  },
  southeast_asia: async () => {
    registerMonumentArt((await import('./artSoutheastAsia.ts')).SOUTHEAST_ASIA_ART);
  },
  east_asia: async () => {
    registerMonumentArt((await import('./artEastAsia1.ts')).EAST_ASIA1_ART);
    registerMonumentArt((await import('./artEastAsia2.ts')).EAST_ASIA2_ART);
  },
  europe: async () => {
    registerMonumentArt((await import('./artEurope1.ts')).EUROPE1_ART);
    registerMonumentArt((await import('./artEurope2.ts')).EUROPE2_ART);
  },
};

const under = new Map<string, Promise<void>>();
function load(file: string): Promise<void> {
  let p = under.get(file);
  if (!p) {
    p = (LOADERS[file] ?? (() => Promise.resolve()))();
    // A failed download may be tried again the next time.
    p.catch(() => under.delete(file));
    under.set(file, p);
  }
  return p;
}

/** Ready to draw this monument's card (true when it has a picture). */
export async function loadMonumentArt(id: string, region: string): Promise<boolean> {
  if (hasMonumentArt(id)) return true;
  await load(region);
  if (!hasMonumentArt(id)) await load('sample');
  return hasMonumentArt(id);
}
