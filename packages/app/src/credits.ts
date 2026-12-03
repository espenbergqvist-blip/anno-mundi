/**
 * Credits and licences (Phase 8; brief §10). Every dataset in docs/ASSET_LICENSES.md that the
 * game uses, and every software dependency in package.json, with its licence. A test checks
 * that no dependency is missing and that each licence matches the installed package.
 */
export interface CreditRow {
  name: string;
  by: string;
  licence: string;
  use: string;
  url?: string;
  /** Phase 16a: the section of the credits roll a data credit belongs to. */
  group?: 'map' | 'art' | 'sound' | 'font';
}

/** Map and climate data used in the map bake. */
export const DATA_CREDITS: CreditRow[] = [
  {
    group: 'map',
    name: 'Natural Earth',
    by: 'Natural Earth (naturalearthdata.com)',
    licence: 'Public domain',
    use: 'Coastlines, islands, lakes, rivers, glaciers and wetlands of the world map',
    url: 'https://www.naturalearthdata.com',
  },
  {
    group: 'map',
    name: 'ETOPO 2022 Global Relief Model (60 arc-second)',
    by: 'NOAA National Centers for Environmental Information',
    licence: 'US federal government data, no use restrictions',
    use: 'Elevation, hills, mountains and sea depth, and the relief of the 3D map',
    url: 'https://www.ncei.noaa.gov/products/etopo-global-relief-model',
  },
  {
    group: 'map',
    name: 'Present and future Köppen-Geiger climate classification maps at 1-km resolution',
    by: 'Beck, H. E., Zimmermann, N. E., McVicar, T. R., Vergopolan, N., Berg, A. and Wood, E. F. (2018), Scientific Data 5, 180214',
    licence: 'CC BY 4.0',
    use: 'Climate zones of the map: deserts, steppe, forest, tundra and the rest',
    url: 'https://www.gloh2o.org/koppen/',
  },
  {
    group: 'art',
    name: 'Ground textures: Leafy Grass, Grass Ground, Forest Leaves 02, Farm Soil, Aerial Rocks 02, Aerial Beach 01, Dry Ground Rocks, Snow 02',
    by: 'Poly Haven: Charlotte Baglioni, Rob Tuytel and Amal Kumar',
    licence: 'CC0 1.0',
    use: 'The grass, forest floor, fields, rock, sand and snow of the 3D map',
    url: 'https://polyhaven.com',
  },
  {
    group: 'art',
    name: 'Tree, shrub and rock models: Fir Tree 01, Tree Small 02, Island Tree 01 and 02, Jacaranda Tree, Searsia Lucida, Boulder 01, Namaqualand Boulder 02',
    by: 'Poly Haven: Rob Tuytel, Rico Cilliers, James Ray Cock, Jenelle van Heerden and Greg Zaal',
    licence: 'CC0 1.0',
    use: 'The trees, bushes and stones of the 3D map, photographed into picture sheets',
    url: 'https://polyhaven.com',
  },
  {
    group: 'art',
    name: 'Building textures: Plastered Wall 02, Clay Roof Tiles 02, Reed Roof 04, Stone Wall 04, Old Planks 02, Clay Plaster, Roof Slates 02, Church Bricks 02',
    by: 'Poly Haven: Charlotte Baglioni, Amal Kumar and Rob Tuytel',
    licence: 'CC0 1.0',
    use: 'The plaster, roof tiles, thatch, stone, timber, mud brick, slate and brick of the towns on the 3D map',
    url: 'https://polyhaven.com',
  },
  {
    group: 'art',
    name: 'Loading-screen pictures: 26 objects and manuscripts, 1000–1500 (each named on its picture)',
    by: 'The Metropolitan Museum of Art, Open Access',
    licence: 'CC0 1.0',
    use: 'The pictures shown while the game loads',
    url: 'https://www.metmuseum.org/about-the-met/policies-and-documents/open-access',
  },
  {
    group: 'sound',
    name: 'Sound recordings: 33 recordings of wind, sea, rain, birds, animals, markets, bells, the call to prayer, coins, pages and more (each listed in the licence file)',
    by: 'Wikimedia Commons contributors',
    licence: 'CC0 1.0 or public domain',
    use: 'World sounds, sacred sounds and interface sounds',
    url: 'https://commons.wikimedia.org',
  },
  {
    group: 'font',
    name: 'Alegreya font',
    by: 'The Alegreya Project Authors (Juan Pablo del Peral, Huerta Tipográfica)',
    licence: 'SIL Open Font License 1.1',
    use: 'Book text',
    url: 'https://fonts.google.com/specimen/Alegreya',
  },
  {
    group: 'font',
    name: 'Cinzel Decorative font',
    by: 'Natanael Gama',
    licence: 'SIL Open Font License 1.1',
    use: 'The title and headings',
    url: 'https://fonts.google.com/specimen/Cinzel+Decorative',
  },
  {
    group: 'font',
    name: 'Atkinson Hyperlegible font',
    by: 'Braille Institute of America, Inc.',
    licence: 'SIL Open Font License 1.1',
    use: 'The readable-font option',
    url: 'https://fonts.google.com/specimen/Atkinson+Hyperlegible',
  },
];

