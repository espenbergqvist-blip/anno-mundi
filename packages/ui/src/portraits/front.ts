/**
 * Assembles the frontal portrait (styles A and B): ground and frame, then the figure from
 * back to front.
 */
import { darken, hashString, lighten } from './color.ts';
import { drawDress, drawEarrings } from './dress.ts';
import {
  drawBeard,
  drawEars,
  drawFace,
  drawHairBack,
  drawHairFall,
  drawHairFront,
  drawNeck,
} from './face.ts';
import { headwear } from './head.ts';
import { INK, Pen } from './pen.ts';
import type { PortraitSpec } from './portrait.ts';

interface Ground {
  fill: string;
  band: string;
  dots: string;
  pattern: 'diaper' | 'lattice' | 'chequer' | 'plain' | 'punched';
  ink: string;
}

/** The painted ground behind the figure, in the book-painting idiom of each region. */
export function groundFor(s: PortraitSpec): Ground {
  const v = hashString(`${s.id}|ground`) % 4;
  switch (s.region) {
    case 'latin':
      return [
        { fill: '#a8352b', band: '#2f4f9a', dots: '#f1e8d4', pattern: 'diaper', ink: '#d6b157' },
        { fill: '#2f4f9a', band: '#a8352b', dots: '#f1e8d4', pattern: 'diaper', ink: '#d6b157' },
        { fill: '#d6b157', band: '#2f4f9a', dots: '#f1e8d4', pattern: 'punched', ink: '#a8843a' },
        { fill: '#2f4f9a', band: '#a8352b', dots: '#f1e8d4', pattern: 'chequer', ink: '#a8352b' },
      ][v] as Ground;
    case 'byzantine':
    case 'slavic':
      return {
        fill: '#d6b157',
        band: '#7a2140',
        dots: '#f1e8d4',
        pattern: 'punched',
        ink: '#a8843a',
      };
    case 'islamic':
      return {
        fill: '#23396b',
        band: '#a8352b',
        dots: '#d6b157',
        pattern: 'lattice',
        ink: '#d6b157',
      };
    case 'steppe':
      return {
        fill: '#c9a86a',
        band: '#2e6c70',
        dots: '#f1e8d4',
        pattern: 'plain',
        ink: '#a8843a',
      };
    case 'east_asia':
      return {
        fill: '#d8c8a2',
        band: '#5a4636',
        dots: '#d6b157',
        pattern: 'plain',
        ink: '#b8a57e',
      };
    case 'south_asia':
      return {
        fill: '#a33a26',
        band: '#d4a23a',
        dots: '#f1e8d4',
        pattern: 'plain',
        ink: '#8a2c1c',
      };
    case 'southeast_asia':
      return {
        fill: '#7e2f24',
        band: '#d6b157',
        dots: '#f1e8d4',
        pattern: 'punched',
        ink: '#5e2219',
      };
    case 'africa':
      return {
        fill: '#d9b25a',
        band: '#a8352b',
        dots: '#1f1b19',
        pattern: 'plain',
        ink: '#b08a3a',
      };
    default:
      return {
        fill: '#e3d2a8',
        band: '#a8352b',
        dots: '#1f1b19',
        pattern: 'plain',
        ink: '#c9b080',
      };
  }
}

function groundA(p: Pen, s: PortraitSpec): string {
  const g = groundFor(s);
  let fill = g.fill;
  if (g.pattern === 'diaper')
    fill = p.pattern(
      'diaper',
      10,
      10,
      `<rect width="10" height="10" fill="${g.fill}"/><path d="M5 0L10 5L5 10L0 5Z" fill="none" stroke="${g.ink}" stroke-width="0.5"/><circle cx="5" cy="5" r="0.9" fill="${g.ink}"/><circle cx="0" cy="0" r="0.5" fill="${g.dots}"/><circle cx="10" cy="10" r="0.5" fill="${g.dots}"/><circle cx="10" cy="0" r="0.5" fill="${g.dots}"/><circle cx="0" cy="10" r="0.5" fill="${g.dots}"/>`,
    );
  else if (g.pattern === 'chequer')
    fill = p.pattern(
      'chequer',
      8,
      8,
      `<rect width="8" height="8" fill="${g.fill}"/><rect width="4" height="4" fill="${g.ink}"/><rect x="4" y="4" width="4" height="4" fill="${g.ink}"/><circle cx="2" cy="2" r="0.45" fill="${g.dots}"/><circle cx="6" cy="6" r="0.45" fill="${g.dots}"/>`,
    );
  else if (g.pattern === 'lattice')
    fill = p.pattern(
      'lattice',
      12,
      12,
      `<rect width="12" height="12" fill="${g.fill}"/><path d="M6 0L12 6L6 12L0 6Z M6 3L9 6L6 9L3 6Z" fill="none" stroke="${g.ink}" stroke-width="0.35" opacity="0.75"/><circle cx="0" cy="0" r="0.8" fill="${g.ink}"/><circle cx="12" cy="0" r="0.8" fill="${g.ink}"/><circle cx="0" cy="12" r="0.8" fill="${g.ink}"/><circle cx="12" cy="12" r="0.8" fill="${g.ink}"/>`,
    );
  else if (g.pattern === 'punched')
    fill = p.pattern(
      'punched',
      6,
      6,
      `<rect width="6" height="6" fill="${g.fill}"/><circle cx="3" cy="3" r="0.35" fill="${g.ink}" opacity="0.7"/>`,
    );
  // Frame: a coloured band with white penwork dots between two gold rules.
  let out = `<rect x="0" y="0" width="100" height="125" fill="${g.band}"/>`;
  for (let x = 2.5; x < 100; x += 3.5) {
    out += `<circle cx="${x}" cy="2.5" r="0.45" fill="${g.dots}"/><circle cx="${x}" cy="122.5" r="0.45" fill="${g.dots}"/>`;
  }
  for (let y = 6; y < 122; y += 3.5) {
    out += `<circle cx="2.5" cy="${y}" r="0.45" fill="${g.dots}"/><circle cx="97.5" cy="${y}" r="0.45" fill="${g.dots}"/>`;
  }
  out += `<rect x="4.6" y="4.6" width="90.8" height="115.8" fill="#d6b157" stroke="${INK}" stroke-width="0.4"/>`;
  out += `<rect x="5.8" y="5.8" width="88.4" height="113.4" fill="${fill}" stroke="${INK}" stroke-width="0.4"/>`;
  return out;
}

