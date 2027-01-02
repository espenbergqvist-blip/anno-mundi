/**
 * The towns' models on the 3D map: which are built, shown, renewed and let go (display only).
 * Speed pass 5: they are worked out beside the page (townMaker.ts, townWorker.ts); here the finished
 * ones are put on the map, a few in each picture. A town that is to look different stays as it was
 * until its new model is there.
 *
 * Each town has two models: the whole one, and a plainer one of half the faces for far away, where
 * the difference is smaller than a point of the screen (plainer.ts). Only the one for its distance is
 * built, so that zooming out fills the view sooner; the other stands in for it until it is there.
 */
import * as THREE from 'three';
import type { Marker } from '@anno/render';
import { TownMaker, type TownMakerNeeds } from './townMaker.ts';
import { townDetail, townObject } from './townModel.ts';
import type { TownShape } from './settlements.ts';

/** A town's model as it stands on the map. */
interface Model {
  object: THREE.Object3D;
  /** The look it was built for (see `Town`). */
  look: number;
  corners: number;
  /** The first and the last year in which its famous buildings stand as they do in it. */
  years: readonly [first: number, last: number];
  /** Whether its finest things are drawn. */
  fine: boolean;
}

export interface Town {
  readonly obj: THREE.Object3D;
  readonly x: number;
  readonly z: number;
  y: number;
  /** Names how the town is to look now. No two towns, and no two looks of one, share a number. */
  look: number;
  /** Its models; each may be lacking, or of an earlier look. */
  whole: Model | null;
  plain: Model | null;
  /** Which of them it is to show at its distance. */
  far: boolean;
}

/** A town that lacks the model it is to show, or has only an old one. */
export interface TownWish {
  /** Its look and which model of it, which its order goes by. */
  readonly key: number;
  readonly town: Town;
  readonly look: number;
  readonly far: boolean;
  /** Whether another model of it stands meanwhile, and its distance from the place looked at. */
  readonly old: boolean;
  readonly d: number;
}

/** What the towns must know of the picture about to be drawn. */
export interface TownView {
  /** Whether towns show as models at all (from far away they are signs). */
  models: boolean;
  /** The place looked at, how far the camera is from it, and where the camera is. */
  tx: number;
  tz: number;
  dist: number;
  eye: { readonly x: number; readonly y: number; readonly z: number };
  /** Points of the screen that a tile covers when it is one tile away from the camera. */
  points: number;
  /** The town the player has selected: always shown whole. */
  selected: Town | null | undefined;
  /** Near enough for the finest things (windows, battlements, fences). */
  fine: boolean;
  /** The nearest copy of a place, round the world. */
  wrapX(x: number): number;
  /** Whether this picture has time left for building (it always has for the first thing). */
  timeToBuild(): boolean;
  /** A loading picture hides the map: nobody sees it stand still while much is put on it at once. */
  hidden: boolean;
}

/**
 * Small towns grow a little as the camera draws away, or they would be lost among the fields: by this
 * share, by their size (1 to 6), from the first camera distance to the second.
 */
const GROWS = [0.5, 0.4, 0.24, 0.12, 0.05, 0];
const GROWN: readonly [number, number] = [22, 62];
/** How large a town of this size is drawn at a camera distance (in steps too small to be seen). */
export function townGrowth(tier: number, dist: number): number {
  const t = Math.min(1, Math.max(0, (dist - GROWN[0]) / (GROWN[1] - GROWN[0])));
  const most = GROWS[Math.min(6, Math.max(1, tier)) - 1]!;
  return 1 + Math.round(most * t * t * (3 - 2 * t) * 100) / 100;
}

/**
 * A town is shown in its plainer form where a tile covers fewer points of the screen than this. The
 * two differ there by no more than a town with its finest things from one without them, which the
 * map has always left undrawn from about the same distance on. It is whole again only when it is a
 * little nearer: so nothing changes to and fro at the border.
 */
const FAR_POINTS = 32;
const BACK = 1.12;

/** Corners of towns kept at once (44 bytes each): beyond this, those far from the view are let go. */
const CORNERS_KEPT = 6_500_000;
/**
 * Corners put on the map in one picture (one town always): sending a great city to the graphics chip
 * takes time of its own.
 */
