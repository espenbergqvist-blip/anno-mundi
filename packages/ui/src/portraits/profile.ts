/**
 * Style C, the silhouette medallion: a profile facing left in one dark colour on a cream
 * roundel. Only the outline of the head, hair, headwear and dress carries identity.
 * Headwear that sits on the skull reuses the frontal shapes (head.ts), stretched to the
 * profile skull; cloth that frames the face (veils, hoods, mail) has its own profile drape.
 */
import { d, hashString } from './color.ts';
import { headwear } from './head.ts';
import { Pen } from './pen.ts';
import type { PortraitSpec } from './portrait.ts';

const SIL = '#21180f';

function headPath(s: PortraitSpec): string {
  const r = hashString(`${s.id}|profile`);
  const tipX = s.face.noseKind === 'small' ? 32.2 : s.face.noseKind === 'soft' ? 31.4 : 30.6;
  const bump = s.face.noseKind === 'aquiline' ? 33.4 : 34.6;
  const chinX = 36.4 - (s.face.chinW - 3.6) * 0.35 + (r % 3) * 0.2;
  const sag = s.age >= 60 ? 1.6 : 0;
  const lip = s.face.lipFull * 0.5;
  return d`M61,98 L60.5,74 C64,68 67.5,60 67.5,48 C67.5,32 59,23 49,23 C41,23 36.5,28 35.8,36
    C35.6,40 36.6,43 36.3,45 C35.8,46.4 35.2,47 34.8,48.4 C${bump},51 ${tipX + 0.6},54 ${tipX},56.2
    C${tipX - 0.2},57.4 32.2,57.9 34.2,57.6 C34.5,58.6 34.2,59.4 ${33.8 - lip},60 C${33.6 - lip},61 34.6,61.3 34.9,61.6
    C${34.3 - lip},62 ${33.9 - lip},63 34.3,64 C35.4,64.8 36.3,65.1 36.1,66.4 C${chinX - 1},68 ${chinX - 1.2},70.6 ${chinX + 0.4},71.8
    C39,${73.5 + sag} 43,${73.8 + sag} 45,${74.6 + sag} C46.5,77 47,82 47,98Z`;
}

function hairPath(s: PortraitSpec, covered: 'none' | 'top' | 'all'): string {
  if (covered === 'all') return '';
  const st = s.hair.style;
  let out = '';
  if (covered === 'none') {
    out +=
      s.hair.bald === 2
        ? 'M56,44 C62,41.5 67.5,44 68,50 C67.6,58 64.6,64 61.4,68.4 L58,66 C59.2,58 58.4,50 56,44Z'
        : d`M${s.hair.bald === 1 ? 41 : 36.4},${s.hair.bald === 1 ? 27.5 : 34} C37,26 43,21.4 49.5,21.4 C60,21.4 68.6,30 68.6,46 C68.6,56 66,63 62.5,68.6 L58.4,66.4 C59.6,58 58.4,51 56,47.5 C52,43 47,36.5 41,33.5Z`;
  }
  if (st === 'long' || st === 'jp_long')
    out += ' M60,40 C70,48 71,70 74,104 L60,104 C61,88 60,72 58,60Z';
  else if (st === 'shoulder') out += ' M60,40 C69,48 70,64 71,88 L61,88 C61,78 60,68 58,60Z';
  else if (st === 'chin') out += ' M60,40 C68,48 69,60 68.5,72 L61,72 C61,66 60,62 58,58Z';
  else if (st === 'braids') {
    const bottom = s.sex === 'f' ? 108 : 96;
    for (let y = 56; y < bottom; y += 4)
      out += d` M${60 + (y - 56) * 0.04},${y} c-2,1.4 -1.6,3.6 0.6,4.6 c2,-1.2 1.6,-3.6 -0.6,-4.6Z`;
  } else if (st === 'bun') out += ' M60,32 C60,22 72,22 72,32 C72,40 60,40 60,32Z';
  else if (st === 'topknot') out += ' M45.5,22 C45,14 55,14 54.5,22Z';
  else if (st === 'updo') out += ' M37,30 C36,16 44,7 53,7 C64,7 70,16 68,30Z';
  return out;
}

