/**
 * Creates the Pinecone index (if needed) and indexes every product.
 * Run after adding your Azure OpenAI + Pinecone keys:  npm run reindex
 */
import "dotenv/config";
import { prisma } from "../config/db.js";
import { analyzeImageWithVision } from "../services/ai/azure.js";
import { ensureIndex, indexProduct, isVectorSearchConfigured } from "../services/vector/pinecone.js";

async function main() {
  if (!isVectorSearchConfigured()) {
    console.error(
      "Set AZURE_OPENAI_ENDPOINT, AZURE_OPENAI_API_KEY, AZURE_OPENAI_CHAT_DEPLOYMENT, AZURE_OPENAI_EMBEDDING_DEPLOYMENT and PINECONE_API_KEY first."
    );
    process.exit(1);
  }
  console.log("Ensuring Pinecone index exists…");
  await ensureIndex();

  const products = await prisma.product.findMany({
    select: { id: true, title: true, description: true, price: true, category: true, sellerId: true, imageUrl: true },
  });
  console.log(`Indexing ${products.length} products…`);
  for (const p of products) {
    let imageAnalysis: string | undefined;
    if (p.imageUrl) {
      try {
        imageAnalysis = await analyzeImageWithVision(p.imageUrl);
      } catch (err) {
        console.warn(`  vision failed for ${p.title}:`, (err as Error).message);
      }
    }
    await indexProduct(p, imageAnalysis);
    console.log(`  ✓ ${p.title}`);
  }
  console.log("Done. New products are indexed automatically when created or edited.");
  await prisma.$disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
