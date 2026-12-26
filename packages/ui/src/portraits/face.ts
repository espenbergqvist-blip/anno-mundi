/**
 * Face, hair and beard of a portrait. Coordinates are in a 100 × 125 box; the face is centred
 * on x = 50, the eyes sit near y = 50 and the chin near y = 74. Every part is derived from the
 * spec, so one id always gives the same face. Features vary per person (face shape, cheekbones,
 * eyes, brows, nose, mouth, ears, hairline, beard) and never by region.
 */
import { d, darken, lighten, mix } from './color.ts';
import { INK, type Pen } from './pen.ts';
import type { PortraitSpec } from './portrait.ts';

export const CX = 50;

/** The head outline (skull and face) as one closed path. */
export function facePath(s: PortraitSpec): string {
  const { hw, jw, chinY, chinW, cheek } = s.face;
  const c = CX;
  return d`M${c - hw},40
    C${c - hw},29 ${c - hw * 0.62},22.5 ${c},22.5
    C${c + hw * 0.62},22.5 ${c + hw},29 ${c + hw},40
    C${c + hw + 0.3 + cheek},48 ${c + hw - 0.1 + cheek * 0.5},56 ${c + jw},63.5
    C${c + jw - 0.6},68.5 ${c + chinW + 1.6},${chinY} ${c},${chinY}
    C${c - chinW - 1.6},${chinY} ${c - jw + 0.6},68.5 ${c - jw},63.5
    C${c - hw + 0.1 - cheek * 0.5},56 ${c - hw - 0.3 - cheek},48 ${c - hw},40Z`;
}

export function drawNeck(p: Pen, s: PortraitSpec): string {
  const w = s.face.neckW;
  const c = CX;
  const { chinY } = s.face;
  let out = p.shape(
    d`M${c - w},60 L${c - w - 0.4},84 C${c - w + 1},95 ${c + w - 1},95 ${c + w + 0.4},84 L${c + w},60Z`,
    mix(s.skin.base, s.skin.shade, 0.35),
  );
  // Shadow under the jaw.
  out += p.shape(
    d`M${c - w},${chinY - 4} Q${c},${chinY + 6} ${c + w},${chinY - 4} L${c + w},${chinY - 8} L${c - w},${chinY - 8}Z`,
    s.skin.shade,
    { line: false, op: 0.55 },
  );
  if (s.wrinkles >= 3)
    for (const k of [-1, 1])
      out += p.line(
        d`M${c + k * 2.6},${chinY + 3} Q${c + k * 3.2},79 ${c + k * 3.4},86`,
        s.skin.shade,
        0.4,
        0.8,
      );
  return out;
}

export function drawEars(p: Pen, s: PortraitSpec): string {
  const y = s.face.eyeY + 3.4;
  const k = s.face.earScale;
  let out = '';
  for (const side of [-1, 1]) {
    const x = CX + side * (s.face.hw - 0.1);
    const e = d`M${x},${y - 4.2 * k} C${x + side * 3 * k},${y - 4.6 * k} ${x + side * 3.2 * k},${y + 2.5 * k} ${x + side * 0.8 * k},${y + 4.6 * k} C${x},${y + 4.4 * k} ${x - side * 0.5},${y + 1} ${x},${y - 4.2 * k}Z`;
    out += p.shape(e, side < 0 ? s.skin.base : mix(s.skin.base, s.skin.shade, 0.3), {
      line: 0.45,
    });
    out += p.line(
      d`M${x + side * 0.6 * k},${y - 2.6 * k} C${x + side * 2.2 * k},${y - 2.6 * k} ${x + side * 2.1 * k},${y + 1.6 * k} ${x + side * 0.9 * k},${y + 2.2 * k}`,
      s.skin.shade,
      0.4,
      0.8,
    );
  }
  return out;
}

