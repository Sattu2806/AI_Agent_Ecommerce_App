/**
 * One AI client for the whole app. Works with:
 *  - Gemini (Google AI Studio) through its OpenAI-compatible endpoint  (AI_PROVIDER=gemini)
 *  - Azure OpenAI                                                       (AI_PROVIDER=azure)
 * Both speak the OpenAI Chat Completions API, so the agents don't care which is used.
 */
import OpenAI, { AzureOpenAI, toFile } from "openai";
import type {
  ChatCompletion,
  ChatCompletionCreateParamsNonStreaming,
} from "openai/resources/chat/completions";
import { env } from "../../config/env.js";

const GEMINI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/openai/";

const isGemini = () => env.aiProvider === "gemini";

let client: OpenAI | null = null;

export function providerName(): string {
  return isGemini() ? "Gemini" : "Azure OpenAI";
}

export function isAIConfigured(): boolean {
  if (isGemini()) return !!env.geminiApiKey && env.geminiChatModels.length > 0;
  return !!(env.azureOpenAIEndpoint && env.azureOpenAIApiKey && env.azureOpenAIChatDeployment);
}

export function isEmbeddingConfigured(): boolean {
  if (!isAIConfigured()) return false;
  return isGemini() ? !!env.geminiEmbeddingModel : !!env.azureOpenAIEmbeddingDeployment;
}

/** Real AI image generation (Azure gpt-image / dall-e deployment). */
export function isImageGenConfigured(): boolean {
  return !isGemini() && isAIConfigured() && !!env.azureOpenAIImageDeployment;
}

function getClient(): OpenAI {
  if (!isAIConfigured()) {
    throw new Error(
      isGemini()
        ? "Gemini is not configured. Set GEMINI_API_KEY."
        : "Azure OpenAI is not configured. Set AZURE_OPENAI_ENDPOINT, AZURE_OPENAI_API_KEY and AZURE_OPENAI_CHAT_DEPLOYMENT."
    );
  }
  if (!client) {
    client = isGemini()
      ? new OpenAI({ apiKey: env.geminiApiKey, baseURL: GEMINI_BASE_URL, maxRetries: 0, timeout: 60_000 })
      : new AzureOpenAI({
          endpoint: env.azureOpenAIEndpoint,
          apiKey: env.azureOpenAIApiKey,
          apiVersion: env.azureOpenAIApiVersion,
        });
  }
  return client;
}

/** Chat models to try, in order. With Azure, the "model" is the deployment name. */
let preferredModel: string | null = null;
function chatModels(): string[] {
  const list = isGemini() ? [...env.geminiChatModels] : [env.azureOpenAIChatDeployment as string];
  if (preferredModel && list.includes(preferredModel)) {
    return [preferredModel, ...list.filter((m) => m !== preferredModel)];
  }
  return list;
}

/** Errors worth retrying on another model: overloaded, rate limited, model retired. */
function isRetryable(err: unknown): boolean {
  const status = (err as { status?: number })?.status;
  return status === undefined || status === 404 || status === 408 || status === 429 || status >= 500;
}

type ChatParams = Omit<ChatCompletionCreateParamsNonStreaming, "model"> & {
  /** Only sent to models that still accept it (older Azure GPT-4 deployments). */
  temperature?: number;
};

/**
 * Chat completion with model fallback. Gemini models sometimes return
 * "high demand" (503); we then try the next model in GEMINI_CHAT_MODELS.
 */
export async function chatCompletion(params: ChatParams): Promise<ChatCompletion> {
  const ai = getClient();
  const { temperature, ...rest } = params;
  let lastErr: unknown;

  for (let round = 0; round < 2; round++) {
    for (const model of chatModels()) {
      const body: ChatCompletionCreateParamsNonStreaming = { ...rest, model };
      if (isGemini()) {
        // Gemini 3 "thinks" by default; low effort keeps the chat snappy.
        (body as { reasoning_effort?: string }).reasoning_effort = "low";
      } else if (temperature !== undefined && /gpt-4|gpt-35/i.test(model)) {
        body.temperature = temperature;
      }
      try {
        const res = await ai.chat.completions.create(body);
        preferredModel = model;
        return res;
      } catch (err) {
        lastErr = err;
        if (!isRetryable(err)) throw err;
        console.warn(`[AI] ${model} failed (${(err as { status?: number }).status ?? "network"}), trying next model`);
      }
    }
    await new Promise((r) => setTimeout(r, 1500));
  }
  throw lastErr;
}

/** User-facing message for an AI error. */
export function aiErrorMessage(err: unknown): string {
  const e = err as { status?: number };
  if (e?.status === 401 || e?.status === 403) return `${providerName()} rejected the API key.`;
  if (e?.status === 404) return `${providerName()} model not found. Check the model / deployment names.`;
  if (e?.status === 429) return "AI rate limit reached. Please try again in a moment.";
  if (e?.status === 503) return "The AI model is busy right now. Please try again in a moment.";
  return "AI request failed. Please try again.";
}

