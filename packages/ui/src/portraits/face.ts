/**
 * Frontal face, hair and beard for the portrait styles A and B. Coordinates are in a
 * 100 × 125 box; the face is centred on x = 50, the eyes sit near y = 50 and the chin near
 * y = 74. All parts are derived from the spec, so one id always gives the same face.
 */
import { d, darken, lighten, mix } from './color.ts';
import { INK, type Pen } from './pen.ts';
import type { PortraitSpec } from './portrait.ts';

export const CX = 50;

/** The head outline (skull and face) as one closed path. */
export function facePath(s: PortraitSpec): string {
  const { hw, jw, chinY, chinW } = s.face;
  const c = CX;
  return d`M${c - hw},40
    C${c - hw},29 ${c - hw * 0.62},22.5 ${c},22.5
    C${c + hw * 0.62},22.5 ${c + hw},29 ${c + hw},40
    C${c + hw + 0.35},48 ${c + hw - 0.1},56 ${c + jw},63.5
    C${c + jw - 0.6},68.5 ${c + chinW + 1.6},${chinY} ${c},${chinY}
    C${c - chinW - 1.6},${chinY} ${c - jw + 0.6},68.5 ${c - jw},63.5
    C${c - hw + 0.1},56 ${c - hw - 0.35},48 ${c - hw},40Z`;
}

function featureInk(p: Pen, s: PortraitSpec): string {
  if (p.style === 'A') return INK;
  return darken(s.skin.base, s.skin.tone >= 8 ? 0.6 : 0.55);
}

export function drawNeck(p: Pen, s: PortraitSpec): string {
  const w = s.face.neckW;
  const c = CX;
  const neck = d`M${c - w},60 L${c - w - 0.4},84 C${c - w + 1},95 ${c + w - 1},95 ${c + w + 0.4},84 L${c + w},60Z`;
  const neckFill = mix(s.skin.base, s.skin.shade, 0.35);
  let out = p.shape(neck, neckFill);
  // Shadow under the jaw.
  out += p.shape(
    d`M${c - w},${s.face.chinY - 4} Q${c},${s.face.chinY + 6} ${c + w},${s.face.chinY - 4} L${c + w},${s.face.chinY - 8} L${c - w},${s.face.chinY - 8}Z`,
    s.skin.shade,
    { line: false, op: 0.55, mode: 'flat' },
  );
  if (s.wrinkles >= 3)
    out +=
      p.line(
        d`M${c - 2.6},${s.face.chinY + 3} Q${c - 3.2},79 ${c - 3.4},86`,
        s.skin.shade,
        0.4,
        0.8,
      ) +
      p.line(
        d`M${c + 2.6},${s.face.chinY + 3} Q${c + 3.2},79 ${c + 3.4},86`,
        s.skin.shade,
        0.4,
        0.8,
      );
  return out;
}

export function drawEars(p: Pen, s: PortraitSpec): string {
  const y = s.face.eyeY + 3.4;
  let out = '';
  for (const side of [-1, 1]) {
    const x = CX + side * (s.face.hw - 0.1);
    const e = d`M${x},${y - 4.2} C${x + side * 3},${y - 4.6} ${x + side * 3.2},${y + 2.5} ${x + side * 0.8},${y + 4.6} C${x},${y + 4.4} ${x - side * 0.5},${y + 1} ${x},${y - 4.2}Z`;
    out += p.shape(e, side < 0 ? s.skin.base : mix(s.skin.base, s.skin.shade, 0.3), {
      line: 0.45,
    });
    out += p.line(
      d`M${x + side * 0.6},${y - 2.6} C${x + side * 2.2},${y - 2.6} ${x + side * 2.1},${y + 1.6} ${x + side * 0.9},${y + 2.2}`,
      s.skin.shade,
      0.4,
      0.8,
    );
  }
  return out;
}