function beardPath(s: PortraitSpec): string {
  const st = s.beard.style;
  if (st === 'none' || st === 'stubble') return '';
  const L = st === 'goatee' || st === 'moustache' || st === 'droop' ? 0 : s.beard.length;
  let out = 'M34,58 C36,58.4 38.2,59.2 38.8,61.8 C37,61.2 35.4,60.8 33.6,60.4Z';
  if (st === 'droop')
    out += ' M37.4,60 C38.6,62 38.8,64.6 38.2,66.4 L37.2,66 C37.4,64 37,62 36.6,60.6Z';
  if (st === 'goatee')
    out += d` M35,64.4 C36.6,65 37.4,66.4 37,68 C36.4,71 35.4,73 34.4,74.4 C34,71 34.6,68 35,64.4Z`;
  if (L > 0)
    out += d` M57,50 L52.6,50 C50.6,56 44.4,60.4 38.6,63.4 C37.2,65.6 36.2,67.8 35.2,69 C34.4,${70 + L * 0.6} 35.2,${72 + L} 37.6,${73 + L} C41.6,${74 + L * 0.6} 45.6,76 48,76.6 C52,72 57,64 57,50Z`;
  return out;
}

function dressPath(s: PortraitSpec): string {
  const k = s.dress.kind;
  const cape =
    k === 'mantle' || k === 'tilmatli' || k === 'feather_cape' || k === 'fur_robe' || k === 'drape';
  const wide = k === 'layered' || k === 'lamellar' || k === 'loros';
  const backX = cape ? 92 : wide ? 90 : 86;
  let out = d`M47,84 C42,88 30,93.5 25.5,104 L21.5,125 L${backX + 2},125 C${backX},110 ${backX - 4},98 74,92 C68,88 63,86 60.5,84Z`;
  if (k === 'kaftan' && s.dress.fur)
    for (let i = 0; i < 6; i++)
      out += d` M${44 + i * 3.4},${87 - (i % 2)} m-2.2,0 a2.2,2.2 0 1,0 4.4,0 a2.2,2.2 0 1,0 -4.4,0Z`;
  if (k === 'round_collar') out += ' M44.5,84 C48,82 58,82 62,84.5 L61,88 L45.5,88Z';
  if (k === 'lamellar') out += ' M66,92 C74,88 84,92 86,100 L70,104Z';
  return out;
}

/** Drape for cloth that frames the face, seen from the side. */
function drapePath(kind: string): string {
  const chin =
    kind === 'veil_wimple' || kind === 'mail_coif' || kind === 'nasal_helm' || kind === 'hood';
  const fall =
    kind === 'hood' ? 'L92,110 L60,110' : kind === 'kerchief' ? 'L74,96 L58,96' : 'L84,104 L58,104';
  const front = chin
    ? 'C52,62 50,70 46,76 C43,78 41,76 40.5,74.5 C43,70 47,62 48,52 C46,44 41,40 37.5,37'
    : 'C55,76 55,64 54,58 C52,52 47,46 44,42 C41,39.5 39,38 37.5,37';
  const top = kind === 'hood' ? 'C36.5,24 44,15 53,15.5' : 'C36,27 42,18 51,18';
  return `M37.5,37 ${top} C62,18 70,28 70.6,42 C71.2,58 73,76 ${kind === 'kerchief' ? '74,96' : '84,104'} ${fall} ${front}Z`;
}

const DRAPES = new Set([
  'veil',
  'veil_wimple',
  'veil_crown',
  'kerchief',
  'hood',
  'mail_coif',
  'nasal_helm',
]);