/** Create an embedding vector for a piece of text. */
export async function embedText(text: string): Promise<number[]> {
  if (!isEmbeddingConfigured()) {
    throw new Error(
      isGemini() ? "Embeddings not configured. Set GEMINI_EMBEDDING_MODEL." : "Embeddings not configured. Set AZURE_OPENAI_EMBEDDING_DEPLOYMENT."
    );
  }
  const input = text.slice(0, 8000);
  const ai = getClient();
  let lastErr: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = isGemini()
        ? await ai.embeddings.create({
            model: env.geminiEmbeddingModel,
            input,
            dimensions: env.embeddingDimensions,
          })
        : await ai.embeddings.create({ model: env.azureOpenAIEmbeddingDeployment as string, input });
      return res.data[0].embedding;
    } catch (err) {
      lastErr = err;
      if (!isRetryable(err)) throw err;
      await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
    }
  }
  throw lastErr;
}

/**
 * Images are sent inline (base64) so the model never has to download them
 * itself. This also makes locally served images (localhost) work.
 */
async function toInlineImage(imageUrl: string): Promise<string> {
  if (imageUrl.startsWith("data:")) return imageUrl;
  const r = await fetch(imageUrl, { signal: AbortSignal.timeout(20_000) });
  if (!r.ok) throw new Error(`Couldn't download image (${r.status})`);
  const type = r.headers.get("content-type")?.split(";")[0] || "image/jpeg";
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.length > 8 * 1024 * 1024) throw new Error("Image is too large (max 8MB)");
  return `data:${type};base64,${buf.toString("base64")}`;
}

/**
 * Describe a product image with the vision model. The description is used for
 * image search and is stored with the product's vector so image queries match.
 */
export async function analyzeImageWithVision(imageUrl: string): Promise<string> {
  const res = await chatCompletion({
    temperature: 0.2,
    messages: [
      {
        role: "system",
        content:
          "You describe product photos for an e-commerce search engine. Describe the main product: type, brand if visible, color, material, style, and notable features. 2-4 sentences, no preamble.",
      },
      {
        role: "user",
        content: [
          { type: "text", text: "Describe the product in this image." },
          { type: "image_url", image_url: { url: await toInlineImage(imageUrl) } },
        ],
      },
    ],
  });
  return res.choices[0]?.message?.content?.trim() ?? "";
}

export type GeneratedProductInfo = {
  title: string;
  description: string;
  category: string;
  suggestedPrice: number | null;
};

const VALID_CATEGORIES = ["general", "electronics", "clothing", "home", "sports"];

function parseJsonObject(raw: string): Record<string, unknown> {
  try {
    return JSON.parse(raw);
  } catch {
    const match = raw.match(/\{[\s\S]*\}/);
    return match ? JSON.parse(match[0]) : {};
  }
}

/** Generate product listing copy (title, description, category) from an image. */
export async function generateProductInfoFromImage(
  imageUrl: string,
  extraContext?: string
): Promise<GeneratedProductInfo> {
  const res = await chatCompletion({
    temperature: 0.6,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content: `You write e-commerce product listings. Look at the product image and return only JSON:
{"title": string (catchy, specific, max 80 chars, e.g. "Brand Men's Lightweight Running Shoes - Comfortable & Stylish"),
 "description": string (3-5 sentences, benefits and features, no markdown),
 "category": one of ${JSON.stringify(VALID_CATEGORIES)},
 "suggestedPrice": number in USD or null}`,
      },
      {
        role: "user",
        content: [
          {
            type: "text",
            text: extraContext?.trim()
              ? `Extra context from the seller: ${extraContext.trim()}`
              : "Create the listing for this product.",
          },
          { type: "image_url", image_url: { url: await toInlineImage(imageUrl) } },
        ],
      },
    ],
  });
  const parsed = parseJsonObject(res.choices[0]?.message?.content ?? "{}") as Partial<GeneratedProductInfo>;
  const category =
    typeof parsed.category === "string" && VALID_CATEGORIES.includes(parsed.category.toLowerCase())
      ? parsed.category.toLowerCase()
      : "general";
  return {
    title: String(parsed.title ?? "").slice(0, 200),
    description: String(parsed.description ?? ""),
    category,
    suggestedPrice: typeof parsed.suggestedPrice === "number" ? parsed.suggestedPrice : null,
  };
}

/**
 * Generate an extra product photo with Azure. With a gpt-image deployment the
 * original photo is used as a reference (images.edit) so the product stays the
 * same; other deployments (e.g. dall-e-3) generate from the prompt only.
 * Returns PNG bytes.
 */
export async function generateProductImage(params: {
  prompt: string;
  referenceImage?: { buffer: Buffer; mimeType: string };
}): Promise<Buffer> {
  if (!isImageGenConfigured()) {
    throw new Error("Image generation not configured. Set AZURE_OPENAI_IMAGE_DEPLOYMENT.");
  }
  const ai = getClient();
  const model = env.azureOpenAIImageDeployment as string;
  const useEdit = !!params.referenceImage && /gpt-image/i.test(model);

  const res = useEdit
    ? await ai.images.edit({
        model,
        image: await toFile(params.referenceImage!.buffer, "product.png", {
          type: params.referenceImage!.mimeType,
        }),
        prompt: params.prompt,
        size: "1024x1024",
        n: 1,
      })
    : await ai.images.generate({
        model,
        prompt: params.prompt,
        size: "1024x1024",
        n: 1,
        ...(/dall-e/i.test(model) ? { response_format: "b64_json" as const } : {}),
      });

  const item = res.data?.[0];
  if (item?.b64_json) return Buffer.from(item.b64_json, "base64");
  if (item?.url) {
    const r = await fetch(item.url);
    return Buffer.from(await r.arrayBuffer());
  }
  throw new Error("Image generation returned no image");
}
