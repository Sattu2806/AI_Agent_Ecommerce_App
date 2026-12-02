import { AzureOpenAI, toFile } from "openai";
import { env } from "../../config/env.js";

let client: AzureOpenAI | null = null;

export function isAzureConfigured(): boolean {
  return !!(env.azureOpenAIEndpoint && env.azureOpenAIApiKey && env.azureOpenAIChatDeployment);
}

export function isEmbeddingConfigured(): boolean {
  return isAzureConfigured() && !!env.azureOpenAIEmbeddingDeployment;
}

export function isImageGenConfigured(): boolean {
  return isAzureConfigured() && !!env.azureOpenAIImageDeployment;
}

/** Shared Azure OpenAI client. With Azure, `model` is the deployment name. */
export function getAzureClient(): AzureOpenAI {
  if (!isAzureConfigured()) {
    throw new Error(
      "Azure OpenAI is not configured. Set AZURE_OPENAI_ENDPOINT, AZURE_OPENAI_API_KEY and AZURE_OPENAI_CHAT_DEPLOYMENT."
    );
  }
  if (!client) {
    client = new AzureOpenAI({
      endpoint: env.azureOpenAIEndpoint,
      apiKey: env.azureOpenAIApiKey,
      apiVersion: env.azureOpenAIApiVersion,
    });
  }
  return client;
}

export const chatModel = () => env.azureOpenAIChatDeployment as string;

/** Create an embedding vector for a piece of text. */
export async function embedText(text: string): Promise<number[]> {
  if (!isEmbeddingConfigured()) {
    throw new Error("Embeddings not configured. Set AZURE_OPENAI_EMBEDDING_DEPLOYMENT.");
  }
  const res = await getAzureClient().embeddings.create({
    model: env.azureOpenAIEmbeddingDeployment as string,
    input: text.slice(0, 8000),
  });
  return res.data[0].embedding;
}

/**
 * Describe a product image with the vision model. The description is used for
 * image search and is stored with the product's vector so image queries match.
 */
export async function analyzeImageWithVision(imageUrl: string): Promise<string> {
  const res = await getAzureClient().chat.completions.create({
    model: chatModel(),
    temperature: 0.2,
    max_tokens: 300,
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
          { type: "image_url", image_url: { url: imageUrl } },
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

/** Generate product listing copy (title, description, category) from an image. */
export async function generateProductInfoFromImage(
  imageUrl: string,
  extraContext?: string
): Promise<GeneratedProductInfo> {
  const res = await getAzureClient().chat.completions.create({
    model: chatModel(),
    temperature: 0.6,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content: `You write e-commerce product listings. Look at the product image and return JSON:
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
          { type: "image_url", image_url: { url: imageUrl } },
        ],
      },
    ],
  });
  const raw = res.choices[0]?.message?.content ?? "{}";
  const parsed = JSON.parse(raw) as Partial<GeneratedProductInfo>;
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
 * Generate an extra product photo. With a gpt-image deployment the original
 * photo is used as a reference (images.edit) so the product stays the same;
 * other deployments (e.g. dall-e-3) generate from the text prompt only.
 * Returns PNG bytes.
 */
export async function generateProductImage(params: {
  prompt: string;
  referenceImage?: { buffer: Buffer; mimeType: string };
}): Promise<Buffer> {
  if (!isImageGenConfigured()) {
    throw new Error("Image generation not configured. Set AZURE_OPENAI_IMAGE_DEPLOYMENT.");
  }
  const azure = getAzureClient();
  const model = env.azureOpenAIImageDeployment as string;
  const useEdit = !!params.referenceImage && /gpt-image/i.test(model);

  const res = useEdit
    ? await azure.images.edit({
        model,
        image: await toFile(params.referenceImage!.buffer, "product.png", {
          type: params.referenceImage!.mimeType,
        }),
        prompt: params.prompt,
        size: "1024x1024",
        n: 1,
      })
    : await azure.images.generate({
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
