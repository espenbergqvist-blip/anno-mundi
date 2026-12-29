/**
 * The 2D map's old-chart layer over never-known ground (owner request, 6 December 2026): one quad
 * per copy of the world (the map wraps east–west), drawn with the same shader code as the 3D map
 * (uncharted.ts), so both maps show the same parchment, edge and drawings.
 */
import {
  BufferImageSource,
  CanvasSource,
  Container,
  Geometry,
  Mesh,
  Shader,
  UniformGroup,
} from 'pixi.js';
import {
  beastAtlas,
  beastGrid,
  BEAST_CELL_H,
  BEAST_CELL_W,
  knownField,
  unchartedGlsl,
} from './uncharted.ts';

const VERTEX = /* glsl */ `#version 300 es
in vec2 aPosition;
out vec2 vTile;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;
void main() {
  mat3 mvp = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
  gl_Position = vec4((mvp * vec3(aPosition, 1.0)).xy, 0.0, 1.0);
  vTile = aPosition;
}`;

const FRAGMENT = /* glsl */ `#version 300 es
precision highp float;
in vec2 vTile;
out vec4 finalColor;
uniform float uCols, uRows;
uniform sampler2D uNoise;
float vnoise(vec2 p) { return texture(uNoise, (p + 0.5) / 256.0).r; }
${unchartedGlsl(false)}
void main() {
  vec2 t = vec2(mod(vTile.x, uCols), clamp(vTile.y, 0.0, uRows - 0.001));
  finalColor = unchartedLayer(t);
}`;

/** The same small tiling noise as the 3D map's (terrain.ts), one byte per texel. */
function noiseBytes(): Uint8Array {
  const N = 256;
  const d = new Uint8Array(N * N);
  for (let i = 0; i < N * N; i++) {
    let h = Math.imul(i ^ 0x27d4eb2d, 0x85ebca6b);
    h ^= h >>> 15;
    h = Math.imul(h, 0xc2b2ae35);
    d[i] = (h ^ (h >>> 13)) & 255;
  }
  return d;
}

export interface ChartLayer {
  container: Container;
  /** New knowledge: one byte per tile, 2 = never known (null: nothing unknown, no chart). */
  setFog(fog: Uint8Array | null): void;
  /** Places one quad per visible copy of the world: copy k starts at screen x (k·cols − originX)·ppt. */
  layout(firstCopy: number, copies: number, originX: number, ppt: number): void;
  destroy(): void;
}

/** The known land, the sheet of drawings, the paper's grain, and the shader that draws the chart. */
function makeChart(cols: number, rows: number) {
  const known = new BufferImageSource({
    resource: new Uint8Array(cols * rows).fill(255),
    width: cols,
    height: rows,
    format: 'r8unorm',
    scaleMode: 'linear',
    addressModeU: 'repeat',
    addressModeV: 'clamp-to-edge',
  });
  const gx = Math.ceil(cols / BEAST_CELL_W);
  const gy = Math.ceil(rows / BEAST_CELL_H);
  const grid = new BufferImageSource({
    resource: new Uint8Array(gx * gy * 4),
    width: gx,
    height: gy,
    format: 'rgba8unorm',
    scaleMode: 'nearest',
  });
  const atlas = new CanvasSource({
    resource: beastAtlas(),
    scaleMode: 'linear',
    mipmapFilter: 'linear',
    autoGenerateMipmaps: true,
    alphaMode: 'no-premultiply-alpha',
  });
  const noise = new BufferImageSource({
    resource: noiseBytes(),
    width: 256,
    height: 256,
    format: 'r8unorm',
    scaleMode: 'linear',
    mipmapFilter: 'linear',
    autoGenerateMipmaps: true,
    addressMode: 'repeat',
  });
  const shader = Shader.from({
    gl: { vertex: VERTEX, fragment: FRAGMENT, name: 'uncharted-chart' },
    resources: {
      chart: new UniformGroup({
        uCols: { value: cols, type: 'f32' },
        uRows: { value: rows, type: 'f32' },
      }),
      uKnown: known,
      uBeastGrid: grid,
      uBeastAtlas: atlas,
      uNoise: noise,
    },
  });
  const geometry = new Geometry({
    attributes: { aPosition: [0, 0, cols, 0, cols, rows, 0, rows] },
    indexBuffer: [0, 1, 2, 0, 2, 3],
  });
  return { known, grid, atlas, noise, shader, geometry };
}

export function createChartLayer(cols: number, rows: number): ChartLayer {
  const container = new Container();
  /**
   * Speed pass 5: made at the first land that is not known. (The sheet of drawings takes 4 MB, and
   * more on the graphics chip.)
   */
  let chart: ReturnType<typeof makeChart> | null = null;
  const meshes: Mesh<Geometry, Shader>[] = [];
  let on = false;
  let destroyed = false;
  return {
    container,
    setFog(fog) {
      if (destroyed) return;
      on = !!fog && fog.includes(2);
      if (!fog || !on) {
        container.visible = false;
        return;
      }
      chart ??= makeChart(cols, rows);
      const { known, grid } = chart;
      (known.resource as Uint8Array).set(knownField(fog, cols, rows));
      known.update();
      (grid.resource as Uint8Array).set(beastGrid(fog, cols, rows).data);
      grid.update();
      container.visible = true;
    },
    layout(firstCopy, copies, originX, ppt) {
      if (destroyed || !chart) return;
      const { geometry, shader } = chart;
      for (let n = 0; n < copies; n++) {
        let m = meshes[n];
        if (!m) {
          m = new Mesh({ geometry, shader });
          meshes.push(m);
          container.addChild(m);
        }
        m.position.set(((firstCopy + n) * cols - originX) * ppt, 0);
        m.scale.set(ppt);
        m.visible = on;
      }
      for (let n = copies; n < meshes.length; n++) meshes[n]!.visible = false;
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      if (!container.destroyed) container.destroy({ children: true });
      if (!chart) return;
      const { known, grid, atlas, noise, shader, geometry } = chart;
      shader.destroy();
      geometry.destroy();
      known.destroy();
      grid.destroy();
      atlas.destroy();
      noise.destroy();
    },
  };
}
