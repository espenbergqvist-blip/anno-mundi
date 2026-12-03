/**
 * Frontal headwear in the manuscript style. Each kind returns a back layer (drawn behind
 * the head: veils, feathers, wings, mail curtains), a front layer, how much hair it hides and
 * whether it covers the ears. Crowns end in plain jewels, never in religious symbols.
 */
import { d, darken, lighten } from './color.ts';
import { CX } from './face.ts';
import type { Pen } from './pen.ts';
import type { PortraitSpec } from './portrait.ts';

export interface HeadLayers {
  back: string;
  front: string;
  cover: 'none' | 'top' | 'all';
  ears: boolean;
}

const GEMS = ['#a8352b', '#2f4f9a', '#3d7a57'] as const;

function band(p: Pen, s: PortraitSpec, y: number, h: number, col: string, gems = true): string {
  const c = CX;
  const w = s.face.hw + 1.3;
  let out = p.shape(
    d`M${c - w},${y} Q${c},${y + 2.4} ${c + w},${y} L${c + w},${y + h} Q${c},${y + h + 2.4} ${c - w},${y + h}Z`,
    col,
  );
  if (gems)
    for (let i = -2; i <= 2; i++) {
      const x = c + i * (w / 2.6);
      const yy = y + h / 2 + 1.2 * (1 - (i * i) / 6.5);
      out += p.dot(x, yy, i === 0 ? 1.05 : 0.75, GEMS[(i + 3) % 3]!, true);
    }
  return out;
}

function mailFill(p: Pen, base: string): string {
  const dark = darken(base, 0.45);
  return p.pattern(
    `mail${base}`,
    1.8,
    1.6,
    `<rect width="1.8" height="1.6" fill="${p.col(base)}"/><circle cx="0.9" cy="0.8" r="0.62" fill="none" stroke="${dark}" stroke-width="0.28"/><circle cx="0" cy="0" r="0.62" fill="none" stroke="${dark}" stroke-width="0.28"/><circle cx="1.8" cy="0" r="0.62" fill="none" stroke="${dark}" stroke-width="0.28"/>`,
  );
}

function filled(p: Pen, dpath: string, fill: string, line = 0.55): string {
  return `<path d="${dpath}" fill="${fill}"${p.outline(line)}/>`;
}

/** A veil-like cloth framing the face. `spread` widens it; `drop` is how far it falls. */
function veil(
  p: Pen,
  s: PortraitSpec,
  col: string,
  trim: string | null,
  o: { spread?: number; drop?: number; top?: number; peak?: number } = {},
): { back: string; front: string } {
  const c = CX;
  const { hw, jw, neckW } = s.face;
  const sp = o.spread ?? 15;
  const dr = o.drop ?? 100;
  const top = o.top ?? 17.5;
  const pk = o.peak ?? 0;
  const back = p.shape(
    d`M${c - hw - 4},42 C${c - hw - 4},25 ${c - 9},${top} ${c},${top - pk} C${c + 9},${top} ${c + hw + 4},25 ${c + hw + 4},42 C${c + hw + 6},62 ${c + hw + sp * 0.7},84 ${c + hw + sp + 2},${dr} L${c - hw - sp - 2},${dr} C${c - hw - sp * 0.7},84 ${c - hw - 6},62 ${c - hw - 4},42Z`,
    darken(col, 0.22),
  );
  const inner = d`M${c - hw + 0.3},60 C${c - hw},44 ${c - hw + 2},33.5 ${c},32.5 C${c + hw - 2},33.5 ${c + hw},44 ${c + hw - 0.3},60 C${c + jw + 0.8},68 ${c + neckW + 2},80 ${c + 11},95`;
  const right = d`L${c + hw + sp},${dr} C${c + hw + sp * 0.55},${dr - 18} ${c + hw + 4.5},60 ${c + hw + 4},42 C${c + hw + 4},25 ${c + 9},${top} ${c},${top - pk}`;
  const left = d`C${c - 9},${top} ${c - hw - 4},25 ${c - hw - 4},42 C${c - hw - 4.5},60 ${c - hw - sp * 0.55},${dr - 18} ${c - hw - sp},${dr} L${c - 11},95 C${c - neckW - 2},80 ${c - jw - 0.8},68 ${c - hw + 0.3},60Z`;
  let f = p.shape(`${inner} ${right} ${left}`, col);
  if (trim)
    f += p.line(
      d`M${c - hw + 0.3},60 C${c - hw},44 ${c - hw + 2},33.5 ${c},32.5 C${c + hw - 2},33.5 ${c + hw},44 ${c + hw - 0.3},60`,
      p.col(trim),
      1.1,
    );
  // Folds.
  const fold = darken(col, 0.3);
  f += p.line(
    d`M${c - hw - 2.4},50 C${c - hw - 3},66 ${c - hw - 5},80 ${c - hw - 9},96`,
    fold,
    0.35,
    0.7,
  );
  f += p.line(
    d`M${c + hw + 2.4},50 C${c + hw + 3},66 ${c + hw + 5},80 ${c + hw + 9},96`,
    fold,
    0.35,
    0.7,
  );
  return { back, front: f };
}

