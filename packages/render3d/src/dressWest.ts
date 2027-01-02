/**
 * Dress of the western groups (January 2027; `docs/SOLDIERS_ART_GUIDE.md`, sections 3.1 to 3.7 and
 * 3.9), by periods, ranks and peoples. What a field means: see `dress.ts`. Uncertain choices are marked [U] in the guide.
 */
import type { RGB } from './geometry.ts';
import type { Dress, Garment, LookName, MountDress, Outfit } from './dress.ts';
import { GILT, MAIL, paint, realm, skin, type Paint } from './sculpt.ts';
import { BELT, dyed, HEM, HORSE_COATS, MOUNTS, tunic } from './wardrobe.ts';

// ---- the Latin West ----

const WOOL_L = dyed(138, 120, 94);
const WOAD = dyed(70, 82, 96);
const QUILT = dyed(176, 160, 128, 'quilt');
const HOSE = { paint: dyed(104, 84, 64), cut: 'close' } as const;
const MAIL_LEGS = { paint: MAIL, cut: 'close' } as const;
const STEEL = paint([160, 164, 170], 'iron');
const hauberk = (hem: number): Garment => ({
  paint: MAIL,
  hem,
  sleeve: 'long',
  thick: 1.2,
  belt: BELT,
});
const surcoat = (hem: number): Garment => ({
  paint: realm(),
  hem,
  sleeve: 'none',
  thick: 1,
  flare: 1.35,
  belt: BELT,
  open: true,
});
const padded: Garment = { paint: QUILT, hem: 60, sleeve: 'long', thick: 2.2, belt: BELT };
const faces = ['none', 'stubble', 'moustache', 'short'] as const;

type Period = Record<'levy' | 'line' | 'heavy' | 'elite', Outfit> &
  Partial<Record<LookName, Outfit>>;
/** 1000 to 1199: the men of the Bayeux embroidery. */
const NORMAN: Period = {
  levy: {
    layers: [tunic(WOOL_L)],
    legs: HOSE,
    feet: 'shoes',
    heads: ['bare', 'hood', 'cap', 'bare'],
    beards: faces,
    shield: 'plainKite',
  },
  light: {
    layers: [tunic(WOAD, { border: realm() })],
    legs: HOSE,
    feet: 'shoes',
    heads: ['nasal', 'realmHood', 'bare'],
    beards: faces,
    over: ['sash'],
    shield: 'kite',
  },
  line: {
    layers: [tunic(realm()), { ...padded, sleeve: 'half' }],
    legs: HOSE,
    feet: 'shoes',
    heads: ['nasal', 'nasal', 'nasalMail'],
    beards: faces,
    shield: 'kite',
  },
  heavy: {
    layers: [tunic(realm(), { hem: 42 }), hauberk(56)],
    legs: HOSE,
    feet: 'shoes',
    heads: ['nasalMail'],
    beards: ['none', 'moustache', 'none', 'stubble'],
    over: ['sash'],
    shield: 'kite',
  },
  elite: {
    layers: [tunic(realm(), { hem: 44 }), hauberk(54)],
    legs: MAIL_LEGS,
    feet: 'shoes',
    heads: ['nasalMail'],
    beards: ['none', 'moustache', 'stubble'],
    over: ['cloak'],
    shield: 'kite',
  },
};
/** 1200 to 1349: cloth over the mail. */
const GOTHIC: Period = {
  levy: {
    layers: [tunic(WOOL_L)],
    legs: HOSE,
    feet: 'shoes',
    heads: ['hood', 'realmHood', 'coif', 'bare'],
    beards: faces,
    over: ['sash'],
  },
  light: {
    layers: [tunic(WOAD)],
    legs: HOSE,
    feet: 'shoes',
    heads: ['hood', 'ironHat', 'realmHood'],
    beards: faces,
    over: ['sash'],
    shield: 'heater',
  },
  line: {
    layers: [
      { ...padded, hem: 56 },
      { ...surcoat(66), open: false },
    ],
    legs: HOSE,
    feet: 'shoes',
    heads: ['ironHat', 'ironHat', 'mailCoif'],
    beards: faces,
    shield: 'heater',
  },
  heavy: {
    layers: [hauberk(54), surcoat(38)],
    legs: MAIL_LEGS,
    feet: 'shoes',
    heads: ['ironHat', 'mailCoif'],
    shield: 'heater',
    rider: { heads: ['greatHelm'], harness: ['caparison', 'saddle', 'bridle'] },
  },
  elite: {
    layers: [hauberk(54), surcoat(34)],
    legs: MAIL_LEGS,
    feet: 'shoes',
    heads: ['greatHelm'],
    over: ['cloak'],
    shield: 'heater',
    rider: { over: [], harness: ['caparison', 'saddle', 'bridle'] },
  },
};
/** From 1350: plate, and no shield in the line. */
const PLATE_LEGS = { paint: STEEL, cut: 'close' } as const;
const harnessed: Garment = { paint: MAIL, hem: 74, sleeve: 'long', sleevePaint: STEEL, thick: 1 };
const LATE: Period = {
  levy: {
    layers: [tunic(dyed(112, 92, 72), { hem: 66 })],
    legs: { paint: dyed(86, 62, 56), cut: 'close' },
    feet: 'shoes',
    heads: ['hood', 'ironHat', 'realmHood'],
    beards: ['none', 'stubble', 'none'],
    over: ['baldric'],
  },
  light: {
    layers: [tunic(WOAD, { hem: 68 })],
    legs: { paint: dyed(108, 58, 48), cut: 'close' },
    feet: 'boots',
    heads: ['ironHat', 'realmHood'],
    beards: ['none', 'stubble'],
    over: ['baldric'],
    shield: 'buckler',
  },
  line: {
    layers: [{ ...padded, hem: 68 }],
    legs: { paint: dyed(108, 58, 48), cut: 'close' },
    feet: 'shoes',
    heads: ['ironHat', 'ironHat', 'sallet'],
    over: ['baldric'],
    shield: 'buckler',
  },
  heavy: {
    layers: [harnessed, { paint: realm('quilt'), hem: 72, sleeve: 'none', thick: 1.6, belt: BELT }],
    legs: PLATE_LEGS,
    feet: 'plate',
    heads: ['bascinet'],
    over: ['plates'],
    rider: { harness: ['saddle', 'bridle', 'wCloth'] },
  },
  elite: {
    layers: [harnessed, { paint: STEEL, hem: 78, sleeve: 'none', thick: 1.8, belt: realm() }],
    legs: PLATE_LEGS,
    feet: 'plate',
    heads: ['wBascinetPlume', 'wSalletPlume'],
    over: ['plates', 'wBaldric'],
    rider: { harness: ['saddle', 'bridle', 'wCloth', 'steel'] },
  },
};
const FAIR: readonly [RGB, RGB] = [
  [222, 182, 152],
  [188, 142, 110],
];
const LATIN: Dress = {
  weapons: { bow: 'wBow', crossbow: 'wCrossbow' },
  skin: FAIR,
  hair: [
    [74, 52, 36],
    [112, 80, 50],
    [48, 36, 28],
    [150, 112, 68],
    [126, 118, 110],
  ],
  starts: [1200, 1350],
  periods: [NORMAN, GOTHIC, LATE],
  mounts: {
    ...MOUNTS,
    horse: { size: 1, coats: HORSE_COATS, harness: ['saddle', 'bridle', 'breastStrap', 'wCloth'] },
  },
};

