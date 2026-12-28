/**
 * Event pictures (Phase 13a, brief v3 Pillar C item 4): every realm event and world event gets
 * an illustration in the illuminated-manuscript style of portrait style A, drawn here in code
 * from a scene template, a regional setting and a few details (data/presentation/
 * event_pictures.json). The same event always gets the same picture: small variations are
 * seeded from the event id. Display only; no image files, no downloaded or generated art.
 */
import { esc, hashString, seeded } from '../portraits/color.ts';
import { Pen } from './pen.ts';
import { H, INK, W, X0, X1, Y0, Y1, corners, frame, type Ctx } from './kit.ts';
import { SCENES } from './scenes.ts';
import { EVENT_LOOK } from './lights.ts';
import { lightOver } from './sceneKit.ts';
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
  const p = new Pen(uid);
  const look = EVENT_LOOK[pic.event];
  const style = SETTING_STYLE[pic.setting];
  const c: Ctx = {
    p,
    s: look?.sky ? { ...style, sky: look.sky } : style,
    setting: pic.setting,
    pic,
    r: seeded(hashString(`${pic.event}|picture`)),
  };
  const scene = SCENES[pic.scene](c);
  // The hour and the weather of this event, if it has any of its own.
  const body = look?.light ? scene + lightOver(c, look.light) : scene;
  const clip = p.id('clip');
  // Phase 18e: one light over the whole scene, from the upper left, falling away at the corners.
  const glow = p.id('glow');
  p.defs.push(
    `<radialGradient id="${glow}" cx="0.36" cy="0.18" r="0.95"><stop offset="0" stop-color="#fff4d0" stop-opacity="0.26"/><stop offset="0.45" stop-color="#fff4d0" stop-opacity="0"/><stop offset="1" stop-color="#1c0f06" stop-opacity="0.4"/></radialGradient>`,
  );
  const light = `<rect x="${X0}" y="${Y0}" width="${X1 - X0}" height="${Y1 - Y0}" fill="url(#${glow})"/>`;
  const height = Math.round((width * H) / W);
  const aria = label ? ` aria-label="${esc(label)}"` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${width}" height="${height}" role="img"${aria}><defs><clipPath id="${clip}"><rect x="${X0}" y="${Y0}" width="${X1 - X0}" height="${Y1 - Y0}"/></clipPath>${p.defs.join('')}</defs>${frame(c)}<g clip-path="url(#${clip})">${body}${light}</g><rect x="${X0}" y="${Y0}" width="${X1 - X0}" height="${Y1 - Y0}" fill="none" stroke="${INK}" stroke-width="0.8"/>${corners(c)}</svg>`;
}
