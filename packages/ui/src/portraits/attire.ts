/**
 * Dress and headwear for portraits, by culture group, faith, rank, sex and era. Display only.
 *
 * Kept sober and generic: court dress and everyday dress of the period, no sacred regalia,
 * no religious symbols on crowns (crowns end in plain jewels, never crosses), no feather
 * war bonnets, no facial marks of faith. Where we are unsure, the choice is the plainer one.
 * Sources and uncertainty: docs/HISTORY_NOTES.md (portraits) — all "model knowledge — needs
 * verification" until a cultural review.
 */
import { hashString, pickOf, seeded } from './color.ts';

export type HeadKind =
  | 'none'
  | 'circlet'
  | 'crown_plates'
  | 'crown_fleur'
  | 'stemma'
  | 'veil'
  | 'veil_wimple'
  | 'veil_crown'
  | 'kerchief'
  | 'coif'
  | 'chaperon'
  | 'hood'
  | 'mail_coif'
  | 'nasal_helm'
  | 'helm_spike'
  | 'helm_lamellar'
  | 'turban'
  | 'cap'
  | 'kofia'
  | 'fur_hat'
  | 'boqta'
  | 'futou'
  | 'kanmuri'
  | 'eboshi'
  | 'pins'
  | 'khmer_crown'
  | 'south_crown'
  | 'headwrap'
  | 'feather_band'
  | 'llautu'
  | 'lei'
  | 'headband';

export interface Headwear {
  kind: HeadKind;
  c1: string;
  c2: string;
  c3: string;
  /** Small variant number (0–3) inside a kind. */
  variant: number;
  label: string;
}

export type DressKind =
  | 'mantle'
  | 'loros'
  | 'robe'
  | 'kaftan'
  | 'round_collar'
  | 'layered'
  | 'mail'
  | 'lamellar'
  | 'quilted'
  | 'bare_jewel'
  | 'drape'
  | 'boubou'
  | 'tilmatli'
  | 'unku'
  | 'feather_cape'
  | 'fur_robe';

export interface Dress {
  kind: DressKind;
  c1: string;
  c2: string;
  c3: string;
  variant: number;
  /** Fur trim (kaftans, mantles). */
  fur: boolean;
  /** Decorated upper-arm bands (tiraz-style, abstract marks only). */
  armbands: boolean;
  /** A surcoat over mail, or a rank square on a court robe. */
  over: boolean;
  label: string;
}

export interface Jewels {
  earrings: 'none' | 'stud' | 'drop' | 'spool' | 'long';
  necklace: 'none' | 'pearls' | 'beads' | 'chain' | 'gorget' | 'jade';
}

export interface AttireInput {
  id: string;
  sex: 'm' | 'f';
  age: number;
  group: string;
  culture: string;
  region: string;
  religion: string;
  rank: 'ruler' | 'heir' | 'noble' | 'general' | 'agent';
  year: number;
}

/** Pigment palette (manuscript colours; the painterly style mutes them). */
export const P = {
  red: '#a8352b',
  vermilion: '#c24a2f',
  blue: '#2f4f9a',
  azure: '#3f6fae',
  green: '#3d7a57',
  white: '#ece3cf',
  linen: '#e2d6bb',
  ochre: '#c2943c',
  purple: '#5b2856',
  rose: '#b45d6c',
  brown: '#6b4428',
  black: '#1f1b19',
  gold: '#d6b157',
  indigo: '#2a3864',
  saffron: '#d28f2e',
  teal: '#2e6c70',
  mail: '#8e9297',
  steel: '#a3a7ab',
  fur: '#6a4a30',
  furLight: '#a08463',
  jade: '#4c9673',
  crimson: '#87202b',
  yellow: '#cfa936',
  cream: '#e9dcc0',
  plum: '#6e2c47',
} as const;

const ISLAM = new Set(['sunni_islam', 'shia_islam', 'ibadi_islam']);

function H(kind: HeadKind, c1: string, c2: string, c3: string, variant: number, label: string) {
  return { kind, c1, c2, c3, variant, label };
}

