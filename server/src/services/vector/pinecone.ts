import { Pinecone, type Index } from "@pinecone-database/pinecone";
import { env } from "../../config/env.js";
import { embedText, isEmbeddingConfigured, analyzeImageWithVision } from "../ai/llm.js";

type ProductMetadata = {
  title: string;
  category: string;
  price: number;
  sellerId: string;
  imageUrl: string;
  imageAnalysis: string;
  text: string;
};

export type IndexableProduct = {
  id: string;
  title: string;
  description: string;
  price: number;
  category: string;
  sellerId: string;
  imageUrl?: string | null;
};

let pinecone: Pinecone | null = null;

export function isVectorSearchConfigured(): boolean {
  return !!env.pineconeApiKey && isEmbeddingConfigured();
}

function getClient(): Pinecone {
  if (!env.pineconeApiKey) throw new Error("PINECONE_API_KEY is not set");
  if (!pinecone) pinecone = new Pinecone({ apiKey: env.pineconeApiKey });
  return pinecone;
}

function getIndex(): Index<ProductMetadata> {
  return getClient().index<ProductMetadata>({ name: env.pineconeIndex });
}

/** Create the Pinecone index if it does not exist yet (dimension taken from the embedding model). */
export async function ensureIndex(): Promise<void> {
  const pc = getClient();
  const { indexes } = await pc.listIndexes();
  if (indexes?.some((i) => i.name === env.pineconeIndex)) return;
  const dimension = (await embedText("dimension probe")).length;
  await pc.createIndex({
    name: env.pineconeIndex,
    dimension,
    metric: "cosine",
    spec: { serverless: { cloud: "aws", region: "us-east-1" } },
    waitUntilReady: true,
    suppressConflicts: true,
  });
}

function buildText(p: IndexableProduct, imageAnalysis: string): string {
  return [
    `Title: ${p.title}`,
    `Category: ${p.category}`,
    `Price: $${p.price.toFixed(2)}`,
    `Description: ${p.description}`,
    imageAnalysis ? `Image: ${imageAnalysis}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

/** Embed a product (text + optional vision description of its image) and upsert it. */
export async function indexProduct(p: IndexableProduct, imageAnalysis?: string): Promise<void> {
  if (!isVectorSearchConfigured()) return;
  const analysis = imageAnalysis ?? "";
  const text = buildText(p, analysis);
  const values = await embedText(text);
  await getIndex().upsert({
    records: [
      {
        id: p.id,
        values,
        metadata: {
          title: p.title,
          category: p.category,
          price: p.price,
          sellerId: p.sellerId,
          imageUrl: p.imageUrl ?? "",
          imageAnalysis: analysis,
          text,
        },
      },
    ],
  });
}

/**
 * Re-index after an edit. Keeps the stored image description when the image
 * hasn't changed (no extra vision call); re-analyzes when it has.
 */
export async function reindexProductKeepingExistingContent(p: IndexableProduct): Promise<void> {
  if (!isVectorSearchConfigured()) return;
  let imageAnalysis = "";
  try {
    const existing = await getIndex().fetch({ ids: [p.id] });
    const meta = existing.records?.[p.id]?.metadata;
    if (meta && meta.imageUrl === (p.imageUrl ?? "")) imageAnalysis = meta.imageAnalysis ?? "";
  } catch {
    // not indexed yet
  }
  if (!imageAnalysis && p.imageUrl) {
    try {
      imageAnalysis = await analyzeImageWithVision(p.imageUrl);
    } catch (err) {
      console.error("[Vector] Vision failed for", p.id, err);
    }
  }
  await indexProduct(p, imageAnalysis);
}

/** Index a new product in the background (analyzes its image first). Never throws. */
export function indexProductInBackground(p: IndexableProduct): void {
  if (!isVectorSearchConfigured()) return;
  void (async () => {
    try {
      let imageAnalysis: string | undefined;
      if (p.imageUrl) {
        try {
          imageAnalysis = await analyzeImageWithVision(p.imageUrl);
        } catch (err) {
          console.error("[Vector] Vision failed for", p.id, err);
        }
      }
      await indexProduct(p, imageAnalysis);
    } catch (err) {
      console.error("[Vector] Failed to index product:", p.id, err);
    }
  })();
}

/** Re-index an edited product in the background. Never throws. */
export function reindexProductInBackground(p: IndexableProduct): void {
  if (!isVectorSearchConfigured()) return;
  reindexProductKeepingExistingContent(p).catch((err) =>
    console.error("[Vector] Failed to re-index product:", p.id, err)
  );
}

/** Every record id in the index (used by `npm run reindex` to remove stale vectors). */
export async function listAllVectorIds(): Promise<string[]> {
  const ids: string[] = [];
  let paginationToken: string | undefined;
  do {
    const page = await getIndex().listPaginated({ limit: 100, paginationToken });
    for (const v of page.vectors ?? []) if (v.id) ids.push(v.id);
    paginationToken = page.pagination?.next;
  } while (paginationToken);
  return ids;
}

export async function deleteVectors(ids: string[]): Promise<void> {
  for (let i = 0; i < ids.length; i += 1000) {
    await getIndex().deleteMany({ ids: ids.slice(i, i + 1000) });
  }
}

export type VectorMatch = { id: string; score: number };

/** Semantic search: returns product ids ranked by similarity. */
export async function searchProductVectors(
  query: string,
  opts: { topK?: number; category?: string; maxPrice?: number } = {}
): Promise<VectorMatch[]> {
  const vector = await embedText(query);
  const filter: Record<string, unknown> = {};
  if (opts.category && opts.category !== "all") filter.category = { $eq: opts.category };
  if (typeof opts.maxPrice === "number") filter.price = { $lte: opts.maxPrice };
  const res = await getIndex().query({
    vector,
    topK: opts.topK ?? 10,
    includeMetadata: false,
    ...(Object.keys(filter).length ? { filter } : {}),
  });
  // Older indexes used "product-<id>" record ids; accept both.
  return (res.matches ?? []).map((m) => ({ id: m.id.replace(/^product-/, ""), score: m.score ?? 0 }));
}