export function drawFace(p: Pen, s: PortraitSpec): string {
  const { hw, jw, chinY, chinW, eyeY } = s.face;
  const c = CX;
  let out = p.shape(facePath(s), s.skin.base, { mode: 'rad' });
  // Modelling: shade on the side away from the light (viewer's right), and under the brow.
  out += p.shape(
    d`M${c + hw - 0.1},38 C${c + hw + 0.3},48 ${c + hw - 0.2},56 ${c + jw},63.5
      C${c + jw - 0.6},68.5 ${c + chinW + 1.6},${chinY} ${c + 0.5},${chinY}
      C${c + chinW},${chinY - 2.4} ${c + jw - 2.6},64.5 ${c + hw - 2.6},56
      C${c + hw - 3.2},48 ${c + hw - 2.4},41 ${c + hw - 0.1},38Z`,
    s.skin.shade,
    { line: false, op: p.style === 'A' ? 0.32 : 0.45, mode: 'flat' },
  );
  if (p.style === 'B') {
    // A soft highlight on the forehead and the lit cheek.
    out += `<ellipse cx="${c - 3}" cy="${eyeY - 8}" rx="7" ry="4" fill="${s.skin.light}" opacity="0.35" filter="url(#${p.uid}soft)"/>`;
    out += `<ellipse cx="${c - 7}" cy="${eyeY + 7}" rx="3.5" ry="3" fill="${s.skin.light}" opacity="0.3" filter="url(#${p.uid}soft)"/>`;
  }
  // Cheeks: a faint warm dab, as in painted miniatures.
  const blushOp = s.skin.tone >= 8 ? 0.1 : 0.16;
  for (const side of [-1, 1])
    out += `<ellipse cx="${c + side * 7.4}" cy="${eyeY + 8}" rx="2.8" ry="2" fill="#c5503f" opacity="${blushOp}"${p.style === 'B' ? ` filter="url(#${p.uid}soft)"` : ''}/>`;
  out += drawWrinkles(p, s);
  out += drawEyes(p, s);
  out += drawBrows(p, s);
  out += drawNose(p, s);
  out += drawMouth(p, s);
  if (s.marks.heavy)
    out += p.line(
      d`M${c - jw * 0.5},${chinY + 1.2} Q${c},${chinY + 3.4} ${c + jw * 0.5},${chinY + 1.2}`,
      s.skin.shade,
      0.45,
      0.8,
    );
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
        0.55 + s.wrinkles * 0.12,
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
  const { eyeY: y, eyeDx, eyeW: w, eyeH: h, lid } = s.face;
  const ink = featureInk(p, s);
  let out = '';
  for (const side of [-1, 1]) {
    const x = CX + side * eyeDx;
    const shape = d`M${x - w / 2},${y + 0.15} C${x - w / 4},${y - h} ${x + w / 4},${y - h} ${x + w / 2},${y + 0.15} C${x + w / 4},${y + h * 0.55} ${x - w / 4},${y + h * 0.55} ${x - w / 2},${y + 0.15}Z`;
    const clip = p.id('e');
    // Upper-lid shade, then the eye itself.
    out += p.shape(
      d`M${x - w / 2 - 0.3},${y + 0.1} C${x - w / 4},${y - h * 1.9} ${x + w / 4},${y - h * 1.9} ${x + w / 2 + 0.3},${y + 0.1}Z`,
      s.skin.shade,
      { line: false, op: lid === 2 ? 0.32 : 0.22, mode: 'flat' },
    );
    out += `<clipPath id="${clip}"><path d="${shape}"/></clipPath>`;
    out += `<path d="${shape}" fill="${p.style === 'B' ? '#e4dccb' : '#f0e8d8'}"/>`;
    out += `<g clip-path="url(#${clip})"><circle cx="${x + side * -0.15}" cy="${y - 0.1}" r="${h * 0.64}" fill="${s.face.iris}"/><circle cx="${x + side * -0.15}" cy="${y - 0.1}" r="${h * 0.28}" fill="#120a06"/><circle cx="${x + side * -0.15 - 0.35}" cy="${y - 0.5}" r="0.28" fill="#fff" opacity="0.7"/></g>`;
    // Upper lid line (darker, thicker), lower lid line (faint).
    out += p.line(
      d`M${x - w / 2},${y + 0.15} C${x - w / 4},${y - h} ${x + w / 4},${y - h} ${x + w / 2},${y + 0.15}`,
      ink,
      0.62,
    );
    out += p.line(
      d`M${x - w / 2 + 0.4},${y + 0.35} C${x - w / 4},${y + h * 0.6} ${x + w / 4},${y + h * 0.6} ${x + w / 2 - 0.2},${y + 0.3}`,
      ink,
      0.28,
      0.55,
    );
    if (lid !== 2) {
      const k = lid === 0 ? 1.65 : 1.3;
      out += p.line(
        d`M${x - w * 0.4},${y - h * 0.55} C${x - w / 4},${y - h * k} ${x + w / 4},${y - h * k} ${x + w * 0.44},${y - h * 0.5}`,
        ink,
        0.3,
        0.55,
      );
    }
  }
  return out;
}

function drawBrows(p: Pen, s: PortraitSpec): string {
  const { eyeY, eyeDx, browThick: th, browArch, browTilt } = s.face;
  const col = darken(s.hair.color, s.age >= 65 ? 0.15 : 0.3);
  let out = '';
  for (const side of [-1, 1]) {
    const inX = CX + side * 2.3;
    const inY = eyeY - 3.7 + browTilt;
    const pkX = CX + side * (eyeDx + 0.4);
    const pkY = eyeY - 4.7 - browArch;
    const outX = CX + side * (eyeDx + 3.4);
    const outY = eyeY - 3.3;
    const cpX = 2 * pkX - (inX + outX) / 2;
    const cpY = 2 * pkY - (inY + outY) / 2;
    out += p.shape(
      d`M${inX},${inY - th * 0.5} Q${cpX},${cpY - th * 0.45} ${outX},${outY} Q${cpX},${cpY + th * 0.5} ${inX},${inY + th * 0.5}Z`,
      col,
      { line: p.style === 'A' ? 0.25 : false, mode: 'flat' },
    );
  }
  return out;
}

