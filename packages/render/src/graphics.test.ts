import { describe, expect, it } from 'vitest';
import { drawnPlainly, sharpness, softwareDrawn } from './graphics.ts';

/** A drawing context that gives a name for what it draws with. */
const context = (unmasked: string | null, plain = '') => ({
  RENDERER: 1,
  getExtension: (() => (unmasked === null ? null : { UNMASKED_RENDERER_WEBGL: 2 })) as never,
  getParameter: (p: number) => (p === 2 ? unmasked : plain),
});

describe('how finely the 2D map is drawn (speed pass 5)', () => {
  it('plainly at Low, and at Automatic without a graphics chip', () => {
    const asked: string[] = [];
    const on = (answer: boolean) => () => {
      asked.push('asked');
      return answer;
    };
    expect(drawnPlainly('low', on(false))).toBe(true);
    expect(drawnPlainly('high', on(true))).toBe(false);
    expect(drawnPlainly('medium', on(true))).toBe(false);
    // The browser is asked only when its answer decides.
    expect(asked).toEqual([]);
    expect(drawnPlainly('auto', on(true))).toBe(true);
    expect(drawnPlainly('auto', on(false))).toBe(false);
    expect(asked).toHaveLength(2);
  });

  it('one image point per screen point then, and at most four otherwise', () => {
    expect([1, 1.5, 2, 3].map((ratio) => sharpness(true, ratio))).toEqual([1, 1, 1, 1]);
    expect([1, 1.5, 2, 3].map((ratio) => sharpness(false, ratio))).toEqual([1, 1.5, 2, 2]);
    // A page made smaller in the browser has fewer; a browser that does not say has one.
    expect(sharpness(true, 0.8)).toBe(0.8);
    expect(sharpness(false, 0)).toBe(1);
  });

  it('knows the browsers that draw on the processor by what they say', () => {
    for (const name of [
      'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)',
      'llvmpipe (LLVM 15.0.7, 256 bits)',
      'ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11 vs_5_0 ps_5_0)',
      'Apple Software Renderer',
    ])
      expect(softwareDrawn(context(name))).toBe(true);
    for (const name of [
      'ANGLE (Apple, ANGLE Metal Renderer: Apple M4, Unspecified Version)',
      'ANGLE (Intel, Intel(R) UHD Graphics 620 (0x00005917) Direct3D11 vs_5_0 ps_5_0, D3D11)',
      'Mali-G78',
      '',
    ])
      expect(softwareDrawn(context(name))).toBe(false);
    // Without the long name, the short one decides.
    expect(softwareDrawn(context(null, 'llvmpipe'))).toBe(true);
    expect(softwareDrawn(context(null, 'WebKit WebGL'))).toBe(false);
  });
});
