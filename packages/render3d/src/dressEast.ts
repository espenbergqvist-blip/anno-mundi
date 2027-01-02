/**
 * Dress of the eastern, southern and American groups (January 2027; `docs/SOLDIERS_ART_GUIDE.md`,
 * sections 3.8 and 3.10 to 3.16), with gear of their own in `gearEast.ts`. What a field means: see
 * `dress.ts`. Uncertain choices are marked [U] in the guide and listed in `docs/HISTORY_NOTES.md`.
 *
 * In each period: `levy` villagers and militia, `light` skirmishers, `line` the ordinary soldier,
 * `heavy` full armour without ornament, `elite` guards. Where a people used no body armour its ranks
 * differ by cloth, headgear and shield.
 */
import type { RGB } from './geometry.ts';
import type { Dress, Garment, LookName, MountDress, Outfit } from './dress.ts';
import { BRONZE, darker, GILT, MAIL, paint, realm, skin } from './sculpt.ts';
import { BELT, dyed, HORSE_COATS, MOUNTS, tunic } from './wardrobe.ts';

const BLACK: readonly RGB[] = [
  [32, 26, 24],
  [44, 34, 30],
  [70, 62, 58],
];
type Period = Record<'levy' | 'line' | 'elite', Outfit> & Partial<Record<LookName, Outfit>>;

const BARE = { paint: skin(), cut: 'bare' } as const;
/** A cloth from the waist down. */
const wrap = (p: Garment['paint'], hem: number, more: Partial<Garment> = {}): Garment => ({
  paint: p,
  hem,
  sleeve: 'none',
  waist: true,
  flare: 1,
  ...more,
});
const COTTON = dyed(214, 205, 184);
const INDIGO = dyed(54, 64, 98);
const ELEPHANT: MountDress = {
  size: 0.95,
  coats: HORSE_COATS,
  harness: ['elephantCloth', 'howdah', 'elephantBrow'],
};
const GUARD_ELEPHANT = ['elephantScales', 'elephantCloth', 'howdah', 'elephantMask'] as const;

// ---- the Sahel ----

const KOLA = dyed(150, 98, 62);
const GOWN: Garment = { paint: COTTON, hem: 46, sleeve: 'none', thick: 1.6, flare: 1.7 };
const WIDE = { paint: COTTON, cut: 'loose' } as const;
const SAHEL: Period = {
  levy: {
    layers: [wrap(KOLA, 52)],
    legs: BARE,
    feet: 'bare',
    heads: ['cropped', 'sahelCap', 'cropped', 'cottonCap'],
    beards: ['none', 'short', 'none', 'stubble'],
    over: ['shoulderCloth'],
    shield: 'reedOval',
  },
  light: {
    layers: [{ ...GOWN, paint: INDIGO, hem: 54 }],
    legs: WIDE,
    feet: 'sandals',
    heads: ['cottonCap', 'sahelCap', 'cropped'],
    beards: ['none', 'short', 'stubble'],
    over: ['yoke'],
    shield: 'reedOval',
    rider: { harness: ['saddle', 'bridle', 'cloth', 'tassel', 'deckedCamel'] },
  },
  line: {
    layers: [GOWN],
    legs: { paint: INDIGO, cut: 'loose' },
    feet: 'sandals',
    heads: ['sahelCap', 'wrappedHelm', 'sahelCap'],
    beards: ['short', 'none', 'stubble'],
    over: ['yoke', 'sash'],
    shield: 'sahelHide',
    rider: { harness: ['saddle', 'bridle', 'cloth', 'tassel', 'deckedCamel'] },
  },
  heavy: {
    layers: [tunic(INDIGO)],
    legs: WIDE,
    feet: 'boots',
    heads: ['quiltedHelm', 'wrappedHelm'],
    beards: ['short', 'none'],
    over: ['quiltCoat'],
    shield: 'sahelHide',
    rider: { harness: ['quiltHorse', 'saddle', 'bridle', 'deckedCamel'] },
  },
  elite: {
    layers: [
      { paint: MAIL, hem: 58, sleeve: 'long', thick: 1 },
      { paint: realm(), hem: 40, sleeve: 'none', thick: 1.4, flare: 1.8, open: true },
    ],
    legs: WIDE,
    feet: 'boots',
    heads: ['wrappedHelm', 'quiltedHelm'],
    beards: ['short', 'full'],
    over: ['yokeFine', 'goldRings'],
    shield: 'sahelHide',
    rider: { harness: ['quiltHorse', 'saddle', 'bridle', 'deckedCamel'] },
  },
};
const SAHELIAN: Dress = {
  skin: [
    [112, 76, 54],
    [58, 40, 32],
  ],
  hair: BLACK,
  starts: [],
  periods: [SAHEL],
  mounts: {
    ...MOUNTS,
    horse: {
      size: 0.95,
      stout: 0.92,
      coats: [
        [188, 182, 172],
        [110, 70, 44],
        [58, 46, 40],
        [150, 144, 136],
      ],
      harness: ['saddle', 'bridle', 'breastStrap', 'cloth', 'tassel'],
    },
    camel: { size: 1, coats: HORSE_COATS, harness: ['deckedCamel'] },
  },
  swaps: {
    /** Brown mud-dyed cloth and leather caps; archers the most of them [U]. */
    mande: {
      periods: [
        {
          ...SAHEL,
          levy: { ...SAHEL.levy, over: ['brownCloth'], layers: [wrap(COTTON, 52)] },
          light: {
            ...SAHEL.light!,
            layers: [{ ...GOWN, paint: dyed(128, 84, 54), hem: 56 }],
            heads: ['sahelCap', 'sahelCap', 'cottonCap'],
          },
        },
      ],
    },
    /** Cloth over one shoulder, no quilts [U]. */
    yoruba: {
      periods: [
        {
          levy: { ...SAHEL.levy, layers: [wrap(INDIGO, 50)], heads: ['cropped', 'cottonCap'] },
          light: {
            ...SAHEL.levy,
            layers: [wrap(INDIGO, 42, { border: realm() })],
            over: ['realmCloth'],
          },
          line: {
            ...SAHEL.levy,
            layers: [wrap(COTTON, 38, { border: realm() })],
            over: ['realmCloth'],
            heads: ['cottonCap', 'sahelCap'],
            shield: 'sahelHide',
          },
          elite: {
            ...SAHEL.levy,
            layers: [wrap(INDIGO, 30, { border: GILT, flare: 1.3 })],
            over: ['patternCloth', 'copperRings'],
            heads: ['cottonCap', 'beadBand'],
            shield: 'sahelHide',
            rider: { harness: ['saddle', 'bridle', 'cloth', 'tassel'] },
          },
        },
      ],
    },
  },
};

