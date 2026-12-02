import { API_URL, getToken } from "@/lib/auth";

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
  createdAt: string;
  avgRating: number;
  reviewCount: number;
};

export type ProductDetail = {
  id: string;
  title: string;
  description: string;
  price: number;
  category: string;
  imageUrl: string | null;
  imageUrls: string[];
  sellerId: string;
  createdAt: string;
  seller: { id: string; storeName: string; storeLogo: string | null } | null;
  avgRating: number;
  reviewCount: number;
};

export type Review = {
  id: string;
  reviewerName: string;
  rating: number;
  comment: string | null;
  createdAt: string;
};

export type SortOption = "newest" | "price-asc" | "price-desc" | "rating";

function authHeaders(): Record<string, string> {
  const token = getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function fetchProducts(params: { category?: string; sort?: SortOption } = {}) {
  const qs = new URLSearchParams();
  if (params.category && params.category !== "all") qs.set("category", params.category);
  if (params.sort) qs.set("sort", params.sort);
  const res = await fetch(`${API_URL}/api/products?${qs}`);
  if (!res.ok) throw new Error("Failed to load products");
  const data = await res.json();
  return data.products as ProductCard[];
}

export async function fetchTrending() {
  const res = await fetch(`${API_URL}/api/products/trending`);
  if (!res.ok) return [];
  const data = await res.json();
  return data.products as ProductCard[];
}

export async function searchProducts(q: string, signal?: AbortSignal) {
  const res = await fetch(`${API_URL}/api/products/search?q=${encodeURIComponent(q)}`, { signal });
  if (!res.ok) return [];
  const data = await res.json();
  return data.products as ProductCard[];
}

export async function fetchProduct(id: string) {
  const res = await fetch(`${API_URL}/api/products/${encodeURIComponent(id)}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error("Failed to load product");
  return (await res.json()) as { product: ProductDetail; reviews: Review[] };
}

export async function submitReview(
  productId: string,
  body: { rating: number; comment?: string; reviewerName?: string }
) {
  const res = await fetch(`${API_URL}/api/products/${encodeURIComponent(productId)}/reviews`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "Failed to submit review");
  return data.review as Review;
}

export function formatPrice(n: number) {
  return `$${n.toFixed(2)}`;
}