export function drawFace(p: Pen, s: PortraitSpec): string {
  const { hw, jw, chinY, chinW, eyeY, cheek, mouthY } = s.face;
  const c = CX;
  let out = p.shape(facePath(s), s.skin.base, { mode: 'soft' });
  // Modelling: shade on the side away from the light (viewer's right).
  out += p.shape(
    d`M${c + hw - 0.1},38 C${c + hw + 0.3 + cheek},48 ${c + hw - 0.2 + cheek * 0.5},56 ${c + jw},63.5
      C${c + jw - 0.6},68.5 ${c + chinW + 1.6},${chinY} ${c + 0.5},${chinY}
      C${c + chinW},${chinY - 2.4} ${c + jw - 2.6},64.5 ${c + hw - 2.6},56
      C${c + hw - 3.2},48 ${c + hw - 2.4},41 ${c + hw - 0.1},38Z`,
    s.skin.shade,
    { line: false, op: 0.32 },
  );
  // Cheekbones: a light touch under the outer eye on high-cheeked faces.
  if (cheek > 0.9)
    for (const k of [-1, 1])
      out += p.line(
        d`M${c + k * (hw - 3.4)},${eyeY + 4.6} Q${c + k * (hw - 2.2)},${eyeY + 6.4} ${c + k * (hw - 2.6)},${eyeY + 8.6}`,
        s.skin.shade,
        0.4,
        0.45,
      );
  // Cheeks: a faint warm dab, as in painted miniatures (stronger for a wine-lover, faint if pale).
  const blushOp = s.marks.pale ? 0.05 : s.marks.ruddy ? 0.28 : s.skin.tone >= 8 ? 0.1 : 0.16;
  for (const side of [-1, 1])
    out += `<ellipse cx="${c + side * 7.4}" cy="${eyeY + 8}" rx="2.8" ry="2" fill="#c5503f" opacity="${blushOp}"/>`;
  out += drawWrinkles(p, s);
  out += drawEyes(p, s);
  out += drawBrows(p, s);
  out += drawNose(p, s);
  out += drawMouth(p, s);
  if (s.face.cleft)
    out += p.line(d`M${c},${chinY - 2.4} L${c},${chinY - 0.8}`, s.skin.shade, 0.4, 0.7);
  if (s.marks.heavy)
    out += p.line(
      d`M${c - jw * 0.5},${chinY + 1.2} Q${c},${chinY + 3.4} ${c + jw * 0.5},${chinY + 1.2}`,
      s.skin.shade,
      0.45,
      0.8,
    );
  if (s.face.mole) {
    const y = Math.min(s.face.mole.y, mouthY + 3);
    out += `<circle cx="${c + s.face.mole.x}" cy="${y}" r="0.45" fill="${darken(s.skin.base, 0.5)}"/>`;
  }
  if (s.marks.scar) {
    const x = c - s.face.eyeDx - 2.2;
    out += p.line(
      d`M${x},${eyeY + 1.6} L${x + 2.6},${eyeY + 7.4}`,
      lighten(s.skin.base, 0.35),
      0.7,
      0.9,
    );
    out += p.line(d`M${x + 0.35},${eyeY + 1.6} L${x + 2.9},${eyeY + 7.2}`, s.skin.shade, 0.25, 0.7);
  }
  return out;
}

