/**
 * Buildings for event pictures, by architecture family: houses, walls and towers, and the
 * sacred buildings of each faith and region, drawn simply and respectfully (outside views only;
 * no sacred figures). Display only.
 */
import { darken, f, lighten } from '../portraits/color.ts';
import { GOLD, INK, rr, type Ctx } from './kit.ts';
import type { Arch, ArtFaith, ArtSetting } from './settings.ts';

export type WorshipKind =
  | 'romanesque'
  | 'stave'
  | 'byz_church'
  | 'georgian'
  | 'nubian'
  | 'mosque_square'
  | 'mosque_round'
  | 'sahel_mosque'
  | 'vimana'
  | 'jain'
  | 'prasat'
  | 'stupa'
  | 'pagoda'
  | 'pyramid'
  | 'platform'
  | 'none';

/** The sacred building for a faith in a setting (see docs/HISTORY_NOTES.md, "Event pictures"). */
export function worshipKind(setting: ArtSetting, faith: ArtFaith | null): WorshipKind {
  switch (faith) {
    case 'christian':
      if (setting === 'norse') return 'stave';
      if (setting === 'byzantine' || setting === 'slavic') return 'byz_church';
      if (setting === 'caucasus') return 'georgian';
      if (setting === 'nubia') return 'nubian';
      return 'romanesque';
    case 'islam':
      if (setting === 'sahel') return 'sahel_mosque';
      if (setting === 'islamic_west') return 'mosque_square';
      return 'mosque_round';
    case 'hindu':
      return setting === 'khmer' ? 'prasat' : 'vimana';
    case 'jain':
      return 'jain';
    case 'buddhist':
      if (setting === 'south_asia' || setting === 'malay' || setting === 'steppe') return 'stupa';
      if (setting === 'khmer') return 'prasat';
      return 'pagoda';
    default:
      if (setting === 'mesoamerica') return 'pyramid';
      if (setting === 'andes') return 'platform';
      return 'none';
  }
}

const STONE = '#d8cdb4';

