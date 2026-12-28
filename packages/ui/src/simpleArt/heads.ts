/** Heads for the plain soldier pictures: a face, shoulders and one bold headdress, round (0, 0). */
import { a, E, k, L, m, P, R, s, sa } from '../icons/glyphs.ts';

const FACE = a('M-3.4 0.8H3.4V3.2A3.4 4 0 0 1 -3.4 3.2Z');
const BODY = m('M-7 11.6V11Q-6.4 7.8 -2.6 7.8Q0 9.8 2.6 7.8Q6.4 7.8 7 11V11.6Z');
/** An open face under a headdress. */
const H = (...top: string[]) => top.join('') + FACE + BODY;
/** A helmet that covers the face. */
const FULL = (...top: string[]) => top.join('') + BODY;
const CAP = 'M-4 0Q-4 -4.8 0 -4.8T4 0Z';
const plume = (x: number, y: number, h = 5) => a(L(x, y, x + 1.4, y - h, 1.1));

export const HEADS: Record<string, string> = {
  hair: H(m('M-4.2 1Q-4.8 -4.4 0 -4.4T4.2 1L3 0H-3Z')),
  curls: H(m(E(-3, -1.4, 1.9), E(0, -2.8, 2.2), E(3, -1.4, 1.9), E(-4, 1, 1.3), E(4, 1, 1.3))),
  band: H(
    m('M-3.8 -1.6Q-3.4 -4.6 0 -4.6T3.8 -1.6Z'),
    m(R(-4, -1, 8, 1.4)),
    a(P(4, -1, 7, 1, 6, 2.2, 4, 0.4)),
  ),
  bun: H(m(CAP, E(0, -6.2, 1.9))),
  topknot: H(m(CAP), m(P(-1, -5, 1, -5, 2.2, -9, -2.2, -9)), a(R(-1.4, -6, 2.8, 1))),
  sidebun: H(m(CAP, E(4.4, -4, 2.1))),
  wrapknot: H(
    m('M-4.2 0L-3.8 -4H3.8L4.2 0Z'),
    a(L(0, -4.2, -4, -7.4, 1.1), L(0, -4.2, 4, -7.4, 1.1)),
  ),
  turban: H(m('M-5 -0.4Q-6 -6.4 0 -6.6T5 -0.4Q0 -2.4 -5 -0.4Z'), sa('M-4 -2.6Q0 -6 3.6 -5', 0.9)),
  bigturban: H(
    m('M-6.6 -0.6Q-8.4 -5.6 -4 -7.4Q0 -9 4 -7.4Q8.4 -5.6 6.6 -0.6Q0 -3 -6.6 -0.6Z'),
    sa('M-5 -3Q0 -7 5 -5.8', 0.9),
  ),
  tailturban: H(
    m('M-5 -0.4Q-6 -6.4 0 -6.6T5 -0.4Q0 -2.4 -5 -0.4Z'),
    a('M4.6 0Q7.4 3 6 8L4.4 6.8Q5.4 3 4 1Z'),
  ),
  pagri: H(m('M-5 -0.2L-5.4 -4L0 -7.4L5.4 -4L5 -0.2L0 -3Z'), a(P(3.6, -6, 6.4, -9.4, 6.4, -5))),
  kufi: H(m('M-3.8 0V-3.6Q0 -5.4 3.8 -3.6V0Z'), a(R(-3.8, -1.4, 7.6, 0.9))),
  litham:
    m('M-5 -1Q-6.4 -7 0 -7.2T5 -1Q0 -3 -5 -1Z') +
    a('M-3.6 -0.6Q0 -2 3.6 -0.6V1H-3.6Z') +
    m('M-4.4 1.8Q0 3 4.6 1.8Q4.8 5 7 9.6L2 8.4Q-2 9 -3.4 6.4Q-4.6 4.4 -4.4 1.8Z') +
    BODY,
  hood: H(m('M0 -7Q-6 -5 -5.6 3Q-5.4 6 -4 7Q-4.6 1 -3.6 0H3.6Q4.6 1 4 7Q5.4 6 5.6 3Q6 -5 0 -7Z')),
  pointhood: H(
    m('M1.6 -10Q-6 -4 -5.6 3Q-5.4 6 -4 7Q-4.6 1 -3.6 0H3.6Q4.6 1 4 7Q5.4 6 5.6 3Q5.6 -5 1.6 -10Z'),
  ),
  feltcap: H(m('M-3.8 0Q-3.8 -8 0 -8T3.8 0Z')),
  phrygian: H(m('M-4 0Q-4.4 -7 1 -7.4Q5.6 -7.6 5 -3.6Q3.6 -5.4 3 -4Q4 -2 4 0Z')),
  tallhat: H(m(P(-3.4, -0.6, -2.6, -9, 2.6, -9, 3.4, -0.6)), m(R(-4, -0.8, 8, 1.2))),
  kulah: H(m(P(-3.8, 0, 0, -9.6, 3.8, 0))),
  kalpak: H(m('M-5 0.2L-5.6 -6.4Q0 -8.4 5.6 -6.4L5 0.2Z')),
  furcap: H(
    m('M-3.4 -3Q0 -8 3.4 -3Z'),
    m('M-5.4 0.4A1.8 1.8 0 0 1 -5 -3H5A1.8 1.8 0 0 1 5.4 0.4Z'),
  ),
  earflap: H(
    m('M-3.8 -1Q-3.6 -5.6 0 -5.6T3.8 -1Z', 'M-4 -0.4H4L5.6 5L3.6 4.6V0.4H-3.6V4.6L-5.6 5Z'),
  ),
  chullo: H(m('M-4 0Q-3.4 -6 0 -8.4Q3.4 -6 4 0L5 6L3.8 5V0.4H-3.8V5L-5 6Z'), a(E(0, -9, 1.2))),
  straw: H(m('M-8 0.2L-3 -2.6Q-2.6 -6 0 -6T3 -2.6L8 0.2Z')),
  nonla: H(m(P(-8.4, 0.2, 0, -8, 8.4, 0.2))),
  jingasa: H(m('M-8 0.4Q-5 -4.4 0 -6.4Q5 -4.4 8 0.4Z'), a(E(0, -2.6, 1.3))),
  gat: H(m(R(-8, -1, 16, 1.4), P(-2.8, -1.4, -2.4, -7.4, 2.4, -7.4, 2.8, -1.4))),
  capwings: H(m('M-3.6 0V-3H-2.4V-6.4H2.4V-3H3.6V0Z'), m(R(-9, -2.4, 5, 1.2), R(4, -2.4, 5, 1.2))),
  eboshi: H(m('M-3.6 0Q-4.4 -6 0.4 -10Q3.6 -8 2.4 -5Q3.8 -2.6 3.6 0Z')),
  chaperon: H(
    m(
      'M-5.6 -0.4Q-6 -3.4 -3 -3.6H3Q6 -3.4 5.6 -0.4Z',
      'M-1 -4Q2 -8 7 -6Q7.4 -2 6.6 3Q5.4 -2 3 -4Z',
    ),
  ),
  beret: H(m('M-3.8 0Q-7.6 -3.4 -3 -5.6Q3 -6.4 6.4 -2.4Q5 -0.6 3.8 0Z')),
  monk: k(E(0, 1.4, 4.4, 5.6), R(-2.4, 0, 1.6, 0.9), R(0.8, 0, 1.6, 0.9)) + BODY,
  // Feathers, leaves and crowns
  feathers2: H(
    m(R(-4, -1.4, 8, 1.8)),
    m('M-3.6 -2Q0 -4.4 3.6 -2Z'),
    a(L(-1, -3, -4, -10, 1.1), L(1, -3, 4, -10, 1.1)),
  ),
  featherside: H(m(CAP), a(L(3, -2, 7.4, -9.6, 1.4))),
  feathercrown: H(
    m(R(-4, -1.4, 8, 1.8)),
    a(
      L(-3.4, -2, -7.4, -6.4, 1),
      L(-1.8, -2, -3.8, -8.8, 1),
      L(0, -2, 0, -9.8, 1.1),
      L(1.8, -2, 3.8, -8.8, 1),
      L(3.4, -2, 7.4, -6.4, 1),
    ),
  ),
  feathertall: H(
    m(R(-4, -1.4, 8, 1.8)),
    a(L(-1.4, -2, -3, -12, 1.1), L(0, -2, 0, -13, 1.1), L(1.4, -2, 3, -12, 1.1)),
  ),
  leafwreath: H(
    m('M-3.6 -1.8Q0 -5 3.6 -1.8Z'),
    a(
      L(0, 0, -5.4, -2.6, 1.2),
      L(0, 0, 5.4, -2.6, 1.2),
      L(0, -0.4, -2.6, -4.4, 1),
      L(0, -0.4, 2.6, -4.4, 1),
    ),
  ),
  roach: H(m('M-2 -1Q-3 -7 1 -8.6Q5.6 -7 4 0H2.6Q2.6 -3 0 -4.4Q-1 -3 -1 -1Z')),
  combs: H(m(CAP), s('M-2.4 -5V-9M0 -5.4V-10M2.4 -5V-9', 1.1), m(R(-3.4, -5.6, 6.8, 1.2))),
  temilotl: H(m(CAP), m('M-2 -4.6Q-3 -9 0 -9T2 -4.6Z'), a(R(-3, -6, 6, 1.3))),
  crown: H(m(P(-4, 0, -4.6, -5.6, -2.2, -3.2, 0, -7, 2.2, -3.2, 4.6, -5.6, 4, 0))),
  tiercrown: H(
    m(
      R(-4, -1.8, 8, 2),
      R(-3.2, -4.4, 6.4, 2),
      R(-2.2, -7, 4.4, 2),
      P(-1.2, -7.6, 1.2, -7.6, 0, -11.6),
    ),
  ),
  crescentcap: H(m(CAP), s('M0 -4.8V-6.4', 1.2), m('M-3 -11Q-3 -6 0 -6T3 -11Q2 -8 0 -8T-3 -11Z')),
  crestcap: H(m('M-4 0.4Q-4.6 -5 -0.4 -8.4Q5.4 -10.4 7.4 -3.6Q4.6 -6 3.4 -3.4Q4 -2 4 0.4Z')),
  beasthood: H(
    k(
      'M-4.6 0.6L-5.4 -7.6L-2.6 -5.6H2.6L5.4 -7.6L4.6 0.6L2 -0.6H-2Z',
      E(-2, -3.2, 0.8),
      E(2, -3.2, 0.8),
    ),
  ),
  beakhood: H(k('M-4.6 0.6Q-6 -7 0 -7.6Q5 -7.4 8.4 -1.6Q5 -2.4 4 0.6Z', E(1.4, -4.2, 0.9))),
  diadem: H(
    m(
      ...[-4.4, -3, -1, 1, 3, 4.4].map((x, i) =>
        P(
          x - 1.2,
          0.6 - (i % 5 ? 1.4 : 0),
          x * 1.7,
          i % 5 ? -7 : -3,
          x + 1.2,
          0.6 - (i % 5 ? 1.4 : 0),
        ),
      ),
    ),
  ),
  plate: H(
    m('M-3.6 -1.6Q-3 -4.6 0 -4.6T3.6 -1.6Z', R(-4, -1, 8, 1.4)),
    k(P(-1.8, -4.4, -2.4, -10.6, 2.4, -10.6, 1.8, -4.4), E(0, -8, 1)),
  ),
  // Helmets that leave the face open
  ironcap: H(m(CAP), a(R(-4.4, -0.9, 8.8, 1.2))),
  spike: H(m('M-4.2 0Q-4.2 -4.6 -1 -6L0 -10L1 -6Q4.2 -4.6 4.2 0Z')),
  spikemail: H(
    m('M-4.2 0Q-4.2 -4.6 -1 -6L0 -10L1 -6Q4.2 -4.6 4.2 0Z'),
    a('M-4.6 0.8H-3.8V5L-2.6 7.4H-6.4Q-5 4 -4.6 0.8Z', 'M4.6 0.8H3.8V5L2.6 7.4H6.4Q5 4 4.6 0.8Z'),
  ),
  nasal: H(m('M-4.4 0Q-4 -5.4 0 -8.4Q4 -5.4 4.4 0H0.9V4.4H-0.9V0Z')),
  spangen: H(
    k(
      'M-4.4 0Q-4 -5 0 -7.6Q4 -5 4.4 0Z',
      'M-1.2 -1Q-1.4 -4 -0.8 -5.6L-2.8 -1ZM1.2 -1Q1.4 -4 0.8 -5.6L2.8 -1Z',
    ),
    a(R(-4.8, -0.6, 9.6, 1.2)),
  ),
  kettle: H(m('M-7.4 0.4Q-7 -1.6 -3.8 -1.8Q-3.6 -6 0 -6T3.8 -1.8Q7 -1.6 7.4 0.4Z')),
  coif:
    k(
      'M-5 1Q-5 -5.4 0 -5.4T5 1V6.4L7 11.6H-7L-5 6.4Z',
      'M-2.8 0.6Q0 -2.4 2.8 0.6V3A2.8 3.2 0 0 1 -2.8 3Z',
    ) + a('M-2.2 1.2Q0 -1.2 2.2 1.2V3A2.2 2.6 0 0 1 -2.2 3Z'),
  plumehelm: H(m(CAP), s('M0 -4.8V-6.4', 1.2), a('M0 -6.4Q-4 -8 -1.4 -12Q4 -11.4 0 -6.4Z')),
  tassel: H(
    m('M-4.4 0Q-4.2 -4 -1 -5.4H1Q4.2 -4 4.4 0Z', R(-5, -0.8, 10, 1.3)),
    a('M-0.6 -8.6H0.6Q4.4 -6.4 3.8 -3.4Q0 -5.8 -3.8 -3.4Q-4.4 -6.4 -0.6 -8.6Z'),
  ),
  neckguard: H(m(CAP, 'M-4.4 -0.4L-7 6L-3.8 5.2V0ZM4.4 -0.4L7 6L3.8 5.2V0Z'), a(E(0, -6, 1.3))),
  wingsguard: H(m(CAP, 'M-4.4 -1L-8 -5V2L-3.8 5V0ZM4.4 -1L8 -5V2L3.8 5V0Z')),
  phoenix: H(
    m(CAP),
    m('M-5.6 -0.4L-7.6 -6L-3 -4ZM5.6 -0.4L7.6 -6L3 -4Z'),
    a(L(0, -4.6, 0, -11.6, 1.3)),
  ),
  kabuto: H(
    m(CAP, 'M-4.4 -0.6L-7.6 5L-3.8 4V0ZM4.4 -0.6L7.6 5L3.8 4V0Z'),
    s('M-1 -4.6Q-5.4 -6 -5 -11M1 -4.6Q5.4 -6 5 -11', 1.6),
  ),
  turbanhelm: H(
    m('M-4 -3.4Q-3 -6.4 -0.8 -7L0 -10.6L0.8 -7Q3 -6.4 4 -3.4Z'),
    m('M-5.2 0.2Q-6.4 -2.8 -4.4 -2.8H4.4Q6.4 -2.8 5.2 0.2Z'),
  ),
  andhelm: H(
    m('M-4 0V-4Q0 -6.4 4 -4V0Z', R(-4.8, -1, 9.6, 1.4)),
    a('M-5 -4.4Q0 -11 5 -4.4Q0 -7.4 -5 -4.4Z'),
  ),
  bascinet:
    k(
      'M-5 7V-1Q-4.4 -6 0 -8.8Q4.4 -6 5 -1V7Z',
      'M-2.8 0.4Q0 -2 2.8 0.4V3.4A2.8 3 0 0 1 -2.8 3.4Z',
    ) + BODY,
  // Helmets that close
  greathelm: FULL(
    k(
      'M-5 -4.8Q0 -7 5 -4.8V5Q0 8.6 -5 5Z',
      R(-4, -0.8, 3.4, 1.2),
      R(0.6, -0.8, 3.4, 1.2),
      E(-2, 3, 0.55),
      E(2, 3, 0.55),
      E(-2, 4.8, 0.55),
      E(2, 4.8, 0.55),
    ),
  ),
  sallet: FULL(
    k('M-7.4 2.4Q-4.6 -6.6 1 -6.6Q5.6 -5.6 5.2 2.4Z', R(-0.4, -1.4, 5, 1.1)),
    m('M-1.6 3.4H4.8Q4.6 7 2 7.4Q-1 7 -1.6 3.4Z'),
  ),
  barbute: FULL(
    k(
      'M-5 7V-1Q-4.6 -7 0 -7T5 -1V7Z',
      P(-3.8, -0.6, 3.8, -0.6, 3.6, 1.4, 0.8, 2, 0.8, 7.2, -0.8, 7.2, -0.8, 2, -3.6, 1.4),
    ),
  ),
  armet: FULL(
    k(
      'M-5 6Q-5.8 -6.6 0.4 -6.8Q5 -5.8 5 -1L8 1.6L4.6 6.4Q0 8.4 -5 6Z',
      R(1.4, -1.6, 3.6, 1),
      R(1.6, 2, 0.8, 3),
      R(3.4, 2, 0.8, 2.6),
    ),
  ),
  hounskull: FULL(
    k(
      'M-5 6V-1Q-4.4 -6 -1 -8.4Q4.6 -5.6 4.6 -1L9.4 3L3.8 6Z',
      R(1, -0.8, 3.4, 1),
      E(4, 3, 0.55),
      E(5.8, 3, 0.5),
    ),
  ),
  facemail: FULL(
    m('M-4.4 -1Q-4 -5.6 -0.8 -7L0 -10.4L0.8 -7Q4 -5.6 4.4 -1Z'),
    k('M-5 -0.4H5L5.6 8H-5.6Z', E(-1.9, 1.6, 1.1), E(1.9, 1.6, 1.1)),
  ),
  spectacle: H(
    m('M-4.4 0Q-4 -5.4 0 -7.4Q4 -5.4 4.4 0Z'),
    k(E(-2, 1.4, 2) + E(2.1, 1.4, 1.95), E(-2, 1.4, 1), E(2.1, 1.4, 1)),
    m(P(-0.7, 2.6, 0.7, 2.6, 0, 5)),
  ),
};

