/** Mounts, ships and engines for the plain soldier pictures, on the 24 × 24 grid. */
import { a, E, elephant, g, horseHead, k, L, m, P, R, s, sa, waves } from '../icons/glyphs.ts';

/** What the horse wears, from bare to full armour. */
const TACK: Record<string, string> = {
  bare: '',
  tack: a(P(9.7, 8.2, 10.7, 7.4, 9.2, 15.4, 8, 15.8)),
  tassel: a(P(9.7, 8.2, 10.7, 7.4, 9.2, 15.4, 8, 15.8)) + a(L(9.4, 15.4, 9.6, 21, 1)),
  felt: a(R(12.6, 16, 5, 1.3), R(12, 18.4, 5.6, 1.3)),
  bells: a(E(12.6, 17.4, 0.9), E(14.6, 18.4, 0.9), E(16.6, 17.6, 0.9)),
  plume: a(L(15, 5.4, 11.6, 0.4, 1.4)),
  chanfron: a(P(12.6, 6, 12.4, 1.2, 14.4, 5.4)) + a(P(10.6, 7.4, 11.6, 8, 7.8, 13.6, 6.6, 13)),
  scale: a(
    E(13, 12.4, 0.8),
    E(15.4, 12, 0.8),
    E(13.8, 14.8, 0.8),
    E(16, 14.6, 0.8),
    E(13.4, 17.4, 0.8),
    E(15.8, 17.4, 0.8),
  ),
  lam: a(R(12.6, 11, 4.4, 1), R(12.4, 13.4, 4.6, 1), R(12.4, 15.8, 4.8, 1), R(12, 18.2, 5.2, 1)),
  cloth: a(
    P(12, 13, 17.2, 11, 17.3, 12.2, 12.2, 14.3),
    P(14.6, 14.6, 16.2, 17, 14.6, 19.4, 13, 17),
  ),
  mail: a(
    R(12.8, 11.6, 1.2, 1.2),
    R(15, 11.6, 1.2, 1.2),
    R(13.8, 13.8, 1.2, 1.2),
    R(16, 13.8, 1.2, 1.2),
    R(12.8, 16, 1.2, 1.2),
    R(15, 16, 1.2, 1.2),
    R(13.8, 18.2, 1.2, 1.2),
    R(16, 18.2, 1.2, 1.2),
  ),
};
export const TACK_OF: Record<string, string> = { '-': 'bare', quilt: 'cloth', plate: 'chanfron' };
/** The horse's own marks are cut out of it, so they show at any size. */
export function horse(tack: string): string {
  const name = TACK_OF[tack] ?? tack;
  const marks = TACK[name] ?? '';
  return (
    horseHead() +
    (name === 'tassel' || name === 'plume'
      ? marks
      : marks.replaceAll('fill:var(--icon-accent,currentColor)', 'fill:var(--icon-ground,#333)'))
  );
}
export const camelHead = (two = false): string =>
  k(
    'M18.4 21.4Q19.6 14.6 15.4 12.8Q12.8 11.8 12.8 8.4L13.6 5.2L11.8 4.6Q9.4 3.4 6.6 5.2L3.4 7Q2.4 8.4 3.8 9.4H8.2Q8.4 14.6 11.4 17.2Q12.8 18.6 12.4 21.4Z',
    E(9.4, 6.4, 0.65),
  ) +
  a('M9 10.4L10.2 10L13.8 16.6L12.8 17.6Z') +
  (two ? m(E(12.4, 3.8, 1.8)) : '');
export { elephant };