function wimple(p: Pen, s: PortraitSpec, col: string): string {
  const c = CX;
  const { hw, jw, chinY, chinW, neckW } = s.face;
  return p.shape(
    d`M${c - jw - 0.6},61 C${c - jw + 0.8},70 ${c - chinW - 2},${chinY + 0.6} ${c},${chinY + 0.6} C${c + chinW + 2},${chinY + 0.6} ${c + jw - 0.8},70 ${c + jw + 0.6},61 L${c + hw},60 C${c + jw + 1.6},70 ${c + neckW + 3},80 ${c + 12},94 L${c - 12},94 C${c - neckW - 3},80 ${c - jw - 1.6},70 ${c - hw},60Z`,
    col,
  );
}

function fleuron(p: Pen, x: number, b: number, k: number, col: string): string {
  return (
    p.shape(
      d`M${x - 2.1 * k},${b} C${x - 2.6 * k},${b - 2.4 * k} ${x - 3 * k},${b - 3.6 * k} ${x - 1.7 * k},${b - 4.3 * k} C${x - 1.2 * k},${b - 3.4 * k} ${x - 0.8 * k},${b - 3} ${x - 0.6 * k},${b - 3}
        C${x - 1.2 * k},${b - 4.6 * k} ${x - 0.6 * k},${b - 6.2 * k} ${x},${b - 7 * k} C${x + 0.6 * k},${b - 6.2 * k} ${x + 1.2 * k},${b - 4.6 * k} ${x + 0.6 * k},${b - 3}
        C${x + 0.8 * k},${b - 3} ${x + 1.2 * k},${b - 3.4 * k} ${x + 1.7 * k},${b - 4.3 * k} C${x + 3 * k},${b - 3.6 * k} ${x + 2.6 * k},${b - 2.4 * k} ${x + 2.1 * k},${b}Z`,
      col,
      { line: 0.4 },
    ) + p.dot(x, b - 1.6 * k, 0.6 * k, '#a8352b', true)
  );
}