const CORNERS_AT_ONCE = 45_000;
const CORNERS_HIDDEN = 300_000;
/** The same for a page that builds its towns itself, in milliseconds. */
const MS_AT_ONCE = 9;
const MS_HIDDEN = 40;

export class Towns {
  private readonly maker: TownMaker<TownWish>;
  private readonly ground: (x: number, z: number) => number;
  /** Screenshots: all towns whole, or all plain (null: by their distance). */
  only: 'whole' | 'plain' | null = null;
  private looks = 0;
  private corners = 0;
  private standing = 0;

  constructor(
    needs: TownMakerNeeds<TownWish> & {
      /** The height of the ground a town is measured from. */
      ground(x: number, z: number): number;
    },
  ) {
    this.maker = new TownMaker(needs);
    this.ground = needs.ground;
  }

  /** A town at a place of the map, still without its model. */
  add(obj: THREE.Object3D, x: number, y: number, z: number): Town {
    return { obj, x, y, z, look: ++this.looks, whole: null, plain: null, far: false };
  }

  /** The town is to look different. Until its new model is built it stays as it is. */
  renew(t: Town): void {
    t.look = ++this.looks;
  }

  /** Lets a town's models go (they are built again when the camera is near). */
  drop(t: Town): void {
    t.look = ++this.looks;
    this.remove(t, 'whole');
    this.remove(t, 'plain');
  }

  /** The year is another: famous buildings may have been raised, or stand no longer. */
  yearIs(all: Iterable<Town>, now: number): void {
    for (const t of all) {
      const m = t.whole?.look === t.look ? t.whole : t.plain;
      // (One that has no model of its present look may just be on order, as of the year before.)
      if (m?.look !== t.look || now < m.years[0] || now > m.years[1]) this.renew(t);
    }
  }

  /**
   * Moves the towns to the copy of the world in view, and has those near it built, the nearest
   * first. Returns how many models it put on the map.
   */
  place(all: Iterable<Town>, v: TownView): number {
    const wishes: TownWish[] = [];
    const reach = v.dist * 1.6 + 12;
    for (const t of all) {
      // Speed pass 3: a marker's matrix is worked out again only when it moves to another copy of
      // the world (three.js recomposed all 1,500 every frame), and only markers with a model built
      // are shown (an empty one draws nothing, but three.js visited it every frame).
      const x = v.wrapX(t.x);
      if (t.obj.position.x !== x) {
        t.obj.position.x = x;
        t.obj.updateMatrix();
      }
      t.obj.visible = v.models && (t.whole ?? t.plain) !== null;
      if (!v.models) continue;
      const size = v.points / Math.hypot(x - v.eye.x, t.y - v.eye.y, t.z - v.eye.z);
      t.far = this.only
        ? this.only === 'plain'
        : t !== v.selected && size < (t.far ? FAR_POINTS * BACK : FAR_POINTS);
      if ((t.far ? t.plain : t.whole)?.look !== t.look) {
        const d = Math.hypot(x - v.tx, t.z - v.tz);
        const { look, far } = t;
        if (d < reach)
          wishes.push({ key: look * 2 + Number(far), town: t, look, far, old: t.obj.visible, d });
      }
      if (t.obj.visible) {
        this.show(t, v.fine);
        const marker = t.obj.userData['marker'] as Marker | undefined;
        const size = townGrowth(marker?.look?.tier ?? 2, v.dist);
        for (const m of [t.whole, t.plain])
          if (m && m.object.scale.x !== size) {
            m.object.scale.setScalar(size);
            m.object.updateMatrix();
          }
      }
    }
    wishes.sort((a, b) => Number(a.old) - Number(b.old) || a.d - b.d);
    this.maker.want(wishes);
    let n = 0;
    let corners = 0;
    const [most, ms] = v.hidden ? [CORNERS_HIDDEN, MS_HIDDEN] : [CORNERS_AT_ONCE, MS_AT_ONCE];
    const began = performance.now();
    for (;;) {
      if (this.maker.onPage) {
        // Speed pass 4: the next town is begun only if it should be done in good time (two big
        // ones held a picture up for 40 ms), and after the ground if that took its share.
        const spent = performance.now() - began;
        if (n === 0 ? !v.timeToBuild() : corners > most || spent + spent / n > ms) break;
      } else if (corners > most) break;
      const next = this.maker.take();
      if (!next) break;
      n++;
      corners += this.put(next.want, next.shape, v.fine);
    }
    this.trim(all, v, reach);
    return n;
  }