// ---- the North ----

type Periods = Dress['periods'];
const shirt = (p: Paint, hem: number, more: Partial<Garment> = {}): Garment =>
  tunic(p, { hem, ...more });
const LICHEN = dyed(120, 128, 98);
const MADDER = dyed(146, 84, 64);
const WOOL_N = dyed(130, 116, 90);
const PALE_QUILT = dyed(184, 168, 134, 'quilt');
const DARK_HOSE = { paint: dyed(100, 86, 70), cut: 'close' } as const;
const bearded = ['full', 'short', 'full', 'moustache'] as const;
/** 1000 to 1249: big round shields, long axes, cloaks; a third bareheaded. */
const NORTH_EARLY: Period = {
  levy: {
    layers: [shirt(WOOL_N, 52)],
    legs: DARK_HOSE,
    feet: 'shoes',
    heads: ['longHair', 'cap', 'longHair', 'wCapRealm'],
    beards: bearded,
    shield: 'wNorthPlain',
  },
  light: {
    layers: [shirt(LICHEN, 52, { border: realm() })],
    legs: DARK_HOSE,
    feet: 'shoes',
    heads: ['longHair', 'wCapRealm', 'nasal', 'longHair'],
    beards: bearded,
    shield: 'wNorthRound',
    over: ['sash'],
  },
  line: {
    layers: [shirt(MADDER, 50), { ...padded, paint: PALE_QUILT, hem: 64 }],
    legs: DARK_HOSE,
    feet: 'shoes',
    heads: ['nasal', 'nasal', 'longHair'],
    beards: bearded,
    shield: 'wNorthRound',
  },
  heavy: {
    layers: [shirt(MADDER, 46), { ...hauberk(66), sleeve: 'half' }],
    legs: DARK_HOSE,
    feet: 'shoes',
    heads: ['nasal', 'nasalMail'],
    beards: bearded,
    over: ['sash'],
    shield: 'wNorthRound',
  },
  elite: {
    layers: [shirt(realm(), 42, { border: GILT }), hauberk(54)],
    legs: DARK_HOSE,
    feet: 'boots',
    heads: ['wBrowHelm', 'nasalMail'],
    beards: bearded,
    over: ['wSideCloak'],
    shield: 'wNorthRound',
  },
};
/** From 1250: hoods and iron hats, mail over quilt, axes still. */
const NORTH_LATE: Period = {
  levy: {
    layers: [shirt(WOOL_N, 54)],
    legs: DARK_HOSE,
    feet: 'shoes',
    heads: ['hood', 'realmHood', 'hood', 'longHair'],
    beards: bearded,
    shield: 'wNorthSmall',
  },
  light: {
    layers: [shirt(LICHEN, 56, { border: realm() })],
    legs: DARK_HOSE,
    feet: 'shoes',
    heads: ['hood', 'ironHat', 'realmHood'],
    beards: bearded,
    shield: 'wNorthSmall',
    over: ['sash'],
  },
  line: {
    layers: [
      { ...padded, paint: PALE_QUILT, hem: 54 },
      { paint: realm(), hem: 78, sleeve: 'none', thick: 0.9, belt: BELT },
    ],
    legs: DARK_HOSE,
    feet: 'shoes',
    heads: ['ironHat', 'ironHat', 'mailCoif'],
    beards: bearded,
    shield: 'heater',
  },
  heavy: {
    layers: [
      { ...padded, paint: PALE_QUILT, hem: 46 },
      { ...hauberk(62), sleeve: 'half' },
    ],
    legs: DARK_HOSE,
    feet: 'boots',
    heads: ['bascinet', 'ironHat'],
    beards: bearded,
    over: ['sash'],
    shield: 'heater',
  },
  elite: {
    layers: [{ ...padded, paint: PALE_QUILT, hem: 42 }, hauberk(54)],
    legs: DARK_HOSE,
    feet: 'boots',
    heads: ['bascinet', 'mailCoif'],
    beards: bearded,
    over: ['wFurCloak'],
    shield: 'heater',
  },
};
const PONY: MountDress = {
  size: 0.9,
  stout: 1.12,
  coats: [
    [158, 128, 84],
    [146, 112, 72],
    [108, 84, 60],
    [92, 62, 44],
    [176, 164, 142],
  ],
  harness: ['saddle', 'bridle', 'wFleeceCloth'],
};
const SAFFRON = dyed(184, 146, 72);
const BARE_LEGS = { paint: skin(), cut: 'bare' } as const;
const kern = (o: Partial<Outfit> = {}): Outfit => ({
  layers: [shirt(SAFFRON, 50, { sleeve: 'wide', flare: 1.3 })],
  legs: BARE_LEGS,
  feet: 'bare',
  heads: ['longHair'],
  beards: ['moustache', 'full', 'none', 'moustache'],
  over: ['sash'],
  ...o,
});
const gaels = (late: boolean): Period => ({
  levy: kern({ shield: 'wDomeHide' }),
  light: kern({ over: ['sash', 'wYoke'], shield: 'wNorthSmall' }),
  line: kern({
    layers: [
      shirt(SAFFRON, 46, { sleeve: 'wide', flare: 1.3 }),
      { paint: dyed(108, 74, 52), hem: 84, sleeve: 'none', thick: 1.4, belt: realm() },
    ],
    feet: 'shoes',
    over: ['wShagMantle'],
    shield: 'wNorthSmall',
  }),
  heavy: {
    layers: [shirt(SAFFRON, 44), { ...hauberk(60), sleeve: 'half' }],
    legs: BARE_LEGS,
    feet: 'shoes',
    heads: late ? ['bascinet', 'ironHat'] : ['nasalMail', 'nasal'],
    beards: bearded,
    over: ['sash', 'wYoke'],
    shield: 'wNorthSmall',
  },
  elite: {
    layers: [{ ...padded, paint: PALE_QUILT, hem: 42 }, hauberk(54)],
    legs: DARK_HOSE,
    feet: 'shoes',
    heads: late ? ['bascinet', 'mailCoif'] : ['nasalMail'],
    beards: bearded,
    over: ['sash', 'wYoke'],
    shield: 'wNorthSmall',
  },
});
const NORTH: Dress = {
  skin: [
    [226, 188, 160],
    [196, 152, 122],
  ],
  hair: [
    [168, 130, 82],
    [126, 78, 46],
    [92, 66, 44],
    [188, 156, 108],
  ],
  starts: [1250],
  periods: [NORTH_EARLY, NORTH_LATE],
  mounts: { ...MOUNTS, horse: PONY },
  weapons: { bow: 'wLongbow', crossbow: 'wCrossbow', greatAxe: 'wDaneAxe' },
  swaps: {
    gaelic: {
      periods: [gaels(false), gaels(true)],
      weapons: { bow: 'wLongbow', crossbow: 'wCrossbow', greatAxe: 'wSparth' },
    },
  },
};