// ---- southern Africa and the Swahili coast ----

const INLAND: Period = {
  levy: {
    layers: [wrap(dyed(178, 142, 100), 56, { border: realm() })],
    legs: BARE,
    feet: 'bare',
    heads: ['cropped', 'cropped', 'copperBand'],
    beards: ['none', 'none', 'short'],
    over: ['beads'],
  },
  light: {
    layers: [wrap(INDIGO, 54, { border: realm() })],
    legs: BARE,
    feet: 'bare',
    heads: ['cropped', 'copperBand', 'beadBand'],
    beards: ['none', 'none', 'short'],
    over: ['beads', 'sash'],
    shield: 'spineHide',
  },
  line: {
    layers: [wrap(dyed(150, 96, 60), 46, { border: realm() })],
    legs: BARE,
    feet: 'bare',
    heads: ['beadBand', 'copperBand', 'cropped'],
    beards: ['none', 'short', 'none'],
    over: ['realmCloth', 'copperRings'],
    shield: 'spineHide',
  },
  elite: {
    layers: [wrap(realm(), 32, { flare: 1.3, border: BRONZE })],
    legs: BARE,
    feet: 'bare',
    heads: ['beadBand'],
    beards: ['short', 'none'],
    over: ['patternCloth', 'copperRings', 'leopardCape'],
    shield: 'spineHide',
  },
};
const COAST: Period = {
  levy: {
    layers: [wrap(COTTON, 46, { border: realm() })],
    legs: BARE,
    feet: 'bare',
    heads: ['kofia', 'cropped', 'kofia'],
    beards: ['none', 'short', 'none'],
    over: ['sash'],
  },
  light: {
    layers: [wrap(INDIGO, 38, { border: realm() })],
    legs: BARE,
    feet: 'sandals',
    heads: ['kofia', 'kofia', 'coastRealmTurban'],
    beards: ['none', 'short', 'none'],
    over: ['shoulderCloth'],
    shield: 'palm',
  },
  line: {
    layers: [{ paint: COTTON, hem: 24, sleeve: 'long', flare: 1.15, belt: realm() }],
    legs: BARE,
    feet: 'sandals',
    heads: ['kofia', 'coastRealmTurban', 'kofia'],
    beards: ['short', 'none', 'full'],
    over: ['realmCloth'],
    shield: 'palm',
  },
  elite: {
    layers: [
      { paint: COTTON, hem: 16, sleeve: 'wide', flare: 1.2 },
      {
        paint: realm(),
        hem: 40,
        sleeve: 'none',
        thick: 2.4,
        flare: 1.75,
        open: true,
        belt: GILT,
        border: GILT,
      },
    ],
    legs: BARE,
    feet: 'sandals',
    heads: ['coastTurban'],
    beards: ['full', 'short'],
    shield: 'palm',
  },
};
const SOUTHERN: Dress = {
  skin: [
    [110, 74, 52],
    [54, 38, 30],
  ],
  hair: BLACK,
  starts: [],
  periods: [INLAND],
  mounts: MOUNTS,
  weapons: { axe: 'thinAxe' },
  swaps: { swahili: { periods: [COAST], weapons: { bow: 'longbow' } } },
};

// ---- south Asia ----