/** A sacred building whose base centre is (x, y) and height about s. */
export function worship(c: Ctx, kind: WorshipKind, x: number, y: number, s: number): string {
  const p = c.p;
  let out = '';
  switch (kind) {
    case 'romanesque': {
      // Nave with a gabled roof, an apse, a west tower with a pyramid roof.
      out += p.shape(
        `M${f(x - s * 0.15)} ${f(y)} V${f(y - s * 0.42)} H${f(x + s * 0.6)} V${f(y)} Z`,
        STONE,
        { line: 0.6 },
      );
      out += p.shape(
        `M${f(x - s * 0.18)} ${f(y - s * 0.42)} L${f(x + s * 0.22)} ${f(y - s * 0.62)} L${f(x + s * 0.63)} ${f(y - s * 0.42)} Z`,
        c.s.roof,
        { line: 0.6 },
      );
      out += p.shape(
        `M${f(x + s * 0.6)} ${f(y)} V${f(y - s * 0.28)} H${f(x + s * 0.66)} Q${f(x + s * 0.74)} ${f(y - s * 0.26)} ${f(x + s * 0.74)} ${f(y - s * 0.12)} V${f(y)} Z`,
        STONE,
        { line: 0.6 },
      );
      out += p.shape(
        `M${f(x + s * 0.6)} ${f(y - s * 0.28)} H${f(x + s * 0.66)} Q${f(x + s * 0.76)} ${f(y - s * 0.27)} ${f(x + s * 0.76)} ${f(y - s * 0.2)} Q${f(x + s * 0.7)} ${f(y - s * 0.3)} ${f(x + s * 0.6)} ${f(y - s * 0.32)} Z`,
        c.s.roof,
        { line: 0.5 },
      );
      for (let i = 0; i < 4; i++)
        out += arch(c, x + s * (0.02 + i * 0.14), y - s * 0.2, s * 0.05, s * 0.12, '#3a2a22');
      out += p.shape(
        `M${f(x - s * 0.42)} ${f(y)} V${f(y - s * 0.78)} H${f(x - s * 0.12)} V${f(y)} Z`,
        STONE,
        { line: 0.6 },
      );
      out += p.shape(
        `M${f(x - s * 0.45)} ${f(y - s * 0.78)} L${f(x - s * 0.27)} ${f(y - s * 1.02)} L${f(x - s * 0.09)} ${f(y - s * 0.78)} Z`,
        c.s.roof,
        { line: 0.6 },
      );
      out += arch(c, x - s * 0.27, y - s * 0.58, s * 0.06, s * 0.1, '#3a2a22');
      out += arch(c, x - s * 0.27, y, s * 0.08, s * 0.2, '#5a3a22');
      out += cross(c, x - s * 0.27, y - s * 1.02, s * 0.1);
      break;
    }
    case 'stave': {
      // A timber church with stacked steep roofs.
      out += p.shape(
        `M${f(x - s * 0.3)} ${f(y)} V${f(y - s * 0.32)} H${f(x + s * 0.3)} V${f(y)} Z`,
        '#7a4a2a',
        { line: 0.6 },
      );
      for (let i = 0; i < 3; i++) {
        const w = s * (0.42 - i * 0.12);
        const yb = y - s * (0.32 + i * 0.22);
        out += p.shape(
          `M${f(x - w)} ${f(yb)} L${f(x)} ${f(yb - s * 0.28)} L${f(x + w)} ${f(yb)} Z`,
          '#3a2a1e',
          { line: 0.6 },
        );
        out += p.line(
          `M${f(x - w * 0.7)} ${f(yb - s * 0.04)} L${f(x)} ${f(yb - s * 0.24)} L${f(x + w * 0.7)} ${f(yb - s * 0.04)}`,
          '#6a4a32',
          0.6,
        );
        if (i < 2)
          out += p.shape(
            `M${f(x - w * 0.6)} ${f(yb - s * 0.22)} V${f(yb - s * 0.05)} H${f(x + w * 0.6)} V${f(yb - s * 0.22)} Z`,
            '#7a4a2a',
            { line: 0.5 },
          );
      }
      for (let i = -2; i <= 2; i++)
        out += p.line(`M${f(x + i * s * 0.12)} ${f(y)} V${f(y - s * 0.3)}`, '#5a3420', 0.6);
      out += arch(c, x, y, s * 0.07, s * 0.18, '#2a1a12');
      out += cross(c, x, y - s * 1.08, s * 0.08);
      break;
    }
    case 'byz_church': {
      // Cross-in-square: a block with a central dome on a drum and two smaller domes.
      out += p.shape(
        `M${f(x - s * 0.5)} ${f(y)} V${f(y - s * 0.4)} H${f(x + s * 0.5)} V${f(y)} Z`,
        '#d9b494',
        { line: 0.6 },
      );
      for (let k = 1; k < 4; k++)
        out += p.line(
          `M${f(x - s * 0.5)} ${f(y - k * s * 0.1)} H${f(x + s * 0.5)}`,
          '#b0603a',
          0.7,
          0.6,
        );
      for (const dx of [-0.32, 0.32]) {
        out += p.shape(
          `M${f(x + dx * s - s * 0.1)} ${f(y - s * 0.4)} V${f(y - s * 0.5)} H${f(x + dx * s + s * 0.1)} V${f(y - s * 0.4)} Z`,
          '#d9b494',
          { line: 0.5 },
        );
        out += p.shape(
          `M${f(x + dx * s - s * 0.11)} ${f(y - s * 0.5)} Q${f(x + dx * s)} ${f(y - s * 0.68)} ${f(x + dx * s + s * 0.11)} ${f(y - s * 0.5)} Z`,
          c.setting === 'slavic' ? GOLD : '#7a8a8a',
          { line: 0.5 },
        );
      }
      out += p.shape(
        `M${f(x - s * 0.15)} ${f(y - s * 0.4)} V${f(y - s * 0.62)} H${f(x + s * 0.15)} V${f(y - s * 0.4)} Z`,
        '#d9b494',
        { line: 0.6 },
      );
      for (let i = 0; i < 3; i++)
        out += arch(c, x - s * 0.08 + i * s * 0.08, y - s * 0.46, s * 0.022, s * 0.1, '#3a2a22');
      out += p.shape(
        `M${f(x - s * 0.17)} ${f(y - s * 0.62)} Q${f(x)} ${f(y - s * 0.92)} ${f(x + s * 0.17)} ${f(y - s * 0.62)} Z`,
        c.setting === 'slavic' ? GOLD : '#7a8a8a',
        { line: 0.6 },
      );
      for (let i = 0; i < 3; i++)
        out += arch(c, x - s * 0.3 + i * s * 0.3, y, s * 0.06, s * 0.2, '#3a2a22');
      out += cross(c, x, y - s * 0.92, s * 0.1);
      break;
    }
    case 'georgian': {
      // A cross-domed church with a tall cylindrical drum and a conical roof.
      out += p.shape(
        `M${f(x - s * 0.5)} ${f(y)} V${f(y - s * 0.36)} H${f(x + s * 0.5)} V${f(y)} Z`,
        '#e0caa0',
        { line: 0.6 },
      );
      out += p.shape(
        `M${f(x - s * 0.52)} ${f(y - s * 0.36)} L${f(x - s * 0.3)} ${f(y - s * 0.48)} H${f(x + s * 0.3)} L${f(x + s * 0.52)} ${f(y - s * 0.36)} Z`,
        '#8a6a4a',
        { line: 0.6 },
      );
      out += p.shape(
        `M${f(x - s * 0.22)} ${f(y - s * 0.36)} V${f(y - s * 0.58)} L${f(x)} ${f(y - s * 0.7)} L${f(x + s * 0.22)} ${f(y - s * 0.58)} V${f(y - s * 0.36)} Z`,
        '#e0caa0',
        { line: 0.6 },
      );
      out += p.shape(
        `M${f(x - s * 0.24)} ${f(y - s * 0.58)} L${f(x)} ${f(y - s * 0.68)} L${f(x + s * 0.24)} ${f(y - s * 0.58)} Z`,
        '#8a6a4a',
        { line: 0.5 },
      );
      out += p.shape(
        `M${f(x - s * 0.11)} ${f(y - s * 0.66)} V${f(y - s * 0.92)} H${f(x + s * 0.11)} V${f(y - s * 0.66)} Z`,
        '#e0caa0',
        { line: 0.6 },
      );
      for (let i = 0; i < 3; i++)
        out += arch(c, x - s * 0.06 + i * s * 0.06, y - s * 0.76, s * 0.016, s * 0.08, '#3a2a22');
      out += p.shape(
        `M${f(x - s * 0.13)} ${f(y - s * 0.92)} L${f(x)} ${f(y - s * 1.08)} L${f(x + s * 0.13)} ${f(y - s * 0.92)} Z`,
        '#8a6a4a',
        { line: 0.6 },
      );
      out += arch(c, x, y, s * 0.06, s * 0.18, '#3a2a22');
      out += cross(c, x, y - s * 1.08, s * 0.08);
      break;
    }
    case 'nubian': {
      // A whitewashed basilica of mud brick with a low dome.
      out += p.shape(
        `M${f(x - s * 0.55)} ${f(y)} V${f(y - s * 0.38)} H${f(x + s * 0.55)} V${f(y)} Z`,
        '#efe8d8',
        { line: 0.6 },
      );
      out += p.shape(
        `M${f(x - s * 0.2)} ${f(y - s * 0.38)} V${f(y - s * 0.5)} H${f(x + s * 0.2)} V${f(y - s * 0.38)} Z`,
        '#efe8d8',
        { line: 0.6 },
      );
      out += p.shape(
        `M${f(x - s * 0.2)} ${f(y - s * 0.5)} Q${f(x)} ${f(y - s * 0.78)} ${f(x + s * 0.2)} ${f(y - s * 0.5)} Z`,
        '#e6dccb',
        { line: 0.6 },
      );
      out += p.line(`M${f(x - s * 0.55)} ${f(y - s * 0.32)} H${f(x + s * 0.55)}`, '#a8352b', 1);
      for (let i = 0; i < 5; i++)
        out += arch(c, x - s * 0.4 + i * s * 0.2, y - s * 0.08, s * 0.04, s * 0.14, '#3a2a22');
      out += cross(c, x, y - s * 0.78, s * 0.09);
      break;
    }
    case 'mosque_square':
    case 'mosque_round': {
      const sq = kind === 'mosque_square';
      // Prayer hall with an arcade, a dome and a minaret.
      out += p.shape(
        `M${f(x - s * 0.45)} ${f(y)} V${f(y - s * 0.34)} H${f(x + s * 0.55)} V${f(y)} Z`,
        c.s.wall,
        { line: 0.6 },
      );
      for (let i = 0; i < 6; i++)
        out += horseshoe(c, x - s * 0.36 + i * s * 0.17, y, s * 0.055, s * 0.22, '#3a2a22');
      out += p.line(
        `M${f(x - s * 0.45)} ${f(y - s * 0.3)} H${f(x + s * 0.55)}`,
        sq ? '#a8352b' : '#2a7a9a',
        1.2,
      );
      out += crenel(c, x - s * 0.45, x + s * 0.55, y - s * 0.34, s * 0.035, c.s.wall);
      out += p.shape(
        `M${f(x + s * 0.02)} ${f(y - s * 0.34)} V${f(y - s * 0.42)} H${f(x + s * 0.34)} V${f(y - s * 0.34)} Z`,
        c.s.wall,
        { line: 0.5 },
      );
      out += p.shape(
        `M${f(x + s * 0.02)} ${f(y - s * 0.42)} Q${f(x + s * 0.02)} ${f(y - s * 0.68)} ${f(x + s * 0.18)} ${f(y - s * 0.72)} Q${f(x + s * 0.34)} ${f(y - s * 0.68)} ${f(x + s * 0.34)} ${f(y - s * 0.42)} Z`,
        sq ? '#3f7a5a' : '#2a7a9a',
        { line: 0.6 },
      );
      out += p.line(`M${f(x + s * 0.18)} ${f(y - s * 0.72)} V${f(y - s * 0.8)}`, GOLD, 1);
      out += `<circle cx="${f(x + s * 0.18)}" cy="${f(y - s * 0.8)}" r="${f(s * 0.02)}" fill="${GOLD}" stroke="${INK}" stroke-width="0.3"/>`;
      if (sq) {
        out += p.shape(
          `M${f(x - s * 0.62)} ${f(y)} V${f(y - s * 0.92)} H${f(x - s * 0.44)} V${f(y)} Z`,
          c.s.wall,
          { line: 0.6 },
        );
        out += crenel(c, x - s * 0.62, x - s * 0.44, y - s * 0.92, s * 0.03, c.s.wall);
        out += p.shape(
          `M${f(x - s * 0.58)} ${f(y - s * 0.95)} V${f(y - s * 1.08)} H${f(x - s * 0.48)} V${f(y - s * 0.95)} Z`,
          c.s.wall,
          { line: 0.5 },
        );
        out += p.shape(
          `M${f(x - s * 0.59)} ${f(y - s * 1.08)} Q${f(x - s * 0.53)} ${f(y - s * 1.18)} ${f(x - s * 0.47)} ${f(y - s * 1.08)} Z`,
          '#3f7a5a',
          { line: 0.5 },
        );
        for (let k = 0; k < 3; k++)
          out += horseshoe(
            c,
            x - s * 0.53,
            y - s * (0.28 + k * 0.22),
            s * 0.025,
            s * 0.08,
            '#3a2a22',
          );
      } else {
        out += p.shape(
          `M${f(x - s * 0.6)} ${f(y)} L${f(x - s * 0.58)} ${f(y - s * 0.95)} H${f(x - s * 0.48)} L${f(x - s * 0.46)} ${f(y)} Z`,
          c.s.wall,
          { line: 0.6 },
        );
        out += p.shape(
          `M${f(x - s * 0.61)} ${f(y - s * 0.7)} H${f(x - s * 0.45)} V${f(y - s * 0.74)} H${f(x - s * 0.61)} Z`,
          '#2a7a9a',
          { line: 0.4 },
        );
        out += p.shape(
          `M${f(x - s * 0.58)} ${f(y - s * 0.95)} L${f(x - s * 0.53)} ${f(y - s * 1.1)} L${f(x - s * 0.48)} ${f(y - s * 0.95)} Z`,
          '#2a7a9a',
          { line: 0.5 },
        );
      }
      break;
    }
    case 'sahel_mosque': {
      // Mud brick with buttress towers and projecting palm-wood beams.
      const mud = '#b9814f';
      out += p.shape(
        `M${f(x - s * 0.55)} ${f(y)} V${f(y - s * 0.4)} H${f(x + s * 0.55)} V${f(y)} Z`,
        mud,
        { line: 0.6 },
      );
      for (const dx of [-0.48, -0.16, 0.16, 0.48]) {
        const tall = dx === -0.16 || dx === 0.16 ? 0.12 : 0;
        out += p.shape(
          `M${f(x + dx * s - s * 0.06)} ${f(y)} V${f(y - s * (0.5 + tall))} Q${f(x + dx * s)} ${f(y - s * (0.6 + tall))} ${f(x + dx * s + s * 0.06)} ${f(y - s * (0.5 + tall))} V${f(y)} Z`,
          lighten(mud, 0.08),
          { line: 0.5 },
        );
      }
      out += p.shape(
        `M${f(x - s * 0.1)} ${f(y - s * 0.4)} V${f(y - s * 0.86)} Q${f(x)} ${f(y - s * 1)} ${f(x + s * 0.1)} ${f(y - s * 0.86)} V${f(y - s * 0.4)} Z`,
        mud,
        { line: 0.6 },
      );
      for (let k = 0; k < 4; k++)
        for (let i = -4; i <= 4; i++) {
          const bx = x + i * s * 0.12 + (k % 2) * s * 0.06;
          const by = y - s * (0.1 + k * 0.1);
          if (Math.abs(bx - x) < s * 0.54)
            out += p.line(`M${f(bx)} ${f(by)} h${f(s * 0.035)}`, '#5a3a22', 0.9);
        }
      for (let k = 0; k < 4; k++)
        out += p.line(
          `M${f(x - s * 0.14)} ${f(y - s * (0.5 + k * 0.1))} H${f(x - s * 0.1)} M${f(x + s * 0.1)} ${f(y - s * (0.55 + k * 0.1))} H${f(x + s * 0.14)}`,
          '#5a3a22',
          0.9,
        );
      out += `<circle cx="${f(x)}" cy="${f(y - s * 1)}" r="${f(s * 0.025)}" fill="#efe6d2" stroke="${INK}" stroke-width="0.3"/>`;
      out += arch(c, x, y, s * 0.07, s * 0.2, '#3a2418');
      break;
    }
    case 'vimana':
    case 'jain': {
      // A temple tower rising in tiers over the sanctum, with a pillared hall in front.
      const j = kind === 'jain';
      const col = j ? '#efe8da' : '#c9a070';
      const tiers = j ? 4 : 6;
      out += p.shape(
        `M${f(x - s * 0.55)} ${f(y)} V${f(y - s * 0.1)} H${f(x + s * 0.55)} V${f(y)} Z`,
        darken(col, 0.1),
        { line: 0.6 },
      );
      out += p.shape(
        `M${f(x + s * 0.05)} ${f(y - s * 0.1)} V${f(y - s * 0.3)} H${f(x + s * 0.52)} V${f(y - s * 0.1)} Z`,
        col,
        { line: 0.6 },
      );
      for (let i = 0; i < 5; i++)
        out += p.line(
          `M${f(x + s * (0.1 + i * 0.1))} ${f(y - s * 0.1)} V${f(y - s * 0.28)}`,
          darken(col, 0.35),
          1,
        );
      out += p.shape(
        `M${f(x + s * 0.02)} ${f(y - s * 0.3)} L${f(x + s * 0.28)} ${f(y - s * 0.4)} L${f(x + s * 0.55)} ${f(y - s * 0.3)} Z`,
        darken(col, 0.08),
        { line: 0.5 },
      );
      const bw = s * 0.3;
      const tierH = (j ? s * 0.6 : s * 0.82) / tiers;
      out += p.shape(
        `M${f(x - s * 0.2 - bw)} ${f(y - s * 0.1)} V${f(y - s * 0.34)} H${f(x - s * 0.2 + bw)} V${f(y - s * 0.1)} Z`,
        col,
        { line: 0.6 },
      );
      for (let t = 0; t < tiers; t++) {
        const w = bw * (1 - (t + 1) / (tiers + 1.6));
        const yb = y - s * 0.34 - t * tierH;
        out += p.shape(
          `M${f(x - s * 0.2 - w - s * 0.02)} ${f(yb)} V${f(yb - tierH * 0.7)} H${f(x - s * 0.2 + w + s * 0.02)} V${f(yb)} Z`,
          t % 2 ? col : darken(col, 0.06),
          { line: 0.5 },
        );
        out += p.line(
          `M${f(x - s * 0.2 - w)} ${f(yb - tierH * 0.85)} H${f(x - s * 0.2 + w)}`,
          darken(col, 0.3),
          0.6,
        );
        for (let k = -1; k <= 1; k++)
          out += `<rect x="${f(x - s * 0.2 + k * w * 0.6 - s * 0.012)}" y="${f(yb - tierH * 0.55)}" width="${f(s * 0.024)}" height="${f(tierH * 0.35)}" fill="${darken(col, 0.4)}"/>`;
      }
      const ty = y - s * 0.34 - tiers * tierH;
      out += p.shape(
        `M${f(x - s * 0.28)} ${f(ty + tierH * 0.3)} Q${f(x - s * 0.2)} ${f(ty - s * 0.1)} ${f(x - s * 0.12)} ${f(ty + tierH * 0.3)} Z`,
        col,
        { line: 0.5 },
      );
      out += p.shape(
        `M${f(x - s * 0.215)} ${f(ty - s * 0.05)} L${f(x - s * 0.2)} ${f(ty - s * 0.12)} L${f(x - s * 0.185)} ${f(ty - s * 0.05)} Z`,
        GOLD,
        { line: 0.4 },
      );
      if (j) {
        out += p.line(`M${f(x - s * 0.2)} ${f(ty - s * 0.12)} V${f(ty - s * 0.25)}`, INK, 0.6);
        out += p.shape(
          `M${f(x - s * 0.2)} ${f(ty - s * 0.25)} l${f(s * 0.12)} ${f(s * 0.03)} l-${f(s * 0.12)} ${f(s * 0.05)} Z`,
          '#a8352b',
          { line: 0.4 },
        );
      }
      out += arch(c, x - s * 0.2, y - s * 0.1, s * 0.05, s * 0.14, '#3a2418');
      break;
    }
    case 'prasat': {
      // Corncob towers on a stepped terrace.
      const stone = '#b8a07a';
      out += p.shape(
        `M${f(x - s * 0.62)} ${f(y)} V${f(y - s * 0.08)} H${f(x + s * 0.62)} V${f(y)} Z M${f(x - s * 0.5)} ${f(y - s * 0.08)} V${f(y - s * 0.16)} H${f(x + s * 0.5)} V${f(y - s * 0.08)} Z`,
        darken(stone, 0.08),
        { line: 0.6 },
      );
      for (const [dx, hh] of [
        [-0.36, 0.62],
        [0.36, 0.62],
        [0, 0.95],
      ] as const) {
        const tx = x + dx * s;
        const yb = y - s * 0.16;
        const w = s * (hh > 0.8 ? 0.14 : 0.1);
        out += p.shape(
          `M${f(tx - w)} ${f(yb)} V${f(yb - s * hh * 0.35)} Q${f(tx - w * 1.05)} ${f(yb - s * hh * 0.85)} ${f(tx)} ${f(yb - s * hh)} Q${f(tx + w * 1.05)} ${f(yb - s * hh * 0.85)} ${f(tx + w)} ${f(yb - s * hh * 0.35)} V${f(yb)} Z`,
          stone,
          { line: 0.6 },
        );
        for (let k = 1; k < 6; k++) {
          const yy = yb - s * hh * (0.35 + k * 0.1);
          const ww = w * (1 - k * 0.12);
          out += p.line(`M${f(tx - ww)} ${f(yy)} H${f(tx + ww)}`, darken(stone, 0.35), 0.6);
        }
        out += arch(c, tx, yb, w * 0.4, s * hh * 0.25, '#3a2a1e');
      }
      break;
    }
    case 'stupa': {
      const white = '#efe8da';
      out += p.shape(
        `M${f(x - s * 0.55)} ${f(y)} V${f(y - s * 0.12)} H${f(x + s * 0.55)} V${f(y)} Z`,
        darken(white, 0.08),
        { line: 0.6 },
      );
      out += p.shape(
        `M${f(x - s * 0.45)} ${f(y - s * 0.12)} V${f(y - s * 0.2)} H${f(x + s * 0.45)} V${f(y - s * 0.12)} Z`,
        white,
        { line: 0.5 },
      );
      out += p.shape(
        `M${f(x - s * 0.4)} ${f(y - s * 0.2)} Q${f(x - s * 0.42)} ${f(y - s * 0.68)} ${f(x)} ${f(y - s * 0.7)} Q${f(x + s * 0.42)} ${f(y - s * 0.68)} ${f(x + s * 0.4)} ${f(y - s * 0.2)} Z`,
        white,
        { line: 0.6 },
      );
      out += p.line(
        `M${f(x - s * 0.36)} ${f(y - s * 0.36)} Q${f(x)} ${f(y - s * 0.3)} ${f(x + s * 0.36)} ${f(y - s * 0.36)}`,
        GOLD,
        1,
      );
      out += p.shape(
        `M${f(x - s * 0.08)} ${f(y - s * 0.69)} V${f(y - s * 0.78)} H${f(x + s * 0.08)} V${f(y - s * 0.69)} Z`,
        white,
        { line: 0.5 },
      );
      for (let k = 0; k < 4; k++) {
        const w = s * (0.1 - k * 0.02);
        const yy = y - s * (0.82 + k * 0.06);
        out += p.shape(
          `M${f(x - w)} ${f(yy + s * 0.02)} H${f(x + w)} L${f(x + w * 0.8)} ${f(yy)} H${f(x - w * 0.8)} Z`,
          GOLD,
          { line: 0.4 },
        );
      }
      out += p.line(`M${f(x)} ${f(y - s * 0.78)} V${f(y - s * 1.08)}`, GOLD, 1);
      break;
    }
    case 'pagoda': {
      const red = '#a8352b';
      const tiers = 5;
      for (let t = 0; t < tiers; t++) {
        const w = s * (0.3 - t * 0.04);
        const yb = y - t * s * 0.17;
        out += p.shape(
          `M${f(x - w * 0.6)} ${f(yb)} V${f(yb - s * 0.1)} H${f(x + w * 0.6)} V${f(yb)} Z`,
          red,
          { line: 0.5 },
        );
        out += p.shape(
          `M${f(x - w - s * 0.06)} ${f(yb - s * 0.08)} Q${f(x - w * 0.5)} ${f(yb - s * 0.12)} ${f(x - w * 0.5)} ${f(yb - s * 0.17)} H${f(x + w * 0.5)} Q${f(x + w * 0.5)} ${f(yb - s * 0.12)} ${f(x + w + s * 0.06)} ${f(yb - s * 0.08)} Q${f(x)} ${f(yb - s * 0.1)} ${f(x - w - s * 0.06)} ${f(yb - s * 0.08)} Z`,
          c.s.roof,
          { line: 0.5 },
        );
      }
      out += p.line(
        `M${f(x)} ${f(y - tiers * s * 0.17)} V${f(y - tiers * s * 0.17 - s * 0.16)}`,
        GOLD,
        1.2,
      );
      for (let k = 0; k < 4; k++)
        out += `<circle cx="${f(x)}" cy="${f(y - tiers * s * 0.17 - k * s * 0.035)}" r="${f(s * 0.02)}" fill="${GOLD}" stroke="${INK}" stroke-width="0.3"/>`;
      out += p.shape(
        `M${f(x - s * 0.36)} ${f(y)} V${f(y + s * 0.03)} H${f(x + s * 0.36)} V${f(y)} Z`,
        STONE,
        { line: 0.5 },
      );
      break;
    }
    case 'pyramid': {
      // A stepped platform with a stair and a small shrine on top.
      const stone = '#d8c8a2';
      for (let t = 0; t < 5; t++) {
        const w = s * (0.6 - t * 0.1);
        const yb = y - t * s * 0.13;
        out += p.shape(
          `M${f(x - w)} ${f(yb)} L${f(x - w + s * 0.03)} ${f(yb - s * 0.13)} H${f(x + w - s * 0.03)} L${f(x + w)} ${f(yb)} Z`,
          t % 2 ? stone : darken(stone, 0.06),
          { line: 0.55 },
        );
      }
      out += p.shape(
        `M${f(x - s * 0.08)} ${f(y)} L${f(x - s * 0.06)} ${f(y - s * 0.65)} H${f(x + s * 0.06)} L${f(x + s * 0.08)} ${f(y)} Z`,
        lighten(stone, 0.1),
        { line: 0.5 },
      );
      for (let k = 1; k < 10; k++)
        out += p.line(
          `M${f(x - s * 0.07)} ${f(y - k * s * 0.065)} H${f(x + s * 0.07)}`,
          darken(stone, 0.3),
          0.5,
        );
      out += p.shape(
        `M${f(x - s * 0.14)} ${f(y - s * 0.65)} V${f(y - s * 0.85)} H${f(x + s * 0.14)} V${f(y - s * 0.65)} Z`,
        '#e6dccb',
        { line: 0.55 },
      );
      out += p.shape(
        `M${f(x - s * 0.16)} ${f(y - s * 0.85)} V${f(y - s * 0.92)} H${f(x + s * 0.16)} V${f(y - s * 0.85)} Z`,
        '#a8352b',
        { line: 0.5 },
      );
      out += p.line(`M${f(x - s * 0.14)} ${f(y - s * 0.88)} H${f(x + s * 0.14)}`, '#2a8a8a', 0.8);
      out += p.shape(
        `M${f(x - s * 0.04)} ${f(y - s * 0.65)} V${f(y - s * 0.78)} H${f(x + s * 0.04)} V${f(y - s * 0.65)} Z`,
        '#2a1a12',
        { line: 0.3 },
      );
      break;
    }
    case 'platform': {
      // A raised stone platform with a monolithic gateway.
      const stone = '#a89a84';
      out += p.shape(
        `M${f(x - s * 0.62)} ${f(y)} V${f(y - s * 0.22)} H${f(x + s * 0.62)} V${f(y)} Z`,
        stone,
        { line: 0.6 },
      );
      for (let k = 0; k < 2; k++)
        for (let i = 0; i < 8; i++)
          out += p.line(
            `M${f(x - s * 0.62 + i * s * 0.155 + (k % 2) * s * 0.08)} ${f(y - k * s * 0.11)} v-${f(s * 0.11)}`,
            darken(stone, 0.3),
            0.5,
          );
      out += p.line(
        `M${f(x - s * 0.62)} ${f(y - s * 0.11)} H${f(x + s * 0.62)}`,
        darken(stone, 0.3),
        0.5,
      );
      out += p.shape(
        `M${f(x - s * 0.24)} ${f(y - s * 0.22)} V${f(y - s * 0.62)} H${f(x + s * 0.24)} V${f(y - s * 0.22)} H${f(x + s * 0.08)} V${f(y - s * 0.44)} H${f(x - s * 0.08)} V${f(y - s * 0.22)} Z`,
        '#9a8c78',
        { line: 0.6 },
      );
      out += p.line(
        `M${f(x - s * 0.2)} ${f(y - s * 0.54)} H${f(x + s * 0.2)}`,
        darken(stone, 0.35),
        0.6,
      );
      for (let i = 0; i < 5; i++)
        out += `<rect x="${f(x - s * 0.18 + i * s * 0.08)}" y="${f(y - s * 0.6)}" width="${f(s * 0.04)}" height="${f(s * 0.04)}" fill="none" stroke="${darken(stone, 0.4)}" stroke-width="0.4"/>`;
      break;
    }
    case 'none':
      break;
  }
  return out;
}