export function headwear(p: Pen, s: PortraitSpec): HeadLayers {
  const c = CX;
  const { hw, noseY, chinY, jw } = s.face;
  const h = s.head;
  const L = (back: string, front: string, cover: HeadLayers['cover'], ears = false) => ({
    back,
    front,
    cover,
    ears,
  });
  switch (h.kind) {
    case 'none':
      if (s.hair.style === 'bun')
        return L(
          '',
          p.dot(c - 4.5, 18.6, 1, h.c2, true) + p.dot(c + 4.5, 18.6, 1, h.c2, true),
          'none',
        );
      return L('', '', 'none');
    case 'circlet':
      return L('', band(p, s, 29.4, h.variant === 1 ? 3 : 2.2, h.c1, h.variant === 1), 'none');
    case 'crown_plates': {
      let back = '';
      if (h.variant === 2)
        back = p.shape(d`M${c - hw},31 C${c - hw},16 ${c + hw},16 ${c + hw},31Z`, h.c2);
      let f = '';
      for (const [x, k] of [
        [c - hw + 0.6, 0.65],
        [c + hw - 0.6, 0.65],
        [c - hw * 0.55, 0.9],
        [c + hw * 0.55, 0.9],
        [c, 1],
      ] as const) {
        f += p.shape(
          d`M${x - 3 * k},30 L${x - 3 * k},${24 - 2 * k} C${x - 3 * k},${20 - 3 * k} ${x + 3 * k},${20 - 3 * k} ${x + 3 * k},${24 - 2 * k} L${x + 3 * k},30Z`,
          h.c1,
        );
        f += p.dot(x, 24 - 1.4 * k, 1.1 * k, k === 1 ? h.c2 : h.c3, true);
      }
      return L(back, f + band(p, s, 29, 3.6, h.c1), h.variant === 2 ? 'top' : 'none');
    }
    case 'crown_fleur': {
      let f = '';
      for (const [x, k] of [
        [c - hw + 0.2, 0.55],
        [c + hw - 0.2, 0.55],
        [c - hw * 0.55, 0.8],
        [c + hw * 0.55, 0.8],
        [c, 1],
      ] as const)
        f += fleuron(p, x, 30.4, k, h.c1);
      return L('', f + band(p, s, 29, 3.4, h.c1), 'none');
    }
    case 'stemma': {
      let f = p.shape(
        d`M${c - hw + 0.2},30 C${c - hw + 0.6},16 ${c + hw - 0.6},16 ${c + hw - 0.2},30Z`,
        h.c2,
      );
      f += p.shape(
        d`M${c - 1.5},30 L${c - 1.5},19 Q${c},17.6 ${c + 1.5},19 L${c + 1.5},30Z`,
        h.c1,
        { line: 0.35 },
      );
      for (let y = 20.5; y < 29; y += 2.2) f += p.dot(c, y, 0.5, '#f4eee0');
      f += p.dot(c, 16.6, 1.5, GEMS[0], true);
      f += band(p, s, 28.4, 4.6, h.c1);
      for (let i = 0; i <= 12; i++) {
        const x = c - hw - 1.2 + (i * (2 * hw + 2.4)) / 12;
        const t = (x - c) / (hw + 1.3);
        f += p.dot(x, 28.4 + 1.2 * (1 - t * t) - 0.2, 0.45, '#f4eee0');
      }
      // Pendilia: strings of pearls from the crown's sides.
      for (const k of [-1, 1]) {
        const x = c + k * (hw + 0.7);
        f += p.line(d`M${x},33 L${x + k * 0.4},45`, p.col(h.c1), 0.4);
        for (const y of [35.5, 38.5, 41.5])
          f += p.dot(x + k * ((y - 33) / 30), y, 0.75, '#f4eee0', true);
        f += p.shape(
          d`M${x + k * 0.4},44.5 C${x + k * 0.4 - 1.2},46 ${x + k * 0.4 - 0.9},48 ${x + k * 0.4},48.6 C${x + k * 0.4 + 0.9},48 ${x + k * 0.4 + 1.2},46 ${x + k * 0.4},44.5Z`,
          GEMS[2],
          { line: 0.3 },
        );
      }
      return L('', f, 'none');
    }
    case 'veil':
    case 'veil_crown':
    case 'kerchief': {
      const kerchief = h.kind === 'kerchief';
      const v = veil(
        p,
        s,
        h.c1,
        h.c2 !== h.c1 ? h.c2 : null,
        kerchief ? { spread: 9, drop: 96 } : {},
      );
      let front = v.front;
      if (kerchief) front += band(p, s, 31.2, 2.4, h.c2, false);
      if (h.kind === 'veil_crown') front += band(p, s, 27.6, 3.2, h.c2);
      return L(v.back, front, 'all', true);
    }
    case 'veil_wimple': {
      const v = veil(p, s, h.c1, null);
      return L(v.back, wimple(p, s, h.c2) + v.front, 'all', true);
    }
    case 'hood': {
      const v = veil(p, s, h.c1, h.c2, { spread: 26, drop: 110, top: 16, peak: 2.5 });
      return L(v.back, v.front, 'all', true);
    }
    case 'coif': {
      let f = p.shape(
        d`M${c - hw - 1.1},58 C${c - hw - 1.8},30 ${c - 8},20.5 ${c},20.5 C${c + 8},20.5 ${c + hw + 1.8},30 ${c + hw + 1.1},58 L${c + hw - 0.2},58 C${c + hw},44 ${c + hw - 2},33 ${c},31.6 C${c - hw + 2},33 ${c - hw},44 ${c - hw + 0.2},58Z`,
        h.c1,
      );
      f += p.line(
        d`M${c - hw - 0.4},58 Q${c - jw + 1},${chinY + 1} ${c},${chinY + 1.3}`,
        p.col(h.c1),
        0.8,
      );
      f += p.line(
        d`M${c + hw + 0.4},58 Q${c + jw - 1},${chinY + 1} ${c},${chinY + 1.3}`,
        p.col(h.c1),
        0.8,
      );
      f += p.line(d`M${c},21 L${c},31`, darken(h.c1, 0.25), 0.35, 0.8);
      return L('', f, 'top', true);
    }
    case 'chaperon': {
      const back = p.shape(
        d`M${c + hw - 1},26 C${c + hw + 8},34 ${c + hw + 9},60 ${c + hw + 6},88 L${c + hw + 1.5},88 C${c + hw + 3},62 ${c + hw + 2},40 ${c + hw - 4},30Z`,
        h.c1,
      );
      let f = p.shape(
        d`M${c - hw - 3},33 C${c - hw - 5},22 ${c - hw + 2},15 ${c},15 C${c + hw - 2},15 ${c + hw + 5},22 ${c + hw + 3},33 Q${c},29 ${c - hw - 3},33Z`,
        h.c1,
      );
      f += p.line(
        d`M${c - hw - 2},28 Q${c},21 ${c + hw + 2},27 M${c - hw},22 Q${c},17.5 ${c + hw},21`,
        darken(h.c1, 0.35),
        0.4,
        0.8,
      );
      return L(back, f, 'none');
    }
    case 'mail_coif':
    case 'nasal_helm': {
      const outer = d`M${c - hw - 4},42 C${c - hw - 4},25 ${c - 9},17.5 ${c},17.5 C${c + 9},17.5 ${c + hw + 4},25 ${c + hw + 4},42 C${c + hw + 5},62 ${c + hw + 10},84 ${c + hw + 20},104 L${c - hw - 20},104 C${c - hw - 10},84 ${c - hw - 5},62 ${c - hw - 4},42Z`;
      const hole = d`M${c - hw + 1.2},44 C${c - hw + 1},36.5 ${c - 5},35 ${c},35 C${c + 5},35 ${c + hw - 1},36.5 ${c + hw - 1.2},44 C${c + hw - 1},58 ${c + jw},66 ${c + 3},${chinY + 1.6} Q${c},${chinY + 2.2} ${c - 3},${chinY + 1.6} C${c - jw},66 ${c - hw + 1},58 ${c - hw + 1.2},44Z`;
      let f = `<path d="${outer} ${hole}" fill-rule="evenodd" fill="${mailFill(p, h.c1)}"${p.outline()}/>`;
      if (h.kind === 'nasal_helm') {
        f += p.shape(
          d`M${c - hw - 2.4},36 C${c - hw - 2.2},24 ${c - 5},13 ${c},10 C${c + 5},13 ${c + hw + 2.2},24 ${c + hw + 2.4},36 Q${c},33.2 ${c - hw - 2.4},36Z`,
          h.c2 === h.c1 ? '#a3a7ab' : '#a3a7ab',
        );
        f += p.shape(
          d`M${c - hw - 2.4},33.5 Q${c},30.8 ${c + hw + 2.4},33.5 L${c + hw + 2.4},36 Q${c},33.2 ${c - hw - 2.4},36Z`,
          darken('#a3a7ab', 0.2),
          { line: 0.35 },
        );
        f += p.line(
          d`M${c - 3},14 Q${c - 5},24 ${c - 6},33 M${c + 3},14 Q${c + 5},24 ${c + 6},33`,
          darken('#a3a7ab', 0.35),
          0.3,
          0.8,
        );
        f += p.shape(
          d`M${c - 1.15},34 L${c - 0.95},${noseY - 2.2} Q${c},${noseY - 1.3} ${c + 0.95},${noseY - 2.2} L${c + 1.15},34Z`,
          '#a3a7ab',
          { line: 0.35 },
        );
      }
      return L('', f, 'all', true);
    }
    case 'helm_spike': {
      const back = `<path d="${d`M${c - hw - 2.5},34 C${c - hw - 4},52 ${c - hw - 5},70 ${c - hw - 6},92 L${c + hw + 6},92 C${c + hw + 5},70 ${c + hw + 4},52 ${c + hw + 2.5},34Z`}" fill="${mailFill(p, '#8e9297')}"${p.outline()}/>`;
      let f = '';
      for (const k of [-1, 1])
        f += `<path d="${d`M${c + k * (hw + 2)},35 L${c + k * (hw - 0.6)},38 C${c + k * (hw - 0.2)},48 ${c + k * (hw + 0.4)},58 ${c + k * (hw + 1)},66 L${c + k * (hw + 4)},70 C${c + k * (hw + 3.5)},56 ${c + k * (hw + 3)},44 ${c + k * (hw + 2)},35Z`}" fill="${mailFill(p, '#8e9297')}"${p.outline()}/>`;
      f += p.shape(
        d`M${c - hw - 2},35.5 C${c - hw - 2.2},24 ${c - 6},15 ${c - 1},9 L${c},${h.variant === 1 ? 3 : 5} L${c + 1},9 C${c + 6},15 ${c + hw + 2.2},24 ${c + hw + 2},35.5 Q${c},32.8 ${c - hw - 2},35.5Z`,
        h.c1,
      );
      if (h.variant === 1)
        f += p.line(
          d`M${c - 2},11 Q${c - 6},22 ${c - 8},33 M${c + 2},11 Q${c + 6},22 ${c + 8},33 M${c},9 L${c},33`,
          darken(h.c1, 0.35),
          0.3,
          0.8,
        );
      const rimCol = h.variant === 2 ? '#6a4a30' : h.variant === 3 ? '#8e9297' : '#d6b157';
      f += p.shape(
        d`M${c - hw - 2.2},32.6 Q${c},30 ${c + hw + 2.2},32.6 L${c + hw + 2.2},35.8 Q${c},33.2 ${c - hw - 2.2},35.8Z`,
        rimCol,
        { line: 0.35 },
      );
      return L(back, f, 'top', true);
    }
    case 'helm_lamellar': {
      const plates = p.pattern(
        'lam',
        3,
        2.6,
        `<rect width="3" height="2.6" fill="${p.col(h.c1)}"/><path d="M0 2.5H3M1.5 0V2.6" stroke="${p.col(h.c3)}" stroke-width="0.35"/>`,
      );
      const back = filled(
        p,
        d`M${c - hw - 1.4},33 L${c - hw - 7.5},57 Q${c},60 ${c + hw + 7.5},57 L${c + hw + 1.4},33Z`,
        plates,
      );
      let f = '';
      if (h.variant === 1)
        for (const k of [-1, 1])
          f += p.shape(
            d`M${c + k * (hw + 0.6)},33 L${c + k * (hw + 5.5)},34 L${c + k * (hw + 5)},42 L${c + k * (hw + 1.4)},40Z`,
            h.c1,
            { line: 0.4 },
          );
      f += p.shape(
        d`M${c - hw - 1.2},34 C${c - hw - 1.5},22 ${c - 7},14.5 ${c},14.5 C${c + 7},14.5 ${c + hw + 1.5},22 ${c + hw + 1.2},34 Q${c},31.5 ${c - hw - 1.2},34Z`,
        h.c1,
      );
      for (const x of [-6, -3, 0, 3, 6])
        f += p.line(
          d`M${c + x * 0.5},15.5 Q${c + x * 1.3},24 ${c + x * 1.6},32`,
          lighten(h.c1, 0.3),
          0.3,
          0.7,
        );
      f += p.shape(
        d`M${c - hw - 1.4},31.8 Q${c},29.4 ${c + hw + 1.4},31.8 L${c + hw + 1.4},34.4 Q${c},32 ${c - hw - 1.4},34.4Z`,
        h.c2,
        { line: 0.35 },
      );
      f += p.dot(c, 14.4, 1.3, h.c2, true);
      return L(back, f, 'top', true);
    }
    case 'turban': {
      const top = 11 - (h.variant % 2) * 1.5;
      const back =
        h.variant >= 2
          ? p.shape(
              d`M${c + hw - 3},22 C${c + hw + 5},30 ${c + hw + 6},50 ${c + hw + 4.5},74 L${c + hw + 1.2},74 C${c + hw + 2},52 ${c + hw},34 ${c + hw - 5},24Z`,
              darken(h.c1, 0.08),
            )
          : '';
      let f = p.shape(
        d`M${c - hw - 2.6},36 C${c - hw - 4.4},24 ${c - hw + 1},${top + 1} ${c},${top} C${c + hw - 1},${top + 1} ${c + hw + 4.4},24 ${c + hw + 2.6},36 C${c + hw - 2},33.4 ${c + 4},32.4 ${c},33 C${c - 4},32.4 ${c - hw + 2},33.4 ${c - hw - 2.6},36Z`,
        h.c1,
      );
      const fold = darken(h.c1, 0.3);
      f += p.line(d`M${c - hw - 2.6},31 Q${c - 2},22 ${c + hw + 2.4},20`, fold, 0.4, 0.8);
      f += p.line(
        d`M${c - hw - 1.2},25 Q${c + 1},${top + 5} ${c + hw},${top + 3.5}`,
        fold,
        0.4,
        0.8,
      );
      f += p.line(d`M${c + hw + 2.8},31 Q${c + 3},26 ${c - hw - 1.5},${top + 9}`, fold, 0.4, 0.6);
      if (s.rank === 'ruler' || s.rank === 'heir') {
        f += p.shape(
          d`M${c},${top + 9} C${c - 2.4},${top + 11} ${c - 2.4},${top + 15} ${c},${top + 16.5} C${c + 2.4},${top + 15} ${c + 2.4},${top + 11} ${c},${top + 9}Z`,
          h.c2,
          { line: 0.4 },
        );
        f += p.dot(c, top + 13, 1, h.c3 === h.c1 ? GEMS[0] : h.c3, true);
      }
      return L(back, f, 'top');
    }
    case 'cap': {
      let path: string;
      if (h.variant === 2)
        path = d`M${c - hw + 0.2},31 C${c - hw},20 ${c - 4},15 ${c + 4},14 C${c + 12},13 ${c + hw + 3},18 ${c + hw + 1},22.5 C${c + hw},25 ${c + hw - 0.2},28 ${c + hw - 0.2},31 Q${c},29 ${c - hw + 0.2},31Z`;
      else if (h.variant === 1)
        path = d`M${c - hw - 0.6},33 C${c - hw},18 ${c + hw},18 ${c + hw + 0.6},33 Q${c},30.4 ${c - hw - 0.6},33Z`;
      else
        path = d`M${c - hw + 0.4},30.6 C${c - hw + 0.8},21.6 ${c + hw - 0.8},21.6 ${c + hw - 0.4},30.6 Q${c},28.6 ${c - hw + 0.4},30.6Z`;
      let f = p.shape(path, h.c1);
      if (h.variant === 3) {
        // East Asian cloth cap with two ties at the back.
        const back = p.shape(
          d`M${c + 5},26 C${c + 12},34 ${c + 15},48 ${c + 14},62 L${c + 12},62 C${c + 12.5},48 ${c + 10},36 ${c + 3},28Z`,
          h.c1,
        );
        return L(back, f, 'none');
      }
      if (h.variant !== 2)
        f += p.line(d`M${c - hw + 0.8},29.4 Q${c},27.2 ${c + hw - 0.8},29.4`, p.col(h.c2), 1.2);
      return L('', f, 'none');
    }
    case 'kofia': {
      const pat = p.pattern(
        `kofia${h.c1}`,
        2.4,
        2.4,
        `<rect width="2.4" height="2.4" fill="${p.col(h.c1)}"/><path d="M0.2 1.2 L1.2 0.2 L2.2 1.2 L1.2 2.2Z" fill="none" stroke="${p.col(h.c2)}" stroke-width="0.28"/>`,
      );
      const f = filled(
        p,
        d`M${c - hw + 0.4},31.5 L${c - hw + 1.1},19.5 Q${c},17.6 ${c + hw - 1.1},19.5 L${c + hw - 0.4},31.5 Q${c},29.2 ${c - hw + 0.4},31.5Z`,
        pat,
      );
      return L('', f, 'top');
    }
    case 'fur_hat': {
      let crown: string;
      if (h.variant === 1 || h.variant === 3)
        crown = d`M${c - hw + 0.5},29.5 C${c - hw + 3},18 ${c - 3},9.5 ${c},7.5 C${c + 3},9.5 ${c + hw - 3},18 ${c + hw - 0.5},29.5Z`;
      else
        crown = d`M${c - hw + 0.4},29.5 C${c - hw + 0.8},14.5 ${c + hw - 0.8},14.5 ${c + hw - 0.4},29.5Z`;
      let f = p.shape(crown, h.c2);
      if (h.variant === 1 || h.variant === 3) f += p.dot(c, 7.6, 1.3, '#d6b157', true);
      else f += p.line(d`M${c},16 L${c},29`, darken(h.c2, 0.3), 0.4, 0.7);
      const brim = d`M${c - hw - 2.3},36.2 C${c - hw - 3.2},31 ${c - hw - 1.6},27.4 ${c - hw + 1},27.4 Q${c},25.4 ${c + hw - 1},27.4 C${c + hw + 1.6},27.4 ${c + hw + 3.2},31 ${c + hw + 2.3},36.2 Q${c},33 ${c - hw - 2.3},36.2Z`;
      f += p.shape(brim, h.c1);
      const tuft = lighten(h.c1, 0.25);
      for (let i = 0; i <= 14; i++) {
        const x = c - hw - 1 + (i * (2 * hw + 2)) / 14;
        f += p.line(d`M${x},28.6 l0.5,-1.2`, tuft, 0.35, 0.8);
        f += p.line(d`M${x},34.8 l0.4,1.2`, darken(h.c1, 0.3), 0.35, 0.8);
      }
      if (h.variant === 2) {
        f += p.shape(d`M${c - 3.6},31.5 L${c},18 L${c + 3.6},31.5Z`, '#d6b157', { line: 0.4 });
        f += p.dot(c, 26, 1, GEMS[0], true);
      }
      return L('', f, 'none');
    }
    case 'boqta': {
      let f = p.shape(
        d`M${c - 3.2},23 L${c - 4.6},6 L${c - 7.5},3.4 L${c + 7.5},3.4 L${c + 4.6},6 L${c + 3.2},23Z`,
        h.c1,
      );
      f += p.line(d`M${c - 4.2},10 L${c + 4.2},10 M${c - 3.7},16 L${c + 3.7},16`, p.col(h.c2), 0.9);
      f += p.shape(
        d`M${c - hw + 0.2},32.5 C${c - hw},20 ${c + hw},20 ${c + hw - 0.2},32.5 Q${c},30.4 ${c - hw + 0.2},32.5Z`,
        h.c1,
      );
      f += band(p, s, 29.6, 3, h.c3, false);
      for (const k of [-1, 1])
        for (const y of [36, 39, 42]) f += p.dot(c + k * (hw + 1.4), y, 0.7, '#f4eee0', true);
      return L('', f, 'top');
    }
    case 'futou': {
      const long = h.variant === 0;
      const reach = long ? 39 : 24;
      let back = `<ellipse cx="${c}" cy="18" rx="7.4" ry="5.6" fill="${p.fill(h.c1)}"${p.outline()}/>`;
      for (const k of [-1, 1]) {
        const x0 = c + k * (hw - 1);
        const x1 = c + k * reach;
        back += p.shape(
          long
            ? d`M${x0},26 L${x1},25.4 L${x1},27.2 L${x0},28Z`
            : d`M${x0},26 Q${(x0 + x1) / 2},25 ${x1},22.6 L${x1 + k * 0.2},25 Q${(x0 + x1) / 2},28 ${x0},28.2Z`,
          h.c1,
          { line: 0.35 },
        );
        if (!long)
          back += `<ellipse cx="${x1}" cy="23.8" rx="2.4" ry="1.8" fill="${p.fill(h.c1)}"${p.outline(0.35)}/>`;
      }
      let f = p.shape(
        d`M${c - hw + 0.2},32.5 C${c - hw - 0.4},22 ${c - hw + 3},17.5 ${c},17.5 C${c + hw - 3},17.5 ${c + hw + 0.4},22 ${c + hw - 0.2},32.5 Q${c},30.5 ${c - hw + 0.2},32.5Z`,
        h.c1,
      );
      f += p.line(d`M${c - hw + 2},24 Q${c},18.6 ${c + hw - 2},24`, '#5a5550', 0.35, 0.8);
      f += p.line(d`M${c - hw + 0.6},29.6 Q${c},27.4 ${c + hw - 0.6},29.6`, '#5a5550', 0.3, 0.7);
      return L(back, f, 'none');
    }
    case 'kanmuri': {
      const back = p.shape(
        d`M${c - 1.6},16 C${c - 2.4},10 ${c - 1.6},6 ${c + 0.4},3.2 L${c + 3.2},4 C${c + 1.6},7 ${c + 1.6},11 ${c + 1.6},16Z`,
        h.c1,
        { line: 0.35 },
      );
      let f = p.shape(
        d`M${c - 3.6},23 L${c - 3.6},15.4 Q${c},13.4 ${c + 3.6},15.4 L${c + 3.6},23Z`,
        h.c1,
      );
      f += p.shape(
        d`M${c - hw + 2.2},30.6 C${c - hw + 2.4},20.6 ${c + hw - 2.4},20.6 ${c + hw - 2.2},30.6 Q${c},29 ${c - hw + 2.2},30.6Z`,
        h.c1,
      );
      f += p.line(d`M${c - hw + 3},25.4 Q${c},22.6 ${c + hw - 3},25.4`, '#5a5550', 0.3, 0.8);
      return L(back, f, 'none');
    }
    case 'eboshi': {
      let f = p.shape(
        d`M${c - hw + 1.6},31 C${c - hw + 0.6},20 ${c - 6},8 ${c + 1},5.5 C${c + 6},5 ${c + hw - 0.5},16 ${c + hw - 1.6},31 Q${c},29 ${c - hw + 1.6},31Z`,
        h.c1,
      );
      f += p.line(
        d`M${c - 4},12 Q${c + 1},16 ${c + 5},11 M${c - 6},20 Q${c},23 ${c + 7},19`,
        '#5a5550',
        0.35,
        0.8,
      );
      return L('', f, 'none');
    }
    case 'pins': {
      let f = '';
      for (const k of [-1, 1]) {
        f += p.line(d`M${c + k * 14},${15 + k * 0.5} L${c - k * 4},${10.5}`, p.col(h.c1), 0.9);
        f += p.dot(c + k * 14, 15 + k * 0.5, 1.1, h.c2, true);
      }
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        f += p.dot(c + Math.cos(a) * 1.8, 21.5 + Math.sin(a) * 1.8, 0.9, h.c1, true);
      }
      f += p.dot(c, 21.5, 1, h.c3, true);
      return L('', f, 'none');
    }
    case 'khmer_crown': {
      const tiers = h.variant === 1 ? 3 : 4;
      let f = '';
      for (let i = tiers - 1; i >= 0; i--) {
        const yb = 30 - i * 5;
        const wb = hw - 1 - i * 2.4;
        const wt = wb - 2.2;
        let scallop = '';
        const n = 5;
        for (let j = 0; j < n; j++) {
          const x1 = c - wt + ((j + 1) * 2 * wt) / n;
          scallop += d` Q${x1 - wt / n},${yb - 6.6} ${x1},${yb - 5}`;
        }
        f =
          p.shape(
            `${d`M${c - wb},${yb} L${c - wt},${yb - 5}`}${scallop} ${d`L${c + wb},${yb}Z`}`,
            h.c1,
          ) + f;
      }
      const tipY = 30 - tiers * 5;
      f = p.shape(d`M${c - 2.6},${tipY} L${c},${tipY - 8} L${c + 2.6},${tipY}Z`, h.c1) + f;
      f += band(p, s, 29.2, 3.4, h.c1);
      return L('', f, 'none');
    }
    case 'south_crown': {
      let f = '';
      for (const k of [-1, 1]) {
        const x = c + k * (hw - 3);
        f += p.shape(d`M${x - 3},30 L${x - 2.2},22 Q${x},16 ${x + 2.2},22 L${x + 3},30Z`, h.c1);
        f += p.dot(x, 24.5, 0.9, h.c3, true);
      }
      f += p.shape(d`M${c - 4.6},30 L${c - 3.4},19 Q${c},10.5 ${c + 3.4},19 L${c + 4.6},30Z`, h.c1);
      f += p.dot(c, 21.5, 1.4, h.c2, true);
      f += p.dot(c, 15.6, 0.7, h.c3, true);
      f += band(p, s, 29, 3.8, h.c1);
      return L('', f, 'none');
    }
    case 'headwrap': {
      const pat = p.pattern(
        `wrap${h.c1}${h.c2}`,
        3,
        3,
        `<rect width="3" height="3" fill="${p.col(h.c1)}"/><circle cx="1.5" cy="1.5" r="0.5" fill="${p.col(h.c2)}" opacity="0.8"/>`,
      );
      const plain = h.variant >= 2;
      const top = h.variant === 3 ? 19 : h.variant === 2 ? 16 : 10.5;
      let f = filled(
        p,
        d`M${c - hw - 1.6},35.5 C${c - hw - 3.6},26 ${c - hw + 1},${top + 1.5} ${c + 1},${top} C${c + hw + 1.5},${top + 0.5} ${c + hw + 3.6},24 ${c + hw + 1.6},35.5 Q${c},31 ${c - hw - 1.6},35.5Z`,
        plain ? p.fill(h.c1) : pat,
      );
      const fold = darken(h.c1, 0.35);
      f += p.line(
        d`M${c - hw - 1.5},31 Q${c},${top + 9} ${c + hw + 2},${top + 6}`,
        fold,
        0.45,
        0.8,
      );
      f += p.line(d`M${c + hw + 1.5},32 Q${c},${top + 12} ${c - hw},${top + 4}`, fold, 0.45, 0.7);
      if (h.variant <= 1)
        f += p.shape(
          d`M${c + 2},${top + 1} C${c + 1},${top - 6} ${c + 9},${top - 7} ${c + 11},${top - 2} C${c + 8},${top - 1} ${c + 6},${top + 1} ${c + 6},${top + 3}Z`,
          h.c1,
        );
      return L('', f, 'all');
    }
    case 'feather_band': {
      let back = '';
      const n = 9;
      for (let i = 0; i < n; i++) {
        const a = ((i - (n - 1) / 2) / ((n - 1) / 2)) * 1.1;
        const len = 25 - Math.abs(a) * 5;
        const bx = c + Math.sin(a) * 6;
        const by = 27;
        const dx = Math.sin(a);
        const dy = -Math.cos(a);
        const tx = bx + dx * len;
        const ty = by + dy * len;
        const px = -dy;
        const py = dx;
        const col = i % 2 === 0 ? h.c2 : darken(h.c2, 0.18);
        back += p.shape(
          d`M${bx},${by} C${bx + px * 2.6 + dx * len * 0.3},${by + py * 2.6 + dy * len * 0.3} ${tx + px * 1.8 - dx * len * 0.25},${ty + py * 1.8 - dy * len * 0.25} ${tx},${ty} C${tx - px * 1.8 - dx * len * 0.25},${ty - py * 1.8 - dy * len * 0.25} ${bx - px * 2.6 + dx * len * 0.3},${by - py * 2.6 + dy * len * 0.3} ${bx},${by}Z`,
          col,
          { line: 0.4 },
        );
        back += p.line(d`M${bx},${by} L${tx - dx * 2},${ty - dy * 2}`, darken(col, 0.4), 0.3, 0.8);
      }
      let f = band(p, s, 29.4, 3.2, h.c1, false);
      f += p.dot(c, 32, 2.1, h.c3, true);
      f += p.dot(c, 32, 0.9, lighten(h.c3, 0.3));
      return L(back, f, 'none');
    }
    case 'llautu': {
      let f = band(p, s, 28.8, 4.2, h.c1, false);
      for (const [y, col] of [
        [29.9, h.c2],
        [31.2, h.c3],
        [32.4, h.c2],
      ] as const)
        f += p.line(
          d`M${c - hw - 1.2},${y} Q${c},${y + 2.4} ${c + hw + 1.2},${y}`,
          p.col(col),
          0.5,
        );
      if (h.variant === 1) {
        for (let i = -4; i <= 4; i++) {
          const x = c + i * 1.15;
          f += p.shape(
            d`M${x - 0.5},33.4 L${x - 0.45},39 L${x + 0.45},39 L${x + 0.5},33.4Z`,
            '#b0302a',
            { line: 0.25 },
          );
        }
        f += p.shape(
          d`M${c - 5.4},32.6 L${c + 5.4},32.6 L${c + 5.4},34 L${c - 5.4},34Z`,
          '#d6b157',
          { line: 0.3 },
        );
      }
      return L('', f, 'none');
    }
    case 'lei': {
      let f = '';
      const n = 13;
      for (let i = 0; i < n; i++) {
        const t = -1 + (2 * i) / (n - 1);
        const x = c + t * (hw + 1.2);
        const y = 29.6 + 1.6 * (1 - t * t);
        if (i % 2 === 0)
          f += `<ellipse cx="${x}" cy="${y}" rx="1.9" ry="1" transform="rotate(${t * 30 - 20} ${x} ${y})" fill="${p.fill(h.c1)}"${p.outline(0.3)}/>`;
        else f += p.dot(x, y, 1.1, i % 4 === 1 ? h.c2 : h.c3, true);
      }
      return L('', f, 'none');
    }
    case 'headband': {
      let f = band(p, s, 30, 2.6, h.c1, false);
      if (h.variant !== 1)
        for (let i = -3; i <= 3; i++)
          f += p.dot(c + i * 3.4, 31.4 + 1.2 * (1 - (i * i) / 12), 0.55, h.c2, true);
      if (h.variant === 2)
        for (const k of [-1, 1])
          f += p.line(d`M${c + k * (hw + 1)},32 l${k * 1.2},8`, p.col(h.c1), 0.8);
      return L('', f, 'none');
    }
  }
  return L('', '', 'none');
}
