import { Request, Response } from "express";
import { prisma } from "../config/db.js";
import type { JwtPayload } from "../middleware/authMiddleware.js";
import {
  analyzeImageWithVision,
  generateProductInfoFromImage,
  generateProductImage,
  isAzureConfigured,
  isImageGenConfigured,
} from "../services/ai/azure.js";
import {
  runStoreAssistant,
  runStoreSetup,
  sanitizeMessages,
  sanitizeDraft,
} from "../services/ai/agents.js";
import { searchProducts } from "../services/catalog.js";
import { isCloudinaryConfigured, uploadBufferToCloudinary } from "../config/cloudinary.js";

type AuthRequest = Request & { user?: JwtPayload; file?: Express.Multer.File };

const ALLOWED_MIMES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

function notConfigured(res: Response) {
  res.status(503).json({
    error:
      "AI is not configured. Set AZURE_OPENAI_ENDPOINT, AZURE_OPENAI_API_KEY and AZURE_OPENAI_CHAT_DEPLOYMENT in server/.env.",
  });
}

function fileToDataUrl(file: Express.Multer.File): string {
  return `data:${file.mimetype};base64,${file.buffer.toString("base64")}`;
}

function aiErrorMessage(err: unknown): string {
  const e = err as { status?: number; message?: string };
  if (e?.status === 401) return "Azure OpenAI rejected the API key.";
  if (e?.status === 404) return "Azure OpenAI deployment not found. Check your deployment names.";
  if (e?.status === 429) return "AI rate limit reached. Please try again in a moment.";
  return "AI request failed. Please try again.";
}

/**
 * POST /api/ai/search  (multipart or JSON)
 * fields: query?, category?, imageUrl?, file? (image)
 * The image is described with the vision model and combined with the text query.
 */
export async function aiSearch(req: AuthRequest, res: Response) {
  const body = req.body as { query?: string; category?: string; imageUrl?: string };
  const query = typeof body.query === "string" ? body.query.trim() : "";
  const category = typeof body.category === "string" ? body.category : undefined;
  const imageUrl = typeof body.imageUrl === "string" ? body.imageUrl.trim() : "";
  const file = req.file;

  if (!query && !imageUrl && !file) {
    res.status(400).json({ error: "Enter search text and/or add an image." });
    return;
  }
  if (file && !ALLOWED_MIMES.has(file.mimetype)) {
    res.status(400).json({ error: "Invalid image type. Allowed: JPEG, PNG, WebP, GIF." });
    return;
  }

  let imageDescription: string | null = null;
  if (file || imageUrl) {
    if (!isAzureConfigured()) {
      res.status(503).json({ error: "Image search needs Azure OpenAI configured on the server." });
      return;
    }
    try {
      imageDescription = await analyzeImageWithVision(file ? fileToDataUrl(file) : imageUrl);
    } catch (err) {
      console.error("[AI search] Vision failed:", err);
      res.status(502).json({ error: "Couldn't analyze that image. " + aiErrorMessage(err) });
      return;
    }
  }

  const combined = [query, imageDescription].filter(Boolean).join(". ");
  try {
    const { results, mode } = await searchProducts(combined, { limit: 12, category });
    res.json({ results, imageDescription, mode });
  } catch (err) {
    console.error("[AI search] Search failed:", err);
    res.status(500).json({ error: "Search failed" });
  }
}

/** POST /api/ai/chat  { messages, productId?, path? }  — store assistant agent */
export async function assistantChat(req: AuthRequest, res: Response) {
  if (!isAzureConfigured()) return notConfigured(res);
  const body = req.body as { messages?: unknown; productId?: string; path?: string };
  const messages = sanitizeMessages(body.messages);
  if (messages.length === 0 || messages[messages.length - 1].role !== "user") {
    res.status(400).json({ error: "Send at least one user message." });
    return;
  }
  try {
    const result = await runStoreAssistant({
      messages,
      productId: typeof body.productId === "string" ? body.productId : undefined,
      path: typeof body.path === "string" ? body.path : undefined,
    });
    res.json(result);
  } catch (err) {
    console.error("[AI chat] Failed:", err);
    res.status(502).json({ error: aiErrorMessage(err) });
  }
}