const DHOTI = wrap(COTTON, 46, { border: realm(), flare: 1.25, belt: realm() });
const SHORT_DHOTI = { ...DHOTI, hem: 56 };
const DRAWERS = { paint: COTTON, cut: 'close' } as const;
const face = ['moustache', 'none', 'moustache', 'short'] as const;
/** Bare above the waist: the south in all centuries, the north until about 1300 [U]. */
const southern = (soft: readonly string[], hard: readonly string[]): Period => ({
  levy: {
    layers: [SHORT_DHOTI],
    legs: BARE,
    feet: 'bare',
    heads: soft,
    beards: face,
  },
  light: {
    layers: [SHORT_DHOTI],
    legs: BARE,
    feet: 'bare',
    heads: hard,
    beards: face,
    over: ['crossBands'],
    shield: 'plainCane',
  },
  line: {
    layers: [DHOTI],
    legs: BARE,
    feet: 'bare',
    heads: hard,
    beards: face,
    over: ['crossBands', 'dhotiEnd'],
    shield: 'fourBoss',
  },
  heavy: {
    layers: [
      DHOTI,
      {
        paint: paint([176, 116, 70], 'quilt', 'cloth'),
        hem: 74,
        sleeve: 'half',
        thick: 2,
        belt: realm(),
      },
    ],
    legs: BARE,
    feet: 'bare',
    heads: ['lowHelm'],
    beards: face,
    shield: 'fourBoss',
  },
  elite: {
    layers: [
      DHOTI,
      { paint: realm('quilt'), hem: 72, sleeve: 'half', thick: 2, border: GILT, belt: GILT },
    ],
    legs: BARE,
    feet: 'bare',
    heads: ['lowHelm', 'compactTurban'],
    beards: ['moustache', 'short'],
    over: ['jewelBelt', 'goldCollar'],
    shield: 'fourBoss',
    harness: [...GUARD_ELEPHANT, 'parasol'],
    rider: { harness: ['saddle', 'bridle', 'cloth', 'beadCollar', 'tassel'] },
  },
});
const COAT: Garment = {
  paint: COTTON,
  hem: 58,
  sleeve: 'long',
  flare: 1.35,
  belt: realm(),
  border: realm(),
};
/** The north from 1300: short coats, turbans, mail. */
const SULTANS: Period = {
  levy: {
    layers: [SHORT_DHOTI],
    legs: BARE,
    feet: 'bare',
    heads: ['saffronTurban', 'topKnotBand', 'compactTurban'],
    beards: face,
  },
  light: {
    layers: [{ ...COAT, hem: 62 }],
    legs: DRAWERS,
    feet: 'shoes',
    heads: ['compactTurban', 'saffronTurban', 'redTurban'],
    beards: ['short', 'moustache', 'full'],
    shield: 'fourBoss',
  },
  line: {
    layers: [{ ...COAT, paint: paint([192, 122, 66], 'quilt', 'cloth'), thick: 1.8 }],
    legs: DRAWERS,
    feet: 'shoes',
    heads: ['compactTurban', 'compactTurban', 'redTurban'],
    beards: ['moustache', 'short', 'full'],
    shield: 'fourBoss',
  },
  heavy: {
    layers: [COAT, { paint: MAIL, hem: 70, sleeve: 'half', thick: 1.2, belt: realm() }],
    legs: DRAWERS,
    feet: 'boots',
    heads: ['mailHelm'],
    beards: ['short', 'moustache', 'full'],
    shield: 'fourBoss',
    rider: { harness: ['lamHorse', 'saddle', 'bridle'] },
  },
  elite: {
    layers: [
      { paint: MAIL, hem: 62, sleeve: 'long', thick: 1 },
      { paint: realm(), hem: 52, sleeve: 'half', thick: 1, border: GILT, belt: GILT, flare: 1.3 },
    ],
    legs: DRAWERS,
    feet: 'boots',
    heads: ['giltHelm', 'giltHelm', 'compactTurban'],
    beards: ['short', 'full', 'moustache'],
    over: ['goldCollar'],
    shield: 'fourBoss',
    harness: [...GUARD_ELEPHANT, 'parasol'],
    rider: { harness: ['lamHorse', 'saddle', 'bridle'] },
  },
};
const INDIA: Dress = {
  skin: [
    [178, 126, 88],
    [96, 64, 46],
  ],
  hair: BLACK,
  starts: [1300],
  periods: [
    southern(
      ['knot', 'topKnotBand', 'saffronTurban', 'knot'],
      ['compactTurban', 'topKnotBand', 'compactTurban'],
    ),
    SULTANS,
  ],
  mounts: {
    ...MOUNTS,
    horse: {
      size: 0.95,
      stout: 0.96,
      coats: HORSE_COATS,
      harness: ['saddle', 'bridle', 'cloth', 'beadCollar'],
    },
    elephant: ELEPHANT,
  },
  weapons: { sword: 'khanda', bow: 'longbow' },
  swaps: {
    dravidian: {
      skin: [
        [158, 110, 76],
        [84, 56, 42],
      ],
      starts: [],
      periods: [
        southern(
          ['sideKnot', 'sideKnotBand', 'sideKnot'],
          ['sideKnotBand', 'compactTurban', 'sideKnotBand'],
        ),
      ],
    },
  },
};

// ---- east Asia ----