export function cross(c: Ctx, x: number, y: number, s: number): string {
  return (
    c.p.line(
      `M${f(x)} ${f(y)} V${f(y - s)} M${f(x - s * 0.32)} ${f(y - s * 0.68)} H${f(x + s * 0.32)}`,
      GOLD,
      Math.max(0.8, s * 0.12),
    ) +
    c.p.line(
      `M${f(x)} ${f(y)} V${f(y - s)} M${f(x - s * 0.32)} ${f(y - s * 0.68)} H${f(x + s * 0.32)}`,
      INK,
      0.25,
      0.7,
    )
  );
}

/** A round-headed opening; (x, y) is its bottom centre, w half-width, h height. */
export function arch(c: Ctx, x: number, y: number, w: number, h: number, col: string): string {
  return c.p.shape(
    `M${f(x - w)} ${f(y)} V${f(y - h + w)} Q${f(x - w)} ${f(y - h)} ${f(x)} ${f(y - h)} Q${f(x + w)} ${f(y - h)} ${f(x + w)} ${f(y - h + w)} V${f(y)} Z`,
    col,
    { line: 0.4 },
  );
}

/** A horseshoe arch opening (Islamic west and east). */
export function horseshoe(c: Ctx, x: number, y: number, w: number, h: number, col: string): string {
  return c.p.shape(
    `M${f(x - w * 0.8)} ${f(y)} V${f(y - h + w * 1.6)} C${f(x - w * 1.35)} ${f(y - h + w * 0.6)} ${f(x - w * 0.6)} ${f(y - h)} ${f(x)} ${f(y - h)} C${f(x + w * 0.6)} ${f(y - h)} ${f(x + w * 1.35)} ${f(y - h + w * 0.6)} ${f(x + w * 0.8)} ${f(y - h + w * 1.6)} V${f(y)} Z`,
    col,
    { line: 0.4 },
  );
}