// ---- the Slavs and the lands of the Carpathians ----

const COAT_S = dyed(146, 126, 98);
const COAT_RED = dyed(146, 82, 62);
const SHEEP = paint([178, 160, 128], 'hair', 'cloth');
const LAMELLAR = paint([150, 146, 138], 'lamellar');
const BOOT_LEGS = { paint: dyed(106, 94, 80), cut: 'loose' } as const;
const FUR_TRIM = paint([92, 66, 44], 'hair');
const belted = (p: Paint, hem = 46, more: Partial<Garment> = {}): Garment =>
  tunic(p, { hem, flare: 1.15, border: FUR_TRIM, ...more });
const slavBeards = ['full', 'full', 'moustache', 'short'] as const;
const plated = (p: Paint, hem: number, sleeve: Garment['sleeve'] = 'none'): Garment => ({
  paint: p,
  hem,
  sleeve,
  thick: 1.8,
  belt: BELT,
});
const SLAV_EARLY: Period = {
  levy: {
    layers: [belted(COAT_S)],
    legs: BOOT_LEGS,
    feet: 'boots',
    heads: ['wFurRim', 'cap', 'wFleece', 'bare'],
    beards: slavBeards,
    shield: 'wAlmondPlain',
  },
  light: {
    layers: [belted(COAT_RED)],
    legs: BOOT_LEGS,
    feet: 'boots',
    heads: ['wFurRim', 'wFurRim', 'wShishak'],
    beards: slavBeards,
    shield: 'wAlmond',
  },
  line: {
    layers: [belted(COAT_RED, 44), { ...padded, hem: 58, flare: 1.1 }],
    legs: BOOT_LEGS,
    feet: 'boots',
    heads: ['wShishak', 'wFurRim'],
    beards: slavBeards,
    shield: 'wAlmond',
  },
  heavy: {
    layers: [belted(COAT_RED, 42), { ...hauberk(62), sleeve: 'half' }],
    legs: BOOT_LEGS,
    feet: 'boots',
    heads: ['wShishak'],
    beards: slavBeards,
    over: ['sash'],
    shield: 'wAlmond',
  },
  elite: {
    layers: [
      belted(realm(), 42, { border: GILT }),
      { ...hauberk(62), sleeve: 'half' },
      plated(LAMELLAR, 72),
    ],
    legs: BOOT_LEGS,
    feet: 'boots',
    heads: ['wShishakGilt'],
    beards: slavBeards,
    over: ['wSideCloak'],
    shield: 'wAlmond',
  },
};
const SLAV_LATE: Period = {
  levy: {
    layers: [belted(SHEEP, 52)],
    legs: BOOT_LEGS,
    feet: 'boots',
    heads: ['wFleece', 'wFurRim', 'cap'],
    beards: slavBeards,
    shield: 'wAlmondPlain',
  },
  light: {
    layers: [belted(COAT_RED, 46)],
    legs: BOOT_LEGS,
    feet: 'boots',
    heads: ['wFurRim', 'wFurRim', 'wShishak'],
    beards: slavBeards,
    over: ['sash'],
    shield: 'wPavise',
    rider: { shield: 'heater' },
  },
  line: {
    layers: [{ ...padded, hem: 44, flare: 1.2, belt: realm(), border: realm() }],
    legs: BOOT_LEGS,
    feet: 'boots',
    heads: ['wShishak', 'ironHat'],
    beards: slavBeards,
    shield: 'wPavise',
    rider: { shield: 'heater' },
  },
  heavy: {
    layers: [belted(COAT_RED, 42), hauberk(58), plated(paint([140, 140, 140], 'scale'), 76)],
    legs: BOOT_LEGS,
    feet: 'boots',
    heads: ['wShishak'],
    beards: slavBeards,
    over: ['sash'],
    shield: 'wPavise',
    rider: { shield: 'heater' },
  },
  elite: {
    layers: [
      belted(realm(), 42, { border: GILT }),
      hauberk(60),
      plated(paint([156, 156, 156], 'scale'), 76),
    ],
    legs: BOOT_LEGS,
    feet: 'boots',
    heads: ['wShishakGilt'],
    beards: slavBeards,
    over: ['wSideCloak'],
    shield: 'heater',
  },
};
/** Bohemia and Poland from the 14th century: western plate, iron hats, tall shields. */
const SLAV_WEST: Period = {
  ...SLAV_LATE,
  light: { ...LATE.light!, shield: 'wPavise', rider: { shield: 'heater' } },
  line: { ...LATE.line, heads: ['ironHat'], shield: 'wPavise', rider: { shield: 'heater' } },
  heavy: { ...LATE.heavy, heads: ['ironHat', 'bascinet'] },
  elite: LATE.elite,
};
const rideCoat = (p: Paint, hem = 42, more: Partial<Garment> = {}): Garment => ({
  paint: p,
  hem,
  sleeve: 'long',
  flare: 1.3,
  thick: 1.2,
  belt: BELT,
  open: true,
  ...more,
});
const MAGYAR_EARLY: Period = {
  ...SLAV_EARLY,
  levy: {
    ...SLAV_EARLY.levy,
    layers: [rideCoat(COAT_S)],
    heads: ['wFeltPoint', 'wFurRim', 'wFleece'],
    over: ['wFacing'],
  },
  light: {
    layers: [rideCoat(MADDER)],
    legs: BOOT_LEGS,
    feet: 'boots',
    heads: ['wFurRim', 'wFeltPoint'],
    beards: ['moustache', 'full', 'moustache'],
    over: ['wFacing', 'sash', 'wBowCase'],
    shield: 'smallRound',
  },
  line: {
    ...SLAV_EARLY.line,
    rider: {
      layers: [rideCoat(MADDER), plated(paint([116, 84, 60], 'lamellar'), 78)],
      over: ['wBowCase', 'sash'],
      shield: 'smallRound',
    },
  },
};
const MAGYAR_LATE: Period = {
  ...SLAV_WEST,
  levy: { ...SLAV_LATE.levy, heads: ['wFurRim', 'wFleece', 'wHuszarCap'] },
  light: {
    layers: [
      rideCoat(MADDER, 50),
      { paint: realm(), hem: 84, sleeve: 'none', thick: 1, belt: GILT },
    ],
    legs: { paint: dyed(72, 82, 98), cut: 'close' },
    feet: 'boots',
    heads: ['wHuszarCap'],
    beards: ['moustache', 'moustache', 'full'],
    shield: 'wPavise',
    rider: { shield: 'wWing' },
  },
};
const SLAVS: Dress = {
  weapons: { bow: 'wBow', crossbow: 'wCrossbow' },
  skin: [
    [224, 184, 154],
    [190, 146, 114],
  ],
  hair: [
    [112, 80, 50],
    [74, 52, 36],
    [150, 114, 74],
  ],
  starts: [1300],
  periods: [SLAV_EARLY, SLAV_LATE],
  mounts: {
    ...MOUNTS,
    horse: {
      size: 0.95,
      stout: 1.05,
      coats: [
        [92, 58, 40],
        [64, 46, 36],
        [120, 78, 50],
        [150, 144, 136],
      ],
      harness: ['saddle', 'bridle', 'wTassels', 'wCloth'],
    },
  },
  swaps: {
    west_slavic: { starts: [1300, 1350], periods: [SLAV_EARLY, SLAV_LATE, SLAV_WEST] },
    magyar: {
      starts: [1300, 1430],
      periods: [
        MAGYAR_EARLY,
        { ...MAGYAR_EARLY, heavy: GOTHIC.heavy, elite: GOTHIC.elite },
        MAGYAR_LATE,
      ],
      weapons: { bow: 'wHornBow', crossbow: 'wCrossbow', sword: 'sabre' },
    },
  },
};