const SLATE = dyed(88, 88, 92);
const HEMP = dyed(140, 118, 90);
const TROUSERS = { paint: dyed(92, 84, 76), cut: 'loose' } as const;
const PLATES = paint([98, 92, 84], 'lamellar');
const jacket = (p: Garment['paint'], hem: number): Garment => ({
  paint: p,
  hem,
  sleeve: 'long',
  belt: realm(),
  border: darker(p, 0.7),
});
const smooth = ['none', 'moustache', 'none', 'short'] as const;
const SONG: Period = {
  levy: {
    layers: [jacket(HEMP, 66)],
    legs: TROUSERS,
    feet: 'shoes',
    heads: ['headwrap', 'knot', 'realmHeadwrap', 'headwrap'],
    beards: smooth,
  },
  light: {
    layers: [jacket(SLATE, 60)],
    legs: TROUSERS,
    feet: 'boots',
    heads: ['realmHeadwrap', 'broadHat', 'headwrap'],
    beards: smooth,
    over: ['baldric'],
    shield: 'rattan',
  },
  line: {
    layers: [
      jacket(realm(), 48),
      { paint: PLATES, hem: 78, sleeve: 'none', thick: 1.8, belt: BELT },
    ],
    legs: TROUSERS,
    feet: 'boots',
    heads: ['broadHat', 'songHelm', 'broadHat'],
    beards: smooth,
    shield: 'standingEast',
    rider: { shield: 'rattan' },
  },
  heavy: {
    layers: [
      jacket(realm(), 30),
      {
        paint: PLATES,
        hem: 42,
        sleeve: 'none',
        thick: 2,
        belt: BELT,
        border: realm(),
        flare: 1.25,
      },
    ],
    legs: TROUSERS,
    feet: 'boots',
    heads: ['songHelm'],
    beards: smooth,
    over: ['plateArms'],
    shield: 'standingEast',
    rider: { shield: 'rattan', harness: ['lamHorse', 'saddle', 'bridle', 'tassels'] },
  },
  elite: {
    layers: [
      { ...jacket(realm(), 26), sleeve: 'wide' },
      {
        paint: paint([120, 112, 100], 'lamellar'),
        hem: 36,
        sleeve: 'none',
        thick: 2.2,
        belt: GILT,
        border: GILT,
        flare: 1.3,
      },
    ],
    legs: TROUSERS,
    feet: 'boots',
    heads: ['songHelmGilt'],
    beards: ['moustache', 'short', 'none'],
    over: ['plateArmsGilt', 'scarf'],
    shield: 'rattan',
    rider: { harness: ['lamHorse', 'saddle', 'bridle', 'tassels'] },
  },
};
const studded = (hem: number, border: Garment['paint']): Garment => ({
  paint: realm('studded'),
  hem,
  sleeve: 'none',
  thick: 2,
  belt: BELT,
  border,
  flare: 1.3,
});
/** From 1370: coats of cloth with plates riveted inside. */
const MING: Period = {
  levy: { ...SONG.levy, heads: ['broadHat', 'headwrap', 'realmHeadwrap', 'broadHat'] },
  light: { ...SONG.light!, heads: ['broadHat', 'realmHeadwrap', 'broadHat'] },
  line: {
    layers: [jacket(SLATE, 44), studded(56, BELT)],
    legs: TROUSERS,
    feet: 'boots',
    heads: ['broadHat', 'mingHelm', 'mingHelm'],
    beards: smooth,
    shield: 'rattan',
  },
  heavy: {
    layers: [jacket(SLATE, 30), studded(36, BELT)],
    legs: TROUSERS,
    feet: 'boots',
    heads: ['mingHelm'],
    beards: smooth,
    over: ['studdedArms'],
    shield: 'rattan',
  },
  elite: {
    layers: [jacket(SLATE, 26), { ...studded(32, GILT), belt: GILT }],
    legs: TROUSERS,
    feet: 'boots',
    heads: ['mingHelmGilt'],
    beards: ['moustache', 'short', 'none'],
    over: ['studdedArmsGilt', 'scarf'],
    shield: 'rattan',
    rider: { harness: ['saddle', 'bridle', 'cloth', 'flaps', 'tassels'] },
  },
};
/** Japan: laced plates with broad boards on the shoulders, and no shields in the hand. */
const LACED = realm('lamellar');
const GAITERS = { paint: dyed(74, 76, 92), cut: 'close' } as const;
const HAKAMA = { paint: dyed(200, 188, 164), cut: 'loose' } as const;
const japan = (late: boolean): Period => ({
  levy: {
    layers: [jacket(dyed(98, 108, 124), 66)],
    legs: BARE,
    feet: 'sandals',
    heads: late ? ['jingasa', 'jingasa', 'headwrap'] : ['eboshi', 'realmHeadwrap', 'eboshi'],
    beards: smooth,
    over: ['baldric'],
  },
  light: {
    layers: [jacket(dyed(146, 120, 92), 62)],
    legs: GAITERS,
    feet: 'sandals',
    heads: late ? ['jingasa', 'eboshi'] : ['eboshi', 'realmHeadwrap'],
    beards: smooth,
    over: ['baldric'],
  },
  line: {
    layers: [
      jacket(dyed(200, 188, 164), 66),
      {
        paint: paint([70, 64, 64], 'lamellar'),
        hem: 62,
        sleeve: 'none',
        thick: 1.8,
        belt: realm(),
        border: realm(),
        flare: 1.3,
      },
    ],
    legs: GAITERS,
    feet: 'sandals',
    heads: late ? ['jingasa', 'kabuto', 'eboshi'] : ['eboshi', 'kabuto', 'eboshi'],
    beards: smooth,
    over: ['baldric'],
  },
  heavy: {
    layers: [
      jacket(dyed(74, 80, 104), 60),
      { paint: LACED, hem: 54, sleeve: 'none', thick: 2.2, belt: BELT, flare: 1.5 },
    ],
    legs: GAITERS,
    feet: 'shoes',
    heads: ['kabuto'],
    beards: smooth,
    over: ['shoulderBoards'],
    rider: { harness: ['saddle', 'bridle', 'flaps', 'tassels'] },
  },
  elite: {
    layers: [
      { ...jacket(dyed(172, 62, 50), 56), sleeve: 'wide' },
      { paint: LACED, hem: 50, sleeve: 'none', thick: 2.4, belt: GILT, flare: 1.6 },
    ],
    legs: late ? GAITERS : HAKAMA,
    feet: 'boots',
    heads: ['kabutoCrest'],
    beards: ['moustache', 'none', 'short'],
    over: ['shoulderBoardsGilt'],
    rider: { harness: ['saddle', 'bridle', 'cloth', 'flaps', 'tassels'] },
  },
});
const PALE = dyed(206, 198, 180);
/** Korea: white coats under long armour, later a brimmed iron hat. */
const korea = (late: boolean): Period => {
  const base = late ? MING : SONG;
  const helms = late ? ['brimHelm'] : ['songHelm'];
  return {
    levy: {
      ...base.levy,
      layers: [jacket(PALE, 60)],
      heads: ['knot', 'realmHeadwrap', 'broadHat'],
    },
    light: { ...base.light!, layers: [jacket(PALE, 54)] },
    line: {
      ...base.line,
      layers: [jacket(PALE, 42), ...base.line.layers.slice(1)],
      heads: late ? ['brimHelm', 'broadHat', 'brimHelm'] : ['songHelm', 'broadHat'],
      over: ['sash'],
      shield: 'rattan',
    },
    heavy: {
      ...base.heavy!,
      layers: [jacket(PALE, 28), ...base.heavy!.layers.slice(1)],
      heads: helms,
      shield: 'rattan',
    },
    elite: base.elite,
  };
};
/** Tangut and Tibetan: laced hide to the knee, tall plated helmets, sheepskin. */
const HIGHLAND: Period = {
  levy: {
    layers: [jacket(dyed(120, 74, 56), 42)],
    legs: TROUSERS,
    feet: 'boots',
    heads: ['feltCap', 'feltCap', 'longHair'],
    beards: smooth,
    over: ['sheepskin'],
  },
  light: {
    layers: [jacket(dyed(104, 66, 54), 42)],
    legs: TROUSERS,
    feet: 'boots',
    heads: ['feltCap', 'plateHelm'],
    beards: smooth,
    over: ['sash'],
    shield: 'plainCane',
  },
  line: {
    layers: [
      jacket(dyed(120, 74, 56), 38),
      {
        paint: paint([142, 108, 74], 'lamellar'),
        hem: 62,
        sleeve: 'none',
        thick: 1.8,
        belt: realm(),
        border: realm(),
      },
    ],
    legs: TROUSERS,
    feet: 'boots',
    heads: ['plateHelm', 'feltCap', 'plateHelm'],
    beards: smooth,
    shield: 'rattan',
  },
  elite: {
    layers: [
      jacket(realm(), 34),
      { paint: PLATES, hem: 46, sleeve: 'none', thick: 2, belt: realm(), border: realm() },
    ],
    legs: TROUSERS,
    feet: 'boots',
    heads: ['plateHelm'],
    beards: smooth,
    over: ['plateArms', 'scarf'],
    shield: 'rattan',
    rider: { harness: ['lamHorse', 'saddle', 'bridle', 'tassels'] },
  },
};
const PONY: MountDress = {
  size: 0.92,
  stout: 1.05,
  coats: [
    [104, 66, 42],
    [156, 124, 82],
    [62, 50, 42],
    [128, 84, 52],
    [168, 160, 148],
  ],
  harness: ['saddle', 'bridle', 'cloth', 'tassels'],
};
const CHINA: Dress = {
  skin: [
    [226, 182, 142],
    [186, 138, 100],
  ],
  hair: BLACK,
  starts: [1370],
  periods: [SONG, MING],
  mounts: { ...MOUNTS, horse: PONY },
  weapons: { spear: 'tasselSpear', sword: 'dao', bow: 'hornBow', staff: 'cutterStaff' },
  swaps: {
    japanese: {
      starts: [1460],
      periods: [japan(false), japan(true)],
      weapons: { bow: 'greatBow', sword: 'tachi', staff: 'naginata' },
    },
    korean: { starts: [1400], periods: [korea(false), korea(true)] },
    tibetan: { starts: [], periods: [HIGHLAND] },
  },
};

