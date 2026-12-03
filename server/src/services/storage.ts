import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { env } from "../config/env.js";
import { isCloudinaryConfigured, uploadBufferToCloudinary } from "../config/cloudinary.js";

/** Local folder used for images when Cloudinary isn't configured (served at /uploads). */
export const UPLOADS_DIR = path.resolve(process.cwd(), "uploads");

const EXT_BY_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

export const MIME_BY_EXT: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
};

/**
 * Save an image and return a public URL. Uses Cloudinary when configured,
 * otherwise writes to server/uploads and serves it from this API.
 */
export async function saveImage(buffer: Buffer, mimeType = "image/png"): Promise<string> {
  if (isCloudinaryConfigured()) return uploadBufferToCloudinary(buffer);
  await fs.mkdir(UPLOADS_DIR, { recursive: true });
  const name = `${randomUUID()}.${EXT_BY_MIME[mimeType] ?? "png"}`;
  await fs.writeFile(path.join(UPLOADS_DIR, name), buffer);
  return `${env.serverUrl.replace(/\/$/, "")}/uploads/${name}`;
}