// ---- East Rome and the Caucasus ----

const MEDIT: readonly [RGB, RGB] = [
  [214, 170, 134],
  [168, 120, 86],
];
const ROMAN_RED = dyed(128, 54, 48);
const KLIVANION = paint([146, 138, 122], 'lamellar');
const SCALES = paint([150, 128, 96], 'scale');
const KAVADION = dyed(190, 172, 132, 'quilt');
const romanBeards = ['short', 'full', 'stubble', 'short'] as const;
const romans = (late: boolean): Period => {
  const shieldOf = late ? 'wRomanKite' : 'wRomanOval';
  const hem = late ? 56 : 50;
  const rider = { shield: late ? 'wRomanKite' : 'wRomanRound' };
  return {
    levy: {
      layers: [shirt(dyed(160, 140, 108), 50, { border: ROMAN_RED })],
      legs: { paint: dyed(96, 78, 62), cut: 'close' },
      feet: 'boots',
      heads: ['wFeltCap', 'bare', 'wrap', 'wFeltCap'],
      beards: romanBeards,
      over: ['sash'],
      shield: 'wDomeHide',
    },
    light: {
      layers: [shirt(ROMAN_RED, 50, { border: realm() })],
      legs: { paint: dyed(96, 78, 62), cut: 'close' },
      feet: 'boots',
      heads: ['wFeltCap', 'wRomanHelm', 'wrap'],
      beards: romanBeards,
      over: ['sash'],
      shield: shieldOf,
      rider,
    },
    line: {
      // (A short corselet of scales over the padded coat; those in full armour wear mail beneath.)
      layers: [
        shirt(ROMAN_RED, 48),
        { ...padded, paint: KAVADION, hem },
        { ...plated(SCALES, 96), belt: realm() },
      ],
      legs: { paint: dyed(78, 72, 74), cut: 'close' },
      feet: 'boots',
      heads: late ? ['wRomanHelm', 'wBrimHelm'] : ['wRomanHelm'],
      beards: romanBeards,
      shield: shieldOf,
      rider,
    },
    heavy: {
      layers: [
        shirt(ROMAN_RED, 48, { border: GILT }),
        { ...hauberk(66), sleeve: 'half' },
        plated(KLIVANION, 92),
      ],
      legs: { paint: dyed(78, 72, 74), cut: 'close' },
      feet: 'boots',
      heads: late ? ['wRomanTuft', 'wBrimHelm'] : ['wRomanTuft'],
      beards: romanBeards,
      over: ['wStrips'],
      shield: shieldOf,
      rider,
    },
    elite: {
      layers: [
        shirt(realm(), 46, { border: GILT }),
        { ...hauberk(66), sleeve: 'long' },
        plated(paint([170, 148, 100], 'lamellar'), 92),
      ],
      legs: MAIL_LEGS,
      feet: 'boots',
      heads: ['wRomanVeil'],
      over: ['wStrips', 'wSideCloak'],
      shield: shieldOf,
      rider: {
        ...rider,
        harness: late
          ? ['saddle', 'bridle', 'wTassels', 'wRoundCloth']
          : ['wBardRoman', 'saddle', 'bridle'],
      },
    },
  };
};
const CAUCASUS = ((): Period => {
  const r = romans(true);
  const dark = dyed(116, 80, 72);
  return {
    levy: {
      ...r.levy,
      layers: [rideCoat(dyed(128, 108, 86))],
      legs: BOOT_LEGS,
      heads: ['wFleece', 'wFeltCap', 'wFleece'],
      beards: slavBeards,
      over: ['sash'],
    },
    light: {
      ...r.levy,
      layers: [rideCoat(dark)],
      legs: BOOT_LEGS,
      heads: ['wFleece', 'wFurRim', 'wShishak'],
      over: ['wFacing', 'sash'],
      shield: 'wDome',
    },
    line: {
      ...r.line,
      layers: [rideCoat(dark), { ...padded, paint: KAVADION, hem: 66, belt: realm() }],
      heads: ['wShishak', 'wFleece'],
      rider: { shield: 'wDome' },
    },
    heavy: {
      ...r.heavy,
      layers: [rideCoat(dark), { ...hauberk(60), sleeve: 'half' }, plated(KLIVANION, 84)],
      heads: ['wShishak'],
      over: ['sash'],
      rider: { shield: 'wDome' },
    },
    elite: {
      ...r.elite,
      layers: [rideCoat(realm(), 42, { border: GILT }), hauberk(60), plated(KLIVANION, 82)],
      heads: ['wShishakGilt'],
      over: ['wSideCloak', 'wShoulders'],
      rider: { shield: 'wDome', harness: ['saddle', 'bridle', 'wTassels', 'wRoundCloth'] },
    },
  };
})();
const ROMANS: Dress = {
  skin: MEDIT,
  hair: [
    [52, 38, 30],
    [74, 52, 36],
    [38, 29, 24],
    [112, 104, 98],
  ],
  starts: [1150],
  periods: [romans(false), romans(true)],
  mounts: {
    ...MOUNTS,
    horse: {
      size: 0.97,
      coats: HORSE_COATS,
      harness: ['saddle', 'bridle', 'wTassels', 'wCloth'],
    },
  },
  weapons: { greatAxe: 'wDaneAxe', bow: 'wBow', crossbow: 'wCrossbow' },
  swaps: {
    caucasian: {
      starts: [],
      periods: [CAUCASUS],
      weapons: { bow: 'wHornBow', crossbow: 'wCrossbow', sword: 'sabre' },
    },
  },
};