/** Libraries bundled into the game. Their full licence texts are in licenses.txt. */
export const RUNTIME_CREDITS: CreditRow[] = [
  {
    name: 'React and React DOM',
    by: 'Meta Platforms, Inc. and affiliates',
    licence: 'MIT',
    use: 'Windows and panels',
  },
  { name: 'PixiJS', by: 'PixiJS Team', licence: 'MIT', use: 'Drawing the 2D map' },
  { name: 'three.js', by: 'three.js authors', licence: 'MIT', use: 'Drawing the 3D map' },
  { name: 'Zod', by: 'Colin McDonnell', licence: 'MIT', use: 'Checking data and saves' },
  {
    name: 'Comlink',
    by: 'Surma (Google)',
    licence: 'Apache-2.0',
    use: 'Running the game rules in the background',
  },
  { name: 'fflate', by: 'Arjun Barrett', licence: 'MIT', use: 'Compressing saves and the map' },
  { name: 'idb', by: 'Jake Archibald', licence: 'ISC', use: 'Keeping saves in the browser' },
];

/** Tools used to build and test the game (not shipped in it). */
export const TOOL_CREDITS: CreditRow[] = [
  { name: 'TypeScript', by: 'Microsoft', licence: 'Apache-2.0', use: 'Programming language' },
  {
    name: 'Vite and @vitejs/plugin-react',
    by: 'Evan You and Vite contributors',
    licence: 'MIT',
    use: 'Building the site',
  },
  {
    name: 'Vitest and @vitest/coverage-v8',
    by: 'Anthony Fu and Vitest contributors',
    licence: 'MIT',
    use: 'Tests',
  },
  { name: 'Playwright', by: 'Microsoft', licence: 'Apache-2.0', use: 'Browser tests' },
  { name: 'fast-check', by: 'Nicolas Dubien', licence: 'MIT', use: 'Property tests' },
  {
    name: 'ESLint, @eslint/js and typescript-eslint',
    by: 'OpenJS Foundation and contributors',
    licence: 'MIT',
    use: 'Code checks',
  },
  { name: 'Prettier', by: 'James Long and contributors', licence: 'MIT', use: 'Code formatting' },
  { name: 'tsx', by: 'Hiroki Osame', licence: 'MIT', use: 'Running build tools' },
  {
    name: 'geotiff.js',
    by: 'Fabian Schindler and contributors',
    licence: 'MIT',
    use: 'Reading elevation and climate rasters in the map bake',
  },
  {
    name: 'DefinitelyTyped (@types/node, @types/react, @types/react-dom, @types/three)',
    by: 'DefinitelyTyped contributors',
    licence: 'MIT',
    use: 'Type definitions',
  },
];

/** npm package name → the credit row that covers it (checked by the test). */
export const PACKAGE_CREDIT: Record<string, string> = {
  react: 'React and React DOM',
  'react-dom': 'React and React DOM',
  'pixi.js': 'PixiJS',
  three: 'three.js',
  zod: 'Zod',
  comlink: 'Comlink',
  fflate: 'fflate',
  idb: 'idb',
  typescript: 'TypeScript',
  vite: 'Vite and @vitejs/plugin-react',
  '@vitejs/plugin-react': 'Vite and @vitejs/plugin-react',
  vitest: 'Vitest and @vitest/coverage-v8',
  '@vitest/coverage-v8': 'Vitest and @vitest/coverage-v8',
  '@playwright/test': 'Playwright',
  'fast-check': 'fast-check',
  eslint: 'ESLint, @eslint/js and typescript-eslint',
  '@eslint/js': 'ESLint, @eslint/js and typescript-eslint',
  'typescript-eslint': 'ESLint, @eslint/js and typescript-eslint',
  prettier: 'Prettier',
  tsx: 'tsx',
  geotiff: 'geotiff.js',
  '@types/node': 'DefinitelyTyped (@types/node, @types/react, @types/react-dom, @types/three)',
  '@types/react': 'DefinitelyTyped (@types/node, @types/react, @types/react-dom, @types/three)',
  '@types/react-dom': 'DefinitelyTyped (@types/node, @types/react, @types/react-dom, @types/three)',
  '@types/three': 'DefinitelyTyped (@types/node, @types/react, @types/react-dom, @types/three)',
};

/** One section of the credits roll (Phase 16a). */
export interface RollSection {
  id: string;
  title: string;
  note?: string;
  rows: { name: string; by: string; licence?: string }[];
}

/**
 * The credits roll from the title screen (Phase 16a): who made it, the history, then every data
 * set, picture, font and sound by kind, then the software. The licence window lists the same
 * credits in full.
 */
export function rollSections(t: (key: string) => string): RollSection[] {
  const data = (group: CreditRow['group']) =>
    DATA_CREDITS.filter((d) => d.group === group).map((d) => ({
      name: d.name,
      by: d.by,
      licence: d.licence,
    }));
  const soft = (rows: CreditRow[]) =>
    rows.map((r) => ({ name: r.name, by: r.by, licence: r.licence }));
  return [
    {
      id: 'made',
      title: t('roll.made'),
      note: t('roll.madeWith'),
      rows: [{ name: t('roll.madeBy'), by: '' }],
    },
    { id: 'history', title: t('roll.history'), note: t('roll.historyNote'), rows: [] },
    { id: 'map', title: t('roll.map'), rows: data('map') },
    { id: 'art', title: t('roll.art'), rows: data('art') },
    { id: 'font', title: t('roll.font'), rows: data('font') },
    { id: 'sound', title: t('roll.sound'), note: t('roll.musicNote'), rows: data('sound') },
    { id: 'runtime', title: t('roll.runtime'), rows: soft(RUNTIME_CREDITS) },
    { id: 'tools', title: t('roll.tools'), rows: soft(TOOL_CREDITS) },
  ];
}
