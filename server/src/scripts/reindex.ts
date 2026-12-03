/**
 * Creates the Pinecone index (if needed) and indexes every product.
 *
 *   npm run reindex              index all products
 *   npm run reindex -- --prune   also delete vectors that don't belong to a current
 *                                product (deleted products, or records left by older
 *                                versions of the app, embedded with a different model)
 */
import "dotenv/config";
import { prisma } from "../config/db.js";
import { analyzeImageWithVision, providerName } from "../services/ai/llm.js";
import {
  deleteVectors,
  ensureIndex,
  indexProduct,
  isVectorSearchConfigured,
  listAllVectorIds,
} from "../services/vector/pinecone.js";

async function main() {
  if (!isVectorSearchConfigured()) {
    console.error("Set GEMINI_API_KEY (or the AZURE_OPENAI_* keys incl. an embedding deployment) and PINECONE_API_KEY first.");
    process.exit(1);
  }
  console.log(`Using ${providerName()} for embeddings and image descriptions.`);
  console.log("Ensuring Pinecone index exists…");
  await ensureIndex();

  const products = await prisma.product.findMany({
    select: { id: true, title: true, description: true, price: true, category: true, sellerId: true, imageUrl: true },
  });
  console.log(`Indexing ${products.length} products…`);
  let failed = 0;
  for (const p of products) {
    let imageAnalysis: string | undefined;
    if (p.imageUrl) {
      try {
        imageAnalysis = await analyzeImageWithVision(p.imageUrl);
      } catch (err) {
        console.warn(`  vision failed for ${p.title}:`, (err as Error).message);
      }
    }
    try {
      await indexProduct(p, imageAnalysis);
      console.log(`  ✓ ${p.title}`);
    } catch (err) {
      failed++;
      console.warn(`  ✗ ${p.title}:`, (err as Error).message);
    }
  }

  const keep = new Set(products.map((p) => p.id));
  const stale = (await listAllVectorIds()).filter((id) => !keep.has(id));
  if (stale.length && process.argv.includes("--prune")) {
    await deleteVectors(stale);
    console.log(`Removed ${stale.length} stale vectors.`);
  } else if (stale.length) {
    console.log(`${stale.length} vectors don't match a current product (search ignores them). Run with --prune to delete them.`);
  }

  console.log(failed ? `Done with ${failed} failures.` : "Done. New products are indexed automatically when created or edited.");
  await prisma.$disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
