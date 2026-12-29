import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { eventPictureSvg } from './illustration.ts';
import { EVENT_LOOK } from './lights.ts';
import { SCENES } from './scenes.ts';
import {
  ART_FAITHS,
  ART_SETTINGS,
  EVENT_SCENES,
  SCENE_MOTIFS,
  SHIP_KINDS,
  SETTING_STYLE,
  type EventPicture,
} from './settings.ts';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '../../../..');
const read = (p: string) => JSON.parse(readFileSync(join(ROOT, p), 'utf8')) as unknown;
const realm = (read('data/events/realm_events.json') as { id: string; title: string }[]).map(
  (e) => e.id,
);
const world = (read('data/events/world_events.json') as { id: string; title: string }[]).map(
  (e) => e.id,
);
const pictures = read('data/presentation/event_pictures.json') as EventPicture[];
const byEvent = new Map(pictures.map((p) => [p.event, p]));

describe('event pictures (Phase 13a)', () => {
  it('every realm event and world event has exactly one picture', () => {
    const missing = [...realm, ...world].filter((id) => !byEvent.has(id));
    expect(missing).toEqual([]);
    expect(byEvent.size).toBe(pictures.length);
    const events = new Set([...realm, ...world]);
    expect(pictures.filter((p) => !events.has(p.event)).map((p) => p.event)).toEqual([]);
  });

  it('every picture names a known scene, setting, faith, ship and motif', () => {
    for (const p of pictures) {
      expect(EVENT_SCENES, p.event).toContain(p.scene);
      expect(ART_SETTINGS, p.event).toContain(p.setting);
      if (p.faith) expect(ART_FAITHS, p.event).toContain(p.faith);
      if (p.ship) expect(SHIP_KINDS, p.event).toContain(p.ship);
      if (p.motif) expect(SCENE_MOTIFS, p.event).toContain(p.motif);
    }
  });

  it('every scene has a template and every setting a style', () => {
    expect(Object.keys(SCENES).sort()).toEqual([...EVENT_SCENES].sort());
    expect(Object.keys(SETTING_STYLE).sort()).toEqual([...ART_SETTINGS].sort());
  });

  it('draws every event picture as valid SVG without NaN, the same every time', () => {
    for (const p of pictures) {
      const a = eventPictureSvg(p, 420, p.event);
      expect(a, p.event).toMatch(/^<svg [^>]*viewBox="0 0 420 200"/);
      expect(a, p.event).not.toContain('NaN');
      expect(a, p.event).not.toContain('undefined');
      // A negative length written after a minus sign ("h--8") is not a number to the browser.
      expect(a, p.event).not.toContain('--');
      expect(eventPictureSvg(p, 420, p.event)).toBe(a);
    }
  });

  // (Thousands of drawings: on a busy computer they take longer than the usual five seconds.)
  it('draws every scene in every setting without NaN', { timeout: 30_000 }, () => {
    for (const scene of EVENT_SCENES)
      for (const setting of ART_SETTINGS) {
        const svg = eventPictureSvg({ event: `t_${scene}_${setting}`, scene, setting });
        expect(svg, `${scene}/${setting}`).not.toContain('NaN');
        expect(svg, `${scene}/${setting}`).not.toContain('undefined');
        expect(svg, `${scene}/${setting}`).not.toContain('--');
      }
  });

  it('tells the events apart by drawing, not by colour (Phase 19, W13)', () => {
    /** The drawing alone: no ids, no colours, no strengths of tone. */
    const drawing = (svg: string) =>
      svg
        .replace(/ id="[^"]*"/g, '')
        .replace(/url\(#[^)]*\)|href="#[^"]*"/g, '')
        .replace(/#[0-9a-f]{3,8}\b/gi, '')
        .replace(/ (?:[a-z]+-)?opacity="[^"]*"/g, '');
    const seen = new Map<string, string>();
    for (const p of pictures) {
      const d = drawing(eventPictureSvg(p, 420, p.event));
      expect(seen.get(d), `${p.event} is drawn like`).toBeUndefined();
      seen.set(d, p.event);
    }
    // The same scene with the same subject is one composition.
    const byComposition = new Map<string, EventPicture[]>();
    for (const p of pictures) {
      const key = `${p.scene}/${p.motif ?? ''}`;
      byComposition.set(key, [...(byComposition.get(key) ?? []), p]);
    }
    expect(new Set(pictures.map((p) => p.scene)).size).toBeGreaterThanOrEqual(100);
    for (const [key, list] of byComposition) {
      expect(list.length, key).toBeLessThanOrEqual(3);
      // Those that share one lie in different regions.
      expect(new Set(list.map((p) => p.setting)).size, key).toBe(list.length);
    }
  });

  it('sets light and weather only for events that exist', () => {
    expect(Object.keys(EVENT_LOOK).filter((id) => !byEvent.has(id))).toEqual([]);
  });

  it('gives each picture its own ids, so several can share a page', () => {
    const a = eventPictureSvg(byEvent.get(realm[0]!)!);
    const b = eventPictureSvg(byEvent.get(realm[1]!)!);
    const ids = (s: string) => new Set([...s.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
    const shared = [...ids(a)].filter((x) => ids(b).has(x));
    expect(shared).toEqual([]);
  });
});
