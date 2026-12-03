/**
 * Downloads Poly Haven models (CC0) into tools/.cache/polyhaven/<id>/ for the offline bakers.
 * Only the baked results are committed; the models stay in the ignored cache.
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { ROOT } from './loadData.ts';

export const PH_CACHE = join(ROOT, 'tools/.cache/polyhaven');

interface FileEntry {
  url: string;
  size: number;
}

async function fetchTo(url: string, path: string): Promise<void> {
  if (existsSync(path)) return;
  mkdirSync(dirname(path), { recursive: true });
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  writeFileSync(path, new Uint8Array(await res.arrayBuffer()));
}

/** Fetches the model's glTF (1k textures) with its buffers and textures; returns the .gltf path. */
export async function polyHavenModel(id: string, res = '1k'): Promise<string> {
  const gltfPath = join(PH_CACHE, id, `${id}.gltf`);
  if (existsSync(gltfPath)) return gltfPath;
  const info = (await (await fetch(`https://api.polyhaven.com/files/${id}`)).json()) as {
    gltf: Record<string, { gltf: FileEntry & { include?: Record<string, FileEntry> } }>;
  };
  const g = info.gltf[res]!.gltf;
  for (const [rel, f] of Object.entries(g.include ?? {}))
    await fetchTo(f.url, join(PH_CACHE, id, rel));
  await fetchTo(g.url, gltfPath);
  return gltfPath;
}

/** Fetches a texture's colour map (1k JPEG) into the cache; returns its path. */
export async function polyHavenDiffuse(id: string, res = '1k'): Promise<string> {
  const path = join(PH_CACHE, 'textures', `${id}_diff_${res}.jpg`);
  if (existsSync(path)) return path;
  const info = (await (await fetch(`https://api.polyhaven.com/files/${id}`)).json()) as Record<
    string,
    Record<string, { jpg: FileEntry }> | undefined
  >;
  // The colour map's key differs between assets.
  const maps = info['Diffuse'] ?? info['diffuse'] ?? info['diff_png'];
  if (!maps?.[res]) throw new Error(`${id}: no ${res} colour map`);
  await fetchTo(maps[res].jpg.url, path);
  return path;
}