  /** Whether the next picture has more to put on the map. */
  get more(): boolean {
    return this.maker.more;
  }
  /** Nobody can build towns, for now. */
  get lacking(): boolean {
    return this.maker.lacking;
  }
  /** Tests and tools: towns in view still to be built, and models standing. */
  get count(): { waiting: number; standing: number } {
    return { waiting: this.maker.waiting, standing: this.standing };
  }

  /** The map is closed: ends the worker. */
  dispose(): void {
    this.maker.dispose();
  }

  /** Shows the model for the town's distance: if that is lacking or old, the other, unless that is old too. */
  private show(t: Town, fine: boolean): void {
    const [own, other] = t.far ? [t.plain, t.whole] : [t.whole, t.plain];
    const m = own && (own.look === t.look || other?.look !== t.look) ? own : other!;
    if (own) own.object.visible = own === m;
    if (other) other.object.visible = other === m;
    if (m.fine === fine) return;
    m.fine = fine;
    townDetail(m.object, fine);
  }

  /** Puts a finished model on the map in the place of the old one. Returns its corners. */
  private put({ town: t, look, far }: TownWish, s: TownShape, fine: boolean): number {
    const kind = far ? 'plain' : 'whole';
    this.remove(t, kind);
    const object = townObject(s);
    object.traverse((k) => {
      // (Towns stand still: their places are worked out once.)
      k.updateMatrix();
      k.matrixAutoUpdate = false;
      if (!(k instanceof THREE.Mesh)) return;
      // Nothing reads a town's shape again once the graphics chip has it: free the copy.
      for (const a of Object.values((k.geometry as THREE.BufferGeometry).attributes))
        (a as THREE.BufferAttribute).onUpload(function (this: { array: unknown }) {
          this.array = null;
        } as unknown as () => void);
    });
    const m: Model = {
      object,
      look,
      corners: s.wave.length,
      years: s.years,
      fine: !fine,
    };
    // (A river that moved beside it raised or lowered the ground the model is measured from.)
    const y = this.ground(t.x, t.z);
    if (y !== t.y) {
      t.y = y;
      t.obj.position.y = y;
      t.obj.updateMatrix();
    }
    if (!t.whole && !t.plain) this.standing++;
    t[kind] = m;
    t.obj.add(object);
    t.obj.visible = true;
    this.corners += m.corners;
    // The other model, if it is of an earlier look, is never shown again.
    const other = far ? 'whole' : 'plain';
    if (t[other]?.look !== look) this.remove(t, other);
    this.show(t, fine);
    return m.corners;
  }

  private remove(t: Town, kind: 'whole' | 'plain'): void {
    const m = t[kind];
    if (!m) return;
    t[kind] = null;
    t.obj.remove(m.object);
    m.object.traverse((k) => {
      if (k instanceof THREE.Mesh) (k.geometry as THREE.BufferGeometry).dispose();
    });
    this.corners -= m.corners;
    if (!t.whole && !t.plain) this.standing--;
  }

  /**
   * Lets models go when there are too many: first those that are not shown at their town's distance,
   * then those of the towns farthest from the view.
   */
  private trim(all: Iterable<Town>, v: TownView, reach: number): void {
    if (this.corners <= CORNERS_KEPT) return;
    const enough = CORNERS_KEPT * 0.8;
    const away = [...all]
      .filter((t) => t.whole ?? t.plain)
      .map((t) => ({ t, d: Math.hypot(v.wrapX(t.x) - v.tx, t.z - v.tz) }))
      .sort((a, b) => b.d - a.d);
    for (const { t } of away) {
      if (this.corners <= enough) return;
      if (t.whole && t.plain) this.remove(t, t.far ? 'whole' : 'plain');
    }
    for (const { t, d } of away) {
      if (this.corners <= enough || d < reach * 1.15) return;
      this.remove(t, 'whole');
      this.remove(t, 'plain');
    }
  }
}
