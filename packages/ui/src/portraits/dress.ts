/**
 * Frontal dress (shoulders and chest) and jewellery for portrait styles A and B.
 */
import { d, darken, lighten } from './color.ts';
import { CX } from './face.ts';
import type { Pen } from './pen.ts';
import type { PortraitSpec } from './portrait.ts';

/** The shoulders outline with a given neckline segment from (41, 85.5) to (59, 85.5). */
export function garment(neck: string): string {
  return `M3,125 L3,110 C5,98 15,91.5 31,89 C36.5,88.2 39.8,87 41,85.5 ${neck} C60.2,87 63.5,88.2 69,89 C85,91.5 95,98 97,110 L97,125Z`;
}

const ROUND = 'Q50,94 59,85.5';
const HIGH = 'Q50,90.6 59,85.5';
const V = 'L50,101 L59,85.5';

const KASANE = [
  ['#5b2a4a', '#8e3a5e', '#c06a86', '#e3a9b8', '#f3e6e8'],
  ['#2f4f3a', '#4e7a52', '#86a86c', '#c7d6a0', '#f1efd8'],
  ['#7a2a1c', '#b44a2a', '#d9873a', '#efc070', '#f6ebcf'],
  ['#2a3a6a', '#3f5f9a', '#7c95c4', '#b9c8e2', '#eef0f6'],
] as const;

function trimLine(p: Pen, path: string, col: string, w = 1.5): string {
  return p.line(path, p.col(col), w) + (p.style === 'A' ? p.line(path, '#2a1a0f', 0.25, 0.6) : '');
}

function pearlsAlong(
  p: Pen,
  x0: number,
  y0: number,
  cx: number,
  cy: number,
  x1: number,
  y1: number,
  n: number,
  col: string,
  r = 0.55,
): string {
  let out = '';
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x1;
    const y = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * cy + t * t * y1;
    out += p.dot(x, y, r, col);
  }
  return out;
}

function skinShoulders(p: Pen, s: PortraitSpec): string {
  let out = p.shape(garment('Q50,93 59,85.5'), s.skin.base, { mode: 'rad' });
  out += p.line('M38,92 Q44,94.5 48,93.4 M62,92 Q56,94.5 52,93.4', s.skin.shade, 0.45, 0.6);
  return out;
}

