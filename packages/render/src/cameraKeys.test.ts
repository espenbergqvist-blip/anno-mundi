/** Speed pass 5: which camera keys are held down, whatever they are let go with. */
import { describe, expect, it } from 'vitest';
import { HeldKeys, type CameraKey } from './cameraKeys.ts';

const key = (key: string | undefined, code?: string) => ({ key, code }) as KeyboardEvent;
const ALL: CameraKey[] = ['panUp', 'panLeft', 'zoomIn', 'rotateLeft', 'tiltUp'];
const held = (keys: HeldKeys) => ALL.filter((k) => keys.has(k));

describe('the camera keys held down', () => {
  it('are known by their place, not by the sign they give', () => {
    const keys = new HeldKeys();
    // Option and 8 on a Nordic, German or French keyboard; Option is let go first.
    keys.down(key('[', 'Digit8'), 'rotateLeft');
    keys.up(key('Alt', 'AltLeft'));
    expect(held(keys)).toEqual(['rotateLeft']);
    keys.up(key('8', 'Digit8'));
    expect(keys.size).toBe(0);
    // Option pressed while W is down, and let go after it.
    keys.down(key('w', 'KeyW'), 'panUp');
    keys.up(key('∑', 'KeyW'));
    expect(keys.size).toBe(0);
  });

  it('count twice when two keys for the same are down', () => {
    const keys = new HeldKeys();
    keys.down(key('a', 'KeyA'), 'panLeft');
    keys.down(key('ArrowLeft', 'ArrowLeft'), 'panLeft');
    // (Held down, a key is heard of again and again.)
    keys.down(key('a', 'KeyA'), 'panLeft');
    keys.up(key('a', 'KeyA'));
    expect(held(keys)).toEqual(['panLeft']);
    keys.up(key('ArrowLeft', 'ArrowLeft'));
    expect(held(keys)).toEqual([]);
  });

  it('end all together with Command, and when the window loses the focus', () => {
    const keys = new HeldKeys();
    for (const end of [() => keys.up(key('Meta', 'MetaLeft')), () => keys.clear()]) {
      keys.down(key('w', 'KeyW'), 'panUp');
      keys.down(key('PageUp', 'PageUp'), 'tiltUp');
      expect(held(keys)).toEqual(['panUp', 'tiltUp']);
      end();
      expect(held(keys)).toEqual([]);
    }
  });

  it('are known by their sign where the browser names no place', () => {
    const keys = new HeldKeys();
    keys.down(key('A', ''), 'panLeft');
    keys.up(key('a', ''));
    expect(keys.size).toBe(0);
    // (A field that the browser fills in by itself sends a key without a name.)
    keys.down(key('a', 'KeyA'), 'panLeft');
    keys.up(key(undefined));
    expect(held(keys)).toEqual(['panLeft']);
  });
});
