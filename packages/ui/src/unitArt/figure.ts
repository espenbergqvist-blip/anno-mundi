/**
 * Puts a soldier together from a look: things on the back, legs, dress, face, headgear, arms,
 * weapon and shield. The figure stands with its feet at y = 75 and its head round (0, 0).
 */
import { mix, pickOf } from '../portraits/color.ts';
import { BACK, BODIES, FRONT, legs } from './bodies.ts';
import { face, hairBack, HEAD_ADD, HEADS, type FaceLook } from './heads.ts';
import { at, PIGMENT as P, type Ink } from './ink.ts';
import type { Look, Part } from './look.ts';
import { SHIELDS } from './shields.ts';
import { WEAPONS } from './weapons.ts';

export interface FigureOpts {
  /** Highest point of long weapons. */
  top: number;
  /** Draw the legs (cards). */
  full?: boolean;
  /** On a mount: weapon and shield both on the left, clear of the animal's head. */
  mounted?: boolean;
  /** Second and third men of a group wear other beards. */
  vary?: number;
  r: () => number;
}

const VARY_BEARD = ['beard', 'moustache', 'stubble', 'clean', 'goatee'];
/** Where the first man goes clean-shaven (as in most of the Americas), so do the others. */
const BEARDED = ['beard', 'moustache', 'stubble', 'goatee', 'droop'];
/** Kept for every man of a unit: they belong to its look. */
const KEEP = ['long', 'braids', 'curls', 'lock', 'paint', 'stripe', 'brow', 'ink', 'bald'];
const UNDER = ['av', 'lamav', 'quiltav', 'scarf'];

function faceLook(l: Look, o: { r: () => number; vary?: number }): FaceLook {
  const marks =
    o.vary && l.marks.some((m) => BEARDED.includes(m))
      ? [...l.marks.filter((m) => KEEP.includes(m)), pickOf(o.r, VARY_BEARD)]
      : l.marks;
  return { skin: pickOf(o.r, l.skin), hair: pickOf(o.r, l.hair), marks, paint: l.paint };
}

/** Face and headgear only, for crews seen over a ship's side. */
export function headOnly(k: Ink, l: Look, o: { r: () => number; vary?: number }): string {
  return withFace(k, l, faceLook(l, o));
}

function withFace(k: Ink, l: Look, fl: FaceLook): string {
  const h = HEADS[l.head.name] ?? HEADS.hair!;
  const a = l.head.a ?? h.a;
  const b = l.head.b ?? h.b;
  const add = (p: Part) =>
    HEAD_ADD[p.name]?.(
      k,
      p.a ?? (p.name === 'av' ? P.mail! : p.name === 'cheeks' ? a : P.red!),
      h.top ?? -11,
    ) ?? '';
  return (
    face(k, fl, h.hair === true) +
    l.headAdds
      .filter((p) => UNDER.includes(p.name))
      .map(add)
      .join('') +
    h.front(k, a, b) +
    l.headAdds
      .filter((p) => !UNDER.includes(p.name))
      .map(add)
      .join('')
  );
}