// ---- southeast Asia ----

const MADDER = dyed(132, 52, 46);
const BROWN = dyed(128, 84, 52);
const SCALES = paint([150, 110, 62], 'scale');
const MAINLAND: Period = {
  levy: {
    layers: [wrap(BROWN, 68, { belt: realm() })],
    legs: BARE,
    feet: 'bare',
    heads: ['knot', 'cropped', 'cropped', 'nonLa'],
    beards: ['none'],
  },
  light: {
    layers: [wrap(MADDER, 66, { belt: realm(), border: realm() })],
    legs: BARE,
    feet: 'bare',
    heads: ['ropeKnot', 'cropped', 'ropeKnot'],
    beards: ['none'],
    over: ['baldric'],
    shield: 'fence',
  },
  line: {
    layers: [wrap(MADDER, 62, { belt: realm(), border: realm() })],
    legs: BARE,
    feet: 'bare',
    heads: ['ropeKnot', 'cropped', 'ropeKnot'],
    beards: ['none'],
    over: ['crossBands', 'waistEnd'],
    shield: 'fence',
  },
  heavy: {
    layers: [
      wrap(MADDER, 58, { border: realm() }),
      { paint: SCALES, hem: 86, sleeve: 'none', thick: 1.4, belt: realm() },
    ],
    legs: BARE,
    feet: 'bare',
    heads: ['khmerHelm', 'ropeKnot'],
    beards: ['none'],
    over: ['waistEnd'],
    shield: 'fence',
  },
  elite: {
    layers: [
      wrap(realm(), 54, { border: GILT, flare: 1.2 }),
      { paint: SCALES, hem: 86, sleeve: 'none', thick: 1.4, belt: GILT },
    ],
    legs: BARE,
    feet: 'bare',
    heads: ['khmerHelm'],
    beards: ['none'],
    over: ['waistEnd', 'breastPlate'],
    shield: 'fence',
    harness: ['elephantCloth', 'oneSaddle', 'elephantBrow', 'parasol'],
  },
};
const sarong = (p: Garment['paint'], hem: number, border = realm()): Garment =>
  wrap(p, hem, { border, belt: realm(), flare: 0.8 });