// ---- the Arab lands, the Maghrib and al-Andalus ----

const ROBE = dyed(214, 204, 180);
const SAND = dyed(178, 144, 98);
const ROBE_BLUE = dyed(74, 86, 110);
const YELLOW = dyed(196, 158, 76);
const robe = (p: Paint, hem: number = HEM.shin, more: Partial<Garment> = {}): Garment => ({
  paint: p,
  hem,
  sleeve: 'wide',
  flare: 1.5,
  thick: 1,
  belt: BELT,
  ...more,
});
const arabBeards = ['short', 'full', 'short', 'stubble'] as const;
const WIDE_LEGS = { paint: dyed(196, 184, 156), cut: 'loose' } as const;
const ARAB_LEVY: Outfit = {
  layers: [robe(ROBE)],
  legs: BARE_LEGS,
  feet: 'sandals',
  heads: ['wTurban', 'wrap', 'wTurban', 'turban'],
  beards: arabBeards,
  over: ['sash'],
  shield: 'wDomeHide',
};
const ARAB_LIGHT: Outfit = {
  ...ARAB_LEVY,
  layers: [robe(SAND, 34)],
  heads: ['wTurban', 'wTurbanStripe', 'wTurban'],
  shield: 'wDome',
};
const ARAB_EARLY: Period = {
  levy: ARAB_LEVY,
  light: ARAB_LIGHT,
  line: {
    layers: [
      robe(ROBE, 30),
      { ...padded, paint: dyed(186, 150, 104, 'quilt'), hem: 62, sleeve: 'half', belt: realm() },
    ],
    legs: WIDE_LEGS,
    feet: 'shoes',
    heads: ['wTurban', 'wTurban', 'wTurbanPoint'],
    beards: arabBeards,
    shield: 'wDome',
  },
  heavy: {
    layers: [
      { paint: MAIL, hem: 44, sleeve: 'long', thick: 1.2 },
      robe(ROBE, 52, { sleeve: 'none', belt: realm() }),
    ],
    legs: WIDE_LEGS,
    feet: 'boots',
    heads: ['wTurbanPoint'],
    beards: arabBeards,
    over: ['wYoke'],
    shield: 'wDome',
  },
  elite: {
    layers: [
      robe(realm(), 36, { border: GILT, sleeve: 'long' }),
      { ...hauberk(62), sleeve: 'half' },
      plated(paint([168, 148, 104], 'lamellar'), 78),
    ],
    legs: WIDE_LEGS,
    feet: 'boots',
    heads: ['wTurbanPoint'],
    beards: arabBeards,
    over: ['wArmBands', 'cloak'],
    shield: 'wDome',
  },
};
/** From 1250: the mounted soldiers in close coats of strong colours. */
const ARAB_LATE: Period = {
  levy: ARAB_LEVY,
  light: ARAB_LIGHT,
  line: {
    layers: [rideCoat(YELLOW, 44, { border: realm(), belt: realm() })],
    legs: WIDE_LEGS,
    feet: 'boots',
    heads: ['wTurban', 'wTurban', 'wKalawta'],
    beards: arabBeards,
    over: ['wArmBands', 'wYoke'],
    shield: 'wDome',
    rider: { heads: ['wKalawta', 'wTurban', 'wKalawta'] },
  },
  heavy: {
    layers: [rideCoat(YELLOW, 42, { border: realm() }), plated(LAMELLAR, 64)],
    legs: WIDE_LEGS,
    feet: 'boots',
    heads: ['wTurbanPoint', 'wKalawta'],
    beards: arabBeards,
    over: ['wArmBands', 'sash', 'wShoulders'],
    shield: 'wDome',
  },
  elite: {
    layers: [rideCoat(realm(), 40, { border: GILT }), plated(paint([166, 158, 144], 'scale'), 72)],
    legs: WIDE_LEGS,
    feet: 'boots',
    heads: ['wTurbanPoint'],
    beards: arabBeards,
    over: ['wArmBands', 'wYokeGilt'],
    shield: 'wDome',
    rider: { harness: ['wBardMail', 'saddle', 'bridle'] },
  },
};
const berbers = ((): Period => {
  const common: Outfit = {
    layers: [robe(ROBE, 44, { flare: 1.35 })],
    legs: BARE_LEGS,
    feet: 'sandals',
    heads: ['wLitham', 'wLithamPale', 'wLitham'],
    over: ['sash'],
    shield: 'wLamt',
    rider: { shield: 'wDomeHide' },
  };
  return {
    levy: {
      ...common,
      layers: [robe(SAND, 46, { flare: 1.3 })],
      heads: ['wLithamPale', 'darkTurban', 'wLitham'],
      beards: arabBeards,
    },
    light: common,
    line: {
      ...common,
      layers: [
        robe(ROBE, 44, { flare: 1.35 }),
        robe(dyed(58, 66, 92), 58, { sleeve: 'half', belt: realm() }),
      ],
    },
    heavy: {
      ...common,
      layers: [robe(ROBE, 40), { ...hauberk(62), sleeve: 'half' }],
      over: ['sash', 'wYoke'],
    },
    elite: {
      ...common,
      layers: [robe(dyed(58, 66, 92), 36), { ...hauberk(62), sleeve: 'half' }],
      feet: 'boots',
      over: ['cloak', 'sash'],
      rider: { shield: 'wLamt' },
    },
  };
})();
const ANDALUS: Period = {
  ...ARAB_LATE,
  levy: {
    ...ARAB_LEVY,
    layers: [robe(SAND, 46)],
    heads: ['wrap', 'wCapRealm', 'bare'],
    shield: 'wAdarga',
  },
  light: {
    ...ARAB_LIGHT,
    layers: [robe(ROBE_BLUE, 46)],
    heads: ['wCapRealm', 'wTurban'],
    shield: 'wAdarga',
  },
  line: {
    ...ARAB_EARLY.line,
    layers: [robe(ROBE_BLUE, 46, { sleeve: 'long' }), { ...padded, hem: 64, belt: realm() }],
    heads: ['ironHat', 'wCapRealm', 'wTurban'],
    shield: 'wAdarga',
  },
  heavy: {
    ...ARAB_EARLY.heavy,
    layers: [hauberk(48), { ...surcoat(56), belt: BELT }],
    heads: ['wTurbanPoint', 'ironHat'],
    over: [],
    shield: 'wAdarga',
  },
  elite: {
    ...ARAB_EARLY.elite,
    layers: [hauberk(46), { ...surcoat(50), border: GILT, belt: GILT }],
    heads: ['wTurbanPoint'],
    shield: 'wAdarga',
  },
};
const ARAB_HORSE: MountDress = {
  size: 0.96,
  stout: 0.92,
  coats: [
    [166, 160, 152],
    [110, 68, 44],
    [146, 88, 54],
    [58, 46, 40],
    [190, 184, 174],
  ],
  harness: ['saddle', 'bridle', 'wTassels', 'wRoundCloth'],
};
const CAMEL: MountDress = { size: 1, coats: HORSE_COATS, harness: ['wCamelCloth'] };
const ARABS: Dress = {
  skin: [
    [198, 150, 112],
    [120, 82, 58],
  ],
  hair: [
    [38, 29, 24],
    [52, 38, 30],
    [104, 98, 92],
  ],
  starts: [1250],
  periods: [ARAB_EARLY, ARAB_LATE],
  mounts: { ...MOUNTS, horse: ARAB_HORSE, camel: CAMEL },
  weapons: { bow: 'wRecurve', crossbow: 'wCrossbow' },
  swaps: {
    berber: { starts: [], periods: [berbers] },
    andalusi: { periods: [ARAB_EARLY, ANDALUS] },
    arab: { weapons: { bow: 'wRecurve', crossbow: 'wCrossbow', sword: 'sword' } },
  },
};

