/**
 * Dress of the eastern, southern and American groups (January 2027; `docs/SOLDIERS_ART_GUIDE.md`,
 * sections 3.8 and 3.10 to 3.16): still a plain dress of one period each, to be replaced. What a
 * field means: see `dress.ts`. Uncertain choices are marked [U] in the guide.
 */
import type { RGB } from './geometry.ts';
import type { Dress } from './dress.ts';
import { LINEN } from './sculpt.ts';
import { dyed, HEM, plainDress } from './wardrobe.ts';

const BLACK: readonly RGB[] = [
  [32, 26, 24],
  [44, 34, 30],
];

export const DRESS_EAST: Readonly<Record<string, Dress>> = {
  sahelian: plainDress({
    cloth: LINEN,
    skin: [
      [112, 76, 54],
      [58, 40, 32],
    ],
    hair: BLACK,
    soft: ['cropped', 'wrap', 'cropped'],
    hard: ['wrap', 'turban'],
    shield: 'hideOval',
    hem: HEM.shin,
    feet: 'bare',
    beards: ['none', 'short', 'none'],
  }),
  swahili_southern: plainDress({
    cloth: dyed(206, 184, 142),
    skin: [
      [110, 74, 52],
      [54, 38, 30],
    ],
    hair: BLACK,
    soft: ['cropped', 'band'],
    hard: ['band', 'cropped'],
    shield: 'hideOval',
    hem: HEM.knee,
    bare: true,
    feet: 'bare',
    beards: ['none', 'none', 'short'],
    weapons: { spear: 'broadSpear' },
  }),
  south_asia: plainDress({
    cloth: dyed(212, 200, 170),
    skin: [
      [178, 126, 88],
      [84, 56, 42],
    ],
    hair: BLACK,
    soft: ['knot', 'realmWrap', 'knot'],
    hard: ['realmWrap', 'knot'],
    shield: 'smallRound',
    hem: HEM.knee,
    bare: true,
    feet: 'bare',
    beards: ['moustache', 'none', 'moustache', 'short'],
  }),
  east_asia: plainDress({
    cloth: dyed(108, 92, 76),
    skin: [
      [226, 182, 142],
      [186, 138, 100],
    ],
    hair: BLACK,
    soft: ['knot', 'wrap', 'straw'],
    hard: ['bowl'],
    shield: 'square',
    hem: HEM.knee,
    armour: 'lamellar',
    feet: 'boots',
    beards: ['none', 'moustache', 'none', 'short'],
  }),
  southeast_asia: plainDress({
    cloth: dyed(168, 112, 58),
    skin: [
      [196, 144, 102],
      [118, 78, 54],
    ],
    hair: BLACK,
    soft: ['knot', 'cropped', 'straw', 'knot'],
    hard: ['knot', 'cropped'],
    shield: 'long',
    hem: HEM.knee + 8,
    bare: true,
    feet: 'bare',
    beards: ['none'],
  }),
  mesoamerica: plainDress({
    cloth: dyed(210, 202, 182),
    skin: [
      [190, 136, 98],
      [126, 82, 56],
    ],
    hair: BLACK,
    soft: ['bare', 'band'],
    hard: ['feathers', 'band'],
    shield: 'round',
    hem: HEM.thigh,
    armour: 'quilt',
    feet: 'sandals',
    beards: ['none'],
    weapons: { sword: 'edgedClub' },
  }),
  andes: plainDress({
    cloth: dyed(158, 62, 52),
    skin: [
      [190, 136, 100],
      [128, 84, 58],
    ],
    hair: BLACK,
    soft: ['band', 'bare'],
    hard: ['crest', 'band'],
    shield: 'square',
    hem: HEM.knee + 2,
    armour: 'quilt',
    feet: 'sandals',
    beards: ['none'],
    weapons: { sword: 'mace' },
  }),
  americas_oceania: plainDress({
    cloth: dyed(150, 82, 56),
    skin: [
      [196, 142, 104],
      [122, 82, 56],
    ],
    hair: BLACK,
    soft: ['longHair', 'knot', 'band'],
    hard: ['band', 'longHair'],
    hem: HEM.knee,
    bare: true,
    feet: 'bare',
    beards: ['none'],
    weapons: { sword: 'club' },
  }),
};
