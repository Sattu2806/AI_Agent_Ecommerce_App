"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { LayoutGrid, Package, TrendingUp } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ProductCard, ProductCardSkeleton } from "@/components/store/product-card";
import { CATEGORIES } from "@/lib/store/products";
import {
  fetchProducts,
  fetchTrending,
  type ProductCard as ProductCardData,
  type SortOption,
} from "@/lib/store/api";

const SORTS: { value: SortOption; label: string }[] = [
  { value: "newest", label: "Newest" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
  { value: "rating", label: "Top rated" },
];

export function StorefrontContent() {
  const [category, setCategory] = useState("all");
  const [sort, setSort] = useState<SortOption>("newest");
  const [products, setProducts] = useState<ProductCardData[] | null>(null);
  const [trending, setTrending] = useState<ProductCardData[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchTrending().then(setTrending).catch(() => {});
  }, []);

  useEffect(() => {
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setProducts(null);
    fetchProducts({ category, sort })
      .then((p) => !cancelled && (setProducts(p), setError(null)))
      .catch(() => !cancelled && setError("Couldn't load products. Is the server running?"));
    return () => {
      cancelled = true;
    };
  }, [category, sort]);

  return (
    <main className="mx-auto max-w-7xl space-y-8 px-4 py-6 sm:px-6">
      <section className="relative overflow-hidden rounded-3xl border bg-gradient-to-r from-amber-50 via-violet-50 to-indigo-100 px-6 py-8 sm:px-8">
        <div
          className="pointer-events-none absolute inset-0 opacity-40"
          style={{
            backgroundImage:
              "repeating-linear-gradient(135deg, transparent 0 14px, rgba(255,255,255,0.7) 14px 15px)",
          }}
        />
        <div className="relative">
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">Welcome to store</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight sm:text-4xl">Discover products you&apos;ll love</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Shop electronics, clothing, home, sports, and more. Curated for quality and value.
          </p>
        </div>
      </section>

      {trending.length > 0 && (
        <section>
          <div className="mb-3 flex items-center gap-2">
            <TrendingUp className="size-4" />
            <h2 className="font-semibold">Trending Products</h2>
            <span className="text-xs text-muted-foreground">Based on reviews and sales</span>
          </div>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {trending.map((p) => (
              <Link
                key={p.id}
                href={`/product/${p.id}`}
                title={p.title}
                className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-white transition-shadow hover:shadow-md"
              >
                {p.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.imageUrl} alt={p.title} className="size-full object-contain p-1" />
                ) : (
                  <Package className="size-6 text-muted-foreground" />
                )}
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">Category</span>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CATEGORIES.map((c) => (
                  <SelectItem key={c.value} value={c.value}>
                    {c.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <LayoutGrid className="size-4" />
              {products?.length ?? 0} products
            </span>
            <Select value={sort} onValueChange={(v) => setSort(v as SortOption)}>
              <SelectTrigger className="w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SORTS.map((s) => (
                  <SelectItem key={s.value} value={s.value}>
                    {s.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {error ? (
          <p className="rounded-xl border border-dashed p-10 text-center text-sm text-destructive">{error}</p>
        ) : products === null ? (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <ProductCardSkeleton key={i} />
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">
            No products yet.{" "}
            <Link href="/seller" className="font-medium text-foreground underline">
              Become a seller
            </Link>{" "}
            and add the first one.
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
            {products.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
