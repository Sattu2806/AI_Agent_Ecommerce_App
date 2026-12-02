import { Request, Response } from "express";
import { prisma } from "../config/db.js";
import type { JwtPayload } from "../middleware/authMiddleware.js";
import {
  indexProductInBackground,
  reindexProductInBackground,
} from "../services/vector/pinecone.js";
import {
  listProducts as listProductCards,
  trendingProducts,
  searchProducts as searchCatalog,
  type ListSort,
} from "../services/catalog.js";
type AuthRequest = Request & { user?: JwtPayload };

export async function createProduct(req: AuthRequest, res: Response) {
  const payload = req.user;
  if (!payload) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }

  const seller = await prisma.seller.findUnique({
    where: { userId: payload.userId },
  });

  if (!seller) {
    res.status(403).json({
      error: "Seller profile required. Set up your store first.",
    });
    return;
  }

  const VALID_CATEGORIES = ["general", "electronics", "clothing", "home", "sports"] as const;

  const body = req.body as {
    title?: string;
    description?: string;
    price?: number;
    category?: string;
    imageUrl?: string;
    imageUrls?: string[];
  };

  const title = typeof body.title === "string" ? body.title.trim() : "";
  const description =
    typeof body.description === "string" ? body.description.trim() : "";
  const price =
    typeof body.price === "number"
      ? body.price
      : typeof body.price === "string"
        ? parseFloat(body.price)
        : NaN;
  const rawCategory = typeof body.category === "string" ? body.category.trim().toLowerCase() : "";
  const category = rawCategory && VALID_CATEGORIES.includes(rawCategory as (typeof VALID_CATEGORIES)[number])
    ? rawCategory
    : "general";
  const imageUrls = Array.isArray(body.imageUrls)
    ? body.imageUrls.filter((u): u is string => typeof u === "string" && u.trim().length > 0)
    : [];
  const imageUrl =
    imageUrls.length > 0
      ? imageUrls[0]
      : typeof body.imageUrl === "string"
        ? body.imageUrl.trim() || null
        : null;

  if (!title || title.length < 2) {
    res.status(400).json({ error: "Title is required (min 2 characters)" });
    return;
  }
  if (!description || description.length < 10) {
    res.status(400).json({
      error: "Description is required (min 10 characters)",
    });
    return;
  }
  if (Number.isNaN(price) || price < 0) {
    res.status(400).json({ error: "Valid price is required (≥ 0)" });
    return;
  }

  try {
    const product = await prisma.product.create({
      data: {
        title,
        description,
        price,
        category,
        imageUrl: imageUrl ?? undefined,
        imageUrls: imageUrls.length > 0 ? imageUrls : undefined,
        sellerId: seller.id,
      },
      select: {
        id: true,
        title: true,
        description: true,
        price: true,
        category: true,
        imageUrl: true,
        sellerId: true,
        createdAt: true,
      },
    });

    // Index in vector DB for semantic search (includes a vision description of the image)
    indexProductInBackground(product);

    res.status(201).json({ product });
  } catch (err) {
    console.error("Create product error:", err);
    res.status(500).json({ error: "Failed to create product" });
  }
}

export async function updateMyProduct(req: AuthRequest, res: Response) {
  const payload = req.user;
  if (!payload) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }

  const productId = (req.params as { productId?: string }).productId;
  if (!productId) {
    res.status(400).json({ error: "Product ID is required" });
    return;
  }

  const seller = await prisma.seller.findUnique({
    where: { userId: payload.userId },
    select: { id: true },
  });

  if (!seller) {
    res.status(403).json({
      error: "Seller profile required. Set up your store first.",
    });
    return;
  }

  const existing = await prisma.product.findUnique({
    where: { id: productId },
    select: {
      id: true,
      sellerId: true,
    },
  });

  if (!existing || existing.sellerId !== seller.id) {
    res.status(404).json({ error: "Product not found" });
    return;
  }

  const VALID_CATEGORIES = ["general", "electronics", "clothing", "home", "sports"] as const;

  const body = req.body as {
    title?: string;
    description?: string;
    price?: number;
    category?: string;
    imageUrl?: string;
    imageUrls?: string[];
  };

  const title = typeof body.title === "string" ? body.title.trim() : "";
  const description =
    typeof body.description === "string" ? body.description.trim() : "";
  const price =
    typeof body.price === "number"
      ? body.price
      : typeof body.price === "string"
        ? parseFloat(body.price)
        : NaN;
  const rawCategory = typeof body.category === "string" ? body.category.trim().toLowerCase() : "";
  const category = rawCategory && VALID_CATEGORIES.includes(rawCategory as (typeof VALID_CATEGORIES)[number])
    ? rawCategory
    : "general";
  const imageUrls = Array.isArray(body.imageUrls)
    ? body.imageUrls.filter((u): u is string => typeof u === "string" && u.trim().length > 0)
    : [];
  const imageUrl =
    imageUrls.length > 0
      ? imageUrls[0]
      : typeof body.imageUrl === "string"
        ? body.imageUrl.trim() || null
        : null;

  if (!title || title.length < 2) {
    res.status(400).json({ error: "Title is required (min 2 characters)" });
    return;
  }
  if (!description || description.length < 10) {
    res.status(400).json({
      error: "Description is required (min 10 characters)",
    });
    return;
  }
  if (Number.isNaN(price) || price < 0) {
    res.status(400).json({ error: "Valid price is required (≥ 0)" });
    return;
  }

  try {
    const product = await prisma.product.update({
      where: { id: productId },
      data: {
        title,
        description,
        price,
        category,
        imageUrl: imageUrl ?? undefined,
        imageUrls: imageUrls.length > 0 ? imageUrls : undefined,
      },
      select: {
        id: true,
        title: true,
        description: true,
        price: true,
        category: true,
        imageUrl: true,
        sellerId: true,
        createdAt: true,
      },
    });

    // Re-index in vector DB, keeping the stored image description if the image didn't change
    reindexProductInBackground(product);

    res.json({ product });
  } catch (err) {
    console.error("Update product error:", err);
    res.status(500).json({ error: "Failed to update product" });
  }
}