/** Ships: a hull, its sails and one thing that marks it. */
const SEA = s(waves(2, 21.6, 5, 4), 1.2);
const mast = (x: number, top: number, by = 15) => s(`M${x} ${by}V${top}`, 1.1);
const HULLS: Record<string, string> = {
  long: m('M1.4 14.6H22.6L20.4 18Q19.6 19 18 19H6Q4.4 19 3.6 18Z'),
  round: m('M2.4 13H21.6Q21.4 19.4 16.4 19.4H7.6Q2.6 19.4 2.4 13Z'),
  curl: m('M1.4 10Q3.4 14.8 7 15H17Q20.6 14.8 22.6 10Q22.6 19.4 16.4 19.4H7.6Q1.4 19.4 1.4 10Z'),
  dragon: m(
    'M1 6.4L4.4 5.4L4.6 7.2L3.6 8Q3.8 14.6 7 15H17Q20.6 14.8 22.6 9Q23 19.2 16.4 19.4H7.6Q1.6 19.2 1.8 8.6Z',
  ),
  canoe: m('M1 14Q12 18 23 14Q20.6 19.6 15.4 19.6H8.6Q3.4 19.6 1 14Z'),
  highcanoe: m('M1 9.6L4.6 14.4Q12 16.6 19.4 14.4L23 9.6Q23 19.6 15.4 19.6H8.6Q1 19.6 1 9.6Z'),
  twin: m(
    'M1 13.4H8.4Q7.6 19.4 4.8 19.4T1 13.4ZM15.6 13.4H23Q22.2 19.4 19.2 19.4T15.6 13.4Z',
    R(3, 11.6, 18, 1.4),
  ),
  raft: m(R(1.6, 15, 20.8, 1.7), R(1.6, 17.4, 20.8, 1.7)) + a(E(4, 15.8, 0.6), E(20, 15.8, 0.6)),
  junk: m('M1.6 10.6H5.4V13.6H17V9.4H22.4L20.4 19.4H5Z'),
  bigjunk: m('M1.6 12.6H22.4L20.6 19.4H4Z', R(5, 9, 13.4, 3), R(7, 5.6, 9.4, 2.8)),
  spiked:
    m('M1.6 14.6H22.4L20.4 19.4H4Z', 'M3.4 14V11.4Q12 8.4 20.6 11.4V14Z') +
    s('M6 10.8V8.6M9 10V7.8M15 10V7.8M18 10.8V8.6', 1),
  cog: m(
    'M2.4 12H21.6L20 19.4H4.6Z',
    P(1.4, 11.4, 1.4, 9, 6.4, 9, 6.4, 11.4),
    P(17.6, 11.4, 17.6, 9, 22.6, 9, 22.6, 11.4),
  ),
  dhow: m('M1 15.4L23 10.6Q20 19.4 15.4 19.4H6.4Q3 19.4 1 15.4Z'),
  sewn: m('M1 11L4 14.4H20L23 11Q21.6 19.4 16.4 19.4H7.6Q2.4 19.4 1 11Z') + '',
  ferry: m(P(1.4, 14, 4, 15.4, 20, 15.4, 22.6, 14, 19.4, 19.4, 4.6, 19.4)),
};
const lateen = (x: number, y: number, z = 1, accent = false) =>
  (accent ? a : m)(
    `M${x - 4.6 * z} ${y + 9.6 * z}L${x + 4.4 * z} ${y}Q${x + 5.6 * z} ${y + 6 * z} ${x + 2.4 * z} ${y + 9.6 * z}Z`,
  );
const square = (x: number, y: number, w: number, h: number, accent = false) =>
  (accent ? a : m)(
    `M${x - w} ${y}H${x + w}Q${x + w * 1.3} ${y + h / 2} ${x + w} ${y + h}H${x - w}Q${x - w * 0.7} ${y + h / 2} ${x - w} ${y}Z`,
  );
const battened = (x: number, y: number, w: number, h: number) =>
  k(
    P(x - w * 0.8, y, x + w, y + 1.4, x + w, y + h, x - w, y + h),
    R(x - w * 0.7, y + h * 0.36, w * 1.5, 0.8),
    R(x - w * 0.8, y + h * 0.66, w * 1.6, 0.8),
  );
const claw = (x: number, y: number, z = 1) =>
  m(`M${x} ${y + 11 * z}L${x - 5 * z} ${y}Q${x} ${y + 4.4 * z} ${x + 5 * z} ${y}Z`);
