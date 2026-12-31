/**
 * The names of realms and places on the 2D map (owner request, 31 December 2026): the same layout
 * as on the 3D map (mapNames.ts). Each name is painted once, when it is first seen, and is then one
 * picture that grows and fades with the zoom.
 */
import { Container, Sprite, Texture } from 'pixi.js';
import {
  placeNames,
  realmNames,
  shownAt,
  type FitCache,
  type PlacedName,
  type PlaceLabel,
  type RealmNames,
} from './mapNames.ts';
import { advances, drawLetter, fontsReady, pageFonts, type NameFonts } from './nameFonts.ts';
import { pacer } from './pause.ts';
import { forgets } from './same.ts';

const INK = {
  realm: ['#fbf0d2', 'rgba(29,18,10,0.6)'],
  water: ['#d6e8ee', 'rgba(12,36,52,0.55)'],
  land: ['#f0e3c0', 'rgba(36,26,14,0.55)'],
} as const;
/** Pixels per em in the painted pictures. */
const EM = { realm: 40, water: 28, land: 28 } as const;

interface Painted {
  name: PlacedName;
  /** Its box in tiles. */
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  /** One for each copy of the world in view. */
  sprites: Sprite[];
  texture: Texture | null;
}

function boxOf(name: PlacedName): Painted {
  const xs = name.glyphs.map((g) => g.x);
  const ys = name.glyphs.map((g) => g.y);
  const m = name.size;
  return {
    name,
    x0: Math.min(...xs) - m,
    x1: Math.max(...xs) + m,
    y0: Math.min(...ys) - m,
    y1: Math.max(...ys) + m,
    sprites: [],
    texture: null,
  };
}

function paint(p: Painted, fonts: NameFonts): Texture {
  const { name } = p;
  const em = EM[name.style];
  const k = em / name.size;
  const c = document.createElement('canvas');
  c.width = Math.ceil((p.x1 - p.x0) * k);
  c.height = Math.ceil((p.y1 - p.y0) * k);
  const ctx = c.getContext('2d')!;
  const [ink, halo] = INK[name.style];
  ctx.lineJoin = 'round';
  ctx.lineWidth = em * 0.16;
  ctx.fillStyle = ink;
  ctx.strokeStyle = halo;
  for (const how of ['strokeText', 'fillText'] as const)
    for (const g of name.glyphs) {
      ctx.setTransform(1, 0, 0, 1, (g.x - p.x0) * k, (g.y - p.y0) * k);
      ctx.rotate(g.angle);
      drawLetter(ctx, g.ch, name.style, fonts, em, 0, em * 0.35, how);
    }
  const t = Texture.from(c);
  t.source.scaleMode = 'linear';
  return t;
}

export function createNames2d(
  map: { cols: number; rows: number; region: Uint16Array },
  changed: () => void,
) {
  const container = new Container();
  const fits: FitCache = new Map();
  /** The typeface that the fits were measured in. */
  let fitsFor = '';
  let realms: RealmNames | null = null;
  let places: readonly PlaceLabel[] = [];
  /** Undefined until the map has been told what is known: nothing is named before that. */
  let sight: Uint8Array | null | undefined;
  let fonts: NameFonts | null = null;
  let shown: Painted[] = [];
  let on = true;
  /** Counts the changes: work for an older state of the map ends. */
  let turn = 0;

  function clear(): void {
    for (const p of shown) {
      for (const s of p.sprites) s.destroy();
      p.texture?.destroy(true);
    }
    shown = [];
  }

  async function renew(): Promise<void> {
    const mine = ++turn;
    if (!realms || !on || sight === undefined) return;
    const f = pageFonts();
    await fontsReady(f);
    if (mine !== turn) return;
    if (fitsFor !== f.display) fits.clear();
    fitsFor = f.display;
    const { inSteps } = pacer(() => mine !== turn);
    const adv = advances(f);
    const names = await inSteps(realmNames(map, realms, sight, adv, fits));
    const all = [...names, ...placeNames(map, places, names, sight, adv)];
    clear();
    fonts = f;
    shown = all.map(boxOf);
    changed();
  }
  // (Work that is no longer wanted ends with an error, which says nothing.)
  const again = () => void renew().catch(() => {});

  return {
    container,
    set(r: RealmNames, p: readonly PlaceLabel[]): void {
      realms = r;
      places = p;
      again();
    },
    setSight(now: Uint8Array | null): void {
      if (forgets(sight ?? null, now)) {
        clear();
        changed();
      }
      sight = now;
      again();
    },
    setOn(now: boolean): void {
      if (on === now) return;
      on = now;
      container.visible = on;
      again();
      changed();
    },
    /** Places the names in sight (tiles `left` to `right`, `top` to `bottom`) at this zoom. */
    layout(
      range: { left: number; right: number; top: number; bottom: number },
      originX: number,
      ppt: number,
    ): void {
      if (!on || !fonts) return;
      for (const p of shown) {
        const alpha = shownAt(p.name.band, ppt) * (p.name.style === 'realm' ? 1 : 0.86);
        let n = 0;
        if (alpha > 0.01 && p.y1 > range.top && p.y0 < range.bottom) {
          const first = Math.ceil((range.left - p.x1) / map.cols) * map.cols;
          for (let dx = first; p.x0 + dx < range.right; dx += map.cols) {
            p.texture ??= paint(p, fonts);
            let s = p.sprites[n++];
            if (!s) {
              s = new Sprite(p.texture);
              p.sprites.push(s);
              container.addChild(s);
            }
            s.visible = true;
            s.alpha = alpha;
            s.position.set((p.x0 + dx - originX) * ppt, p.y0 * ppt);
            s.width = (p.x1 - p.x0) * ppt;
            s.height = (p.y1 - p.y0) * ppt;
          }
        }
        for (; n < p.sprites.length; n++) p.sprites[n]!.visible = false;
      }
    },
    /** For tests: the names now on the map. */
    placed: () => (on ? shown.map((p) => p.name) : []),
    destroy(): void {
      turn++;
      clear();
    },
  };
}
