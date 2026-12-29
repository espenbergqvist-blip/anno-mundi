/**
 * Monument cards (Phase 19, W11): one painted picture of its own for every monument, drawn here
 * in code, in a frame that tells its rank. The same picture shows the work under way (a pale
 * sketch rising inside its scaffolding), finished, and damaged. Display only.
 */
import { esc, hashString, seeded } from '../portraits/color.ts';
import { Pen } from '../illustrations/pen.ts';
import { SETTING_STYLE, type ArtSetting } from '../illustrations/settings.ts';
import { B, INK, L, MH, MW, R, T, darken, f, glow, lighten, type Art } from './kit.ts';

/** What one picture is made of, from back to front. */
export interface Scene {
  /** Sky, distance and ground. */
  back: string;
  /** The monument itself. */
  main: string;
  /** People, trees and whatever stands before it. */
  front?: string;
  /** People and lights seen only once it is finished. */
  life?: string;
  /** Raised with an earthen ramp rather than scaffolding. */
  ramp?: boolean;
  /** Room the monument takes: left, top, right, foot. */
  box: readonly [number, number, number, number];
  /** The part that breaks when it is damaged (else the whole). */
  tear?: readonly [number, number, number, number];
  /** Damaged, it is scorched but not cracked (figures cut in the living rock). */
  uncracked?: boolean;
}

export interface MonumentArt {
  setting: ArtSetting;
  draw: (a: Art) => Scene;
}

export type MonumentRank = 'local' | 'regional' | 'realm';
/** 0: not begun (a plan), 1 and 2: stages under way, 3: finished. */
export interface CardState {
  stage: 0 | 1 | 2 | 3;
  damaged?: boolean;
  /** It stood already in 1000 and is not restored yet: whole but weathered. */
  old?: boolean;
  /** Work is under way on it (old ones are drawn in scaffolding then). */
  busy?: boolean;
}

const FRAME: Record<MonumentRank, { band: string; rim: string; gem: string }> = {
  local: { band: '#5b4636', rim: '#b98d5a', gem: '#8a5a34' },
  regional: { band: '#33455c', rim: '#cfd6dc', gem: '#4f7ba6' },
  realm: { band: '#6d1f2a', rim: '#e6bf55', gem: '#c2333f' },
};

function frame(rank: MonumentRank): string {
  const { band, rim, gem } = FRAME[rank];
  const rect = (i: number, col: string, w: number) =>
    `<rect x="${i}" y="${i}" width="${MW - 2 * i}" height="${MH - 2 * i}" fill="none" stroke="${col}" stroke-width="${w}"/>`;
  let out =
    rect(4.5, band, 9) + rect(1, darken(rim, 0.2), 1.6) + rect(9.6, rim, 2) + rect(10.9, INK, 0.7);
  let marks = '';
  if (rank === 'local')
    for (let x = 20; x < MW - 14; x += 10) marks += `M${x} 5.2h5M${x} ${MH - 5.2}h5`;
  else
    for (let x = 21; x < MW - 14; x += 9)
      marks += `M${x} 5.2l2.4 -2 2.4 2 -2.4 2zM${x} ${MH - 5.2}l2.4 -2 2.4 2 -2.4 2z`;
  out += `<path d="${marks}" fill="${rank === 'local' ? 'none' : rim}" stroke="${rim}" stroke-width="${rank === 'local' ? 1 : 0.2}" opacity="0.85"/>`;
  const s = rank === 'realm' ? 9 : rank === 'regional' ? 7 : 5.4;
  for (const [x, y] of [
    [7, 7],
    [MW - 7, 7],
    [7, MH - 7],
    [MW - 7, MH - 7],
  ] as const) {
    if (rank === 'realm')
      out += `<path d="M${x} ${y - s * 1.3}L${x + s * 1.3} ${y}L${x} ${y + s * 1.3}L${x - s * 1.3} ${y}Z" fill="${rim}" stroke="${INK}" stroke-width="0.6"/>`;
    out += `<circle cx="${x}" cy="${y}" r="${f(s * 0.8)}" fill="${rim}" stroke="${INK}" stroke-width="0.6"/><circle cx="${x}" cy="${y}" r="${f(s * 0.46)}" fill="${gem}" stroke="${INK}" stroke-width="0.4"/><circle cx="${f(x - s * 0.14)}" cy="${f(y - s * 0.16)}" r="${f(s * 0.14)}" fill="${lighten(gem, 0.7)}"/>`;
  }
  return out;
}