function drawWrinkles(p: Pen, s: PortraitSpec): string {
  const { eyeY, noseY, noseW, mouthY, mouthW, eyeDx, eyeW, jw, chinW, chinY } = s.face;
  const c = CX;
  const col = darken(s.skin.base, 0.3);
  let out = '';
  if (s.wrinkles >= 1) {
    for (const side of [-1, 1])
      out += p.line(
        d`M${c + side * (noseW + 0.8)},${noseY - 0.6} Q${c + side * (noseW + 2.2)},${mouthY - 1.2} ${c + side * (mouthW + 1.3)},${mouthY + 1.3}`,
        col,
        0.42,
        0.5 + s.wrinkles * 0.12,
      );
    out += p.line(
      d`M${c - 5},${eyeY - 11} Q${c},${eyeY - 11.9} ${c + 5},${eyeY - 11}`,
      col,
      0.35,
      0.45,
    );
  }
  if (s.wrinkles >= 2) {
    out += p.line(
      d`M${c - 4},${eyeY - 13} Q${c},${eyeY - 13.7} ${c + 4},${eyeY - 13}`,
      col,
      0.32,
      0.4,
    );
    // Frown lines between the brows.
    out += p.line(d`M${c - 0.8},${eyeY - 5.6} l-0.2,2`, col, 0.3, 0.5);
    for (const side of [-1, 1]) {
      const ox = c + side * (eyeDx + eyeW / 2 + 0.5);
      out += p.line(d`M${ox},${eyeY - 0.3} l${side * 1.6},-0.7`, col, 0.3, 0.6);
      out += p.line(d`M${ox},${eyeY + 0.6} l${side * 1.6},0.6`, col, 0.3, 0.6);
      const ex = c + side * eyeDx;
      out += p.line(
        d`M${ex - eyeW * 0.4},${eyeY + 2} Q${ex},${eyeY + 3} ${ex + eyeW * 0.4},${eyeY + 2}`,
        col,
        0.3,
        0.55,
      );
    }
  }
  if (s.wrinkles >= 3) {
    for (const side of [-1, 1]) {
      out += p.line(
        d`M${c + side * (jw - 1.2)},64.5 Q${c + side * (jw - 2.4)},69.5 ${c + side * (chinW + 1.2)},${chinY - 1.6}`,
        col,
        0.38,
        0.55,
      );
      out += p.line(
        d`M${c + side * (eyeDx + 1.5)},${eyeY + 5} Q${c + side * (eyeDx + 2.8)},${eyeY + 9} ${c + side * (eyeDx + 2.4)},${eyeY + 12}`,
        col,
        0.3,
        0.4,
      );
    }
  }
  return out;
}

function drawEyes(p: Pen, s: PortraitSpec): string {
  const { eyeY: y, eyeDx, eyeW: w, eyeH: h, lid, eyeTilt: t } = s.face;
  let out = '';
  for (const side of [-1, 1]) {
    const x = CX + side * eyeDx;
    // Inner and outer corners; the outer one lifts or falls slightly with the tilt.
    const xi = x - (side * w) / 2;
    const xo = x + (side * w) / 2;
    const yi = y + 0.15;
    const yo = y + 0.1 - t;
    const L = side < 0 ? [xo, yo, xi, yi] : [xi, yi, xo, yo];
    const [x0, y0, x1, y1] = L as [number, number, number, number];
    const shape = d`M${x0},${y0} C${x - w / 4},${y - h} ${x + w / 4},${y - h} ${x1},${y1} C${x + w / 4},${y + h * 0.55} ${x - w / 4},${y + h * 0.55} ${x0},${y0}Z`;
    const clip = p.id('e');
    out += p.shape(
      d`M${x0 - 0.3},${y0 - 0.05} C${x - w / 4},${y - h * 1.9} ${x + w / 4},${y - h * 1.9} ${x1 + 0.3},${y1 - 0.05}Z`,
      s.skin.shade,
      { line: false, op: lid === 2 ? 0.32 : 0.22 },
    );
    out += `<clipPath id="${clip}"><path d="${shape}"/></clipPath>`;
    out += `<path d="${shape}" fill="#f0e8d8"/>`;
    out += `<g clip-path="url(#${clip})"><circle cx="${x - side * 0.15}" cy="${y - 0.1}" r="${h * 0.64}" fill="${s.face.iris}"/><circle cx="${x - side * 0.15}" cy="${y - 0.1}" r="${h * 0.28}" fill="#120a06"/><circle cx="${x - side * 0.15 - 0.35}" cy="${y - 0.5}" r="0.28" fill="#fff" opacity="0.7"/></g>`;
    out += p.line(
      d`M${x0},${y0} C${x - w / 4},${y - h} ${x + w / 4},${y - h} ${x1},${y1}`,
      INK,
      0.62,
    );
    out += p.line(
      d`M${x0 + 0.3},${y0 + 0.2} C${x - w / 4},${y + h * 0.6} ${x + w / 4},${y + h * 0.6} ${x1 - 0.3},${y1 + 0.2}`,
      INK,
      0.28,
      0.55,
    );
    if (lid !== 2) {
      const k = lid === 0 ? 1.65 : 1.3;
      out += p.line(
        d`M${x - w * 0.42},${y - h * 0.55} C${x - w / 4},${y - h * k} ${x + w / 4},${y - h * k} ${x + w * 0.42},${y - h * 0.55}`,
        INK,
        0.3,
        0.55,
      );
    }
  }
  return out;
}