export function drawDress(p: Pen, s: PortraitSpec): string {
  const dr = s.dress;
  let out = '';
  switch (dr.kind) {
    case 'mantle': {
      out += p.shape(garment(ROUND), dr.c2);
      out += trimLine(p, 'M41.4,86.6 Q50,95 58.6,86.6', dr.c3, 1.6);
      const left =
        'M3,125 L3,110 C5,98 15,91.5 31,89 C36.5,88.2 39.8,87 41,85.5 C41.5,96 39.5,110 38,125Z';
      const right =
        'M97,125 L97,110 C95,98 85,91.5 69,89 C63.5,88.2 60.2,87 59,85.5 C58.5,96 60.5,110 62,125Z';
      if (dr.variant === 2 || dr.variant === 3) {
        // A cloak over both shoulders, pinned on the wearer's right shoulder.
        out += p.shape(
          'M3,125 L3,110 C5,98 15,91.5 31,89 C36.5,88.2 39.8,87 41,85.5 C44,92 48,98 52,125Z',
          dr.c1,
        );
        out += p.shape(right, dr.c1);
        out += p.line('M41,85.5 C44,92 48,98 52,125', darken(dr.c1, 0.35), 0.5, 0.8);
        if (dr.variant === 3) {
          out += p.shape('M60.5,102 L72,100.5 L73,113 L61.5,114Z', dr.c3, { line: 0.4 });
          out += pearlsAlong(p, 62, 104, 67, 103, 71.5, 102.5, 4, '#a8352b', 0.6);
        }
        out += p.dot(36, 92.5, 2.6, dr.c3, true);
        out += p.dot(36, 92.5, 1.1, '#a8352b', true);
        break;
      }
      out += p.shape(left, dr.c1);
      out += p.shape(right, dr.c1);
      const edgeL = 'M41,85.5 C41.5,96 39.5,110 38,125';
      const edgeR = 'M59,85.5 C58.5,96 60.5,110 62,125';
      if (dr.fur) {
        for (const e of [edgeL, edgeR]) out += p.line(e, '#efe8da', 3.2);
        for (let y = 90; y < 124; y += 5) {
          out += p.dot(40.6 - (y - 90) * 0.07, y, 0.45, '#1f1b19');
          out += p.dot(59.4 + (y - 90) * 0.07, y + 2.5, 0.45, '#1f1b19');
        }
      } else if (dr.variant !== 1) {
        out += trimLine(p, edgeL, dr.c3, 1.4);
        out += trimLine(p, edgeR, dr.c3, 1.4);
      }
      if (dr.variant !== 1) {
        out += p.line('M41.2,96 L58.8,96', p.col(dr.c3), 0.9);
        out += p.dot(50, 96, 2, dr.c3, true);
        out += p.dot(50, 96, 0.8, '#2f4f9a', true);
      }
      break;
    }
    case 'loros': {
      const brocade = p.pattern(
        `broc${dr.c1}`,
        5,
        5,
        `<rect width="5" height="5" fill="${p.col(dr.c1)}"/><circle cx="2.5" cy="2.5" r="0.9" fill="none" stroke="${p.col(dr.c2)}" stroke-width="0.3" opacity="0.7"/>`,
      );
      out += `<path d="${garment(ROUND)}" fill="${brocade}"${p.outline()}/>`;
      const collar = 'M24,92 C32,106.5 68,106.5 76,92 L61,86 Q50,95.5 39,86Z';
      out += p.shape(collar, dr.c2);
      const gems = ['#a8352b', '#2f4f9a', '#3d7a57'];
      let k = 0;
      for (const [y, x0, x1] of [
        [95, 31, 69],
        [99.2, 37, 63],
      ] as const)
        for (let x = x0; x <= x1; x += 3.4) {
          const dy = ((x - 50) * (x - 50)) / 160;
          out += `<rect x="${x - 0.8}" y="${y + 2.5 - dy - 0.8}" width="1.6" height="1.6" fill="${p.fill(gems[k++ % 3]!, 'flat')}"${p.outline(0.2)}/>`;
        }
      out += pearlsAlong(p, 24.5, 92.6, 50, 115, 75.5, 92.6, 22, '#f4eee0', 0.5);
      if (dr.variant === 0) {
        out += p.shape('M44.5,103.6 L44,125 L56,125 L55.5,103.6Z', dr.c2);
        for (let y = 107; y < 124; y += 4)
          out += `<rect x="48.9" y="${y}" width="2.2" height="2.2" fill="${p.fill(gems[((y / 4) % 3) | 0]!, 'flat')}"${p.outline(0.2)}/>`;
      }
      break;
    }
    case 'robe': {
      out += p.shape(garment(dr.variant === 2 ? 'L41.5,93 L58.5,93 L59,85.5' : ROUND), dr.c1);
      if (dr.variant === 2) {
        out += p.shape('M38,86.5 L41.5,93 L58.5,93 L62,86.5 L64,90 L61,97 L39,97 L36,90Z', dr.c2, {
          line: 0.4,
        });
        for (let x = 41; x <= 59; x += 3)
          out += `<rect x="${x - 0.8}" y="94" width="1.6" height="1.6" fill="${p.fill(dr.c3, 'flat')}"/>`;
      } else out += trimLine(p, 'M41.3,86.4 Q50,95.2 58.7,86.4', dr.c2, 1.8);
      if (dr.variant === 1) {
        out += p.shape('M3,125 L3,110 C5,98 15,91.5 31,89 C35,95 37,108 36,125Z', dr.c2);
        out += p.shape('M97,125 L97,110 C95,98 85,91.5 69,89 C65,95 63,108 64,125Z', dr.c2);
        out += trimLine(p, 'M31,89 C35,95 37,108 36,125', dr.c3, 0.9);
        out += trimLine(p, 'M69,89 C65,95 63,108 64,125', dr.c3, 0.9);
      }
      if (dr.armbands)
        for (const k of [-1, 1]) {
          const x = 50 + k * 36;
          out += p.shape(
            d`M${x - k * 5},101 C${x - k * 2},99 ${x + k * 1},99.5 ${x + k * 3},102 L${x + k * 1.6},106.5 C${x},104.5 ${x - k * 2.5},104.5 ${x - k * 5.6},106Z`,
            dr.c2,
            { line: 0.35 },
          );
          for (let i = 0; i < 4; i++)
            out += p.line(
              d`M${x - k * (4 - i * 1.8)},${102.8 + i * 0.1} l${k * 0.9},0`,
              darken(dr.c1, 0.3),
              0.35,
            );
        }
      break;
    }
    case 'kaftan': {
      out += p.shape(garment('Q50,92 59,85.5'), dr.c1);
      if (dr.variant === 1) {
        // Crossed collar, left over right: a white under-robe shows in the V.
        out += p.shape('M41,85.5 L59,85.5 L52.5,97Z', dr.c2, { line: 0.35 });
        out += p.shape('M58.6,85.4 L61.6,86.8 L53.4,98.2 L51.6,96Z', darken(dr.c1, 0.25), {
          line: 0.35,
        });
        out += p.shape('M41,85.5 L44.2,85.2 L60.5,105.5 L57.6,107.6Z', darken(dr.c1, 0.25), {
          line: 0.35,
        });
        break;
      }
      const lapel = 'M58,86.2 C55,96 46,108 38,125 L43,125 C50.5,108 58.5,97 61.4,87Z';
      if (dr.fur) {
        out += p.shape(lapel, dr.c2);
        out += p.shape('M38,86.2 Q50,96 62,86.2 L62.6,89 Q50,99.5 37.4,89Z', dr.c2);
        for (let i = 0; i < 9; i++)
          out += p.line(
            d`M${57 - i * 2.2},${88 + i * 4.2} l1.6,0.4`,
            lighten(dr.c2, 0.3),
            0.35,
            0.8,
          );
      } else {
        out += p.shape(lapel, dr.c2);
        out += trimLine(p, 'M41.2,86.4 Q50,93.8 58.8,86.4', dr.c2, 1.6);
      }
      if (dr.armbands)
        for (const k of [-1, 1]) {
          const x = 50 + k * 36;
          out += p.shape(
            d`M${x - k * 5},101 C${x - k * 2},99 ${x + k * 1},99.5 ${x + k * 3},102 L${x + k * 1.6},106.5 C${x},104.5 ${x - k * 2.5},104.5 ${x - k * 5.6},106Z`,
            dr.c3,
            { line: 0.35 },
          );
        }
      break;
    }
    case 'round_collar': {
      out += p.shape(garment(HIGH), dr.c1);
      out += p.shape(
        'M39.6,85.6 Q50,96.5 60.4,85.6 L59,84.2 Q50,92.6 41,84.2Z',
        darken(dr.c1, 0.15),
        { line: 0.4 },
      );
      out += p.line('M41.4,84.8 Q50,92.2 58.6,84.8', p.col(dr.c2), 0.6);
      out += p.line('M56,91.6 Q62,96 66,104', darken(dr.c1, 0.35), 0.45, 0.8);
      if (dr.over) {
        out += p.shape('M40,101 L60,101 L60,120 L40,120Z', dr.c3);
        out += p.shape('M43,104 L57,104 L57,117 L43,117Z', dr.c1, { line: 0.3 });
      }
      break;
    }
    case 'layered': {
      const pal = dr.variant === 9 ? [dr.c1, dr.c2, dr.c3] : [...KASANE[dr.variant % 4]!];
      out += p.shape(garment(V), pal[0]!);
      for (let i = 1; i < pal.length; i++) {
        const k = i - 1;
        out += p.shape(
          d`M${40.6 + k * 1.3},${85.5 + k * 0.2} L${50},${101 - k * 2.7} L${59.4 - k * 1.3},${85.5 + k * 0.2} L${58.2 - k * 1.3},${85.3} L${50},${98.2 - k * 2.7} L${41.8 + k * 1.3},${85.3}Z`,
          pal[i]!,
          { line: 0.3 },
        );
      }
      if (dr.variant === 9)
        out += p.line('M20,95 Q26,110 24,125 M80,95 Q74,110 76,125', '#3a3633', 0.5, 0.8);
      break;
    }
    case 'mail': {
      const mail = p.pattern(
        'mailshirt',
        1.8,
        1.6,
        `<rect width="1.8" height="1.6" fill="${p.col(dr.c1)}"/><circle cx="0.9" cy="0.8" r="0.62" fill="none" stroke="${darken(dr.c1, 0.45)}" stroke-width="0.28"/><circle cx="0" cy="0" r="0.62" fill="none" stroke="${darken(dr.c1, 0.45)}" stroke-width="0.28"/><circle cx="1.8" cy="0" r="0.62" fill="none" stroke="${darken(dr.c1, 0.45)}" stroke-width="0.28"/>`,
      );
      out += `<path d="${garment(ROUND)}" fill="${mail}"${p.outline()}/>`;
      if (dr.over) {
        out += p.shape(
          'M27,125 L30.5,99 C39,96 44,95.4 50,95.4 C56,95.4 61,96 69.5,99 L73,125Z',
          dr.c2,
        );
        out += p.line('M50,95.4 L50,104', darken(dr.c2, 0.35), 0.5);
      } else out += trimLine(p, 'M41.3,86.4 Q50,95.2 58.7,86.4', dr.c2, 1.4);
      break;
    }
    case 'lamellar': {
      const lam = p.pattern(
        `lamd${dr.c1}`,
        3,
        2.8,
        `<rect width="3" height="2.8" fill="${p.col(dr.c1)}"/><path d="M0 2.7H3M1.5 0V2.8" stroke="${darken(dr.c1, 0.45)}" stroke-width="0.3"/><path d="M0 1.4H3" stroke="${p.col(dr.c2)}" stroke-width="0.25" opacity="0.7"/>`,
      );
      out += `<path d="${garment(ROUND)}" fill="${lam}"${p.outline()}/>`;
      for (const k of [-1, 1]) {
        const path =
          k < 0
            ? 'M4,105 C7,97 16,92.5 27,91 L29,106 C21,106.5 12,108.5 6,114Z'
            : 'M96,105 C93,97 84,92.5 73,91 L71,106 C79,106.5 88,108.5 94,114Z';
        out += `<path d="${path}" fill="${lam}"${p.outline()}/>`;
      }
      out += trimLine(p, 'M41.3,86.4 Q50,95.2 58.7,86.4', dr.c2, 1.8);
      break;
    }
    case 'quilted': {
      const q = p.pattern(
        `quilt${dr.c1}`,
        4,
        4,
        `<rect width="4" height="4" fill="${p.col(dr.c1)}"/><path d="M0 0L4 4M4 0L0 4" stroke="${darken(dr.c1, 0.3)}" stroke-width="0.3"/>`,
      );
      out += `<path d="${garment(ROUND)}" fill="${q}"${p.outline()}/>`;
      out += trimLine(p, 'M41.3,86.4 Q50,95.2 58.7,86.4', dr.c2, 1.8);
      break;
    }
    case 'bare_jewel': {
      out += skinShoulders(p, s);
      out += p.shape('M3,114 C7,101 17,93.5 31,90 L32.6,94.4 C20,97.4 11,104 7,117Z', dr.c1);
      out += p.shape('M97,114 C93,101 83,93.5 69,90 L67.4,94.4 C80,97.4 89,104 93,117Z', dr.c1);
      out += p.shape(
        'M34,88 C37.5,102 62.5,102 66,88 L61.6,86.2 C57.5,95 42.5,95 38.4,86.2Z',
        dr.c2,
      );
      for (let i = 0; i <= 8; i++) {
        const t = i / 8;
        const x = 34.6 + t * 30.8;
        const y = 88.6 + 4 * Math.sin(t * Math.PI) * 2.6;
        out += p.line(d`M${x},${y} l0,1.8`, p.col(dr.c2), 0.5);
        out += p.dot(x, y + 2.3, 0.7, i % 2 ? dr.c3 : '#f4eee0', true);
      }
      out += pearlsAlong(p, 37, 89, 50, 103, 63, 89, 8, dr.c3, 0.55);
      for (const x of [12, 88])
        out += p.shape(d`M${x - 4},104 L${x + 4},102.5 L${x + 4.2},105 L${x - 3.8},106.6Z`, dr.c2, {
          line: 0.3,
        });
      break;
    }
    case 'drape': {
      if (dr.variant === 1) out += skinShoulders(p, s);
      else out += p.shape(garment(ROUND), dr.variant === 2 ? dr.c3 : dr.c2);
      if (dr.variant === 2) {
        const stripes = p.pattern(
          `lliclla${dr.c1}`,
          4,
          4,
          `<rect width="4" height="4" fill="${p.col(dr.c1)}"/><rect y="2.6" width="4" height="0.9" fill="${p.col(dr.c2)}"/>`,
        );
        for (const path of [
          'M3,125 L3,110 C5,98 15,91.5 31,89 C36.5,88.2 39.8,87 41,85.5 C44,92 47,96 50,98 L50,125Z',
          'M97,125 L97,110 C95,98 85,91.5 69,89 C63.5,88.2 60.2,87 59,85.5 C56,92 53,96 50,98 L50,125Z',
        ])
          out += `<path d="${path}" fill="${stripes}"${p.outline()}/>`;
        out += p.line('M50,98 L50,112', p.col('#d6b157'), 0.8);
        out += p.dot(50, 97, 3, '#d6b157', true);
        out += p.dot(50, 97, 1.2, darken('#d6b157', 0.3));
        break;
      }
      const drape =
        'M60,86 C66,87.5 74,89.5 82,93.5 C88,97 92,103 93,110 L74,125 L36,125 C45,113 54,101 60,86Z';
      out += p.shape(drape, dr.c1);
      out += trimLine(p, 'M60,86 C54,101 45,113 36,125', dr.c3, 2.2);
      out += p.line(
        'M66,96 C62,106 58,114 54,125 M76,100 C72,108 68,116 64,125',
        darken(dr.c1, 0.3),
        0.4,
        0.7,
      );
      break;
    }
    case 'boubou': {
      out += p.shape(garment('Q50,96 59,85.5'), dr.c1);
      const emb = p.col(dr.c2 === dr.c1 ? '#d6b157' : dr.c2);
      out += p.line('M41.2,86.6 Q50,97.4 58.8,86.6', emb, 1.2);
      out += p.line('M43,93 C43,103 46,111 50,117 C54,111 57,103 57,93', emb, 0.9);
      out += p.line('M45.5,96 C45.5,103 47.5,108 50,112 C52.5,108 54.5,103 54.5,96', emb, 0.6);
      out += p.dot(50, 104, 1, dr.c2, true);
      out += p.line(
        'M18,94 C22,104 22,114 20,125 M82,94 C78,104 78,114 80,125',
        darken(dr.c1, 0.25),
        0.45,
        0.8,
      );
      break;
    }
    case 'tilmatli': {
      out += skinShoulders(p, s);
      const cape =
        'M3,125 L3,110 C5,98 15,91.5 31,89 C36.5,88.2 39.8,87 41,85.5 Q52,93 63,88 L66.5,92 C60,100 52,112 47,125Z';
      out += p.shape(cape, dr.c1);
      for (let i = 0; i < 8; i++) {
        const t = i / 8;
        const x = 66 - t * 18;
        const y = 93 + t * 31;
        out += `<rect x="${x - 2.6}" y="${y - 1}" width="2.2" height="2.2" fill="${p.fill(i % 2 ? dr.c2 : dr.c3, 'flat')}"${p.outline(0.2)}/>`;
      }
      out += p.dot(64.5, 89.6, 2.2, dr.c1, true);
      out += p.line('M64.5,91 l2,6 M64.5,91 l-1,6.5', p.col(dr.c1), 0.8);
      break;
    }
    case 'unku': {
      const checker = dr.c1 === dr.c2;
      out += p.shape(garment('Q50,90 59,85.5'), dr.c1);
      if (checker) {
        const ch = p.pattern(
          'unkuch',
          5,
          5,
          `<rect width="5" height="5" fill="#ece3cf"/><rect width="2.5" height="2.5" fill="#1f1b19"/><rect x="2.5" y="2.5" width="2.5" height="2.5" fill="#1f1b19"/>`,
        );
        out += `<path d="M10,125 L12,100 L88,100 L90,125Z" fill="${ch}"${p.outline()}/>`;
        out += p.shape('M38,100 L50,112 L62,100 L58,100 L50,108 L42,100Z', dr.c1, { line: 0.3 });
      } else {
        const cols = [dr.c2, dr.c3, '#e9dcc0', '#2f4f9a'];
        for (let x = 14, i = 0; x < 86; x += 4.4, i++) {
          out += `<rect x="${x}" y="100" width="4" height="4" fill="${p.fill(cols[i % 4]!, 'flat')}"${p.outline(0.2)}/>`;
          out += `<rect x="${x + 1.2}" y="101.2" width="1.6" height="1.6" fill="${p.fill(cols[(i + 2) % 4]!, 'flat')}"/>`;
        }
      }
      break;
    }
    case 'feather_cape': {
      out += skinShoulders(p, s);
      const scale = p.pattern(
        `feath${dr.c1}`,
        3,
        2.4,
        `<rect width="3" height="2.4" fill="${p.col(dr.c1)}"/><path d="M0 0 Q1.5 2.4 3 0" fill="none" stroke="${darken(dr.c1, 0.3)}" stroke-width="0.3"/>`,
      );
      out += `<path d="${garment('Q50,96 59,85.5')}" fill="${scale}"${p.outline()}/>`;
      out += p.shape('M38.6,87 Q50,99.6 61.4,87 L64,90 Q50,104 36,90Z', dr.c2, { line: 0.4 });
      for (const k of [-1, 1])
        out += p.shape(
          d`M${50 + k * 22},${94} L${50 + k * 30},${106} L${50 + k * 14},${108}Z`,
          dr.c2,
          { line: 0.35 },
        );
      break;
    }
    case 'fur_robe': {
      out += p.shape(garment(ROUND), dr.c1);
      out += p.shape('M8,103 L92,103 L92,109 L8,109Z', dr.c2, { line: 0.35 });
      for (let x = 10; x < 90; x += 6)
        out += p.shape(d`M${x},109 L${x + 3},103.4 L${x + 6},109Z`, dr.c3, { line: false });
      out += p.line('M41.2,86.4 Q50,95 58.8,86.4', lighten(dr.c1, 0.3), 1.6);
      break;
    }
  }
  out += drawNecklace(p, s);
  return s.sex === 'f'
    ? `<g transform="translate(50 0) scale(0.93 1) translate(-50 0)">${out}</g>`
    : out;
}