/** Poles, planks, ladders and a treadwheel crane around the room of the building. */
function scaffold(a: Art, [x0, y0, x1, y1]: Scene['box'], top: number): string {
  const wood = '#8a5f36';
  const [l, r] = [x0 - 5, x1 + 5];
  const n = Math.max(3, Math.round((r - l) / 26));
  let poles = '';
  for (let i = 0; i <= n; i++) {
    const x = l + ((r - l) * i) / n;
    poles += `M${f(x)} ${f(y1 + 1)}V${f(top - (i % 2 ? 9 : 5))}`;
  }
  let planks = '';
  let ladders = '';
  let k = 0;
  for (let y = y1 - 18; y > top - 2; y -= 20, k++) {
    planks += `M${f(l - 3)} ${f(y)}H${f(r + 3)}`;
    const lx = l + ((r - l) * ((k * 2 + 1) % n)) / n + 6;
    ladders += `M${f(lx)} ${f(y)}l5 18m3.4 0l-5 -18M${f(lx + 1.4)} ${f(y + 5)}h3.4M${f(lx + 2.7)} ${f(y + 10)}h3.4M${f(lx + 4)} ${f(y + 15)}h3.4`;
  }
  const cx = r + 4;
  const ct = Math.max(T + 8, Math.min(top, y0 + 20) - 14);
  void y0;
  return (
    a.p.line(poles, darken(wood, 0.55), 1.7) +
    a.p.line(poles, wood, 1) +
    a.p.line(planks, darken(wood, 0.55), 2.3) +
    a.p.line(planks, lighten(wood, 0.16), 1.4) +
    a.p.line(ladders, darken(wood, 0.2), 0.7) +
    a.p.line(
      `M${f(cx)} ${f(y1)}V${f(ct + 10)}L${f(cx - 26)} ${f(ct)}M${f(cx)} ${f(ct + 24)}L${f(cx - 14)} ${f(ct + 5)}`,
      darken(wood, 0.4),
      2,
    ) +
    a.p.line(`M${f(cx - 26)} ${f(ct)}V${f(top + 8)}`, INK, 0.5) +
    a.p.shape(`M${f(cx - 30)} ${f(top + 8)}h8v5h-8z`, '#d8cdb4', { line: 0.5 })
  );
}

/** The ragged piece torn from the upper right of a damaged building, as a path. */
function breach(
  a: Art,
  [x0, y0, x1, y1]: Scene['box'],
): { path: string; edge: string; at: [number, number] } {
  const [w, h] = [x1 - x0, y1 - y0];
  const pts: [number, number][] = [];
  const n = 9;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    pts.push([
      x0 + w * (0.47 + 0.6 * t) + (i % 2 ? 4 : -3) * (0.6 + a.r()),
      y0 - 4 + h * (0.58 * t ** 0.8) + (i % 2 ? -5 : 5) * (0.5 + a.r()),
    ]);
  }
  pts[0] = [x0 + w * 0.47, y0 - 12];
  const edge = pts.map(([x, y]) => `${f(x)} ${f(y)}`).join('L');
  const [ex, ey] = pts[n]!;
  return {
    path: `M${edge}L${f(ex + 60)} ${f(ey)}V${f(y0 - 30)}H${f(x0 + w * 0.47)}Z`,
    edge: `M${edge}`,
    at: [x0 + w * 0.68, y0 + h * 0.3],
  };
}