export function profileSvg(s: PortraitSpec, size: number, uid: string): string {
  const p = new Pen('C', uid);
  const hw = headwear(p, s);
  const kind = s.head.kind;
  let head = '';
  // Reuse frontal headwear on the profile skull: centre x 51.5 instead of 50, a little wider.
  const fit = 'translate(52 0) scale(1.16 1) translate(-50 0)';
  if (DRAPES.has(kind)) {
    head += `<path d="${drapePath(kind)}"/>`;
    if (kind === 'veil_crown')
      head += `<g transform="${fit}">${headwear(p, { ...s, head: { ...s.head, kind: 'circlet', variant: 1 } }).front}</g>`;
    if (kind === 'nasal_helm')
      head += `<path d="M34,36 C34,24 42,13 51,10 C60,13 68,24 69,36 Q52,32.5 34,36Z"/><path d="M34.4,34 L33.4,49 L35.4,49 L36.6,34Z"/>`;
  } else if (kind === 'futou') {
    head += `<path d="M36.4,33 C35.6,22 42,17.4 51,17.4 C60,17.4 66.6,22 66.6,33Z"/><ellipse cx="58" cy="18.5" rx="7.6" ry="5.6"/><path d="M62,25.4 L${s.head.variant === 0 ? 92 : 80},24.4 L${s.head.variant === 0 ? 92 : 80},26.4 L62,28Z"/>`;
  } else if (kind === 'helm_spike') {
    // Pointed helmet with a mail curtain falling behind the ear to the shoulders.
    head += `<path d="M60,32 C67,40 71,60 76,92 L57,92 C57.5,76 58,62 55,46Z"/><path d="M34.4,36 C34.4,24 43,14 51,${s.head.variant === 1 ? 3 : 5} C59,14 68,24 69,36 Q52,32.4 34.4,36Z"/>`;
  } else if (kind === 'helm_lamellar') {
    head += `<path d="M58,32 L76,58 L60,60 L55,40Z"/><path d="M35,35 C35,22 43,14.5 52,14.5 C61,14.5 68,22 68.5,35 Q52,32 35,35Z"/><circle cx="52" cy="14.2" r="1.6"/>`;
  } else if (kind !== 'none') {
    head += `<g transform="${fit}">${hw.back}${hw.front}</g>`;
  }
  const figure =
    [dressPath(s), headPath(s), hairPath(s, DRAPES.has(kind) ? 'all' : hw.cover), beardPath(s)]
      .filter((x) => x.trim() !== '')
      .map((x) => `<path d="${x}"/>`)
      .join('') + head;
  const clip = `${uid}c`;
  const filt = `${uid}f`;
  const ground = `${uid}g`;
  const gold = `${uid}r`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${size}" height="${size}" role="img"><defs>
<clipPath id="${clip}"><circle cx="50" cy="50" r="42.5"/></clipPath>
<filter id="${filt}" x="-10%" y="-10%" width="120%" height="120%"><feFlood flood-color="${SIL}"/><feComposite in2="SourceAlpha" operator="in"/></filter>
<radialGradient id="${ground}" cx="0.45" cy="0.4" r="0.65"><stop offset="0" stop-color="#f4ead2"/><stop offset="1" stop-color="#d9c79f"/></radialGradient>
<linearGradient id="${gold}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f3d98a"/><stop offset="0.5" stop-color="#b8913d"/><stop offset="1" stop-color="#7a5a22"/></linearGradient>
${p.defs.join('')}</defs>
<circle cx="50" cy="50" r="48" fill="url(#${gold})"/><circle cx="50" cy="50" r="45.6" fill="#2a1f16"/><circle cx="50" cy="50" r="44.6" fill="url(#${gold})"/>
<circle cx="50" cy="50" r="42.5" fill="url(#${ground})"/>
<g clip-path="url(#${clip})"><g transform="translate(5 4) scale(0.9)" filter="url(#${filt})" fill="${SIL}">${figure}</g></g>
<circle cx="50" cy="50" r="42.5" fill="none" stroke="#7a5a22" stroke-width="0.6"/></svg>`;
}