// ---- Persia and the Turks settled there ----

/** No two men of a unit bought their coats together: madder, undyed wool, walnut and dull indigo. */
const MIXED = paint([164, 96, 76], 'cloth', 'dyes');
const INDIGO = dyed(74, 84, 104);
const PLUM = dyed(96, 66, 84);
const persianBeards = ['short', 'moustache', 'full', 'moustache'] as const;
const TROUSERS = { paint: dyed(92, 82, 76), cut: 'loose' } as const;
const persians = (late: boolean): Period => ({
  levy: {
    layers: [rideCoat(dyed(140, 116, 86), 44)],
    legs: TROUSERS,
    feet: 'shoes',
    heads: ['wKulah', 'wrap', 'wKulah', 'cap'],
    beards: persianBeards,
    over: ['sash'],
    shield: 'wDomeHide',
  },
  light: {
    layers: [rideCoat(MIXED, 42)],
    legs: TROUSERS,
    feet: 'boots',
    heads: ['wKulahRealm', 'wFurRim', 'wKulah'],
    beards: persianBeards,
    over: ['wFacing', 'sash'],
    shield: 'wDome',
    rider: { over: ['wFacing', 'sash', 'wBowCase'] },
  },
  line: {
    layers: [
      rideCoat(realm(), 42, { border: GILT }),
      {
        ...padded,
        paint: paint([168, 104, 82], 'quilt', 'dyes'),
        hem: 66,
        sleeve: 'half',
        belt: realm(),
      },
    ],
    legs: TROUSERS,
    feet: 'boots',
    heads: late ? ['wKulahRealm', 'wFluted'] : ['wKulahRealm', 'wSeljukHelm'],
    beards: persianBeards,
    shield: 'wDome',
    rider: { over: ['wBowCase'] },
  },
  heavy: {
    layers: [
      rideCoat(INDIGO, 42, { border: GILT }),
      late ? { ...hauberk(56), sleeve: 'long' } : plated(LAMELLAR, 58),
      ...(late ? [plated(paint([160, 160, 158], 'scale'), 80)] : []),
    ],
    legs: TROUSERS,
    feet: 'boots',
    heads: late ? ['wFluted'] : ['wSeljukHelm'],
    beards: persianBeards,
    over: late ? ['sash'] : ['sash', 'wShoulders'],
    shield: 'wDome',
  },
  elite: {
    layers: [
      rideCoat(realm(), 40, { border: GILT }),
      late ? hauberk(58) : plated(paint([176, 156, 112], 'lamellar'), 66),
      ...(late ? [plated(paint([176, 174, 166], 'scale'), 80)] : []),
    ],
    legs: TROUSERS,
    feet: 'boots',
    heads: late ? ['wFlutedPlume'] : ['wSeljukGilt'],
    beards: persianBeards,
    over: ['wArmBands', 'wYokeGilt'],
    shield: 'wDome',
    rider: {
      harness: late
        ? ['wBardMail', 'saddle', 'bridle']
        : ['saddle', 'bridle', 'wTassels', 'wRoundCloth'],
    },
  },
});
const daylami = (late: boolean): Period => {
  const p = persians(late);
  return {
    ...p,
    levy: { ...p.levy, layers: [rideCoat(PLUM, 46)], heads: ['wrap', 'turban', 'wKulah'] },
    line: { ...p.line, shield: 'standing', rider: { shield: 'wDome' } },
  };
};
const PERSIANS: Dress = {
  skin: [
    [212, 166, 128],
    [160, 112, 80],
  ],
  hair: [
    [38, 29, 24],
    [52, 38, 30],
    [70, 50, 36],
  ],
  starts: [1400],
  periods: [persians(false), persians(true)],
  mounts: {
    ...MOUNTS,
    horse: {
      size: 0.99,
      stout: 0.95,
      coats: [
        [56, 44, 38],
        [104, 64, 42],
        [150, 146, 142],
        [138, 84, 52],
      ],
      harness: ['saddle', 'bridle', 'wTassels', 'wRoundCloth'],
    },
    camel: CAMEL,
  },
  weapons: { sword: 'sabre', bow: 'wHornBow', crossbow: 'wCrossbow' },
  swaps: { persian: { periods: [daylami(false), daylami(true)] } },
};

