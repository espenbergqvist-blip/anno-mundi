/**
 * Dress of the western groups (January 2027; `docs/SOLDIERS_ART_GUIDE.md`, sections 3.1 to 3.7 and
 * 3.9): the Latin West in three periods; the others still in a plain dress of one period, to be
 * replaced. What a field means: see `dress.ts`. Uncertain choices are marked [U] in the guide.
 */
import type { RGB } from './geometry.ts';
import type { Dress, Garment, LookName, Outfit } from './dress.ts';
import { darker, LINEN, MAIL, paint, realm, skin } from './sculpt.ts';
import { BELT, dyed, HEM, HORSE_COATS, MOUNTS, plainDress, tunic } from './wardrobe.ts';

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
    rider: { harness: ['saddle', 'bridle', 'cloth'] },
  },
  elite: {
    layers: [harnessed, { paint: STEEL, hem: 78, sleeve: 'none', thick: 1.8, belt: realm() }],
    legs: PLATE_LEGS,
    feet: 'plate',
    heads: ['bascinet', 'sallet'],
    over: ['plates', 'baldric'],
    rider: { harness: ['saddle', 'bridle', 'cloth', 'steel'] },
  },
};
const FAIR: readonly [RGB, RGB] = [
  [222, 182, 152],
  [188, 142, 110],
];
const LATIN: Dress = {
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
    horse: { size: 1, coats: HORSE_COATS, harness: ['saddle', 'bridle', 'breastStrap', 'cloth'] },
  },
  swaps: { english: { weapons: { bow: 'longbow' } } },
};

// ---- the others, plainly ----

const MEDIT: readonly [RGB, RGB] = [
  [214, 170, 134],
  [168, 120, 86],
];
export const DRESS_WEST: Readonly<Record<string, Dress>> = {
  latin_west: LATIN,
  norse_gaelic: plainDress({
    cloth: dyed(124, 112, 88),
    skin: [
      [226, 188, 160],
      [196, 152, 122],
    ],
    hair: [
      [150, 112, 68],
      [118, 74, 46],
      [92, 66, 44],
    ],
    soft: ['longHair', 'cap', 'longHair'],
    hard: ['nasal', 'nasal', 'longHair'],
    shield: 'round',
    hem: HEM.knee,
    armour: 'mail',
    beards: ['full', 'short', 'full', 'moustache'],
    weapons: { bow: 'longbow' },
  }),
  slavic_carpathian: plainDress({
    cloth: dyed(146, 126, 98),
    skin: [
      [224, 184, 154],
      [190, 146, 114],
    ],
    hair: [
      [112, 80, 50],
      [74, 52, 36],
    ],
    soft: ['furCap', 'cap', 'bare'],
    hard: ['tallPoint'],
    shield: 'kite',
    hem: HEM.knee - 4,
    armour: 'mail',
    feet: 'boots',
    beards: ['full', 'short', 'moustache'],
  }),
  byzantine_caucasus: plainDress({
    cloth: dyed(134, 62, 54),
    skin: MEDIT,
    soft: ['cap', 'bare', 'wrap'],
    hard: ['tallPoint', 'nasalMail'],
    shield: 'oval',
    hem: HEM.knee - 4,
    armour: 'lamellar',
    feet: 'boots',
    beards: ['short', 'full', 'stubble'],
  }),
  arab_andalusi: plainDress({
    cloth: LINEN,
    skin: [
      [198, 150, 112],
      [120, 82, 58],
    ],
    soft: ['turban', 'turban', 'wrap'],
    hard: ['turban', 'turbanHelm'],
    shield: 'smallRound',
    hem: HEM.shin,
    beards: ['short', 'full', 'short'],
    feet: 'sandals',
    weapons: { sword: 'sabre', bow: 'recurve' },
  }),
  persianate_turkic: plainDress({
    cloth: dyed(66, 88, 126),
    skin: [
      [212, 166, 128],
      [160, 112, 80],
    ],
    soft: ['wrap', 'turban', 'cap'],
    hard: ['tallPoint', 'turbanHelm'],
    shield: 'smallRound',
    hem: HEM.knee - 8,
    armour: 'lamellar',
    feet: 'boots',
    beards: ['short', 'moustache', 'full'],
    weapons: { sword: 'sabre', bow: 'recurve' },
  }),
  steppe: plainDress({
    cloth: dyed(132, 98, 64),
    skin: [
      [214, 168, 126],
      [170, 122, 84],
    ],
    soft: ['furCap'],
    hard: ['furCap', 'tallPoint'],
    shield: 'smallRound',
    hem: HEM.knee - 8,
    armour: 'lamellar',
    feet: 'boots',
    beards: ['none', 'moustache', 'none'],
    weapons: { sword: 'sabre', bow: 'recurve' },
    mounts: {
      horse: {
        size: 0.9,
        stout: 1.12,
        coats: [
          [168, 136, 88],
          [146, 140, 130],
          [98, 64, 42],
          [64, 52, 44],
          [176, 150, 112],
        ],
        harness: ['saddle', 'bridle', 'blanket'],
      },
    },
  }),
  nile_horn: plainDress({
    cloth: dyed(214, 206, 188),
    skin: [
      [130, 90, 62],
      [66, 44, 34],
    ],
    hair: [[30, 24, 22]],
    soft: ['cropped', 'wrap', 'cropped'],
    hard: ['wrap', 'cropped'],
    shield: 'smallRound',
    hem: HEM.knee - 8,
    feet: 'bare',
    beards: ['none', 'short', 'none'],
    weapons: { bow: 'longbow' },
  }),
};
export { darker, skin };
