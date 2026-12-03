/**
 * Demo mode for "Make product with AI" (IMAGE_GENERATION=mock).
 *
 * Instead of calling a paid image model, returns 3-5 ready-made images from
 * server/mock-images/<folder>/. The folder is picked by matching the uploaded
 * file name (e.g. "headphones.jpg" -> mock-images/headphones/), then the
 * AI-generated title, then falls back to mock-images/default/.
 */
import fs from "node:fs/promises";
import path from "node:path";
import { env } from "../../config/env.js";
import { MIME_BY_EXT, saveImage } from "../storage.js";

const MAX_IMAGES = 5;

const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

export function mockImagesDir(): string {
  return path.resolve(process.cwd(), env.mockImagesDir);
}

async function listFolders(root: string): Promise<string[]> {
  try {
    const entries = await fs.readdir(root, { withFileTypes: true });
    return entries.filter((e) => e.isDirectory()).map((e) => e.name);
  } catch {
    return [];
  }
}

function pickFolder(folders: string[], uploadedName: string, title: string): string | null {
  const file = normalize(path.parse(uploadedName).name);
  const titleN = normalize(title);
  const named = folders.filter((f) => f !== "default");
  // Longest names first so "running shoes" wins over "shoes".
  const byLength = [...named].sort((a, b) => b.length - a.length);
  const match = (text: string) =>
    text ? byLength.find((f) => {
      const fn = normalize(f);
      return fn && (` ${text} `.includes(` ${fn} `) || fn === text);
    }) : undefined;
  return match(file) ?? match(titleN) ?? (folders.includes("default") ? "default" : null);
}

export async function getMockProductImages(params: {
  uploadedName: string;
  title: string;
}): Promise<{ urls: string[]; folder: string | null }> {
  const root = mockImagesDir();
  const folder = pickFolder(await listFolders(root), params.uploadedName, params.title);

  // Feels like a real generation in the video.
  if (env.mockImageDelayMs > 0) await new Promise((r) => setTimeout(r, env.mockImageDelayMs));
  if (!folder) return { urls: [], folder: null };

  const dir = path.join(root, folder);
  const files = (await fs.readdir(dir))
    .filter((f) => MIME_BY_EXT[path.extname(f).slice(1).toLowerCase()])
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    .slice(0, MAX_IMAGES);

  const urls: string[] = [];
  for (const f of files) {
    const buf = await fs.readFile(path.join(dir, f));
    urls.push(await saveImage(buf, MIME_BY_EXT[path.extname(f).slice(1).toLowerCase()]));
  }
  return { urls, folder };
}