function groundB(p: Pen, s: PortraitSpec): string {
  const tints = ['#3c4a3a', '#4a2f2a', '#3a3a4a', '#4a3e2a'];
  const tint = tints[hashString(`${s.id}|ground`) % 4]!;
  const bg = p.id('bg');
  const gold = p.id('gd');
  p.defs.push(
    `<radialGradient id="${bg}" cx="0.42" cy="0.36" r="0.75"><stop offset="0" stop-color="${lighten(tint, 0.25)}"/><stop offset="0.6" stop-color="${tint}"/><stop offset="1" stop-color="${darken(tint, 0.55)}"/></radialGradient>`,
    `<linearGradient id="${gold}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f3d98a"/><stop offset="0.45" stop-color="#b8913d"/><stop offset="0.7" stop-color="#e8c873"/><stop offset="1" stop-color="#7a5a22"/></linearGradient>`,
  );
  return `<rect width="100" height="125" fill="#1b1512"/><rect x="3" y="3" width="94" height="119" rx="2" fill="url(#${gold})"/><rect x="5" y="5" width="90" height="115" fill="url(#${bg})"/>`;
}

export function frontSvg(spec: PortraitSpec, style: 'A' | 'B', size: number, uid: string): string {
  const p = new Pen(style, uid);
  if (style === 'B')
    p.defs.push(
      `<filter id="${uid}soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.2"/></filter>`,
    );
  const hw = headwear(p, spec);
  const ground = style === 'A' ? groundA(p, spec) : groundB(p, spec);
  const figure = [
    hw.back,
    drawHairBack(p, spec, hw.cover),
    drawNeck(p, spec),
    drawDress(p, spec),
    hw.ears ? '' : drawEars(p, spec),
    drawFace(p, spec),
    drawBeard(p, spec),
    drawHairFront(p, spec, hw.cover),
    hw.front,
    drawHairFall(p, spec, hw.cover),
    hw.ears ? '' : drawEarrings(p, spec),
  ].join('');
  const clip = p.id('clip');
  const inner =
    style === 'A'
      ? `<rect x="5.8" y="5.8" width="88.4" height="113.4"/>`
      : `<rect x="5" y="5" width="90" height="115"/>`;
  let glaze = '';
  if (style === 'B') {
    const v = p.id('vig');
    p.defs.push(
      `<radialGradient id="${v}" cx="0.45" cy="0.4" r="0.7"><stop offset="0.55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.45"/></radialGradient>`,
    );
    const grain = p.id('grain');
    p.defs.push(
      `<filter id="${grain}" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="${hashString(spec.id) % 97}"/><feColorMatrix values="0 0 0 0 0.25 0 0 0 0 0.18 0 0 0 0 0.1 0 0 0 0.55 0"/><feComposite in2="SourceGraphic" operator="in"/></filter>`,
    );
    glaze = `<rect x="5" y="5" width="90" height="115" fill="url(#${v})"/><rect x="5" y="5" width="90" height="115" fill="#6a4a20" opacity="0.08"/><rect x="5" y="5" width="90" height="115" fill="#000" filter="url(#${grain})" opacity="0.35"/>`;
  }
  const h = Math.round(size * 1.25);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 125" width="${size}" height="${h}" role="img"><defs><clipPath id="${clip}">${inner}</clipPath>${p.defs.join('')}</defs>${ground}<g clip-path="url(#${clip})">${figure}${glaze}</g>${style === 'A' ? `<rect x="5.8" y="5.8" width="88.4" height="113.4" fill="none" stroke="${INK}" stroke-width="0.5"/>` : ''}</svg>`;
}