/** Battlements along the top edge y from x0 to x1. */
export function crenel(c: Ctx, x0: number, x1: number, y: number, m: number, col: string): string {
  let d = '';
  for (let x = x0; x < x1 - m * 0.5; x += m * 2)
    d += `M${f(x)} ${f(y)} v-${f(m)} h${f(Math.min(m, x1 - x))} v${f(m)} Z `;
  return d ? c.p.shape(d, col, { line: 0.4 }) : '';
}

/** An ordinary house of the setting's architecture; (x, y) base centre, s height. */
export function house(
  c: Ctx,
  x: number,
  y: number,
  s: number,
  i = 0,
  arch: Arch = c.s.arch,
  closed = false,
): string {
  const p = c.p;
  const wall =
    i % 3 === 1 ? lighten(c.s.wall, 0.08) : i % 3 === 2 ? darken(c.s.wall, 0.06) : c.s.wall;
  const w = s * (0.45 + (i % 2) * 0.12);
  const door = closed ? '#4a2e1a' : '#2a1a12';
  let out = '';
  const doorShape = (dx: number) => {
    let d = p.shape(
      `M${f(x + dx - s * 0.08)} ${f(y)} V${f(y - s * 0.3)} H${f(x + dx + s * 0.08)} V${f(y)} Z`,
      door,
      { line: 0.4 },
    );
    if (closed)
      d += p.line(
        `M${f(x + dx - s * 0.1)} ${f(y - s * 0.17)} L${f(x + dx + s * 0.1)} ${f(y - s * 0.17)} M${f(x + dx)} ${f(y)} V${f(y - s * 0.3)}`,
        '#8a6a3a',
        0.6,
      );
    return d;
  };
  switch (arch) {
    case 'romanesque':
    case 'wood_north':
    case 'byzantine':
    case 'georgian':
    case 'nubian': {
      const roof =
        arch === 'nubian'
          ? null
          : arch === 'byzantine' || arch === 'georgian'
            ? c.s.roof
            : c.s.roof;
      out += p.shape(`M${f(x - w)} ${f(y)} V${f(y - s * 0.55)} H${f(x + w)} V${f(y)} Z`, wall, {
        line: 0.55,
      });
      if (roof)
        out += p.shape(
          `M${f(x - w - s * 0.06)} ${f(y - s * 0.55)} L${f(x)} ${f(y - s * (arch === 'wood_north' ? 1.05 : 0.9))} L${f(x + w + s * 0.06)} ${f(y - s * 0.55)} Z`,
          roof,
          { line: 0.55 },
        );
      else out += p.line(`M${f(x - w)} ${f(y - s * 0.52)} H${f(x + w)}`, '#a8352b', 0.8);
      if (arch === 'wood_north')
        for (let k = 1; k < 4; k++)
          out += p.line(`M${f(x - w)} ${f(y - k * s * 0.14)} H${f(x + w)}`, darken(wall, 0.3), 0.5);
      out += doorShape(-w * 0.3);
      out += p.shape(
        `M${f(x + w * 0.3)} ${f(y - s * 0.4)} h${f(s * 0.1)} v${f(s * 0.1)} h-${f(s * 0.1)} Z`,
        closed ? '#6a4a2a' : '#2a1a12',
        { line: 0.4 },
      );
      break;
    }
    case 'islamic':
    case 'sahel':
    case 'andes': {
      out += p.shape(`M${f(x - w)} ${f(y)} V${f(y - s * 0.6)} H${f(x + w)} V${f(y)} Z`, wall, {
        line: 0.55,
      });
      if (arch === 'islamic')
        out += p.line(`M${f(x - w)} ${f(y - s * 0.56)} H${f(x + w)}`, darken(wall, 0.2), 0.6);
      if (arch === 'sahel')
        for (let k = 0; k < 3; k++)
          out += p.line(
            `M${f(x - w * 0.6 + k * w * 0.6)} ${f(y - s * 0.48)} h${f(s * 0.06)}`,
            '#5a3a22',
            0.8,
          );
      if (arch === 'andes')
        out += p.shape(
          `M${f(x - w - s * 0.05)} ${f(y - s * 0.6)} L${f(x)} ${f(y - s * 0.92)} L${f(x + w + s * 0.05)} ${f(y - s * 0.6)} Z`,
          c.s.roof,
          { line: 0.55 },
        );
      out +=
        arch === 'islamic'
          ? horseshoe(c, x - w * 0.3, y, s * 0.08, s * 0.32, door)
          : doorShape(-w * 0.3);
      if (arch === 'islamic')
        out += p.shape(
          `M${f(x + w * 0.25)} ${f(y - s * 0.42)} h${f(s * 0.12)} v${f(s * 0.12)} h-${f(s * 0.12)} Z`,
          closed ? '#6a4a2a' : '#2a1a12',
          { line: 0.4 },
        );
      break;
    }
    case 'chinese': {
      out += p.shape(`M${f(x - w)} ${f(y)} V${f(y - s * 0.5)} H${f(x + w)} V${f(y)} Z`, wall, {
        line: 0.55,
      });
      out += p.line(
        `M${f(x - w * 0.8)} ${f(y)} V${f(y - s * 0.5)} M${f(x + w * 0.8)} ${f(y)} V${f(y - s * 0.5)}`,
        '#a8352b',
        1.2,
      );
      out += p.shape(
        `M${f(x - w - s * 0.2)} ${f(y - s * 0.48)} Q${f(x - w * 0.5)} ${f(y - s * 0.55)} ${f(x - w * 0.4)} ${f(y - s * 0.82)} H${f(x + w * 0.4)} Q${f(x + w * 0.5)} ${f(y - s * 0.55)} ${f(x + w + s * 0.2)} ${f(y - s * 0.48)} Q${f(x)} ${f(y - s * 0.56)} ${f(x - w - s * 0.2)} ${f(y - s * 0.48)} Z`,
        c.s.roof,
        { line: 0.55 },
      );
      out += doorShape(0);
      break;
    }
    case 'khmer':
    case 'malay':
    case 'thatch':
    case 'steppe': {
      if (arch === 'steppe') {
        out += `<g>${yurtLocal(c, x, y, s * 1.2)}</g>`;
        break;
      }
      const stilt = arch !== 'thatch';
      const by = stilt ? y - s * 0.22 : y;
      if (stilt)
        for (const dx of [-0.8, 0, 0.8])
          out += p.line(`M${f(x + dx * w)} ${f(y)} V${f(by)}`, '#5a3a22', 1.1);
      out += p.shape(`M${f(x - w)} ${f(by)} V${f(by - s * 0.35)} H${f(x + w)} V${f(by)} Z`, wall, {
        line: 0.55,
      });
      out += p.shape(
        `M${f(x - w - s * 0.12)} ${f(by - s * 0.32)} L${f(x - w * 0.3)} ${f(by - s * 0.85)} H${f(x + w * 0.3)} L${f(x + w + s * 0.12)} ${f(by - s * 0.32)} Z`,
        c.s.roof,
        { line: 0.55 },
      );
      for (let k = 1; k < 4; k++)
        out += p.line(
          `M${f(x - w - s * 0.12 + k * s * 0.08)} ${f(by - s * 0.32 - k * s * 0.13)} H${f(x + w + s * 0.12 - k * s * 0.08)}`,
          darken(c.s.roof, 0.3),
          0.5,
        );
      out += p.shape(
        `M${f(x - s * 0.07)} ${f(by)} V${f(by - s * 0.22)} H${f(x + s * 0.07)} V${f(by)} Z`,
        door,
        { line: 0.4 },
      );
      break;
    }
    case 'indic': {
      out += p.shape(`M${f(x - w)} ${f(y)} V${f(y - s * 0.5)} H${f(x + w)} V${f(y)} Z`, wall, {
        line: 0.55,
      });
      out += p.shape(
        `M${f(x - w - s * 0.05)} ${f(y - s * 0.5)} Q${f(x)} ${f(y - s * 0.62)} ${f(x + w + s * 0.05)} ${f(y - s * 0.5)} V${f(y - s * 0.56)} Q${f(x)} ${f(y - s * 0.7)} ${f(x - w - s * 0.05)} ${f(y - s * 0.56)} Z`,
        c.s.roof,
        { line: 0.5 },
      );
      out += doorShape(0);
      break;
    }
    case 'meso': {
      out += p.shape(`M${f(x - w)} ${f(y)} V${f(y - s * 0.45)} H${f(x + w)} V${f(y)} Z`, wall, {
        line: 0.55,
      });
      out += p.shape(
        `M${f(x - w - s * 0.08)} ${f(y - s * 0.45)} L${f(x)} ${f(y - s * 0.9)} L${f(x + w + s * 0.08)} ${f(y - s * 0.45)} Z`,
        '#c4a05a',
        { line: 0.55 },
      );
      out += doorShape(0);
      break;
    }
  }
  return out;
}