function drawNose(p: Pen, s: PortraitSpec): string {
  const { eyeY, noseY: y, noseW: w, noseKind } = s.face;
  const c = CX;
  const ink = featureInk(p, s);
  let out = '';
  // Shadow side of the nose (light comes from the upper left).
  out += p.shape(
    d`M${c + 1},${eyeY + 1.6} C${c + 1.6},${eyeY + 5} ${c + 2.4},${y - 3} ${c + w * 0.9},${y - 0.4} L${c + 0.6},${y} C${c + 0.6},${y - 4} ${c + 0.4},${eyeY + 4} ${c + 1},${eyeY + 1.6}Z`,
    s.skin.shade,
    { line: false, op: 0.3, mode: 'flat' },
  );
  const start = noseKind === 'small' || noseKind === 'soft' ? eyeY + 3.5 : eyeY + 1.4;
  const bridge =
    noseKind === 'aquiline'
      ? d`M${c + 1.2},${start} C${c + 2.4},${eyeY + 4.5} ${c + 1.6},${y - 4} ${c + w * 0.9},${y - 0.6}`
      : d`M${c + 1.2},${start} C${c + 1.5},${eyeY + 5} ${c + 2.1},${y - 3.6} ${c + w * 0.9},${y - 0.6}`;
  out += p.line(bridge, ink, 0.4, 0.7);
  for (const side of [-1, 1])
    out += p.line(
      d`M${c + side * w},${y - 1.1} C${c + side * (w + 0.75)},${y + 0.3} ${c + side * w * 0.45},${y + 1.2} ${c + side * 0.9},${y + 0.75}`,
      ink,
      0.45,
      0.85,
    );
  out += p.line(d`M${c - 0.9},${y + 0.75} Q${c},${y + 1.25} ${c + 0.9},${y + 0.75}`, ink, 0.3, 0.6);
  for (const side of [-1, 1])
    out += `<ellipse cx="${c + side * 1.35}" cy="${y + 0.45}" rx="0.75" ry="0.38" fill="${darken(s.skin.base, 0.55)}" opacity="0.8"/>`;
  return out;
}