const JAVA: Period = {
  levy: {
    layers: [sarong(BROWN, 52)],
    legs: BARE,
    feet: 'bare',
    heads: ['iket', 'knot', 'iket', 'nonLa'],
    beards: ['none', 'none', 'moustache'],
  },
  light: {
    layers: [sarong(dyed(70, 78, 82), 54)],
    legs: BARE,
    feet: 'bare',
    heads: ['realmIket', 'iket', 'knot'],
    beards: ['none', 'moustache'],
    over: ['baldric'],
    shield: 'javaOval',
  },
  line: {
    layers: [
      sarong(MADDER, 48),
      { paint: SCALES, hem: 88, sleeve: 'none', thick: 1.3, belt: realm() },
    ],
    legs: BARE,
    feet: 'bare',
    heads: ['realmIket', 'realmIket', 'ropeKnot'],
    beards: ['none', 'moustache'],
    over: ['waistEnd'],
    shield: 'javaOval',
  },
  elite: {
    layers: [
      sarong(realm(), 42, GILT),
      { paint: SCALES, hem: 86, sleeve: 'none', thick: 1.4, belt: GILT },
    ],
    legs: BARE,
    feet: 'bare',
    heads: ['redCap', 'redCap', 'khmerHelm'],
    beards: ['none', 'moustache'],
    over: ['breastPlate', 'waistEnd'],
    shield: 'javaRound',
    harness: ['elephantCloth', 'oneSaddle', 'elephantBrow', 'parasol'],
  },
};
const VIET: Period = {
  levy: {
    layers: [jacket(dyed(112, 82, 60), 68)],
    legs: { paint: dyed(70, 62, 56), cut: 'loose' },
    feet: 'bare',
    heads: ['nonLa', 'headwrap', 'nonLa', 'knot'],
    beards: smooth,
  },
  light: {
    layers: [jacket(dyed(88, 70, 60), 66)],
    legs: { paint: dyed(70, 62, 56), cut: 'loose' },
    feet: 'bare',
    heads: ['realmHeadwrap', 'nonLa', 'realmHeadwrap'],
    beards: smooth,
    over: ['baldric'],
    shield: 'rattan',
  },
  line: {
    layers: [
      jacket(realm(), 62),
      { paint: PLATES, hem: 84, sleeve: 'none', thick: 1.5, belt: BELT },
    ],
    legs: { paint: dyed(70, 62, 56), cut: 'loose' },
    feet: 'sandals',
    heads: ['nonLa', 'realmHeadwrap', 'broadHat'],
    beards: smooth,
    shield: 'rattan',
  },
  elite: { ...SONG.elite, harness: ['elephantCloth', 'oneSaddle', 'elephantBrow', 'parasol'] },
};
const ISLES: Dress = {
  skin: [
    [196, 144, 102],
    [118, 78, 54],
  ],
  hair: BLACK,
  starts: [],
  periods: [MAINLAND],
  mounts: {
    ...MOUNTS,
    horse: { ...PONY, size: 0.84, harness: ['saddle', 'bridle', 'cloth'] },
    elephant: { ...ELEPHANT, harness: ['elephantCloth', 'oneSaddle', 'elephantBrow'] },
  },
  weapons: { sword: 'dao', bow: 'longbow' },
  swaps: {
    malay_javanese: { periods: [JAVA] },
    vietic: {
      periods: [VIET],
      skin: [
        [214, 166, 124],
        [156, 110, 78],
      ],
      weapons: { spear: 'tasselSpear', sword: 'dao', bow: 'hornBow' },
    },
  },
};

// ---- Mesoamerica ----

