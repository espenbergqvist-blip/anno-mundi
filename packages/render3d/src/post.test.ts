import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { makePost } from './post.ts';

type Target = THREE.WebGLRenderTarget | null;

/** A make-believe renderer that writes down what is drawn, and into what. */
function renderer(errors: () => number = () => 0, antialias = false, apart = true) {
  const kept = new WeakMap<object, Record<string, unknown>>();
  let target: Target = null;
  let asked = 0;
  let lost = false;
  const drawn: { scene: THREE.Object3D; target: Target; frame: unknown }[] = [];
  const get = (o: object) => {
    if (!kept.has(o)) kept.set(o, {});
    return kept.get(o)!;
  };
  const init = (t: THREE.WebGLRenderTarget) => {
    const own = get(t);
    if (own['__webglFramebuffer'] !== undefined) return;
    own['__webglFramebuffer'] = { made: true };
    if (apart) own['__webglMultisampledFramebuffer'] = { made: true };
    t.addEventListener('dispose', function gone() {
      t.removeEventListener('dispose', gone);
      kept.delete(t);
    });
  };
  const r = {
    toneMapping: THREE.NeutralToneMapping,
    properties: { get },
    getContext: () => ({
      getError: () => (asked++, errors()),
      deleteFramebuffer: () => {},
      isContextLost: () => lost,
    }),
    getContextAttributes: () => ({ antialias }),
    getDrawingBufferSize: (v: THREE.Vector2) => v.set(1201, 761),
    initRenderTarget: init,
    setRenderTarget(t: Target) {
      if (t) init(t);
      target = t;
    },
    render(scene: THREE.Object3D) {
      drawn.push({ scene, target, frame: target && get(target)['__webglFramebuffer'] });
    },
  };
  return {
    drawn,
    kept,
    asked: () => asked,
    /** The graphics chip takes everything away, and gives it back empty. */
    lose(on: boolean) {
      lost = on;
      if (!on) for (const d of drawn) if (d.target) kept.delete(d.target);
    },
    renderer: r as unknown as THREE.WebGLRenderer,
  };
}

describe('the finishing passes of the 3D map', () => {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();

  it('draws Low straight onto a canvas that smooths, as ever', () => {
    const f = renderer(() => 0, true);
    const post = makePost(f.renderer, scene, camera, 'low');
    post.setSize(1200, 760, 1);
    post.render();
    post.render();
    expect(f.drawn).toEqual([
      { scene, target: null, frame: null },
      { scene, target: null, frame: null },
    ]);
  });

  it('draws Low once on any other, into a smoothed image merged onto it (speed pass 5)', () => {
    const f = renderer();
    const post = makePost(f.renderer, scene, camera, 'low');
    post.setSize(1200, 760, 1);
    for (let i = 0; i < 3; i++) post.render();
    expect(f.drawn.map((d) => d.scene)).toEqual([scene, scene, scene]);
    const image = f.drawn[0]!.target!;
    expect([image.width, image.height, image.samples]).toEqual([1201, 761, 4]);
    // For three.js it is the screen: the same tone mapping, colours and blending.
    expect((image as { isXRRenderTarget?: boolean }).isXRRenderTarget).toBe(true);
    expect(image.texture.colorSpace).toBe(THREE.SRGBColorSpace);
    expect(image.texture.internalFormat).toBe('RGBA8');
    // Without a frame of its own the merged picture goes to the canvas.
    expect(f.drawn.map((d) => d.frame)).toEqual([null, null, null]);
    const asked = f.asked();
    post.render();
    expect(f.asked()).toBe(asked);
  });

  it('copies the image onto the canvas where the browser refuses that', () => {
    let refuse = false;
    const f = renderer(() => (refuse ? 1282 : 0));
    const post = makePost(f.renderer, scene, camera, 'low');
    post.setSize(1200, 760, 1);
    refuse = true;
    post.render();
    // Drawn anew at once, so that not even the first picture is missing.
    const [first, second, copy] = f.drawn;
    expect(f.drawn.length).toBe(3);
    expect(first!.frame).toBe(null);
    expect(second!.scene).toBe(scene);
    expect(second!.frame).not.toBe(null);
    expect(copy!.scene).not.toBe(scene);
    expect(copy!.target).toBe(null);
    refuse = false;
    f.drawn.length = 0;
    post.render();
    expect(f.drawn.map((d) => [d.scene === scene, d.target === null])).toEqual([
      [true, false],
      [false, true],
    ]);
  });

  it('tries it anew with every new image, and learns nothing from a lost graphics chip', () => {
    let refuse = false;
    const f = renderer(() => (refuse ? 1282 : 0));
    const post = makePost(f.renderer, scene, camera, 'low');
    post.setSize(1200, 760, 1);
    post.render();
    post.render();
    expect(f.drawn.length).toBe(2);
    f.lose(true);
    const asked = f.asked();
    post.render();
    expect([f.drawn.length, f.asked()]).toEqual([2, asked]);
    f.lose(false);
    refuse = true;
    post.render();
    // Drawn, refused, drawn again and copied.
    expect(f.drawn.slice(2).map((d) => d.target === null)).toEqual([false, false, true]);
  });

  it('copies it also where three.js has no frame of its own for the samples', () => {
    const f = renderer(() => 0, false, false);
    const post = makePost(f.renderer, scene, camera, 'low');
    post.setSize(1200, 760, 1);
    for (let i = 0; i < 2; i++) {
      f.drawn.length = 0;
      post.render();
      expect(f.drawn.map((d) => [d.scene === scene, d.target === null])).toEqual([
        [true, false],
        [false, true],
      ]);
      expect(f.drawn[0]!.frame).not.toBe(null);
    }
  });

  it('gives back the images of the level left behind', () => {
    const f = renderer();
    const post = makePost(f.renderer, scene, camera, 'high');
    post.setSize(1200, 760, 1.5);
    post.setDistance(20);
    post.render();
    const high = [...new Set(f.drawn.map((d) => d.target))].filter((t) => t !== null);
    expect(high.length).toBe(3); // (the scene and the two of the contact shade)
    expect(high.every((t) => f.kept.has(t))).toBe(true);
    post.setQuality('medium');
    expect(high.every((t) => f.kept.has(t))).toBe(true);
    post.setQuality('low');
    expect(high.some((t) => f.kept.has(t))).toBe(false);
    f.drawn.length = 0;
    post.render();
    const low = f.drawn[0]!.target!;
    expect(f.kept.has(low)).toBe(true);
    post.setQuality('high');
    expect(f.kept.has(low)).toBe(false);
    f.drawn.length = 0;
    post.render();
    expect(f.drawn.map((d) => d.target)).toEqual([...high, null]);
  });
});