function yurtLocal(c: Ctx, x: number, y: number, s: number): string {
  const p = c.p;
  return (
    p.shape(
      `M${f(x - s * 0.5)} ${f(y)} V${f(y - s * 0.35)} Q${f(x)} ${f(y - s * 0.75)} ${f(x + s * 0.5)} ${f(y - s * 0.35)} V${f(y)} Z`,
      '#e6dcc4',
      { line: 0.55 },
    ) +
    p.line(
      `M${f(x - s * 0.5)} ${f(y - s * 0.3)} Q${f(x)} ${f(y - s * 0.4)} ${f(x + s * 0.5)} ${f(y - s * 0.3)}`,
      '#a8352b',
      s * 0.05,
    ) +
    p.shape(
      `M${f(x - s * 0.08)} ${f(y)} V${f(y - s * 0.22)} H${f(x + s * 0.08)} V${f(y)} Z`,
      '#a8352b',
      { line: 0.45 },
    )
  );
}

/** A row of houses with a few sacred or civic accents, as a distant town. */
export function town(
  c: Ctx,
  x0: number,
  x1: number,
  y: number,
  s: number,
  o: { closed?: boolean; worshipAt?: number | null } = {},
): string {
  let out = '';
  const n = Math.max(2, Math.floor((x1 - x0) / (s * 0.9)));
  const step = (x1 - x0) / n;
  const items: string[] = [];
  for (let i = 0; i < n; i++) {
    const hx = x0 + step * (i + 0.5) + rr(c, -step * 0.12, step * 0.12);
    const hs = s * (0.8 + c.r() * 0.4);
    items.push(house(c, hx, y - (i % 2) * s * 0.08, hs, i, c.s.arch, o.closed));
  }
  out += items.join('');
  return out;
}