function drawBrows(p: Pen, s: PortraitSpec): string {
  const { eyeY, eyeDx, browThick: th, browArch, browTilt, browKind, browGap, browY } = s.face;
  const col = darken(s.hair.color, s.age >= 65 ? 0.15 : 0.3);
  let out = '';
  for (const side of [-1, 1]) {
    const inX = CX + side * browGap;
    const inY = eyeY - browY + browTilt;
    const peakAt = browKind === 'angled' ? 0.66 : 0.45;
    const outX = CX + side * (eyeDx + 3.4);
    const outY = eyeY - browY + 0.4;
    const pkX = inX + (outX - inX) * peakAt;
    const pkY = eyeY - browY - 1 - browArch;
    const thin = browKind === 'soft' ? 0.7 : 1;
    const t = th * thin;
    let path: string;
    if (browKind === 'angled')
      path = d`M${inX},${inY - t * 0.5} L${pkX},${pkY - t * 0.45} L${outX},${outY} L${pkX},${pkY + t * 0.45} L${inX},${inY + t * 0.5}Z`;
    else {
      const cpX = 2 * pkX - (inX + outX) / 2;
      const cpY = 2 * pkY - (inY + outY) / 2;
      path = d`M${inX},${inY - t * 0.5} Q${cpX},${cpY - t * 0.45} ${outX},${outY} Q${cpX},${cpY + t * 0.5} ${inX},${inY + t * 0.5}Z`;
    }
    out += p.shape(path, col, { line: 0.25 });
  }
  return out;
}

function drawNose(p: Pen, s: PortraitSpec): string {
  const { eyeY, noseY: y, noseW: w, noseKind } = s.face;
  const c = CX;
  let out = '';
  out += p.shape(
    d`M${c + 1},${eyeY + 1.6} C${c + 1.6},${eyeY + 5} ${c + 2.4},${y - 3} ${c + w * 0.9},${y - 0.4} L${c + 0.6},${y} C${c + 0.6},${y - 4} ${c + 0.4},${eyeY + 4} ${c + 1},${eyeY + 1.6}Z`,
    s.skin.shade,
    { line: false, op: 0.3 },
  );
  const start = noseKind === 'small' || noseKind === 'soft' ? eyeY + 3.5 : eyeY + 1.4;
  const bump = noseKind === 'aquiline' || noseKind === 'hooked';
  const bridge = bump
    ? d`M${c + 1.2},${start} C${c + 2.5},${eyeY + 4.5} ${c + 1.6},${y - 4} ${c + w * 0.9},${y - 0.6}`
    : d`M${c + 1.2},${start} C${c + 1.5},${eyeY + 5} ${c + 2.1},${y - 3.6} ${c + w * 0.9},${y - 0.6}`;
  if (noseKind !== 'soft') out += p.line(bridge, INK, 0.4, 0.7);
  const tipDrop = noseKind === 'hooked' ? 0.6 : noseKind === 'broad' ? 0.25 : 0;
  for (const side of [-1, 1])
    out += p.line(
      d`M${c + side * w},${y - 1.1} C${c + side * (w + 0.75)},${y + 0.3} ${c + side * w * 0.45},${y + 1.2} ${c + side * 0.9},${y + 0.75 + tipDrop}`,
      INK,
      0.45,
      0.85,
    );
  out += p.line(
    d`M${c - 0.9},${y + 0.75 + tipDrop} Q${c},${y + 1.25 + tipDrop * 1.4} ${c + 0.9},${y + 0.75 + tipDrop}`,
    INK,
    0.3,
    0.6,
  );
  const nr = noseKind === 'broad' ? 0.9 : 0.75;
  for (const side of [-1, 1])
    out += `<ellipse cx="${c + side * (w * 0.5 + 0.2)}" cy="${y + 0.45}" rx="${nr}" ry="0.38" fill="${darken(s.skin.base, 0.55)}" opacity="0.8"/>`;
  return out;
}