function drawNecklace(p: Pen, s: PortraitSpec): string {
  const n = s.jewels.necklace;
  if (n === 'none') return '';
  const yb = s.dress.kind === 'bare_jewel' ? 101 : 96;
  if (n === 'pearls') return pearlsAlong(p, 42.4, 87, 50, yb + 2, 57.6, 87, 10, '#f4eee0', 0.65);
  if (n === 'beads') {
    let out = '';
    const cols = ['#a8352b', '#ece3cf', '#2f4f9a', '#ece3cf'];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      const x = (1 - t) * (1 - t) * 42.4 + 2 * (1 - t) * t * 50 + t * t * 57.6;
      const y = (1 - t) * (1 - t) * 87 + 2 * (1 - t) * t * (yb + 2) + t * t * 87;
      out += p.dot(x, y, 0.75, cols[i % 4]!, true);
    }
    return out;
  }
  if (n === 'jade') {
    let out = pearlsAlong(p, 42, 87, 50, yb + 3, 58, 87, 8, '#4c9673', 0.9);
    out += p.dot(50, yb - 0.6, 1.7, '#4c9673', true);
    return out;
  }
  if (n === 'gorget') {
    let out = p.line('M43,87 L48.5,98 M57,87 L51.5,98', '#3a2a1c', 0.4);
    out += p.dot(50, 101, 4.6, '#e6dcc6', true);
    out += `<circle cx="50" cy="101" r="3" fill="none" stroke="#9a8a6a" stroke-width="0.35"/><circle cx="50" cy="101" r="1.4" fill="none" stroke="#9a8a6a" stroke-width="0.35"/>`;
    return out;
  }
  // chain
  return (
    p.line(d`M42.4,87 Q50,${yb + 2} 57.6,87`, p.col('#d6b157'), 0.5) +
    p.dot(50, yb + 0.6, 1.4, '#d6b157', true)
  );
}

export function drawEarrings(p: Pen, s: PortraitSpec): string {
  const e = s.jewels.earrings;
  if (e === 'none') return '';
  const y = s.face.eyeY + 7.6;
  let out = '';
  for (const k of [-1, 1]) {
    const x = CX + k * (s.face.hw + 0.5);
    if (e === 'stud') out += p.dot(x, y, 0.8, '#d6b157', true);
    else if (e === 'drop') {
      out += p.dot(x, y, 0.6, '#d6b157', true);
      out += p.dot(x, y + 2, 0.85, '#f4eee0', true);
    } else if (e === 'long') {
      out += p.line(d`M${x},${y} L${x},${y + 5.5}`, p.col('#d6b157'), 0.5);
      out += p.dot(x, y + 2.6, 0.6, '#a8352b', true);
      out += p.dot(x, y + 6.4, 1, '#d6b157', true);
    } else if (e === 'spool') {
      out += p.dot(x + k * 0.3, y - 1.4, 2.4, '#4c9673', true);
      out += p.dot(x + k * 0.3, y - 1.4, 1, darken('#4c9673', 0.3));
    }
  }
  return out;
}