const CLOUT = wrap(COTTON, 74, { border: realm() });
const ARMOUR: Garment = {
  paint: paint([212, 202, 178], 'quilt', 'cloth'),
  hem: 80,
  sleeve: 'none',
  thick: 2.2,
  belt: realm(),
};
const TOLLAN: Period = {
  levy: {
    layers: [CLOUT],
    legs: BARE,
    feet: 'sandals',
    heads: ['longHair', 'redCord', 'bare'],
    beards: ['none'],
    over: ['knottedCloak'],
    shield: 'caneRound',
  },
  light: {
    layers: [CLOUT],
    legs: BARE,
    feet: 'sandals',
    heads: ['redCord', 'tiedHair', 'longHair'],
    beards: ['none'],
    over: ['hipCloth', 'baldric'],
    shield: 'caneRound',
  },
  line: {
    layers: [ARMOUR],
    legs: BARE,
    feet: 'sandals',
    heads: ['redCord', 'tiedHair', 'redCord'],
    beards: ['none'],
    over: ['hipCloth', 'yoke'],
    shield: 'featherRound',
  },
  heavy: {
    layers: [{ ...ARMOUR, hem: 66, border: realm() }],
    legs: BARE,
    feet: 'sandals',
    heads: ['featherBand', 'tiedHair'],
    beards: ['none'],
    over: ['hipCloth', 'yoke'],
    shield: 'featherRound',
  },
  elite: {
    layers: [{ ...ARMOUR, hem: 64, border: realm('feather'), belt: GILT }],
    legs: BARE,
    feet: 'sandals',
    heads: ['quetzalHelm', 'featherBand', 'quetzalHelm'],
    beards: ['none'],
    over: ['realmKnottedCloak', 'greenstone'],
    shield: 'featherRoundFine',
  },
};
/** From 1400: suits of feathers in one piece for the few, one back standard in four. */
const MEXICA: Period = {
  ...TOLLAN,
  elite: {
    layers: [
      { paint: realm('feather'), hem: 62, sleeve: 'long', thick: 1.6, belt: GILT, flare: 0.8 },
    ],
    legs: { paint: realm('feather'), cut: 'close' },
    feet: 'sandals',
    heads: ['featherHood', 'quetzalHelm', 'featherHood'],
    beards: ['none'],
    over: ['hipCloth', 'greenstone', 'backStandard'],
    shield: 'featherRoundFine',
  },
};
const MAYA: Period = {
  ...TOLLAN,
  levy: {
    ...TOLLAN.levy,
    heads: ['mayaKnot', 'longHair', 'mayaKnot'],
    over: ['cottonEnds'],
    shield: 'mat',
  },
  light: {
    ...TOLLAN.light!,
    heads: ['mayaKnot', 'redCord'],
    over: ['cottonEnds', 'baldric'],
    shield: 'mat',
  },
  line: {
    ...TOLLAN.line,
    heads: ['mayaKnot', 'mayaKnot', 'redCord'],
    over: ['cottonEnds', 'sash', 'yoke'],
    shield: 'mat',
  },
  heavy: {
    ...TOLLAN.heavy!,
    heads: ['mayaKnot', 'mayaPlume'],
    over: ['cottonEnds', 'yoke'],
    shield: 'mat',
  },
  elite: {
    ...TOLLAN.elite,
    heads: ['mayaPlume'],
    over: ['realmKnottedCloak', 'greenstone', 'cottonEnds'],
    shield: 'featherRound',
  },
};
/**
 * Arms of peoples without iron. Every name that could mean a steel blade, an iron hoe or a lance is
 * given one of their own here, so that none is ever drawn, whatever the map is told.
 */
const MEXICAN_ARMS: NonNullable<Dress['weapons']> = {
  spear: 'stoneSpear',
  broadSpear: 'stoneSpear',
  lance: 'stoneSpear',
  pike: 'stoneSpear',
  staff: 'stoneSpear',
  javelin: 'woodJavelin',
  sword: 'edgedClub',
  axe: 'edgedClub',
  greatAxe: 'edgedClub',
  mace: 'hardClub',
  club: 'hardClub',
  flail: 'hardClub',
  bow: 'flatBow',
  tool: 'diggingStick',
};
const MEXICO: Dress = {
  skin: [
    [190, 136, 98],
    [126, 82, 56],
  ],
  hair: BLACK,
  starts: [1400],
  periods: [TOLLAN, MEXICA],
  mounts: MOUNTS,
  weapons: MEXICAN_ARMS,
  swaps: { maya: { starts: [], periods: [MAYA] } },
};

// ---- the Andes ----

const SHIRT: Garment = { paint: dyed(150, 52, 44), hem: 78, sleeve: 'none', flare: 0.5 };
const HIGHLANDS: Period = {
  levy: {
    layers: [SHIRT],
    legs: BARE,
    feet: 'sandals',
    heads: ['slingBand', 'bare', 'slingBand'],
    beards: ['none'],
    over: ['uncuPlain'],
  },
  light: {
    layers: [SHIRT],
    legs: BARE,
    feet: 'sandals',
    heads: ['slingBand', 'band', 'slingBand'],
    beards: ['none'],
    over: ['uncuPlain'],
    shield: 'apron',
  },
  line: {
    layers: [SHIRT],
    legs: BARE,
    feet: 'sandals',
    heads: ['woodCap', 'woodCap', 'slingBand'],
    beards: ['none'],
    over: ['uncuBands'],
    shield: 'apron',
  },
  heavy: {
    layers: [SHIRT],
    legs: BARE,
    feet: 'sandals',
    heads: ['woodCap'],
    beards: ['none'],
    over: ['uncuSteps', 'legFringe'],
    shield: 'apron',
  },
  elite: {
    layers: [SHIRT],
    legs: BARE,
    feet: 'sandals',
    heads: ['crossCrest'],
    beards: ['none'],
    over: ['uncuSteps', 'discs', 'legFringe'],
    shield: 'apron',
  },
};
const ANDES: Dress = {
  skin: [
    [190, 136, 100],
    [128, 84, 58],
  ],
  hair: BLACK,
  starts: [],
  periods: [HIGHLANDS],
  mounts: MOUNTS,
  weapons: {
    spear: 'bronzeSpear',
    broadSpear: 'bronzeSpear',
    lance: 'bronzeSpear',
    pike: 'bronzePike',
    staff: 'bronzePike',
    javelin: 'woodJavelin',
    sword: 'starMace',
    mace: 'starMace',
    club: 'starMace',
    flail: 'starMace',
    axe: 'bronzeAxe',
    greatAxe: 'bronzeAxe',
    bow: 'flatBow',
    tool: 'diggingStick',
  },
};

// ---- north America, Oceania, the Caribbean ----

