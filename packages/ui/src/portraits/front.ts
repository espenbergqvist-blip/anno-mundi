/**
 * Assembles the portrait (manuscript-miniature style): ground and frame, then the figure from
 * back to front.
 */
import { hashString } from './color.ts';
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

/** Which part of the picture to show: the framed bust, or a square crop of the head. */
export type PortraitCrop = 'bust' | 'head';

export function frontSvg(
  spec: PortraitSpec,
  size: number,
  uid: string,
  crop: PortraitCrop,
): string {
  const p = new Pen(uid);
  const hw = headwear(p, spec);
  const ground = groundA(p, spec);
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
  const frameLine = `<rect x="5.8" y="5.8" width="88.4" height="113.4" fill="none" stroke="${INK}" stroke-width="0.5"/>`;
  // Phase 18e: light falls from the upper left on the painted ground, and the figure stands off it.
  const glow = p.id('glow');
  const cast = p.id('cast');
  p.defs.push(
    `<radialGradient id="${glow}" cx="0.3" cy="0.2" r="1"><stop offset="0" stop-color="#fff6d8" stop-opacity="0.42"/><stop offset="0.5" stop-color="#fff6d8" stop-opacity="0"/><stop offset="1" stop-color="#1c0f06" stop-opacity="0.42"/></radialGradient>`,
    `<filter id="${cast}" x="-0.2" y="-0.1" width="1.4" height="1.2"><feDropShadow dx="1.6" dy="1.2" stdDeviation="1.8" flood-color="#1c0f06" flood-opacity="0.5"/></filter>`,
  );
  const light = `<rect x="5.8" y="5.8" width="88.4" height="113.4" fill="url(#${glow})"/>`;
  const body = `${ground}${light}<g clip-path="url(#${clip})"><g filter="url(#${cast})">${figure}</g></g>`;
  const defs = `<defs><clipPath id="${clip}"><rect x="5.8" y="5.8" width="88.4" height="113.4"/></clipPath>${p.defs.join('')}</defs>`;
  if (crop === 'head')
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="15 13 70 70" width="${size}" height="${size}" role="img">${defs}${body}<rect x="15" y="13" width="70" height="70" fill="none" stroke="#d6b157" stroke-width="2.4"/><rect x="16.6" y="14.6" width="66.8" height="66.8" fill="none" stroke="${INK}" stroke-width="0.6"/></svg>`;
  const h = Math.round(size * 1.25);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 125" width="${size}" height="${h}" role="img">${defs}${body}${frameLine}</svg>`;
}