// ---- the steppe ----

const DEEL = dyed(172, 140, 100);
const DEEL_BLUE = dyed(104, 120, 138);
const DEEL_RUST = dyed(166, 88, 62);
const HIDE_PLATES = paint([178, 134, 94], 'lamellar');
const DARK_PLATES = paint([136, 130, 124], 'lamellar');
const thin = ['none', 'moustache', 'none', 'short'] as const;
const riders = (turkic: boolean): Period => {
  const hats = turkic ? ['wFeltPoint', 'wFurRim'] : ['wBrimFur', 'furCap'];
  return {
    levy: {
      layers: [rideCoat(paint([160, 134, 98], 'hair', 'cloth'), 42)],
      legs: TROUSERS,
      feet: 'boots',
      heads: [hats[0]!, hats[1]!, 'wFleece'],
      beards: thin,
      over: ['sash'],
    },
    light: {
      layers: [
        rideCoat(DEEL, 40, { border: realm(), sleevePaint: turkic ? DEEL_RUST : DEEL_BLUE }),
      ],
      legs: TROUSERS,
      feet: 'boots',
      heads: [hats[0]!, hats[0]!, hats[1]!],
      beards: thin,
      over: ['wFacing', 'sash'],
      rider: { over: ['wFacing', 'sash', 'wBowCase'] },
    },
    line: {
      layers: [
        rideCoat(turkic ? DEEL_RUST : DEEL, 40, { border: realm() }),
        { ...plated(HIDE_PLATES, 78), belt: realm() },
      ],
      legs: TROUSERS,
      feet: 'boots',
      heads: [hats[0]!, 'wSteppeHelm'],
      beards: thin,
      over: ['sash', 'wShouldersRealm'],
      shield: 'wDomeHide',
      rider: { over: ['sash', 'wShouldersRealm', 'wBowCase'] },
    },
    heavy: {
      layers: [
        rideCoat(DEEL_RUST, 36, { border: realm() }),
        { ...plated(DARK_PLATES, 54), belt: realm() },
      ],
      legs: TROUSERS,
      feet: 'boots',
      heads: ['wSteppeHelm'],
      beards: thin,
      over: ['sash', 'wShouldersRealm'],
      shield: 'wDomeHide',
    },
    elite: {
      layers: [
        rideCoat(realm(), 36, { border: GILT }),
        plated(paint([138, 134, 130], 'lamellar'), 54),
      ],
      legs: TROUSERS,
      feet: 'boots',
      heads: ['wSteppePlume'],
      beards: thin,
      over: ['wYoke', 'wShoulders', 'wMirror'],
      shield: 'wDome',
      rider: { harness: ['wBardSteppe', 'saddle', 'bridle'] },
    },
  };
};
const STEPPE: Dress = {
  skin: [
    [214, 168, 126],
    [170, 122, 84],
  ],
  hair: [
    [34, 27, 24],
    [44, 34, 28],
  ],
  starts: [],
  periods: [riders(false)],
  mounts: {
    ...MOUNTS,
    horse: {
      size: 0.89,
      stout: 1.16,
      coats: [
        [168, 136, 88],
        [150, 144, 134],
        [98, 64, 42],
        [64, 52, 44],
        [184, 158, 118],
        [134, 92, 56],
      ],
      harness: ['saddle', 'bridle', 'wFelt', 'tassel'],
    },
    camel: { size: 0.95, coats: HORSE_COATS, harness: ['wTwoHumps'] },
  },
  weapons: { sword: 'sabre', bow: 'wHornBow', crossbow: 'wCrossbow', lance: 'wTuftLance' },
  swaps: { turkic_steppe: { periods: [riders(true)] } },
};