const BUCKSKIN = paint([176, 140, 98], 'leather', 'cloth');
const LEGGINGS = { paint: BUCKSKIN, cut: 'close' } as const;
const RIVER: Period = {
  levy: {
    layers: [wrap(BUCKSKIN, 72, { border: realm('leather') })],
    legs: LEGGINGS,
    feet: 'shoes',
    heads: ['longHair', 'hairFeather', 'longHair'],
    beards: ['none'],
    over: ['sash'],
  },
  light: {
    layers: [wrap(BUCKSKIN, 70, { border: realm('leather') })],
    legs: LEGGINGS,
    feet: 'shoes',
    heads: ['roach', 'hairFeather', 'longHair'],
    beards: ['none'],
    over: ['plainMantle'],
    shield: 'caneOval',
  },
  line: {
    layers: [wrap(BUCKSKIN, 66, { border: realm('leather') })],
    legs: LEGGINGS,
    feet: 'shoes',
    heads: ['roach', 'hairFeather', 'roach'],
    beards: ['none'],
    over: ['hideMantle', 'throatShell'],
    shield: 'caneOval',
  },
  elite: {
    layers: [wrap(realm('leather'), 62, { border: paint([222, 210, 190], 'plain') })],
    legs: LEGGINGS,
    feet: 'shoes',
    heads: ['copperCrest', 'roach', 'copperCrest'],
    beards: ['none'],
    over: ['featherMantle', 'copperRings'],
    shield: 'caneOval',
  },
};
const TAPA = dyed(188, 152, 104, 'cloth');
const SEA: Period = {
  levy: {
    layers: [wrap(TAPA, 54, { belt: realm(), flare: 1.1 })],
    legs: BARE,
    feet: 'bare',
    heads: ['bigHair', 'knot', 'bigHair'],
    beards: ['none', 'short', 'none'],
  },
  light: {
    layers: [wrap(TAPA, 52, { belt: realm(), border: realm(), flare: 1.1 })],
    legs: BARE,
    feet: 'bare',
    heads: ['bigHair', 'tapaTurban', 'knot'],
    beards: ['none', 'short', 'none'],
    over: ['sash'],
  },
  line: {
    layers: [wrap(realm(), 46, { border: dyed(122, 74, 48), flare: 1.2 })],
    legs: BARE,
    feet: 'bare',
    heads: ['tapaTurban', 'bigHair', 'bigHair'],
    beards: ['none', 'short'],
    over: ['matGirdle'],
  },
  elite: {
    layers: [wrap(realm(), 38, { border: dyed(208, 190, 152), flare: 1.3 })],
    legs: BARE,
    feet: 'bare',
    heads: ['redFeathers', 'tapaTurban', 'redFeathers'],
    beards: ['none', 'short'],
    over: ['matGirdle', 'redFeatherEdge', 'toothCollar'],
  },
};
const ISLANDS: Period = {
  levy: {
    layers: [wrap(COTTON, 74, { belt: realm() })],
    legs: BARE,
    feet: 'bare',
    heads: ['fringe'],
    beards: ['none'],
  },
  light: {
    layers: [wrap(realm(), 72)],
    legs: BARE,
    feet: 'bare',
    heads: ['fringe', 'fringeBand'],
    beards: ['none'],
    over: ['cottonBands'],
  },
  line: {
    layers: [wrap(realm(), 70)],
    legs: BARE,
    feet: 'bare',
    heads: ['fringeBand', 'fringe', 'fringeBand'],
    beards: ['none'],
    over: ['cottonBands', 'wovenBelt'],
  },
  elite: {
    layers: [wrap(realm(), 66, { border: COTTON })],
    legs: BARE,
    feet: 'bare',
    heads: ['parrotBand'],
    beards: ['none'],
    over: ['cottonBands', 'wovenBelt', 'toothCollar'],
  },
};
/** Wood, stone and bone for all three worlds: a club, a spear, a bow (see `MEXICAN_ARMS`). */
const woodenArms = (club: string, spear: string, bow: string): NonNullable<Dress['weapons']> => ({
  spear,
  broadSpear: spear,
  lance: spear,
  pike: spear,
  staff: spear,
  javelin: 'woodJavelin',
  sword: club,
  axe: club,
  greatAxe: club,
  mace: club,
  club,
  edgedClub: club,
  flail: club,
  bow,
  tool: 'diggingStick',
});
const THREE_WORLDS: Dress = {
  skin: [
    [196, 142, 104],
    [138, 92, 64],
  ],
  hair: BLACK,
  starts: [],
  periods: [RIVER],
  mounts: MOUNTS,
  weapons: woodenArms('ballClub', 'stoneSpear', 'flatBow'),
  swaps: {
    polynesian: {
      skin: [
        [184, 132, 92],
        [122, 82, 56],
      ],
      periods: [SEA],
      weapons: woodenArms('longClub', 'barbedSpear', 'flatBow'),
    },
    caribbean_amazonian: {
      skin: [
        [190, 136, 98],
        [130, 86, 58],
      ],
      periods: [ISLANDS],
      weapons: woodenArms('flatClub', 'barbedSpear', 'palmBow'),
    },
  },
};

export const DRESS_EAST: Readonly<Record<string, Dress>> = {
  sahelian: SAHELIAN,
  swahili_southern: SOUTHERN,
  south_asia: INDIA,
  east_asia: CHINA,
  southeast_asia: ISLES,
  mesoamerica: MEXICO,
  andes: ANDES,
  americas_oceania: THREE_WORLDS,
};
