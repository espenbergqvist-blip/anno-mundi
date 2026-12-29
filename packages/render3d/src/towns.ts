/**
 * The towns' models on the 3D map: which are built, shown, renewed and let go (display only).
 * Speed pass 5: they are worked out beside the page (townMaker.ts, townWorker.ts); here the finished
 * ones are put on the map, a few in each picture. A town that is to look different stays as it was
 * until its new model is there.
 */
import * as THREE from 'three';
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
  model: Model | null;
}

/** A town whose model is lacking, or out of date. */
export interface TownWish {
  /** Its look, which its order goes by. */
  readonly key: number;
  readonly town: Town;
  /** Whether an older model of it stands meanwhile, and its distance from the place looked at. */
  readonly old: boolean;
  readonly d: number;
}

/** What the towns must know of the picture about to be drawn. */
export interface TownView {
  /** Whether towns show as models at all (from far away they are signs). */
  models: boolean;
  /** The place looked at, and how far the camera is from it. */
  tx: number;
  tz: number;
  dist: number;
  /** Near enough for the finest things (windows, battlements, fences). */
  fine: boolean;
  /** The nearest copy of a place, round the world. */
  wrapX(x: number): number;
  /** Whether this picture has time left for building (it always has for the first thing). */
  timeToBuild(): boolean;
}

/** Corners of towns kept at once (44 bytes each): beyond this, those far from the view are let go. */
const CORNERS_KEPT = 6_500_000;
/**
 * Corners put on the map in one picture (one town always): sending a great city to the graphics chip
 * takes time of its own.
 */
const CORNERS_AT_ONCE = 45_000;

export class Towns {
  private readonly maker: TownMaker<TownWish>;
  private readonly ground: (x: number, z: number) => number;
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
    return { obj, x, y, z, look: ++this.looks, model: null };
  }

  /** The town is to look different. Until its new model is built it stays as it is. */
  renew(t: Town): void {
    t.look = ++this.looks;
  }

  /** Lets a town's model go (it is built again when the camera is near). */
  drop(t: Town): void {
    t.look = ++this.looks;
    this.remove(t);
  }

  /** The year is another: famous buildings may have been raised, or stand no longer. */
  yearIs(all: Iterable<Town>, now: number): void {
    for (const t of all) {
      const m = t.model;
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
      if (v.models && t.model?.look !== t.look) {
        const d = Math.hypot(x - v.tx, t.z - v.tz);
        if (d < reach) wishes.push({ key: t.look, town: t, old: t.model !== null, d });
      }
      t.obj.visible = v.models && t.model !== null;
      if (t.obj.visible) this.detail(t.model!, v.fine);
    }
    wishes.sort((a, b) => Number(a.old) - Number(b.old) || a.d - b.d);
    this.maker.want(wishes);
    let n = 0;
    let corners = 0;
    const began = performance.now();
    for (;;) {
      if (this.maker.onPage) {
        // Speed pass 4: the next town is begun only if it should be done in good time (two big
        // ones held a picture up for 40 ms), and after the ground if that took its share.
        const spent = performance.now() - began;
        if (n === 0 ? !v.timeToBuild() : corners > CORNERS_AT_ONCE || spent + spent / n > 9) break;
      } else if (corners > CORNERS_AT_ONCE) break;
      const next = this.maker.take();
      if (!next) break;
      n++;
      corners += this.put(next.want, next.shape, v.fine);
    }
    if (!wishes.length) this.trim(all, v, reach);
    return n;
  }

  /** Whether the next picture has more to put on the map. */
  get more(): boolean {
    return this.maker.more;
  }
  /** Tests and tools: towns in view still to be built, and models standing. */
  get count(): { waiting: number; standing: number } {
    return { waiting: this.maker.waiting, standing: this.standing };
  }

  /** The map is closed: ends the worker. */
  dispose(): void {
    this.maker.dispose();
  }

  private detail(m: Model, fine: boolean): void {
    if (m.fine === fine) return;
    m.fine = fine;
    townDetail(m.object, fine);
  }

  /** Puts a finished model on the map in the place of the old one. Returns its corners. */
  private put({ town: t, key }: TownWish, s: TownShape, fine: boolean): number {
    this.remove(t);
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
      look: key,
      corners: s.wave.length,
      years: s.years,
      fine: !fine,
    };
    this.detail(m, fine);
    // (A river that moved beside it raised or lowered the ground the model is measured from.)
    const y = this.ground(t.x, t.z);
    if (y !== t.y) {
      t.y = y;
      t.obj.position.y = y;
      t.obj.updateMatrix();
    }
    t.model = m;
    t.obj.add(object);
    t.obj.visible = true;
    this.corners += m.corners;
    this.standing++;
    return m.corners;
  }

  private remove(t: Town): void {
    const m = t.model;
    if (!m) return;
    t.model = null;
    t.obj.remove(m.object);
    m.object.traverse((k) => {
      if (k instanceof THREE.Mesh) (k.geometry as THREE.BufferGeometry).dispose();
    });
    this.corners -= m.corners;
    this.standing--;
  }

  /** Lets go of the models farthest from the view when there are too many. */
  private trim(all: Iterable<Town>, v: TownView, reach: number): void {
    if (this.corners <= CORNERS_KEPT) return;
    const far = [...all]
      .filter((t) => t.model)
      .map((t) => ({ t, d: Math.hypot(v.wrapX(t.x) - v.tx, t.z - v.tz) }))
      .sort((a, b) => b.d - a.d);
    for (const { t, d } of far) {
      if (this.corners <= CORNERS_KEPT * 0.8 || d < reach * 1.15) break;
      this.remove(t);
    }
  }
}