function D(
  kind: DressKind,
  c1: string,
  c2: string,
  c3: string,
  label: string,
  opts: Partial<Pick<Dress, 'fur' | 'armbands' | 'over' | 'variant'>> = {},
): Dress {
  return {
    kind,
    c1,
    c2,
    c3,
    label,
    variant: opts.variant ?? 0,
    fur: opts.fur ?? false,
    armbands: opts.armbands ?? false,
    over: opts.over ?? false,
  };
}

export function chooseAttire(a: AttireInput): { head: Headwear; dress: Dress; jewels: Jewels } {
  const r = seeded(hashString(`${a.id}|attire|${a.rank}`));
  const v = Math.floor(r() * 4);
  const f = a.sex === 'f';
  const ruler = a.rank === 'ruler';
  const high = ruler || a.rank === 'heir';
  const rich = pickOf(r, [P.red, P.blue, P.green, P.vermilion, P.azure, P.purple] as const);
  const rich2 = pickOf(r, [P.blue, P.red, P.green, P.ochre, P.rose] as const);
  const plain = pickOf(r, [P.brown, P.linen, P.teal, P.ochre, P.mail] as const);
  const jewels: Jewels = { earrings: 'none', necklace: 'none' };
  const islam = ISLAM.has(a.religion);

  // Generals and agents are shared patterns per region, adjusted below.
  switch (a.group) {
    // ----------------------------------------------------------- Latin & Norse
    case 'latin_west':
    case 'norse_gaelic': {
      const norse = a.group === 'norse_gaelic';
      if (a.rank === 'general') {
        if (a.year < 1220)
          return {
            head: H('nasal_helm', P.steel, P.mail, P.gold, v, 'a conical helmet over a mail hood'),
            dress: D('mail', P.mail, rich, P.gold, 'a mail shirt'),
            jewels,
          };
        if (a.year >= 1330)
          return {
            head: H(
              'helm_spike',
              P.steel,
              P.mail,
              P.steel,
              3,
              'a pointed helmet with a mail collar',
            ),
            dress: D('mail', P.mail, rich, P.gold, 'a surcoat over armour', { over: true }),
            jewels,
          };
        return {
          head: H('mail_coif', P.mail, P.steel, P.gold, v, 'a mail hood'),
          dress: D('mail', P.mail, rich, P.gold, 'a surcoat over mail', { over: true }),
          jewels,
        };
      }
      if (a.rank === 'agent')
        return {
          head: H('hood', plain === P.linen ? P.brown : plain, P.linen, P.gold, v, 'a hood'),
          dress: D('mantle', plain === P.linen ? P.brown : plain, P.linen, P.ochre, 'a cloak', {
            variant: 1,
          }),
          jewels,
        };
      if (f) {
        const married = a.age >= 18;
        const head = ruler
          ? H('veil_crown', P.white, P.gold, P.red, v, 'a crown over a veil')
          : !married
            ? H('circlet', P.gold, P.red, P.blue, 0, 'a thin circlet over loose hair')
            : norse
              ? H('kerchief', P.linen, rich2, P.gold, v, 'a linen head-cloth')
              : a.year >= 1150 && a.year < 1350
                ? H('veil_wimple', P.white, P.white, P.gold, v, 'a veil and wimple')
                : H('veil', P.white, P.linen, P.gold, v, 'a veil');
        jewels.necklace = high ? 'pearls' : 'none';
        return { head, dress: D('mantle', rich, rich2, P.gold, 'a mantle over a gown'), jewels };
      }
      let head: Headwear;
      if (ruler)
        head =
          norse && a.year < 1100
            ? H('circlet', P.gold, P.red, P.blue, 1, 'a gold band')
            : a.year < 1200
              ? H('crown_plates', P.gold, P.red, P.blue, v, 'a crown of plates')
              : H('crown_fleur', P.gold, P.red, P.blue, v, 'a crown with leaf points');
      else if (a.rank === 'heir') head = H('circlet', P.gold, P.red, P.blue, 0, 'a thin circlet');
      else if (a.year >= 1350 && !norse)
        head = H('chaperon', rich, rich2, P.gold, v, 'a padded hat with a hanging scarf');
      else if (a.year >= 1200 && !norse && r() < 0.6)
        head = H('coif', P.white, P.linen, P.gold, v, 'a linen coif');
      else head = H('none', P.gold, P.gold, P.gold, 0, 'bare-headed');
      return {
        head,
        dress: D('mantle', rich, rich2, P.gold, norse ? 'a cloak with a brooch' : 'a mantle', {
          fur: ruler && a.year >= 1150,
          variant: norse ? 2 : 0,
        }),
        jewels,
      };
    }
    // -------------------------------------------------------- Slavic & Magyar
    case 'slavic_carpathian': {
      const latin = a.religion === 'latin_christianity' || a.religion === 'reformed_church';
      if (a.rank === 'general')
        return {
          head: latin
            ? H('nasal_helm', P.steel, P.mail, P.gold, v, 'a conical helmet')
            : H('helm_spike', P.steel, P.mail, P.gold, v, 'a pointed helmet with a mail curtain'),
          dress: D('mail', P.mail, rich, P.gold, 'a mail shirt'),
          jewels,
        };
      if (a.rank === 'agent')
        return {
          head: H('fur_hat', P.fur, P.brown, P.gold, 0, 'a fur cap'),
          dress: D('kaftan', P.brown, P.fur, P.ochre, 'a plain coat'),
          jewels,
        };
      if (f) {
        jewels.earrings = high ? 'drop' : 'stud';
        jewels.necklace = high ? 'beads' : 'none';
        return {
          head:
            ruler && latin
              ? H('veil_crown', P.white, P.gold, P.red, v, 'a crown over a veil')
              : H('kerchief', ruler ? P.white : P.linen, rich, P.gold, v, 'a head-cloth'),
          dress: D(latin ? 'mantle' : 'kaftan', rich, rich2, P.gold, 'a long gown'),
          jewels,
        };
      }
      const head = latin
        ? ruler
          ? H(a.year < 1200 ? 'crown_plates' : 'crown_fleur', P.gold, P.red, P.blue, v, 'a crown')
          : a.rank === 'heir'
            ? H('circlet', P.gold, P.red, P.blue, 0, 'a thin circlet')
            : H('none', P.gold, P.gold, P.gold, 0, 'bare-headed')
        : H('fur_hat', P.fur, rich, P.gold, ruler ? 1 : 0, 'a fur-trimmed cap');
      return {
        head,
        dress: latin
          ? D('mantle', rich, rich2, P.gold, 'a mantle', { fur: ruler })
          : D('kaftan', rich, P.gold, P.gold, 'a long coat with a gold border'),
        jewels,
      };
    }
    // ---------------------------------------------------- Byzantium & Caucasus
    case 'byzantine_caucasus': {
      const greek = a.culture === 'greek';
      if (a.rank === 'general')
        return {
          head: H('helm_spike', P.steel, P.mail, P.gold, 0, 'a helmet with a mail curtain'),
          dress: D('lamellar', P.steel, P.red, P.gold, 'scale armour over a red tunic'),
          jewels,
        };
      if (a.rank === 'agent')
        return {
          head: H('hood', P.brown, P.linen, P.gold, v, 'a hood'),
          dress: D('mantle', P.brown, P.linen, P.ochre, 'a cloak', { variant: 1 }),
          jewels,
        };
      if (greek && high) {
        jewels.earrings = f ? 'drop' : 'none';
        return {
          head: H('stemma', P.gold, ruler ? P.purple : P.red, P.white, v, 'a jewelled crown'),
          dress: D(
            'loros',
            ruler ? P.purple : P.red,
            P.gold,
            P.white,
            'a jewelled collar and robe',
            {
              variant: ruler ? 0 : 1,
            },
          ),
          jewels,
        };
      }
      if (f) {
        jewels.earrings = 'drop';
        return {
          head:
            ruler && !greek
              ? H('veil_crown', P.white, P.gold, P.red, v, 'a crown over a veil')
              : H(
                  'veil',
                  pickOf(r, [P.purple, P.blue, P.plum, P.white] as const),
                  P.gold,
                  P.gold,
                  v,
                  'a veil',
                ),
          dress: D('robe', rich, P.gold, P.gold, 'a robe with gold borders'),
          jewels,
        };
      }
      return {
        head: ruler
          ? H('crown_plates', P.gold, P.red, P.blue, v, 'a crown')
          : H('none', P.gold, P.gold, P.gold, 0, 'bare-headed'),
        dress: greek
          ? D('mantle', rich, P.white, P.gold, 'a cloak pinned at the shoulder', { variant: 3 })
          : D('kaftan', rich, P.gold, P.gold, 'a long coat'),
        jewels,
      };
    }
    // ---------------------------------------------------------- Islamic world
    case 'arab_andalusi':
    case 'persianate_turkic': {
      const turkic = a.culture === 'turko_persian';
      if (a.rank === 'general')
        return {
          head: H('helm_spike', P.steel, P.mail, P.gold, 1, 'a pointed helmet with a mail curtain'),
          dress: D('mail', P.mail, rich, P.gold, 'a mail shirt'),
          jewels,
        };
      if (a.rank === 'agent')
        return {
          head: H('cap', P.linen, P.brown, P.ochre, 0, 'a plain cap'),
          dress: D('robe', P.brown, P.linen, P.ochre, 'a plain robe'),
          jewels,
        };
      if (f) {
        jewels.earrings = 'drop';
        jewels.necklace = high ? 'pearls' : 'none';
        return {
          head: H(
            'veil',
            pickOf(r, [P.white, P.indigo, P.rose, P.green] as const),
            P.gold,
            P.gold,
            v,
            'a head-scarf',
          ),
          dress: D('robe', rich, P.gold, P.gold, 'a robe with embroidered bands', {
            armbands: high,
          }),
          jewels,
        };
      }
      const turbanColour =
        a.culture === 'arab' && ruler
          ? P.white
          : pickOf(r, [P.white, P.linen, P.white, P.indigo, P.white] as const);
      if (turkic && high && a.year >= 1040)
        return {
          head: H('fur_hat', P.fur, rich, P.gold, 2, 'a fur-trimmed cap'),
          dress: D('kaftan', rich, P.gold, P.gold, 'a coat with embroidered bands', {
            armbands: true,
          }),
          jewels,
        };
      return {
        head: H('turban', turbanColour, P.gold, rich, v, 'a turban'),
        dress: D(
          turkic ? 'kaftan' : 'robe',
          rich,
          P.gold,
          P.gold,
          'a robe with embroidered bands',
          {
            armbands: high,
          },
        ),
        jewels,
      };
    }
    // ------------------------------------------------------------------ Steppe
    case 'steppe': {
      if (a.rank === 'general')
        return {
          head: H('helm_spike', P.steel, P.fur, P.gold, 2, 'a pointed helmet'),
          dress: D('lamellar', P.brown, P.red, P.gold, 'lamellar armour'),
          jewels,
        };
      jewels.earrings = f || high ? 'drop' : 'none';
      if (f)
        return {
          head:
            a.year >= 1200 && high
              ? H('boqta', P.red, P.gold, P.fur, v, 'a tall headdress')
              : H('fur_hat', P.fur, rich, P.gold, 1, 'a fur-trimmed hat'),
          dress: D('kaftan', rich, P.gold, P.gold, 'a robe with a wide collar'),
          jewels,
        };
      return {
        head: H('fur_hat', P.fur, rich, P.gold, ruler ? 3 : 1, 'a fur-trimmed hat'),
        dress: D('kaftan', rich, P.fur, P.gold, 'a coat with fur trim', { fur: true }),
        jewels,
      };
    }
    // ------------------------------------------------------------------ Africa
    case 'sahelian':
    case 'nile_horn':
    case 'swahili_southern': {
      const christian = a.religion === 'miaphysite' || a.religion === 'eastern_orthodox';
      const swahili = a.culture === 'swahili';
      if (a.rank === 'general')
        return {
          head: islam
            ? H('turban', P.indigo, P.white, P.gold, 1, 'a turban')
            : H('cap', P.red, P.ochre, P.gold, 1, 'a padded cap'),
          dress: D('quilted', P.linen, P.indigo, P.ochre, 'quilted cotton armour'),
          jewels,
        };
      if (f) {
        jewels.earrings = high ? 'long' : 'stud';
        jewels.necklace = 'beads';
        if (christian)
          return {
            head: H('veil', P.white, rich, P.gold, v, 'a white shawl with a woven border'),
            dress: D('robe', P.white, rich, P.gold, 'a white dress with a woven border'),
            jewels,
          };
        return {
          head: H(
            'headwrap',
            pickOf(r, [P.indigo, P.saffron, P.green, P.red] as const),
            P.white,
            P.gold,
            v,
            'a wrapped head-cloth',
          ),
          dress: D(
            'drape',
            pickOf(r, [P.indigo, P.saffron, P.teal] as const),
            P.white,
            P.ochre,
            'a draped cloth',
          ),
          jewels,
        };
      }
      if (christian)
        return {
          head: high
            ? H('crown_plates', P.gold, P.white, P.red, 2, 'a crown over a white cap')
            : H('none', P.gold, P.gold, P.gold, 0, 'bare-headed'),
          dress: D('robe', high ? rich : P.white, P.gold, P.gold, 'a robe with gold borders'),
          jewels,
        };
      if (swahili)
        return {
          head: H('kofia', P.white, P.ochre, P.brown, v, 'an embroidered cap'),
          dress: D('robe', P.white, P.indigo, P.gold, 'a white robe and open coat', {
            variant: 1,
          }),
          jewels,
        };
      if (islam || a.group === 'sahelian')
        return {
          head: islam
            ? H('turban', high ? P.white : P.indigo, P.gold, P.indigo, v, 'a turban')
            : H('cap', rich, P.gold, P.white, 2, 'a cloth cap'),
          dress: D(
            'boubou',
            pickOf(r, [P.white, P.indigo, P.white] as const),
            P.gold,
            P.ochre,
            'a wide embroidered robe',
          ),
          jewels: { earrings: 'none', necklace: high && !islam ? 'beads' : 'none' },
        };
      jewels.necklace = 'beads';
      return {
        head: H('headband', P.ochre, P.white, P.gold, v, 'a beaded headband'),
        dress: D('drape', P.brown, P.ochre, P.white, 'a cloak over one shoulder', {
          variant: 1,
        }),
        jewels,
      };
    }
    // -------------------------------------------------------------- South Asia
    case 'south_asia': {
      jewels.earrings = 'drop';
      if (a.rank === 'general')
        return {
          head: H('turban', P.saffron, P.gold, P.red, v, 'a turban'),
          dress: D('quilted', P.red, P.gold, P.ochre, 'quilted armour'),
          jewels,
        };
      if (f) {
        jewels.necklace = 'pearls';
        jewels.earrings = 'long';
        return {
          head: H('none', P.gold, P.red, P.gold, 0, 'hair in a jewelled knot'),
          dress: D(
            'drape',
            pickOf(r, [P.red, P.saffron, P.green, P.plum] as const),
            pickOf(r, [P.ochre, P.green, P.red] as const),
            P.gold,
            'a draped sari with a gold border',
          ),
          jewels,
        };
      }
      if (islam)
        return {
          head: H('turban', P.white, P.gold, rich, v, 'a turban'),
          dress: D('kaftan', rich, P.gold, P.gold, 'a long coat'),
          jewels,
        };
      jewels.necklace = high ? 'pearls' : 'beads';
      return {
        head: high
          ? H('south_crown', P.gold, P.red, P.green, v, 'a jewelled crown')
          : a.rank === 'agent'
            ? H('turban', P.white, P.linen, P.ochre, 0, 'a plain turban')
            : H('headband', P.gold, P.red, P.gold, 1, 'a gold band in the hair'),
        dress: D('bare_jewel', P.saffron, P.gold, P.red, 'a jewelled collar and shoulder scarf'),
        jewels,
      };
    }
    // --------------------------------------------------------------- East Asia
    case 'east_asia': {
      const jp = a.culture === 'japanese';
      const tibet = a.culture === 'tibetan';
      if (a.rank === 'general')
        return {
          head: H('helm_lamellar', P.black, P.gold, P.red, jp ? 1 : 0, 'a lamellar helmet'),
          dress: D('lamellar', jp ? P.indigo : P.brown, P.red, P.gold, 'lamellar armour'),
          jewels,
        };
      if (tibet)
        return {
          head: H('fur_hat', P.fur, P.red, P.gold, 1, 'a fur-trimmed hat'),
          dress: D('kaftan', P.red, P.fur, P.gold, 'a wrapped robe', { fur: true }),
          jewels: { earrings: 'drop', necklace: 'beads' },
        };
      if (jp) {
        if (f)
          return {
            head: H('none', P.black, P.black, P.black, 0, 'long unbound hair'),
            dress: D('layered', P.plum, P.rose, P.yellow, 'layered robes', { variant: v }),
            jewels,
          };
        return {
          head:
            a.rank === 'agent' || (a.rank === 'noble' && a.year >= 1185)
              ? H('eboshi', P.black, P.black, P.black, 0, 'a tall soft cap')
              : H('kanmuri', P.black, P.black, P.black, 0, 'a black court cap'),
          dress: D(
            'layered',
            high || a.rank === 'noble' ? P.black : P.green,
            P.red,
            P.white,
            'court robes',
            { variant: 9 },
          ),
          jewels,
        };
      }
      if (f)
        return {
          head: H('pins', P.gold, P.jade, P.red, v, 'hair pinned up with gold pins'),
          dress: D(
            'kaftan',
            pickOf(r, [P.rose, P.green, P.azure, P.plum] as const),
            P.white,
            P.gold,
            'a wrapped robe with wide sleeves',
            { variant: 1 },
          ),
          jewels,
        };
      const robe =
        ruler && a.culture === 'chinese'
          ? P.red
          : pickOf(r, [P.purple, P.red, P.green, P.azure] as const);
      return {
        head:
          a.rank === 'agent'
            ? H('cap', P.black, P.black, P.black, 3, 'a black cloth cap')
            : H(
                'futou',
                P.black,
                P.black,
                P.black,
                a.culture === 'chinese' && a.year < 1368 ? 0 : 1,
                'a black court cap with wings',
              ),
        dress: D(
          'round_collar',
          a.rank === 'agent' ? P.teal : robe,
          P.white,
          P.gold,
          'a round-collared court robe',
          {
            over: a.year >= 1391 && a.rank === 'noble',
          },
        ),
        jewels,
      };
    }
    // ---------------------------------------------------------- Southeast Asia
    case 'southeast_asia': {
      const viet = a.culture === 'vietic';
      if (a.rank === 'general')
        return {
          head: H('headwrap', viet ? P.black : P.red, P.gold, P.gold, 2, 'a head-cloth'),
          dress: D('quilted', P.red, P.ochre, P.gold, 'padded armour'),
          jewels,
        };
      if (viet)
        return {
          head: f
            ? H('pins', P.gold, P.jade, P.red, v, 'hair pinned up')
            : high
              ? H('futou', P.black, P.black, P.black, 1, 'a black court cap')
              : H('headwrap', P.black, P.black, P.black, 3, 'a black head-wrap'),
          dress: D(f ? 'kaftan' : 'round_collar', rich, P.white, P.gold, 'a court robe', {
            variant: f ? 1 : 0,
          }),
          jewels,
        };
      jewels.earrings = 'long';
      jewels.necklace = high ? 'pearls' : 'none';
      if (f)
        return {
          head: high
            ? H('khmer_crown', P.gold, P.red, P.green, 1, 'a small tiered crown')
            : H('none', P.gold, P.gold, P.gold, 0, 'hair in a knot'),
          dress: D(
            'drape',
            pickOf(r, [P.red, P.saffron, P.teal] as const),
            P.ochre,
            P.gold,
            'a breast-cloth over one shoulder',
          ),
          jewels,
        };
      if (a.culture === 'malay_javanese' && !high)
        return {
          head: H('headwrap', P.brown, P.ochre, P.gold, 1, 'a patterned head-cloth'),
          dress: D('bare_jewel', P.brown, P.gold, P.red, 'a collar and shoulder cloth'),
          jewels,
        };
      return {
        head: high
          ? H('khmer_crown', P.gold, P.red, P.green, 0, 'a tiered crown')
          : H('headband', P.gold, P.red, P.gold, 1, 'a gold band'),
        dress: D('bare_jewel', P.red, P.gold, P.green, 'a jewelled collar'),
        jewels,
      };
    }
    // ---------------------------------------------------------------- Americas
    case 'mesoamerica': {
      jewels.earrings = 'spool';
      jewels.necklace = high ? 'jade' : 'beads';
      if (f)
        return {
          head: H('headband', P.red, P.jade, P.gold, 2, 'braids wound with cord'),
          dress: D('robe', P.white, P.red, P.teal, 'an embroidered tunic', { variant: 2 }),
          jewels,
        };
      if (a.rank === 'general')
        return {
          head: H('headband', P.red, P.jade, P.gold, 0, 'a cloth headband'),
          dress: D('quilted', P.white, P.red, P.ochre, 'quilted cotton armour'),
          jewels,
        };
      return {
        head: high
          ? H('feather_band', P.teal, P.green, P.jade, v, 'a headband with green feathers')
          : H('headband', P.white, P.red, P.gold, 0, 'a cloth headband'),
        dress: D(
          'tilmatli',
          high ? P.teal : P.white,
          P.red,
          P.ochre,
          'a cape knotted at the shoulder',
        ),
        jewels,
      };
    }
    case 'andes': {
      jewels.earrings = a.sex === 'm' && high ? 'spool' : 'none';
      if (f)
        return {
          head: H('veil', P.red, P.ochre, P.white, v, 'a folded head-cloth'),
          dress: D('drape', P.red, P.ochre, P.black, 'a shawl with a pin', { variant: 2 }),
          jewels,
        };
      return {
        head: H(
          'llautu',
          P.red,
          P.ochre,
          P.black,
          ruler && a.year >= 1400 ? 1 : 0,
          'a braided headband',
        ),
        dress: D('unku', a.rank === 'general' ? P.red : P.ochre, P.red, P.black, 'a woven tunic'),
        jewels,
      };
    }
    default: {
      // americas_oceania: North America, Caribbean and Amazonia, Polynesia
      if (a.culture === 'polynesian') {
        jewels.necklace = 'beads';
        return {
          head: H('lei', P.green, P.yellow, P.red, v, 'a wreath of leaves'),
          dress: ruler
            ? D('feather_cape', P.red, P.yellow, P.black, 'a feather cape')
            : D('drape', P.cream, P.brown, P.black, 'a bark-cloth wrap', { variant: 1 }),
          jewels,
        };
      }
      if (a.culture === 'north_american') {
        jewels.necklace = high ? 'gorget' : 'beads';
        return {
          head: H('headband', P.brown, P.red, P.white, 1, 'a headband'),
          dress: D('fur_robe', P.brown, P.red, P.black, 'a painted robe'),
          jewels,
        };
      }
      jewels.necklace = 'beads';
      jewels.earrings = 'stud';
      return {
        head: H('headband', P.red, P.yellow, P.white, 1, 'a woven headband'),
        dress: D('drape', P.ochre, P.red, P.black, 'a cotton wrap', { variant: 1 }),
        jewels,
      };
    }
  }
}

/** Every head kind and dress kind, for tests. */
export const HEAD_KINDS: readonly HeadKind[] = [
  'none',
  'circlet',
  'crown_plates',
  'crown_fleur',
  'stemma',
  'veil',
  'veil_wimple',
  'veil_crown',
  'kerchief',
  'coif',
  'chaperon',
  'hood',
  'mail_coif',
  'nasal_helm',
  'helm_spike',
  'helm_lamellar',
  'turban',
  'cap',
  'kofia',
  'fur_hat',
  'boqta',
  'futou',
  'kanmuri',
  'eboshi',
  'pins',
  'khmer_crown',
  'south_crown',
  'headwrap',
  'feather_band',
  'llautu',
  'lei',
  'headband',
];

export const DRESS_KINDS: readonly DressKind[] = [
  'mantle',
  'loros',
  'robe',
  'kaftan',
  'round_collar',
  'layered',
  'mail',
  'lamellar',
  'quilted',
  'bare_jewel',
  'drape',
  'boubou',
  'tilmatli',
  'unku',
  'feather_cape',
  'fur_robe',
];