const oars = (n: number) =>
  s(
    Array.from({ length: n }, (_, i) => {
      const x = 5.4 + (i * 13.4) / (n - 1);
      return `M${x.toFixed(1)} 17.6L${(x - 1.4).toFixed(1)} 21.4`;
    }).join(''),
    1,
  );
const spears = s('M7 14V7M10.4 14V6M13.8 14V6M17.2 14V7', 1.1);
const heads = m(E(6.6, 12, 1.5), E(10.2, 12, 1.5), E(13.8, 12, 1.5), E(17.4, 12, 1.5));
const shields = a(E(6, 14.4, 1.5), E(10, 14.4, 1.5), E(14, 14.4, 1.5), E(18, 14.4, 1.5));
const cargo = a(R(6.4, 9.6, 4, 3.4), R(11.4, 8, 4.4, 5));
const pavilion = m(P(7, 9, 12, 4.4, 17, 9), R(7.8, 9.6, 1.2, 5.4), R(15, 9.6, 1.2, 5.4));
const flameAt = (x: number, y: number) =>
  a(
    `M${x} ${y}Q${x - 4.4} ${y + 1.6} ${x - 4.8} ${y - 3}Q${x - 2.4} ${y - 1.6} ${x - 2.2} ${y - 4.4}Q${x + 1.4} ${y - 2.6} ${x} ${y}Z`,
  );
const pennant = (x: number, y: number) => a(P(x, y, x + 5, y + 1.2, x, y + 2.4));