// ---- Nubia and the Horn ----

const COTTON = dyed(218, 210, 192);
const OCHRE = dyed(176, 138, 78);
const BRICK = dyed(152, 66, 50);
const COTTON_LEGS = { paint: dyed(206, 196, 174), cut: 'close' } as const;
const nile = (horn: boolean): Period => {
  const long = horn ? 'wNileLong' : 'wNileRound';
  const rider = { shield: 'wNileRound' };
  const beards = ['none', 'short', 'none', 'stubble'] as const;
  return {
    levy: {
      layers: [{ paint: COTTON, hem: 46, sleeve: 'none', waist: true, belt: realm() }],
      legs: BARE_LEGS,
      feet: 'bare',
      heads: ['cropped', 'wFillet', 'cropped', 'wFilletRealm'],
      beards,
      over: ['wShammaShort'],
      shield: 'wNileRound',
    },
    light: {
      layers: [shirt(horn ? COTTON : OCHRE, 54, { sleeve: 'half', belt: realm() })],
      legs: BARE_LEGS,
      feet: 'bare',
      heads: ['wFilletRealm', 'cropped', 'wFillet'],
      beards,
      over: horn ? ['wShammaShort'] : ['sash', 'baldric'],
      shield: long,
      rider,
    },
    line: {
      layers: [shirt(horn ? COTTON : BRICK, 50, { sleeve: 'half' })],
      legs: horn ? COTTON_LEGS : BARE_LEGS,
      feet: 'sandals',
      heads: horn ? ['wFilletRealm', 'cropped', 'wFillet'] : ['wrap', 'wFilletRealm'],
      beards,
      over: horn ? ['wShamma'] : ['wHideBody', 'sash'],
      shield: long,
      rider,
    },
    heavy: {
      layers: [shirt(COTTON, 44, { border: realm() }), { ...hauberk(66), sleeve: 'half' }],
      legs: COTTON_LEGS,
      feet: 'sandals',
      heads: ['wNileHelm', 'wrap'],
      beards,
      over: ['sash', 'wBracelets', 'wBaldric'],
      shield: long,
      rider,
    },
    elite: {
      layers: [shirt(BRICK, 42, { border: GILT }), { ...hauberk(64), sleeve: 'half' }],
      legs: COTTON_LEGS,
      feet: 'sandals',
      heads: ['wNileHelm', 'wTurbanStripe'],
      beards,
      over: ['wShamma', 'wBracelets'],
      shield: horn ? 'wNileLongBoss' : 'wNileRound',
      rider,
    },
  };
};
const NILE: Dress = {
  skin: [
    [130, 90, 62],
    [66, 44, 34],
  ],
  hair: [
    [30, 24, 22],
    [36, 30, 28],
  ],
  starts: [],
  periods: [nile(true)],
  mounts: {
    ...MOUNTS,
    horse: {
      size: 0.95,
      stout: 0.95,
      coats: [
        [110, 70, 46],
        [138, 90, 56],
        [66, 48, 40],
        [176, 168, 156],
      ],
      harness: ['saddle', 'bridle', 'wTassels', 'wCloth'],
    },
    camel: CAMEL,
  },
  weapons: { bow: 'wNileBow', crossbow: 'wCrossbow' },
  swaps: { nubian: { periods: [nile(false)] } },
};

// ---- peoples within the Latin West ----

const SPANISH = ((): Periods => {
  const lightly = (o: Outfit): Outfit => ({ ...o, rider: { ...o.rider, shield: 'wAdarga' } });
  const hillmen: Partial<Outfit> = {
    legs: { paint: dyed(112, 84, 58), cut: 'close' },
    feet: 'sandals',
    heads: ['wAlmogavar'],
    beards: ['full', 'full', 'short'],
  };
  return [
    NORMAN,
    { ...GOTHIC, light: lightly({ ...GOTHIC.light!, ...hillmen }) },
    { ...LATE, light: lightly({ ...LATE.light!, ...hillmen }) },
  ];
})();
const SWAPS: Dress['swaps'] = {
  english: { weapons: { bow: 'wLongbow', crossbow: 'wCrossbow' } },
  italian: { weapons: { bow: 'wBow', crossbow: 'wPaviseBow' } },
  iberian: { periods: SPANISH },
  german: {
    periods: [
      NORMAN,
      GOTHIC,
      {
        ...LATE,
        light: { ...LATE.light!, heads: ['wBroadHat', 'ironHat'] },
        line: { ...LATE.line, heads: ['wBroadHat', 'sallet', 'ironHat'] },
      },
    ],
  },
};

/** In the saddle long skirts are gathered up: they end at the knee and do not stand off like wings. */
const mounted = (o: Outfit): Outfit => ({
  ...o,
  rider: {
    ...o.rider,
    layers: (o.rider?.layers ?? o.layers).map((g) => ({
      ...g,
      hem: Math.max(g.hem, 47),
      flare: Math.min(g.flare ?? 1, 1.08),
    })),
  },
});
const seated = <T extends Partial<Dress>>(d: T): T => ({
  ...d,
  ...(d.periods
    ? {
        periods: d.periods.map((p) => {
          const all: Partial<Record<LookName, Outfit>> = {};
          for (const [k, o] of Object.entries(p)) all[k as LookName] = mounted(o);
          return { ...p, ...all };
        }),
      }
    : {}),
});
const PEOPLES: Readonly<Record<string, Dress>> = {
  latin_west: { ...LATIN, swaps: SWAPS },
  norse_gaelic: NORTH,
  slavic_carpathian: SLAVS,
  byzantine_caucasus: ROMANS,
  arab_andalusi: ARABS,
  persianate_turkic: PERSIANS,
  steppe: STEPPE,
  nile_horn: NILE,
};
export const DRESS_WEST: Readonly<Record<string, Dress>> = Object.fromEntries(
  Object.entries(PEOPLES).map(([group, d]) => [
    group,
    {
      ...seated(d),
      swaps: Object.fromEntries(Object.entries(d.swaps ?? {}).map(([c, x]) => [c, seated(x)])),
    },
  ]),
);