/** Which drawing stands for each kind of headgear in the soldiers' descriptions (unitLooks). */
export const HEAD_OF: Record<string, string> = {
  greathair: 'curls',
  destar: 'wrapknot',
  tapawrap: 'wrapknot',
  gelung: 'sidebun',
  khmerbun: 'bun',
  knotband: 'band',
  slingband: 'band',
  llautu: 'band',
  cap: 'beret',
  leatherhat: 'straw',
  ircap: 'ironcap',
  dogear: 'beasthood',
  catcap: 'beasthood',
  jaguar: 'beasthood',
  coyote: 'beasthood',
  eagle: 'beakhood',
  huntercap: 'furcap',
  mongolhat: 'furcap',
  peakcap: 'phrygian',
  furband: 'furcap',
  nondau: 'nonla',
  conehat: 'kulah',
  futou: 'capwings',
  shavenmonk: 'monk',
  monkhood: 'hood',
  tasselwrap: 'tailturban',
  mohawkfeather: 'roach',
  tuft: 'topknot',
  tropicplume: 'feathercrown',
  mayatall: 'feathertall',
  mayawrap: 'feathers2',
  toltec: 'combs',
  copperplate: 'plate',
  coralcap: 'kufi',
  mahiole: 'crestcap',
  lunate: 'crescentcap',
  fourcorner: 'tallhat',
  liondiadem: 'diadem',
  khmercrown: 'tiercrown',
  javacrown: 'tiercrown',
  southcrown: 'crown',
  indhelm: 'spikemail',
  shishak: 'spike',
  steppehelm: 'plumehelm',
  kulahhelm: 'spike',
  byzhelm: 'spangen',
  cnhelm: 'neckguard',
  krhelm: 'tassel',
  redtassel: 'tassel',
  phoenixhelm: 'phoenix',
  lamneck: 'wingsguard',
  quilthelm: 'earflap',
  crossedhelm: 'greathelm',
};
export function headOf(word: string): string {
  const [base = '', ...more] = word.split('+');
  const name = HEAD_OF[base] ?? base;
  if (!HEADS[name]) throw new Error(`no head for ${word}`);
  const add = more.some((x) => /plume|crest|feather/.test(x)) ? plume(1, -6, 7) : '';
  const horns = more.includes('horns') ? s('M-4 -5Q-7 -6 -6.4 -10M4 -5Q7 -6 6.4 -10', 1.5) : '';
  return add + horns + HEADS[name];
}
/** The same head has the same name (used to keep two soldiers from sharing a picture). */
export const headName = (word: string): string => {
  const [base = '', ...more] = word.split('+');
  return (
    (HEAD_OF[base] ?? base) +
    (more.some((x) => /plume|crest|feather/.test(x)) ? '+' : '') +
    (more.includes('horns') ? '^' : '')
  );
};