export const SHIPS: Record<string, string> = {
  nh_river_boats: HULLS.curl! + mast(12, 3) + square(12, 4, 3.4, 6),
  nh_red_sea_dhow: HULLS.dhow! + mast(11, 3) + lateen(11, 2) + pennant(15.6, 1),
  sh_war_canoes: HULLS.canoe! + heads,
  songhai_war_canoes:
    HULLS['ferry']! + heads + s('M21 14V4', 1.1) + pennant(21, 4).replace(/L/g, 'L'),
  sw_mtepe:
    HULLS.sewn! + mast(12, 2) + k(R(7, 3.4, 10, 8), R(8.4, 5.6, 7.2, 0.8), R(8.4, 8.4, 7.2, 0.8)),
  sw_war_dhow:
    HULLS.dhow! + mast(8, 3) + lateen(8.6, 2.6, 0.95) + spears.replace('M7 14V7M10.4 14V6', ''),
  ao_double_canoe: HULLS.twin! + claw(7.6, 1.6, 0.86) + claw(16.4, 1.6, 0.86),
  ao_war_canoe: HULLS.highcanoe! + a(L(22, 9.4, 21, 1.4, 1.3), L(2, 9.4, 3, 1.4, 1.3)) + heads,
  polynesian_double_hulled_war_canoe: HULLS.twin! + claw(12, 0.8, 1),
  caribbean_amazonian_war_piragua:
    HULLS.canoe! +
    heads +
    a(
      L(6.6, 10, 6, 5.4, 0.8),
      L(10.2, 10, 9.8, 5.4, 0.8),
      L(13.8, 10, 14.2, 5.4, 0.8),
      L(17.4, 10, 18, 5.4, 0.8),
    ),
  me_war_canoes: HULLS.canoe! + spears,
  maya_trading_war_canoe: HULLS.highcanoe! + cargo,
  an_balsa_rafts: HULLS.raft! + mast(12, 2) + square(12, 3, 5, 8.6),
  ea_war_junk:
    HULLS.junk! +
    mast(9, 1.6, 13) +
    battened(9, 2, 3.8, 9.6) +
    mast(17, 2.4, 9) +
    pennant(17.4, 2.2),
  ea_transport_junk:
    HULLS.junk! +
    battened(5.6, 4.6, 2.2, 5) +
    battened(11.6, 1.4, 3.2, 10.6) +
    battened(18.4, 3, 2.4, 5.6),
  ea_paddle_warship:
    HULLS.bigjunk! +
    k(E(6, 17.6, 3.6), E(6, 17.6, 2.2)) +
    k(E(18, 17.6, 3.6), E(18, 17.6, 2.2)) +
    pennant(12, 1.6) +
    s('M12 5.6V1.6', 1),
  japanese_sea_lord_war_boats:
    HULLS.long! + oars(6) + mast(12, 3) + square(12, 3.6, 3, 7) + pennant(18, 7) + s('M18 14V7', 1),
  korean_gwaseon_war_ship: HULLS.spiked! + mast(12, 1, 9) + battened(12, 1, 3, 6.4),
  vietic_oared_river_boats: HULLS.dragon! + oars(7) + s('M15 15V7', 1) + pennant(15.4, 7),
  sa_war_ship: HULLS.curl! + mast(12, 2) + square(12, 3, 4.4, 5.6) + oars(6),
  sa_transport:
    HULLS.round! +
    mast(8, 2.4, 13) +
    square(8, 3.4, 2.6, 7.4) +
    mast(16, 2.4, 13) +
    square(16, 3.4, 2.6, 7.4),
  sa_great_warship:
    HULLS.curl! +
    square(6.8, 5.4, 1.9, 6.6) +
    square(12.2, 1.6, 2.6, 10.6) +
    square(18, 5.4, 1.9, 6.6),
  north_indian_nau_bala_river_boats: HULLS.dragon! + pavilion,
  se_war_boat: HULLS.dragon! + mast(12.6, 2.4) + square(12.6, 3.4, 3.6, 7.6),
  se_jong:
    HULLS.round! +
    mast(12, 1.6, 13) +
    g('rotate(-14 12 7)', m(R(6, 2.6, 11.4, 7))) +
    cargo.replace(/.*/, ''),
  mainland_sea_lake_war_boats:
    HULLS.dragon! +
    m('M8 9.4Q12.6 3.6 17.2 9.4Z', R(8.8, 9.8, 1.1, 5.4), R(15.2, 9.8, 1.1, 5.4)) +
    oars(5),
  malay_javanese_cetbang_war_jong:
    HULLS.junk! +
    g('rotate(-14 9 6)', m(R(4.6, 2, 8.4, 7))) +
    a(R(17.6, 5.8, 6, 2), E(17.6, 6.8, 1.4)),
  lw_cog: HULLS.cog! + mast(12, 1, 12) + square(12, 2.4, 4.6, 7.4) + a(R(10.6, 0.2, 2.8, 1.6)),
  lw_war_galley: HULLS.long! + oars(6) + mast(11, 2.4) + lateen(11.4, 2, 1.1),
  italian_great_galley:
    HULLS.long! + oars(8) + lateen(6.6, 6, 0.7) + lateen(13, 1.4, 1.05) + lateen(19.4, 6, 0.62),
  ng_longship:
    HULLS.dragon! +
    mast(12, 2) +
    square(12, 3, 4.6, 7.4) +
    shields.replaceAll('--icon-accent,currentColor', '--icon-ground,#333'),
  ng_knarr: HULLS.round! + mast(12, 1.4, 13) + square(12, 2.4, 5, 7.6),
  norse_skeid_longship:
    HULLS.dragon! +
    mast(12, 2) +
    k(
      `M7.4 3H16.6Q18 7 16.6 10.6H7.4Q8.8 7 7.4 3Z`,
      'M12.4 4.4L13.2 5.8L16 5.2Q15.6 8 13.4 8.4L12.4 9.8L11.4 8.4Q9.4 8 9.2 5.2L11.6 5.8Z',
    ) +
    oars(8),
  sc_river_boats: HULLS.canoe! + oars(5) + m(E(12, 11.6, 1.8)),
  sc_sea_lodya: HULLS.curl! + mast(12, 1.6) + k(R(7.4, 2.6, 9.2, 8), E(12, 6.6, 2.2)),
  bc_dromon: HULLS.long! + oars(8) + lateen(9.4, 3, 0.9) + lateen(17, 4, 0.75) + flameAt(4.6, 12.6),
  bc_chelandion:
    HULLS.long! + oars(7) + mast(12, 2) + lateen(12.6, 2, 1) + m('M1.4 14.6V9.6L4 11V14.6Z'),
  aa_shini: HULLS.long! + shields + oars(6) + lateen(8.6, 2.6, 0.9) + lateen(16.6, 3.8, 0.8),
  aa_qarib: HULLS.sewn! + lateen(8.4, 2.4, 0.95) + lateen(16.6, 4, 0.8),
  aa_great_galley:
    HULLS.dhow! + oars(8) + lateen(5.8, 5.4, 0.72) + lateen(12, 1.6, 1) + lateen(18.8, 3.6, 0.62),
  arab_harraqa: HULLS.long! + oars(6) + mast(14, 2.4) + lateen(14.6, 2.2, 1) + flameAt(5.6, 13),
  pt_dhow:
    HULLS.dhow! + mast(8, 4) + lateen(8, 3.4, 0.85) + mast(16.6, 3, 13) + lateen(16.6, 1.6, 0.85),
  pt_war_dhow:
    HULLS.sewn! +
    mast(13, 2) +
    lateen(13.4, 1.6, 1.05) +
    a(E(4.4, 9.6, 1.7)) +
    s('M4.4 7.6V5.6', 1),
  st_river_boats: HULLS.ferry! + cargo + s('M19.4 14V4.4', 1.2),
};
for (const id of Object.keys(SHIPS)) SHIPS[id] += SEA;