function drawMouth(p: Pen, s: PortraitSpec): string {
  const { mouthY: y, mouthW: w, lipFull: f, smile, upperLip: u } = s.face;
  const c = CX;
  const lip = s.skin.lip;
  let out = '';
  out += p.shape(
    d`M${c - w},${y - smile * 0.5} C${c - w * 0.5},${y - 0.9 * f * u} ${c - 0.8},${y - 1.35 * f * u} ${c},${y - 0.85 * f * u} C${c + 0.8},${y - 1.35 * f * u} ${c + w * 0.5},${y - 0.9 * f * u} ${c + w},${y - smile * 0.5} Q${c},${y + 0.4} ${c - w},${y - smile * 0.5}Z`,
    darken(lip, 0.08),
    { line: false },
  );
  out += p.shape(
    d`M${c - w * 0.88},${y + 0.1 - smile * 0.4} Q${c - w * 0.55},${y + 1.9 * f} ${c},${y + 2 * f} Q${c + w * 0.55},${y + 1.9 * f} ${c + w * 0.88},${y + 0.1 - smile * 0.4} Q${c},${y + 0.5} ${c - w * 0.88},${y + 0.1 - smile * 0.4}Z`,
    lip,
    { line: false },
  );
  out += p.line(
    d`M${c - w - 0.15},${y - smile * 0.7} Q${c},${y + 0.6} ${c + w + 0.15},${y - smile * 0.7}`,
    INK,
    0.5,
  );
  out += p.line(
    d`M${c - 1.6},${y + 2.2 * f + 0.9} Q${c},${y + 2.2 * f + 1.4} ${c + 1.6},${y + 2.2 * f + 0.9}`,
    s.skin.shade,
    0.5,
    0.6,
  );
  return out;
}

// ---------------------------------------------------------------------------
// Hair

/** Hair behind the head (drawn before the neck and dress). */
export function drawHairBack(p: Pen, s: PortraitSpec, covered: 'none' | 'top' | 'all'): string {
  if (covered === 'all') return '';
  const { hw } = s.face;
  const c = CX;
  const col = s.hair.color;
  const st = s.hair.style;
  if (s.hair.bald === 2 && s.sex === 'm' && st !== 'braids') return '';
  const long = st === 'shoulder' || st === 'long' || st === 'jp_long' || st === 'braids';
  // Under turbans, helmets and tall caps only long hair still shows.
  if (covered === 'top' && !long) return '';
  let path: string;
  if (st === 'chin' || long) {
    const bottom = st === 'chin' ? 72 : st === 'shoulder' ? 86 : 104;
    const wide = st === 'chin' ? 2 : st === 'shoulder' ? 3 : 4.5;
    path = d`M${c - hw - 1},38 C${c - hw - wide},50 ${c - hw - wide},${bottom - 8} ${c - hw - wide + 1},${bottom} L${c + hw + wide - 1},${bottom} C${c + hw + wide},${bottom - 8} ${c + hw + wide},50 ${c + hw + 1},38Z`;
  } else if (st === 'updo') {
    path = d`M${c - hw - 0.5},36 C${c - hw - 3.5},22 ${c - 11},7.5 ${c},7 C${c + 11},7.5 ${c + hw + 3.5},22 ${c + hw + 0.5},36Z`;
  } else if (st === 'bun') {
    path = d`M${c - 7},22 C${c - 8},13.5 ${c + 8},13.5 ${c + 7},22 C${c + 4},24 ${c - 4},24 ${c - 7},22Z`;
  } else if (st === 'topknot') {
    path = d`M${c - 4.2},22 C${c - 5},14 ${c + 5},14 ${c + 4.2},22Z`;
  } else {
    path = d`M${c - hw - 0.9},38 C${c - hw - 1.5},47 ${c - hw - 0.8},54 ${c - hw + 0.8},58 L${c + hw - 0.8},58 C${c + hw + 0.8},54 ${c + hw + 1.5},47 ${c + hw + 0.9},38Z`;
  }
  let out = p.shape(path, col);
  if (st === 'updo')
    out += p.line(
      d`M${c - 6},12 Q${c},9.5 ${c + 6},12 M${c - 9},18 Q${c},14.5 ${c + 9},18`,
      darken(col, 0.4),
      0.35,
      0.6,
    );
  return out;
}