function drawMouth(p: Pen, s: PortraitSpec): string {
  const { mouthY: y, mouthW: w, lipFull: f, smile } = s.face;
  const c = CX;
  const ink = featureInk(p, s);
  const lip = s.skin.lip;
  let out = '';
  out += p.shape(
    d`M${c - w},${y - smile * 0.5} C${c - w * 0.5},${y - 0.9 * f} ${c - 0.8},${y - 1.3 * f} ${c},${y - 0.85 * f} C${c + 0.8},${y - 1.3 * f} ${c + w * 0.5},${y - 0.9 * f} ${c + w},${y - smile * 0.5} Q${c},${y + 0.4} ${c - w},${y - smile * 0.5}Z`,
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
    ink,
    0.5,
  );
  // Shadow under the lower lip.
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
  if (st === 'chin' || st === 'shoulder' || st === 'long' || st === 'jp_long' || st === 'braids') {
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
  let out = p.shape(path, col, { mode: 'lin' });
  if (st === 'updo' && p.style === 'A')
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
  const side =
    s.beard.style === 'full' || s.beard.style === 'long' || s.beard.style === 'forked' ? 50 : 46;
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
  const parted = st === 'jp_long' || st === 'updo' || (s.sex === 'f' && st !== 'bun');
  const sleek = st === 'topknot' || st === 'bun' || st === 'updo' || st === 'jp_long';
  const top = sleek ? 21.2 : 20.2;
  const hairline = parted
    ? d`C${c + hw - 1.6},${temple} ${c + 4.5},${hl - 0.2} ${c + 0.3},${hl + 0.6} L${c},${hl - 0.6} L${c - 0.3},${hl + 0.6} C${c - 4.5},${hl - 0.2} ${c - hw + 1.6},${temple} ${c - hw + 0.9},${side}`
    : d`C${c + hw - 1.2},${temple} ${c + 6},${hl - 0.5} ${c},${hl + 0.4} C${c - 6},${hl - 0.5} ${c - hw + 1.2},${temple} ${c - hw + 0.9},${side}`;
  const cap = `${d`M${c - hw - 0.4},${side} C${c - hw - 1.7},32 ${c - hw * 0.6},${top} ${c},${top} C${c + hw * 0.6},${top} ${c + hw + 1.7},32 ${c + hw + 0.4},${side} L${c + hw - 0.9},${side}`} ${hairline}Z`;
  let out = p.shape(cap, col, { mode: 'lin' });
  if (p.style === 'A') {
    out += p.line(
      d`M${c - 3},${top + 1.5} C${c - 7},${top + 3} ${c - hw + 1},${hl - 2} ${c - hw + 0.4},${hl + 5}`,
      strand,
      0.35,
      0.7,
    );
    out += p.line(
      d`M${c + 3},${top + 1.5} C${c + 7},${top + 3} ${c + hw - 1},${hl - 2} ${c + hw - 0.4},${hl + 5}`,
      strand,
      0.35,
      0.7,
    );
  } else {
    out += `<ellipse cx="${c - 4}" cy="${top + 4}" rx="5" ry="2.2" fill="${lighten(col, 0.25)}" opacity="0.35" filter="url(#${p.uid}soft)"/>`;
  }
  if (!sleek && s.sex === 'm' && s.hair.bald === 0 && st !== 'braids')
    // A short fringe of locks across the brow.
    for (let i = -2; i <= 2; i++)
      out += p.line(
        d`M${c + i * 3.2},${hl - 1.5} q${0.6 - i * 0.15},2 ${-0.3 - i * 0.2},2.6`,
        strand,
        0.4,
        p.style === 'A' ? 0.8 : 0.4,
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
      const path = d`M${c + k * (hw + 0.6)},42 C${c + k * (hw + 2.6)},60 ${c + k * (hw + 3.2)},82 ${c + k * (hw + 5)},112 L${c + k * (hw - 1.8)},112 C${c + k * (hw - 0.6)},92 ${c + k * (hw - 1.6)},76 ${c + k * (hw - 1.2)},66 C${c + k * (hw - 0.4)},58 ${c + k * (hw - 0.4)},50 ${c + k * (hw - 0.3)},44Z`;
      out += p.shape(path, col);
      if (p.style === 'A')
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
      let y = 54;
      const step = 4.2;
      while (y < bottom) {
        const t = (y - 54) / (bottom - 54);
        const x = x0 + (x1 - x0) * t;
        out += p.shape(
          d`M${x - 1.8},${y} C${x - 2},${y + 2.6} ${x + 2},${y + 2.6} ${x + 1.8},${y + step + 0.4} C${x + 0.6},${y + step - 1} ${x - 1.5},${y + 1.6} ${x - 1.8},${y}Z`,
          col,
          { line: 0.35 },
        );
        y += step;
      }
      out += p.dot(x1, bottom + 1, 1.2, fem ? '#a8352b' : '#c2943c', true);
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Beard

export function drawBeard(p: Pen, s: PortraitSpec): string {
  const st = s.beard.style;
  if (st === 'none') return '';
  const { hw, jw, chinY, mouthY, mouthW, noseY } = s.face;
  const c = CX;
  const col = s.beard.color;
  const L = s.beard.length;
  const strand = darken(col, 0.35);
  let out = '';
  if (st === 'stubble') {
    return p.shape(
      d`M${c - hw + 0.8},52 C${c - hw + 0.6},60 ${c - jw},66 ${c - 4},${chinY} L${c + 4},${chinY} C${c + jw},66 ${c + hw - 0.6},60 ${c + hw - 0.8},52 C${c + jw - 2},62 ${c + mouthW + 2},${mouthY - 1} ${c},${mouthY + 2} C${c - mouthW - 2},${mouthY - 1} ${c - jw + 2},62 ${c - hw + 0.8},52Z`,
      col,
      { line: false, op: 0.22, mode: 'flat' },
    );
  }
  if (st === 'short' || st === 'full' || st === 'long' || st === 'forked') {
    const bottom = chinY + L;
    const tip =
      st === 'forked'
        ? d`C${c - jw + 1},${chinY + L * 0.4} ${c - 4.5},${bottom} ${c - 2.6},${bottom + 1.2} L${c},${bottom - 2.2} L${c + 2.6},${bottom + 1.2} C${c + 4.5},${bottom} ${c + jw - 1},${chinY + L * 0.4} ${c + jw + 0.4},63`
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
    if (p.style === 'A')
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
  // Moustache for every bearded style except plain stubble.
  const droop = st === 'droop';
  const mEnd = droop ? mouthY + 5 : mouthY + 1;
  for (const k of [-1, 1])
    out += p.shape(
      d`M${c},${noseY + 2.6} C${c + k * 1.6},${noseY + 2.3} ${c + k * (mouthW + 0.4)},${mouthY - 1.6} ${c + k * (mouthW + 1.2)},${mEnd} C${c + k * mouthW},${mouthY - 0.1} ${c + k * 1.8},${mouthY - 0.9} ${c},${mouthY - 0.8}Z`,
      col,
      { line: 0.4 },
    );
  return out;
}