const FRAME = s('M5 20L12 8.6L19 20M8.2 15H15.8', 1.6);
const base = m(R(2, 19.6, 20, 1.4));
export const ENGINES: Record<string, string> = {
  ea_trebuchet_crew:
    s('M7 17L12 7.4L17 17', 1.6) +
    s('M4 10.6L21 3.4', 1.7) +
    sa('M4 10.6L2.4 16M4 10.6L4.4 16M4 10.6L6 15.4', 0.9) +
    s('M21 3.4V7.4', 0.9) +
    m(E(21, 8.6, 1.6), R(3, 17, 18, 1.4)) +
    k(E(6.4, 20, 2.4), E(6.4, 20, 0.9)) +
    k(E(17.6, 20, 2.4), E(17.6, 20, 0.9)),
  chinese_fire_bomb_trebuchet:
    FRAME +
    base +
    s('M3.4 12L18.6 3.6', 1.7) +
    sa('M3.4 12V17.4M3.4 12L1.6 17', 0.9) +
    m(E(20, 6, 2.6)) +
    a('M20 3.4Q17.6 1.4 20.4 -0.8Q23 1.4 20 3.4Z'),
  mainland_sea_wheeled_ballista:
    s('M3 4.6Q12 -0.6 21 4.6', 2) +
    s('M3 4.6L12 12L21 4.6', 0.9) +
    m(R(11, 2.4, 2, 15)) +
    a(P(12, -0.6, 13.8, 3, 10.2, 3)) +
    k(E(6, 18.4, 3.6), E(6, 18.4, 1.4)) +
    k(E(18, 18.4, 3.6), E(18, 18.4, 1.4)) +
    m(R(6, 17.6, 12, 1.6)),
  lw_mangonel_crew:
    FRAME +
    base +
    s('M4.6 11.6L20.4 5', 1.8) +
    sa('M4.6 11.6L2.4 17.6M4.6 11.6L4.6 18M4.6 11.6L7 17.4', 0.9) +
    s('M20.4 5L22 10', 0.9) +
    m(E(22, 11.4, 1.5)),
  ng_ram_crew:
    m(P(1.6, 9.4, 12, 2.8, 22.4, 9.4)) +
    s('M7 10V13.4M17 10V13.4', 1) +
    m(R(4, 13, 15, 2.8)) +
    a(P(4, 12.4, 0.6, 14.4, 4, 16.4)) +
    s('M3.6 10V20M20.4 10V20', 1.5) +
    base,
  sc_stone_thrower_crew:
    s('M12 20V8', 2) +
    s('M7.4 20L12 13L16.6 20', 1.4) +
    s('M4 12.4L19 4', 1.7) +
    m('M17 3.4H22.6Q22 7.4 19.8 7.4T17 3.4Z', E(18.8, 2.4, 1.2), E(21, 2.2, 1.2)) +
    sa('M4 12.4V17.6M4 12.4L1.8 17', 0.9) +
    base,
  west_slavic_war_wagons:
    k(
      P(2, 6, 22, 6, 20.6, 15, 3.4, 15),
      R(5.4, 9, 2.6, 2.4),
      R(10.7, 9, 2.6, 2.4),
      R(16, 9, 2.6, 2.4),
    ) +
    a(R(1.4, 4, 21.2, 1.3)) +
    k(E(6.6, 18, 3.4), E(6.6, 18, 1.2)) +
    k(E(17.4, 18, 3.4), E(17.4, 18, 1.2)),
  east_slavic_porok_crew:
    s('M4 20V10H20V20M4 20L10 10M20 20L14 10', 1.5) +
    s('M5 12L19.6 2.6', 1.8) +
    a(R(2.4, 11, 4.4, 4.4)) +
    m(E(20.4, 3, 1.9)) +
    base,
  bc_trebuchet_crew:
    s('M8 20L12 6L16 20', 1.6) +
    s('M12 6L4 20M12 6L20 20', 1) +
    s('M4 7.6L20.4 4.4', 1.8) +
    sa('M4 7.6L2 14M4 7.6V14.4M4 7.6L6 14', 0.9) +
    s('M20.4 4.4L21.6 9', 0.9) +
    m(E(21.6, 10.4, 1.5)) +
    base,
  aa_manjaniq_crew:
    m(P(5, 20, 9.6, 8, 14.4, 8, 19, 20, 16.4, 20, 12.8, 10.6, 11.2, 10.6, 7.6, 20)) +
    s('M3.4 9.4L20.6 6.6', 1.8) +
    sa('M3.4 9.4L1.8 15M3.4 9.4L4.6 15', 0.9) +
    a('M20 1.4a3 3 0 1 0 2.8 4.4a2.6 2.6 0 1 1 -2.8 -4.4Z') +
    base,
  andalusi_arrada_crew:
    s('M12 20V9M8 20L12 14.6L16 20', 1.6) +
    s('M12 9L6 3', 1.9) +
    m(E(5, 2.6, 2.2)) +
    sa('M12 9L18.4 6.4L20 12', 1) +
    a(R(18.4, 12, 3.4, 3)) +
    base,
  persian_naqqabun:
    m('M2 3H22V8Q17 9.4 12 9.4T2 8Z') +
    g(
      'translate(12.4 14.4) rotate(40) scale(.8)',
      s('M0 8V-7', 1.8),
      m('M-7 -4Q0 -11 7 -4Q0 -7.4 -7 -4Z'),
    ) +
    a(P(3, 12, 6, 11, 6.6, 14, 4, 15.4), P(18, 11.4, 21, 12.4, 20, 15.4, 17.4, 14.4)) +
    base,
  pt_manjaniq_crew:
    FRAME +
    base +
    m(E(12, 8, 2.4)) +
    s('M3.6 13L19.4 3.6', 1.7) +
    sa('M3.6 13L2 18M3.6 13L5 18', 0.9) +
    s('M19.4 3.6V8.6', 0.9) +
    a('M19.4 8L20.4 10L22.6 10.2L21 11.8L21.4 14L19.4 13L17.4 14L17.8 11.8L16.2 10.2L18.4 10Z'),
  st_siege_engineers:
    s('M6 20L12 7L18 20M8.8 14.6H15.2', 1.7) +
    s('M6.4 9.8L21 1.6', 1.8) +
    a(R(2.6, 9, 6, 6.4)) +
    s('M21 1.6L22 8', 0.9) +
    m(E(22, 9.4, 1.7)) +
    base,
};