/** A defensive wall between x0 and x1 with towers and a gate, by architecture. */
export function walls(
  c: Ctx,
  x0: number,
  x1: number,
  y: number,
  h: number,
  o: { gateAt?: number; arch?: Arch; palisade?: boolean } = {},
): string {
  const p = c.p;
  const a = o.arch ?? c.s.arch;
  let out = '';
  if (o.palisade) {
    out += p.shape(
      `M${f(x0)} ${f(y)} Q${f((x0 + x1) / 2)} ${f(y - h * 0.4)} ${f(x1)} ${f(y)} Z`,
      '#8a7a4a',
      { line: 0.55 },
    );
    let d = '';
    for (let x = x0 + 4; x < x1 - 4; x += 4.5) {
      const t = (x - x0) / (x1 - x0);
      const base = y - h * 0.4 * 4 * t * (1 - t) * 0.5;
      d += `M${f(x - 1.8)} ${f(base)} V${f(base - h * 0.55)} L${f(x)} ${f(base - h * 0.7)} L${f(x + 1.8)} ${f(base - h * 0.55)} V${f(base)} Z `;
    }
    out += p.shape(d, '#8a5a34', { line: 0.45 });
    return out;
  }
  const stone =
    a === 'sahel'
      ? '#b9814f'
      : a === 'chinese'
        ? '#a89a8a'
        : a === 'islamic'
          ? '#d9c49a'
          : a === 'indic'
            ? '#b88a5a'
            : '#cfc3a8';
  out += p.shape(`M${f(x0)} ${f(y)} V${f(y - h)} H${f(x1)} V${f(y)} Z`, stone, { line: 0.6 });
  // masonry
  for (let k = 1; k < 4; k++)
    out += p.line(`M${f(x0)} ${f(y - (k * h) / 4)} H${f(x1)}`, darken(stone, 0.2), 0.4, 0.7);
  out += crenel(c, x0, x1, y - h, h * 0.14, stone);
  const towers = Math.max(2, Math.round((x1 - x0) / (h * 2.6)));
  for (let i = 0; i <= towers; i++) {
    const tx = x0 + ((x1 - x0) * i) / towers;
    const tw = h * 0.34;
    const th = h * 1.45;
    if (a === 'islamic' || a === 'sahel' || a === 'indic') {
      out += p.shape(
        `M${f(tx - tw)} ${f(y)} V${f(y - th)} Q${f(tx)} ${f(y - th - tw * 0.3)} ${f(tx + tw)} ${f(y - th)} V${f(y)} Z`,
        lighten(stone, 0.06),
        { line: 0.6 },
      );
      out += crenel(c, tx - tw, tx + tw, y - th, h * 0.12, lighten(stone, 0.06));
    } else {
      out += p.shape(
        `M${f(tx - tw)} ${f(y)} V${f(y - th)} H${f(tx + tw)} V${f(y)} Z`,
        lighten(stone, 0.06),
        { line: 0.6 },
      );
      if (a === 'chinese' || a === 'khmer') {
        out += p.shape(
          `M${f(tx - tw * 1.6)} ${f(y - th)} Q${f(tx - tw)} ${f(y - th - h * 0.1)} ${f(tx - tw * 0.6)} ${f(y - th - h * 0.35)} H${f(tx + tw * 0.6)} Q${f(tx + tw)} ${f(y - th - h * 0.1)} ${f(tx + tw * 1.6)} ${f(y - th)} Z`,
          c.s.roof,
          { line: 0.5 },
        );
      } else if (a === 'romanesque' || a === 'wood_north') {
        out += p.shape(
          `M${f(tx - tw * 1.15)} ${f(y - th)} L${f(tx)} ${f(y - th - h * 0.6)} L${f(tx + tw * 1.15)} ${f(y - th)} Z`,
          c.s.roof,
          { line: 0.5 },
        );
      } else out += crenel(c, tx - tw, tx + tw, y - th, h * 0.12, lighten(stone, 0.06));
    }
    out += p.shape(
      `M${f(tx - tw * 0.18)} ${f(y - th * 0.62)} V${f(y - th * 0.78)} H${f(tx + tw * 0.18)} V${f(y - th * 0.62)} Z`,
      '#2a1a12',
      { line: 0.3 },
    );
  }
  const gx = o.gateAt ?? (x0 + x1) / 2;
  out +=
    a === 'islamic'
      ? horseshoe(c, gx, y, h * 0.22, h * 0.7, '#3a2418')
      : arch(c, gx, y, h * 0.2, h * 0.65, '#3a2418');
  return out;
}

