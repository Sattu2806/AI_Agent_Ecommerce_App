import { prisma } from "../config/db.js";
import { isVectorSearchConfigured, searchProductVectors } from "./vector/pinecone.js";

export type ProductCard = {
  id: string;
  title: string;
  description: string;
  price: number;
  category: string;
  imageUrl: string | null;
  imageUrls: string[];
  sellerId: string;
  storeName: string | null;
  createdAt: Date;
  avgRating: number;
  reviewCount: number;
};

const cardSelect = {
  id: true,
  title: true,
  description: true,
  price: true,
  category: true,
  imageUrl: true,
  imageUrls: true,
  sellerId: true,
  createdAt: true,
  seller: { select: { storeName: true } },
} as const;

async function ratingStats(productIds: string[]) {
  if (productIds.length === 0) return new Map<string, { avg: number; count: number }>();
  const rows = await prisma.review.groupBy({
    by: ["productId"],
    where: { productId: { in: productIds } },
    _avg: { rating: true },
    _count: { _all: true },
  });
  return new Map(
    rows.map((r) => [r.productId, { avg: r._avg.rating ?? 0, count: r._count._all }])
  );
}

type RawProduct = {
  id: string;
  title: string;
  description: string;
  price: number;
  category: string;
  imageUrl: string | null;
  imageUrls: string[];
  sellerId: string;
  createdAt: Date;
  seller: { storeName: string } | null;
};

async function toCards(products: RawProduct[]): Promise<ProductCard[]> {
  const stats = await ratingStats(products.map((p) => p.id));
  return products.map((p) => {
    const s = stats.get(p.id);
    return {
      id: p.id,
      title: p.title,
      description: p.description,
      price: p.price,
      category: p.category,
      imageUrl: p.imageUrl ?? p.imageUrls[0] ?? null,
      imageUrls: p.imageUrls,
      sellerId: p.sellerId,
      storeName: p.seller?.storeName ?? null,
      createdAt: p.createdAt,
      avgRating: s ? Math.round(s.avg * 10) / 10 : 0,
      reviewCount: s?.count ?? 0,
    };
  });
}

export type ListSort = "newest" | "price-asc" | "price-desc" | "rating";

export async function listProducts(opts: { category?: string; sort?: ListSort }) {
  const where =
    opts.category && opts.category !== "all" ? { category: opts.category } : {};
  const orderBy =
    opts.sort === "price-asc"
      ? { price: "asc" as const }
      : opts.sort === "price-desc"
        ? { price: "desc" as const }
        : { createdAt: "desc" as const };
  const products = await prisma.product.findMany({ where, orderBy, select: cardSelect });
  const cards = await toCards(products);
  if (opts.sort === "rating") {
    cards.sort((a, b) => b.avgRating - a.avgRating || b.reviewCount - a.reviewCount);
  }
  return cards;
}

/** Load product cards for ids, keeping the given order. */
export async function getCardsByIds(ids: string[]): Promise<ProductCard[]> {
  if (ids.length === 0) return [];
  const products = await prisma.product.findMany({
    where: { id: { in: ids } },
    select: cardSelect,
  });
  const cards = await toCards(products);
  const byId = new Map(cards.map((c) => [c.id, c]));
  return ids.map((id) => byId.get(id)).filter((c): c is ProductCard => !!c);
}

/** Trending = review activity (count × avg rating) + units sold in paid orders. */
export async function trendingProducts(limit = 8): Promise<ProductCard[]> {
  const [reviewRows, orders] = await Promise.all([
    prisma.review.groupBy({
      by: ["productId"],
      _avg: { rating: true },
      _count: { _all: true },
    }),
    prisma.order.findMany({
      where: { status: { in: ["PAID", "PROCESSING", "SHIPPED", "DELIVERED"] } },
      select: { items: true },
    }),
  ]);
  const score = new Map<string, number>();
  for (const r of reviewRows) {
    score.set(r.productId, (score.get(r.productId) ?? 0) + r._count._all * (r._avg.rating ?? 0));
  }
  for (const o of orders) {
    const items = o.items as unknown as Array<{ productId?: string; quantity?: number }> | null;
    if (!Array.isArray(items)) continue;
    for (const it of items) {
      if (!it.productId) continue;
      score.set(it.productId, (score.get(it.productId) ?? 0) + 3 * (it.quantity ?? 1));
    }
  }
  const ids = [...score.entries()]
    .filter(([, s]) => s > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([id]) => id);
  return getCardsByIds(ids);
}

function stem(word: string) {
  return word.length > 3 && word.endsWith("s") ? word.slice(0, -1) : word;
}

/** Keyword search fallback (used when Pinecone / embeddings aren't configured). */
export async function keywordSearch(
  query: string,
  opts: { limit?: number; category?: string; maxPrice?: number } = {}
): Promise<ProductCard[]> {
  const words = query
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 1)
    .map(stem);
  if (words.length === 0) return [];
  const products = await prisma.product.findMany({
    where: {
      ...(opts.category && opts.category !== "all" ? { category: opts.category } : {}),
      ...(typeof opts.maxPrice === "number" ? { price: { lte: opts.maxPrice } } : {}),
      OR: words.flatMap((w) => [
        { title: { contains: w, mode: "insensitive" as const } },
        { description: { contains: w, mode: "insensitive" as const } },
        { category: { contains: w, mode: "insensitive" as const } },
      ]),
    },
    select: cardSelect,
    take: 50,
  });
  const ranked = products
    .map((p) => {
      const title = p.title.toLowerCase();
      const body = `${p.description} ${p.category}`.toLowerCase();
      const s = words.reduce((acc, w) => acc + (title.includes(w) ? 3 : 0) + (body.includes(w) ? 1 : 0), 0);
      return { p, s };
    })
    .sort((a, b) => b.s - a.s)
    .slice(0, opts.limit ?? 10)
    .map((x) => x.p);
  return toCards(ranked);
}

/**
 * Product search used by the header search, AI search and the assistant.
 * Semantic (Pinecone) when configured, keyword otherwise.
 */
export async function searchProducts(
  query: string,
  opts: { limit?: number; category?: string; maxPrice?: number } = {}
): Promise<{ results: ProductCard[]; mode: "semantic" | "keyword" }> {
  const limit = opts.limit ?? 10;
  if (isVectorSearchConfigured()) {
    try {
      const matches = await searchProductVectors(query, {
        topK: limit * 2, // over-fetch: records of deleted products are dropped below
        category: opts.category,
        maxPrice: opts.maxPrice,
      });
      const cards = await getCardsByIds(matches.map((m) => m.id));
      return { results: cards.slice(0, limit), mode: "semantic" };
    } catch (err) {
      console.error("[Search] Vector search failed, falling back to keyword:", err);
    }
  }
  return { results: await keywordSearch(query, { ...opts, limit }), mode: "keyword" };
}