/** Soft smoke drifting from the breach, soot, cracks, and fallen stone at the foot. */
function ruin(
  a: Art,
  [x0, y0, x1, y1]: Scene['box'],
  [sx, sy]: [number, number],
  cracks: boolean,
): string {
  const [w, h] = [x1 - x0, y1 - y0];
  let out = '';
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    out += glow(
      a,
      sx + t * 46 + Math.sin(i * 1.7) * 7,
      sy + 8 - t * Math.min(sy - T, 84),
      9 + t * 17,
      i % 2 ? '#4a433e' : '#6b625a',
      0.62 - t * 0.36,
    );
  }
  for (let i = 0; cracks && i < 2; i++) {
    const cx = x0 + w * (0.4 + 0.2 * i);
    const cy = y0 + h * (0.62 + 0.08 * i);
    out += a.p.line(
      `M${f(cx)} ${f(cy)}l3 6l-4 5l4 7l-2 6M${f(cx - 1)} ${f(cy + 11)}l-5 4`,
      '#1f140d',
      0.9,
      0.7,
    );
  }
  for (let i = 0; i < 22; i++) {
    const x = x0 + w * 0.3 + a.r() * w * 0.78;
    const s = 2 + a.r() * 4.6;
    const y = y1 + 1 + a.r() * 6;
    out += a.p.shape(
      `M${f(x - s)} ${f(y)}l${f(s * 0.4)} ${f(-s)}l${f(s)} ${f(-s * 0.2)}l${f(s * 0.7)} ${f(s * 1.2)}z`,
      i % 3 ? '#a3937a' : '#7f6f5a',
      { line: 0.4 },
    );
  }
  return out;
}

/** The earthen ramp up which the stones of a solid building are drawn. */
function ramp(a: Art, [x0, , x1, y1]: Scene['box'], top: number): string {
  const x = x0 + (x1 - x0) * 0.42;
  const foot = Math.min(B - 4, y1 + 20);
  const earth = '#b08a5a';
  return (
    a.p.shape(
      `M${f(x - 64)} ${f(foot)}L${f(x - 42)} ${f(foot + 2)}L${f(x + 8)} ${f(top)}L${f(x - 4)} ${f(top)}Z`,
      lighten(earth, 0.12),
    ) +
    a.p.shape(
      `M${f(x - 42)} ${f(foot + 2)}L${f(x + 8)} ${f(top)}L${f(x + 16)} ${f(y1 + 6)}Z`,
      darken(earth, 0.25),
    ) +
    a.p.line(
      [0.2, 0.4, 0.6, 0.8]
        .map((t) => `M${f(x - 64 + 60 * t)} ${f(foot + (top - foot) * t)}l${f(22 - 10 * t)} 1`)
        .join(''),
      darken(earth, 0.4),
      0.6,
      0.7,
    )
  );
}

/** The pictures loaded so far (see load.ts). */
const LOADED = new Map<string, MonumentArt>();
export function registerMonumentArt(art: Readonly<Record<string, MonumentArt>>): void {
  for (const id of Object.keys(art)) LOADED.set(id, art[id]!);
}
export const hasMonumentArt = (id: string): boolean => LOADED.has(id);

/** What the picture depends on beyond the monument and its rank, in short (pictures.ts keeps by it). */
export const stateMark = (s: CardState): string =>
  `${s.stage}${s.damaged ? 'd' : ''}${s.old ? 'o' : ''}${s.busy ? 'b' : ''}`;

