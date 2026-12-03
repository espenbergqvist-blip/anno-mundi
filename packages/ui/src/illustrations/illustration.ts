/**
 * Event pictures (Phase 13a, brief v3 Pillar C item 4): every realm event and world event gets
 * an illustration in the illuminated-manuscript style of portrait style A, drawn here in code
 * from a scene template, a regional setting and a few details (data/presentation/
 * event_pictures.json). The same event always gets the same picture: small variations are
 * seeded from the event id. Display only; no image files, no downloaded or generated art.
 */
import { esc, hashString, seeded } from '../portraits/color.ts';
import { Pen } from '../portraits/pen.ts';
import { H, INK, W, X0, X1, Y0, Y1, corners, frame, type Ctx } from './kit.ts';
import { SCENES } from './scenes.ts';
import { SETTING_STYLE, type EventPicture } from './settings.ts';

export {
  ART_FAITHS,
  ART_SETTINGS,
  EVENT_SCENES,
  SCENE_MOTIFS,
  SHIP_KINDS,
  type EventPicture,
} from './settings.ts';

/** The picture as a standalone SVG string, `width` pixels wide (aspect 420 : 200). */
export function eventPictureSvg(pic: EventPicture, width = 420, label = ''): string {
  const uid = `ev${hashString(pic.event).toString(36)}`;
  const p = new Pen('A', uid);
  const c: Ctx = {
    p,
    s: SETTING_STYLE[pic.setting],
    setting: pic.setting,
    pic,
    r: seeded(hashString(`${pic.event}|picture`)),
  };
  const body = SCENES[pic.scene](c);
  const clip = p.id('clip');
  const height = Math.round((width * H) / W);
  const aria = label ? ` aria-label="${esc(label)}"` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${width}" height="${height}" role="img"${aria}><defs><clipPath id="${clip}"><rect x="${X0}" y="${Y0}" width="${X1 - X0}" height="${Y1 - Y0}"/></clipPath>${p.defs.join('')}</defs>${frame(c)}<g clip-path="url(#${clip})">${body}</g><rect x="${X0}" y="${Y0}" width="${X1 - X0}" height="${Y1 - Y0}" fill="none" stroke="${INK}" stroke-width="0.8"/>${corners(c)}</svg>`;
}
