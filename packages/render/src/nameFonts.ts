/**
 * The typefaces of the names on the map: the game's display face for realms, its book face for
 * places (slanted for water). Shared by the 3D and the 2D map.
 */
import type { NameStyle } from './mapNames.ts';

export interface NameFonts {
  display: string;
  book: string;
}

/** The typefaces of the page (Settings: a readable font may stand in for both). */
export function pageFonts(): NameFonts {
  const css = getComputedStyle(document.documentElement);
  return {
    display: css.getPropertyValue('--display').trim() || 'Georgia, serif',
    book: css.getPropertyValue('--book').trim() || 'Georgia, serif',
  };
}

const fontOf = (style: NameStyle, f: NameFonts, px: number) =>
  style === 'realm'
    ? `700 ${px}px ${f.display}`
    : `${style === 'water' ? 'italic 500' : '600'} ${px}px ${f.book}`;

/** Waits for the typefaces (a browser fetches them only when something is written in them). */
export async function fontsReady(f: NameFonts): Promise<void> {
  await Promise.all(
    (['realm', 'water', 'land'] as const).map((s) =>
      document.fonts.load(fontOf(s, f, 20), 'Aé').catch(() => []),
    ),
  );
}

/**
 * A letter and the marks to be set on it: the display face has no "ẹ" or "ồ", but it has "e" and
 * "ô"; the marks then come from the book face, so the word keeps one kind of letter.
 */
export function letterAndMarks(ch: string): [string, string] {
  const parts = [...ch.normalize('NFD')];
  const marks: string[] = [];
  const whole = () => parts.join('').normalize('NFC');
  while (parts.length > 1 && ([...whole()].length > 1 || /[\u1e00-\u1eff]/.test(whole())))
    marks.unshift(parts.pop()!);
  return [whole(), marks.join('')];
}

/** The width of each letter in ems. */
export function advances(f: NameFonts): (ch: string, style: NameStyle) => number {
  const known = new Map<string, number>();
  let c: CanvasRenderingContext2D | null = null;
  return (ch, style) => {
    const key = `${style}${ch}`;
    let w = known.get(key);
    if (w === undefined) {
      c ??= document.createElement('canvas').getContext('2d')!;
      c.font = fontOf(style, f, 100);
      w = c.measureText(style === 'realm' ? letterAndMarks(ch)[0] : ch).width / 100;
      known.set(key, w);
    }
    return w;
  };
}

/** Draws a letter with its marks, its middle at `cx`, standing on `base`; `px` is one em. */
export function drawLetter(
  ctx: CanvasRenderingContext2D,
  ch: string,
  style: NameStyle,
  f: NameFonts,
  px: number,
  cx: number,
  base: number,
  how: 'fillText' | 'strokeText' = 'fillText',
): void {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = fontOf(style, f, px);
  const [letter, marks] = style === 'realm' ? letterAndMarks(ch) : [ch, ''];
  ctx[how](letter, cx, base);
  // The marks the display face has not got, drawn: a dot below; accents over the letter, or beside
  // the hat it wears already.
  const hat = letter.normalize('NFD').length > 1;
  for (const m of marks) {
    ctx.beginPath();
    if (m === '\u0323') ctx.arc(cx, base + 0.15 * px, 0.062 * px, 0, 2 * Math.PI);
    else {
      const [x, y, lean] = [
        cx + (hat ? 0.27 : 0) * px,
        base - (hat ? 0.95 : 0.86) * px,
        m === '\u0301' ? 1 : -1,
      ];
      ctx.moveTo(x - 0.1 * lean * px, y + 0.06 * px);
      ctx.lineTo(x + 0.06 * lean * px, y - 0.09 * px);
      ctx.lineTo(x + 0.13 * lean * px, y - 0.05 * px);
      ctx.closePath();
    }
    if (how === 'fillText') ctx.fill();
    else ctx.stroke();
  }
}