/** Hair on the head in front (the cap over the skull, fringe and sideburns). */
export function drawHairFront(p: Pen, s: PortraitSpec, covered: 'none' | 'top' | 'all'): string {
  if (covered !== 'none') return '';
  const { hw } = s.face;
  const c = CX;
  const col = s.hair.color;
  const st = s.hair.style;
  const strand = darken(col, 0.35);
  const bearded = ['full', 'long', 'forked', 'spade', 'short'].includes(s.beard.style);
  const side = bearded ? 50 : 46;
  if (s.hair.bald === 2) {
    // Bald crown: only the hair over the ears remains.
    let out = '';
    for (const k of [-1, 1])
      out += p.shape(
        d`M${c + k * (hw + 0.8)},37 C${c + k * (hw + 1.6)},42 ${c + k * (hw + 1.2)},48 ${c + k * (hw + 0.2)},${side} L${c + k * (hw - 0.9)},${side} C${c + k * (hw - 0.6)},45 ${c + k * (hw - 0.4)},40 ${c + k * (hw - 1.4)},36.5Z`,
        col,
      );
    return out;
  }
  const hl = s.hair.bald === 1 ? 29 : s.hair.hairline;
  const temple = s.hair.bald === 1 ? hl + 6 : hl + 2.6;
  const sleek = st === 'topknot' || st === 'bun' || st === 'updo' || st === 'jp_long';
  const part = st === 'jp_long' || st === 'updo' ? 'center' : s.hair.part;
  const top = sleek ? 21.2 : 20.2;
  // The hairline from the right temple to the left: a parting dips it, a widow's peak points it.
  const px = part === 'left' ? c - 4 : part === 'right' ? c + 4 : c;
  const mid =
    part === 'none'
      ? s.hair.peak
        ? d`C${c + 5},${hl - 0.6} ${c + 2},${hl + 0.2} ${c},${hl + 1.6} C${c - 2},${hl + 0.2} ${c - 5},${hl - 0.6}`
        : d`C${c + 6},${hl - 0.5} ${c + 2},${hl + 0.4} ${c},${hl + 0.4} C${c - 2},${hl + 0.4} ${c - 6},${hl - 0.5}`
      : d`C${(c + hw + px) / 2},${hl - 0.4} ${px + 1.4},${hl} ${px + 0.4},${hl + 0.6} L${px},${hl - 0.8} L${px - 0.4},${hl + 0.6} C${px - 1.4},${hl} ${(c - hw + px) / 2},${hl - 0.4}`;
  const cap = [
    d`M${c - hw - 0.4},${side} C${c - hw - 1.7},32 ${c - hw * 0.6},${top} ${c},${top}`,
    d`C${c + hw * 0.6},${top} ${c + hw + 1.7},32 ${c + hw + 0.4},${side} L${c + hw - 0.9},${side}`,
    d`C${c + hw - 1.2},${temple} ${c + hw - 2},${hl} ${(c + hw + px) / 2 + 1},${hl}`,
    mid,
    d`${(c - hw + px) / 2 - 1},${hl} C${c - hw + 2},${hl} ${c - hw + 1.2},${temple} ${c - hw + 0.9},${side}Z`,
  ].join(' ');
  let out = p.shape(cap, col);
  // Strands sweep away from the parting.
  out += p.line(
    d`M${px - 1},${top + 1.5} C${px - 6},${top + 3} ${c - hw + 1},${hl - 2} ${c - hw + 0.4},${hl + 5}`,
    strand,
    0.35,
    0.7,
  );
  out += p.line(
    d`M${px + 1},${top + 1.5} C${px + 6},${top + 3} ${c + hw - 1},${hl - 2} ${c + hw - 0.4},${hl + 5}`,
    strand,
    0.35,
    0.7,
  );
  if (!sleek && s.sex === 'm' && s.hair.bald === 0 && st !== 'braids' && part === 'none')
    // A short fringe of locks across the brow.
    for (let i = -2; i <= 2; i++)
      out += p.line(
        d`M${c + i * 3.2},${hl - 1.5} q${0.6 - i * 0.15},2 ${-0.3 - i * 0.2},2.6`,
        strand,
        0.4,
        0.8,
      );
  return out;
}