/** A banner (pennon or standard) for the setting; colours from the cloth list. */
export function banner(c: Ctx, x: number, y: number, h: number, col: string, flip = false): string {
  const d = flip ? -1 : 1;
  const p = c.p;
  if (c.setting === 'steppe')
    // A horse-tail standard.
    return (
      p.line(`M${f(x)} ${f(y)} V${f(y - h)}`, INK, 0.9) +
      p.shape(
        `M${f(x - h * 0.06)} ${f(y - h * 0.9)} Q${f(x)} ${f(y - h * 0.55)} ${f(x + h * 0.06)} ${f(y - h * 0.9)} Z`,
        col,
        { line: 0.4 },
      ) +
      `<circle cx="${f(x)}" cy="${f(y - h * 0.92)}" r="${f(h * 0.04)}" fill="${GOLD}" stroke="${INK}" stroke-width="0.3"/>`
    );
  return (
    p.line(`M${f(x)} ${f(y)} V${f(y - h)}`, INK, 0.9) +
    p.shape(
      `M${f(x)} ${f(y - h)} H${f(x + d * h * 0.34)} L${f(x + d * h * 0.28)} ${f(y - h * 0.84)} L${f(x + d * h * 0.34)} ${f(y - h * 0.68)} H${f(x)} Z`,
      col,
      { line: 0.45 },
    )
  );
}
