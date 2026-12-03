import { Request, Response } from "express";
import { saveImage } from "../services/storage.js";

const ALLOWED_MIMES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);
const MAX_SIZE_BYTES = 5 * 1024 * 1024; // 5MB

export async function uploadImage(req: Request, res: Response) {
  const file = (req as Request & { file?: Express.Multer.File }).file;
  if (!file || !file.buffer) {
    res.status(400).json({ error: "No file uploaded. Use field name 'file'." });
    return;
  }

  if (!ALLOWED_MIMES.has(file.mimetype)) {
    res.status(400).json({
      error: "Invalid file type. Allowed: JPEG, PNG, WebP, GIF.",
    });
    return;
  }
  if (file.size > MAX_SIZE_BYTES) {
    res.status(400).json({
      error: "File too large. Maximum size is 5MB.",
    });
    return;
  }

  try {
    res.json({ url: await saveImage(file.buffer, file.mimetype) });
  } catch (err) {
    console.error("Image upload error:", err);
    res.status(500).json({ error: "Upload failed" });
  }
}