/** Hair that falls in front of the shoulders (long hair, braids). Drawn after the dress. */
export function drawHairFall(p: Pen, s: PortraitSpec, covered: 'none' | 'top' | 'all'): string {
  if (covered === 'all') return '';
  const { hw } = s.face;
  const c = CX;
  const col = s.hair.color;
  const st = s.hair.style;
  let out = '';
  if (st === 'long' || st === 'jp_long') {
    for (const k of [-1, 1]) {
      out += p.shape(
        d`M${c + k * (hw + 0.6)},42 C${c + k * (hw + 2.6)},60 ${c + k * (hw + 3.2)},82 ${c + k * (hw + 5)},112 L${c + k * (hw - 1.8)},112 C${c + k * (hw - 0.6)},92 ${c + k * (hw - 1.6)},76 ${c + k * (hw - 1.2)},66 C${c + k * (hw - 0.4)},58 ${c + k * (hw - 0.4)},50 ${c + k * (hw - 0.3)},44Z`,
        col,
      );
      out += p.line(
        d`M${c + k * (hw + 0.6)},58 C${c + k * (hw + 1.4)},76 ${c + k * (hw + 1.6)},92 ${c + k * (hw + 2)},108`,
        darken(col, 0.35),
        0.35,
        0.7,
      );
    }
  } else if (st === 'braids') {
    const fem = s.sex === 'f';
    const bottom = fem ? 110 : 96;
    for (const k of [-1, 1]) {
      const x0 = c + k * (hw + 0.6);
      const x1 = c + k * (hw + (fem ? 1.2 : 2.2));
      const step = 4.2;
      for (let y = 54; y < bottom; y += step) {
        const x = x0 + ((x1 - x0) * (y - 54)) / (bottom - 54);
        out += p.shape(
          d`M${x - 1.8},${y} C${x - 2},${y + 2.6} ${x + 2},${y + 2.6} ${x + 1.8},${y + step + 0.4} C${x + 0.6},${y + step - 1} ${x - 1.5},${y + 1.6} ${x - 1.8},${y}Z`,
          col,
          { line: 0.35 },
        );
      }
      out += p.dot(x1, bottom + 1, 1.2, fem ? '#a8352b' : '#c2943c', true);
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Beard

function moustache(p: Pen, s: PortraitSpec): string {
  const { mouthY, mouthW, noseY } = s.face;
  const c = CX;
  const col = s.beard.color;
  const kind = s.beard.moustache;
  const droop = s.beard.style === 'droop';
  const top = kind === 'thin' ? noseY + 3.1 : kind === 'thick' ? noseY + 2.1 : noseY + 2.6;
  const low = kind === 'thin' ? mouthY - 1.2 : mouthY - 0.8;
  const end = droop ? mouthY + 5 : kind === 'curled' ? mouthY - 1.6 : mouthY + 1;
  const reach = kind === 'curled' ? mouthW + 2.2 : kind === 'thin' ? mouthW + 0.6 : mouthW + 1.2;
  let out = '';
  for (const k of [-1, 1]) {
    out += p.shape(
      d`M${c},${top} C${c + k * 1.6},${top - 0.3} ${c + k * (mouthW + 0.4)},${mouthY - 1.6} ${c + k * reach},${end} C${c + k * mouthW},${low + 0.7} ${c + k * 1.8},${low - 0.1} ${c},${low}Z`,
      col,
      { line: 0.4 },
    );
    if (kind === 'curled')
      out += p.line(
        d`M${c + k * reach},${end} q${k * 0.9},-0.6 ${k * 0.4},-1.6`,
        darken(col, 0.3),
        0.5,
      );
  }
  return out;
}

export function drawBeard(p: Pen, s: PortraitSpec): string {
  const st = s.beard.style;
  if (st === 'none') return '';
  const { hw, jw, chinY, mouthY, mouthW } = s.face;
  const c = CX;
  const col = s.beard.color;
  const L = s.beard.length;
  const strand = darken(col, 0.35);
  let out = '';
  if (st === 'stubble' || st === 'trim') {
    out += p.shape(
      d`M${c - hw + 0.8},52 C${c - hw + 0.6},60 ${c - jw},66 ${c - 4},${chinY + L * 0.6} L${c + 4},${chinY + L * 0.6} C${c + jw},66 ${c + hw - 0.6},60 ${c + hw - 0.8},52 C${c + jw - 2},62 ${c + mouthW + 2},${mouthY - 1} ${c},${mouthY + 2.4} C${c - mouthW - 2},${mouthY - 1} ${c - jw + 2},62 ${c - hw + 0.8},52Z`,
      col,
      { line: st === 'trim' ? 0.3 : false, op: st === 'trim' ? 0.85 : 0.22 },
    );
    return st === 'trim' ? out + moustache(p, s) : out;
  }
  if (st === 'short' || st === 'full' || st === 'long' || st === 'forked' || st === 'spade') {
    const bottom = chinY + L;
    const tip =
      st === 'forked'
        ? d`C${c - jw + 1},${chinY + L * 0.4} ${c - 4.5},${bottom} ${c - 2.6},${bottom + 1.2} L${c},${bottom - 2.2} L${c + 2.6},${bottom + 1.2} C${c + 4.5},${bottom} ${c + jw - 1},${chinY + L * 0.4} ${c + jw + 0.4},63`
        : st === 'spade'
          ? d`C${c - jw + 0.4},${chinY - 1 + L * 0.4} ${c - 3},${bottom - 1.5} ${c},${bottom + 1} C${c + 3},${bottom - 1.5} ${c + jw - 0.4},${chinY - 1 + L * 0.4} ${c + jw + 0.4},63`
          : d`C${c - jw + 0.4},${chinY - 1 + L * 0.5} ${c - 5.5},${bottom} ${c},${bottom} C${c + 5.5},${bottom} ${c + jw - 0.4},${chinY - 1 + L * 0.5} ${c + jw + 0.4},63`;
    // One horseshoe: down the left cheek, round the chin, up the right, then back along the
    // inner edge that leaves the cheeks and mouth bare.
    const path = [
      d`M${c - hw + 0.4},48 C${c - hw - 0.2},55 ${c - jw - 0.6},60 ${c - jw - 0.4},63`,
      tip,
      d`C${c + jw + 0.6},60 ${c + hw + 0.2},55 ${c + hw - 0.4},48 L${c + hw - 2.2},48.5`,
      d`C${c + hw - 2.6},56 ${c + jw - 2.6},61.5 ${c + mouthW + 1.6},${mouthY + 0.4}`,
      d`C${c + mouthW},${mouthY + 4.2} ${c - mouthW},${mouthY + 4.2} ${c - mouthW - 1.6},${mouthY + 0.4}`,
      d`C${c - jw + 2.6},61.5 ${c - hw + 2.6},56 ${c - hw + 2.2},48.5Z`,
    ].join(' ');
    out += p.shape(path, col, { line: 0.45 });
    for (let i = -2; i <= 2; i++)
      out += p.line(
        d`M${c + i * 2.4},${mouthY + 3.4} Q${c + i * 2.9},${chinY + L * 0.5} ${c + i * 2.2},${bottom - 1.5}`,
        strand,
        0.3,
        0.6,
      );
  }
  if (st === 'goatee')
    out += p.shape(
      d`M${c - mouthW * 0.55},${mouthY + 2.6} Q${c},${mouthY + 2} ${c + mouthW * 0.55},${mouthY + 2.6} C${c + 2.4},${chinY + 1} ${c + 1.2},${chinY + L + 1} ${c},${chinY + L + 1.6} C${c - 1.2},${chinY + L + 1} ${c - 2.4},${chinY + 1} ${c - mouthW * 0.55},${mouthY + 2.6}Z`,
      col,
      { line: 0.4 },
    );
  return out + moustache(p, s);
}