export async function getProduct(req: Request, res: Response) {
  const productId = req.params.productId as string;
  if (!productId) {
    res.status(400).json({ error: "Product ID required" });
    return;
  }
  try {
    const product = await prisma.product.findUnique({
      where: { id: productId },
      select: {
        id: true,
        title: true,
        description: true,
        price: true,
        category: true,
        imageUrl: true,
        imageUrls: true,
        sellerId: true,
        createdAt: true,
        seller: {
          select: {
            id: true,
            storeName: true,
            storeLogo: true,
          },
        },
      },
    });
    if (!product) {
      res.status(404).json({ error: "Product not found" });
      return;
    }
    const reviews = await prisma.review.findMany({
      where: { productId },
      orderBy: { createdAt: "desc" },
      select: { id: true, reviewerName: true, rating: true, comment: true, createdAt: true },
    });
    const avgRating =
      reviews.length > 0 ? reviews.reduce((a, r) => a + r.rating, 0) / reviews.length : 0;
    res.json({
      product: {
        ...product,
        avgRating: Math.round(avgRating * 10) / 10,
        reviewCount: reviews.length,
      },
      reviews,
    });
  } catch (err) {
    console.error("Get product error:", err);
    res.status(500).json({ error: "Failed to load product" });
  }
}

/** GET /api/products?category=&sort=newest|price-asc|price-desc|rating */
export async function listProducts(req: Request, res: Response) {
  const category = typeof req.query.category === "string" ? req.query.category : undefined;
  const sortRaw = typeof req.query.sort === "string" ? req.query.sort : "newest";
  const sort = (["newest", "price-asc", "price-desc", "rating"].includes(sortRaw)
    ? sortRaw
    : "newest") as ListSort;
  try {
    const products = await listProductCards({ category, sort });
    res.json({ products });
  } catch (err) {
    console.error("List products error:", err);
    res.status(500).json({ error: "Failed to load products" });
  }
}

/** GET /api/products/trending */
export async function getTrending(_req: Request, res: Response) {
  try {
    res.json({ products: await trendingProducts(8) });
  } catch (err) {
    console.error("Trending error:", err);
    res.status(500).json({ error: "Failed to load trending products" });
  }
}

/** GET /api/products/search?q=  (header search bar) */
export async function searchProducts(req: Request, res: Response) {
  const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
  if (!q) {
    res.json({ products: [], mode: "keyword" });
    return;
  }
  try {
    const { results, mode } = await searchCatalog(q, { limit: 8 });
    res.json({ products: results, mode });
  } catch (err) {
    console.error("Search error:", err);
    res.status(500).json({ error: "Search failed" });
  }
}

/** POST /api/products/:productId/reviews  { rating, comment?, reviewerName? } */
export async function createReview(req: AuthRequest, res: Response) {
  const productId = req.params.productId as string;
  const body = req.body as { rating?: number; comment?: string; reviewerName?: string };
  const rating = Number(body.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    res.status(400).json({ error: "Rating must be a whole number from 1 to 5" });
    return;
  }
  const comment = typeof body.comment === "string" ? body.comment.trim().slice(0, 2000) : "";

  try {
    const product = await prisma.product.findUnique({ where: { id: productId }, select: { id: true } });
    if (!product) {
      res.status(404).json({ error: "Product not found" });
      return;
    }

    let reviewerName = typeof body.reviewerName === "string" ? body.reviewerName.trim() : "";
    let userId: string | null = null;
    if (req.user) {
      const user = await prisma.user.findUnique({
        where: { id: req.user.userId },
        select: { id: true, name: true, email: true },
      });
      if (user) {
        userId = user.id;
        reviewerName = user.name?.trim() || user.email.split("@")[0];
      }
    }
    if (!reviewerName) reviewerName = "Guest";

    const review = await prisma.review.create({
      data: { productId, userId, reviewerName, rating, comment: comment || null },
      select: { id: true, reviewerName: true, rating: true, comment: true, createdAt: true },
    });
    res.status(201).json({ review });
  } catch (err) {
    console.error("Create review error:", err);
    res.status(500).json({ error: "Failed to save review" });
  }
}
