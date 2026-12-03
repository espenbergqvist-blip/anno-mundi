/**
 * Phase 13a: the event-picture data schema (packages/sim) and the drawing code (packages/ui)
 * list the same scenes, settings, faiths, ships and motifs. ui may not import sim, so the
 * cross-check lives here.
 */
import { describe, expect, it } from 'vitest';
import { EventPictureSchema } from '@anno/sim';
import {
  ART_FAITHS,
  ART_SETTINGS,
  EVENT_SCENES,
  SCENE_MOTIFS,
  SHIP_KINDS,
} from '../../packages/ui/src/illustrations/settings.ts';

describe('event picture schema', () => {
  it('lists the same scenes, settings, faiths, ships and motifs as the drawing code', () => {
    const shape = EventPictureSchema.shape;
    expect([...shape.scene.options].sort()).toEqual([...EVENT_SCENES].sort());
    expect([...shape.setting.options].sort()).toEqual([...ART_SETTINGS].sort());
    expect([...shape.faith.unwrap().options].sort()).toEqual([...ART_FAITHS].sort());
    expect([...shape.ship.unwrap().options].sort()).toEqual([...SHIP_KINDS].sort());
    expect([...shape.motif.unwrap().options].sort()).toEqual([...SCENE_MOTIFS].sort());
  });
});