/** POST /api/ai/store-setup  { messages, draft }  — seller store setup agent (auth) */
export async function storeSetupChat(req: AuthRequest, res: Response) {
  if (!req.user) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }
  if (!isAzureConfigured()) return notConfigured(res);
  const body = req.body as { messages?: unknown; draft?: unknown };
  const messages = sanitizeMessages(body.messages);
  if (messages.length === 0 || messages[messages.length - 1].role !== "user") {
    res.status(400).json({ error: "Send at least one user message." });
    return;
  }
  try {
    const existing = await prisma.seller.findUnique({
      where: { userId: req.user.userId },
      select: { id: true },
    });
    const result = await runStoreSetup({
      messages,
      draft: sanitizeDraft(body.draft),
      isUpdate: !!existing,
    });
    res.json(result);
  } catch (err) {
    console.error("[AI store setup] Failed:", err);
    res.status(502).json({ error: aiErrorMessage(err) });
  }
}

/**
 * POST /api/ai/generate-product  (multipart: file, context?)  — seller only
 * Returns a generated title, description, category and up to 3 image URLs
 * (the uploaded photo + 2 AI-generated shots).
 */
export async function generateProduct(req: AuthRequest, res: Response) {
  if (!req.user) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }
  if (!isAzureConfigured()) return notConfigured(res);

  const seller = await prisma.seller.findUnique({
    where: { userId: req.user.userId },
    select: { id: true },
  });
  if (!seller) {
    res.status(403).json({ error: "Seller profile required. Set up your store first." });
    return;
  }

  const file = req.file;
  if (!file?.buffer) {
    res.status(400).json({ error: "Upload a product image (field name 'file')." });
    return;
  }
  if (!ALLOWED_MIMES.has(file.mimetype)) {
    res.status(400).json({ error: "Invalid image type. Allowed: JPEG, PNG, WebP, GIF." });
    return;
  }
  const context = typeof req.body?.context === "string" ? req.body.context.slice(0, 1000) : "";
  const warnings: string[] = [];

  // 1. Upload the original photo so the product has a real image URL.
  let originalUrl: string | null = null;
  if (isCloudinaryConfigured()) {
    try {
      originalUrl = await uploadBufferToCloudinary(file.buffer);
    } catch (err) {
      console.error("[AI product] Upload failed:", err);
      warnings.push("Couldn't upload the original image.");
    }
  } else {
    warnings.push("Cloudinary isn't configured, so images can't be saved.");
  }

  // 2. Generate title / description / category from the photo.
  let info;
  try {
    info = await generateProductInfoFromImage(originalUrl ?? fileToDataUrl(file), context);
  } catch (err) {
    console.error("[AI product] Generation failed:", err);
    res.status(502).json({ error: aiErrorMessage(err) });
    return;
  }

  // 3. Generate 2 more product shots (needs an image deployment + Cloudinary).
  const imageUrls: string[] = originalUrl ? [originalUrl] : [];
  if (!isImageGenConfigured()) {
    warnings.push("Set AZURE_OPENAI_IMAGE_DEPLOYMENT to also generate 2 extra product images.");
  } else if (isCloudinaryConfigured()) {
    const prompts = [
      `Professional e-commerce product photo of ${info.title}, shown from a different angle (side or three-quarter view), on a clean white studio background, soft lighting, high detail. Keep the exact same product, colors and design.`,
      `Lifestyle photo of ${info.title} in use in a natural, realistic setting, soft natural light, shallow depth of field. Keep the exact same product, colors and design.`,
    ];
    const results = await Promise.allSettled(
      prompts.map(async (prompt) => {
        const png = await generateProductImage({
          prompt,
          referenceImage: { buffer: file.buffer, mimeType: file.mimetype },
        });
        return uploadBufferToCloudinary(png);
      })
    );
    for (const r of results) {
      if (r.status === "fulfilled") imageUrls.push(r.value);
      else {
        console.error("[AI product] Image generation failed:", r.reason);
        warnings.push("One of the extra images couldn't be generated.");
      }
    }
  }

  res.json({
    title: info.title,
    description: info.description,
    category: info.category,
    price: info.suggestedPrice,
    imageUrls,
    warnings,
  });
}

/** GET /api/ai/status — which AI features are configured (used by the UI). */
export function aiStatus(_req: Request, res: Response) {
  res.json({
    chat: isAzureConfigured(),
    imageGeneration: isImageGenConfigured(),
  });
}