export function figure(k: Ink, l: Look, o: FigureOpts): string {
  const fl = faceLook(l, o);
  const body = BODIES[l.body.name] ?? BODIES.tunic!;
  const ba = l.body.a ?? body.a;
  const bb = l.body.b ?? body.b;
  const skin = fl.skin;
  const sleeve = {
    a: ba,
    b: bb,
    skin,
    mail: P.mail!,
    steel: P.steel!,
    lam: P.iron!,
    white: P.white!,
  }[body.arm];
  const head = HEADS[l.head.name] ?? HEADS.hair!;
  const arm = (d1: string, d2: string, hx: number, hy: number): string =>
    (body.fore || body.arm === 'skin'
      ? k.limb(d2, skin, body.arm === 'skin' ? 4.2 : 3.6) +
        k.limb(d1, sleeve, body.arm === 'skin' ? 4.6 : 5.4)
      : k.limb(`${d1}${d2.slice(d2.indexOf('L'))}`, sleeve, 5)) +
    k.c(hx, hy, 2.4, body.arm === 'steel' ? P.iron! : skin);

  let back = '';
  let front = '';
  k.cut = o.full ? 999 : 33;
  for (const w of l.worn) {
    const fb = BACK[w.name];
    if (fb) back += fb(k, w.a ?? P.hide!, w.em);
    else front += FRONT[w.name]?.(k, w.a ?? P.gold!, w.em) ?? '';
  }

  k.cut = 999;

  // What each hand holds.
  const wp = l.weapon && WEAPONS[l.weapon.name];
  const op = l.other && WEAPONS[l.other.name];
  let leftThing =
    wp?.side === 'L'
      ? { w: wp, a: l.weapon!.a }
      : op?.side === 'L'
        ? { w: op, a: l.other!.a }
        : undefined;
  let rightThing = wp?.side === 'R' ? { w: wp, a: l.weapon!.a } : undefined;
  let bowLeft = '';
  if (o.mounted && rightThing) {
    bowLeft = at(-19.6, 2, rightThing.w.draw(k, o.top, P.red!));
    rightThing = undefined;
    leftThing = undefined;
  }
  let left: string;
  if (leftThing) {
    const p = leftThing.w.pose;
    left = at(-18, 0, leftThing.w.draw(k, o.top, leftThing.a ?? P.red!));
    left +=
      p === 'raise'
        ? arm('M-12.4 15.6L-20.4 20', 'M-20.4 20L-18.2 9', -18, 7.6)
        : arm('M-12.4 15.6L-16.6 27', 'M-16.6 27L-18 21', -18, 19.4);
    if (p === 'two' && !l.shield && !rightThing)
      left += arm('M12.4 15.6L13.4 27', 'M13.4 27L-13 30.6', -16.6, 30.6);
  } else if (bowLeft) left = bowLeft + arm('M-12.4 15.6L-20 20', 'M-20 20L-17.4 11', -16.8, 9.4);
  else if (rightThing?.w.pose === 'port')
    left = arm('M-12.4 15.6L-13.6 27', 'M-13.6 27L9 30.6', 12.4, 30.6);
  else left = arm('M-12.4 15.6L-17 27', 'M-17 27L-16 37', -15.8, 39);

  let right = '';
  const twoHanded = leftThing?.w.pose === 'two' && !l.shield && !rightThing;
  if (rightThing) {
    const aim = rightThing.w.pose === 'aim';
    const draw = at(
      aim ? 17.4 : 15,
      aim ? 0 : 4,
      rightThing.w.draw(k, o.top, rightThing.a ?? P.red!),
    );
    right =
      draw +
      (aim
        ? arm('M12.4 15.6L19.4 21', 'M19.4 21L18 10', 17.8, 8.4)
        : arm('M12.4 15.6L18.6 28', 'M18.6 28L16 23', 15.2, 21.6));
  } else if (!twoHanded && !(o.mounted && (l.shield || !o.full)))
    right = l.shield
      ? arm('M12.4 15.6L17 26', 'M17 26L13 30', 12, 31)
      : arm('M12.4 15.6L17 27', 'M17 27L15.6 38', 15.4, 40);
  if (l.shield) {
    const s = SHIELDS[l.shield.name] ?? SHIELDS.round!;
    const art = s.draw(k, l.shield.a ?? s.a, l.shield.b ?? s.b, l.shield.em);
    right += rightThing ? '' : o.mounted ? at(-13, 27, art, 0.94) : at(12.6, 20.4, art);
    // A standing shield for a bowman stands before him.
    if (rightThing) left += at(-10.6, 30, art, 0.92);
  }

  const hose =
    body.legs === 'hose' || body.legs === 'wraps'
      ? mix(bb, '#5a4a3a', 0.45)
      : body.legs === 'wide'
        ? mix(ba, '#e8dcc0', 0.35)
        : mix(ba, '#3a2a20', 0.4);
  const h = head.back?.(k, l.head.a ?? head.a, l.head.b ?? head.b) ?? '';
  k.cut = o.full ? 999 : 33;
  const dress = body.draw(k, ba, bb, skin, l.body.em) + front;
  k.cut = 999;
  return (
    back +
    hairBack(k, fl) +
    h +
    (o.full && !o.mounted ? legs(k, body.legs, hose, skin) : '') +
    k.s('M-3.4 5V12Q0 15 3.4 12V5Z', mix(skin, '#5a2a18', 0.2)) +
    dress +
    left +
    withFace(k, l, fl) +
    right
  );
}