/** The card's picture as an SVG string, `width` pixels wide (420 : 250). */
export function monumentCardSvg(
  id: string,
  rank: MonumentRank,
  state: CardState = { stage: 3 },
  width = 420,
  label = '',
): string {
  const art = LOADED.get(id);
  if (!art) return '';
  const uid = `mo${hashString(`${id}${stateMark(state)}`).toString(36)}`;
  const p = new Pen(uid);
  const r = seeded(hashString(`${id}|monument`));
  const a: Art = {
    p,
    r,
    c: {
      p,
      r,
      s: SETTING_STYLE[art.setting],
      setting: art.setting,
      pic: { event: id, scene: 'council', setting: art.setting },
    },
  };
  const s = art.draw(a);
  const [, y0, , y1] = s.box;
  let main = s.main;
  // Speed pass 5: under way and damaged, the monument is seen twice (pale and solid, whole and
  // sooty). It is written once and referred to: a third less text, and the same picture.
  const twice = (): [string, string] => {
    const id = p.id('once');
    return [`<g id="${id}">${s.main}</g>`, `<use href="#${id}"/>`];
  };
  if (state.stage < 3 && state.old && !state.damaged) {
    const worn = p.id('worn');
    p.defs.push(
      `<filter id="${worn}" x="0" y="0" width="1" height="1"><feColorMatrix type="matrix" values="0.6 0.2 0.05 0 0 0.14 0.66 0.06 0 0 0.12 0.2 0.46 0 0 0 0 0 1 0"/></filter>`,
    );
    main = `<g filter="url(#${worn})">${s.main}</g>`;
    if (state.busy) main += scaffold(a, s.box, y0 + (y1 - y0) * 0.4);
  } else if (state.stage < 3 && !state.damaged) {
    const share = state.stage === 0 ? 0 : state.stage === 1 ? 0.3 : 0.68;
    const cut = y1 - (y1 - y0) * share;
    const clip = p.id('cut');
    // The finished part ends in a ragged course of stones.
    let edge = `M0 ${MH}V${f(cut)}`;
    for (let x = 0; x < MW; x += 9)
      edge += `H${x + 4}V${f(cut + (Math.floor(x / 9) % 2 ? 4 : 0))}H${x + 9}`;
    p.defs.push(`<clipPath id="${clip}"><path d="${edge}V${MH}Z"/></clipPath>`);
    const plan = p.id('plan');
    p.defs.push(
      `<filter id="${plan}" x="0" y="0" width="1" height="1"><feColorMatrix type="matrix" values="0.3 0.5 0.1 0 0.34 0.3 0.5 0.1 0 0.3 0.28 0.46 0.1 0 0.22 0 0 0 0.4 0"/></filter>`,
    );
    const [first, again] = share ? twice() : [s.main, ''];
    main =
      `<g filter="url(#${plan})">${first}</g>` +
      (share
        ? `<g clip-path="url(#${clip})">${again}</g>${s.ramp ? ramp(a, s.box, cut) : scaffold(a, s.box, cut)}`
        : '');
  } else if (state.damaged) {
    const b = breach(a, s.tear ?? s.box);
    const hole = p.id('hole');
    p.defs.push(
      `<mask id="${hole}" maskUnits="userSpaceOnUse" x="0" y="0" width="${MW}" height="${MH}"><rect width="${MW}" height="${MH}" fill="#fff"/><path d="${b.path}" fill="#000"/></mask>`,
    );
    // Soot lies along the broken edge, on what still stands.
    const soot = p.id('soot');
    const dark = p.id('dark');
    p.defs.push(
      `<mask id="${soot}" maskUnits="userSpaceOnUse" x="0" y="0" width="${MW}" height="${MH}"><path d="${b.edge}" fill="none" stroke="#777" stroke-width="30" stroke-linejoin="round"/><path d="${b.edge}" fill="none" stroke="#eee" stroke-width="11" stroke-linejoin="round"/><path d="${b.path}" fill="#000"/></mask>`,
      `<filter id="${dark}" x="0" y="0" width="1" height="1"><feColorMatrix type="matrix" values="0.16 0.1 0 0 0.04 0.1 0.12 0 0 0.03 0.08 0.08 0.04 0 0.02 0 0 0 1 0"/></filter>`,
    );
    const [first, again] = twice();
    main = `<g mask="url(#${hole})">${first}</g><g mask="url(#${soot})"><g filter="url(#${dark})">${again}</g></g>${ruin(a, s.tear ? [s.tear[0], s.tear[1], s.tear[2], y1] : s.box, b.at, !s.uncracked)}`;
  }
  const clip = p.id('clip');
  const glow = p.id('light');
  p.defs.push(
    `<radialGradient id="${glow}" cx="0.36" cy="0.22" r="0.95"><stop offset="0" stop-color="#fff4d0" stop-opacity="0.16"/><stop offset="0.5" stop-color="#fff4d0" stop-opacity="0"/><stop offset="1" stop-color="#1c0f06" stop-opacity="0.42"/></radialGradient>`,
  );
  const dim = state.damaged
    ? `<rect x="${L}" y="${T}" width="${R - L}" height="${B - T}" fill="#2a1c16" opacity="0.26"/>`
    : '';
  const aria = label ? ` aria-label="${esc(label)}"` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${MW} ${MH}" width="${width}" height="${Math.round((width * MH) / MW)}" role="img"${aria}><defs><clipPath id="${clip}"><rect x="${L}" y="${T}" width="${R - L}" height="${B - T}"/></clipPath>${p.defs.join('')}</defs><g clip-path="url(#${clip})">${s.back}${main}${s.front ?? ''}${state.stage === 3 && !state.damaged ? (s.life ?? '') : ''}${dim}<rect x="${L}" y="${T}" width="${R - L}" height="${B - T}" fill="url(#${glow})"/></g>${frame(rank)}</svg>`;
}
