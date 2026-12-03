"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Dumbbell,
  Home,
  Image as ImageIcon,
  LayoutGrid,
  Mic,
  Package,
  Shirt,
  Sparkles,
  Store,
  TrendingUp,
  Tv,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useChatSidebar } from "@/contexts/chat-sidebar-context";
import { cn } from "@/lib/utils";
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
  formatPrice,
  type ProductCard as ProductCardData,
  type SortOption,
} from "@/lib/store/api";

const SORTS: { value: SortOption; label: string }[] = [
  { value: "newest", label: "Newest" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
  { value: "rating", label: "Top rated" },
];

const CATEGORY_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  all: LayoutGrid,
  general: Store,
  electronics: Tv,
  clothing: Shirt,
  home: Home,
  sports: Dumbbell,
};

export function StorefrontContent() {
  const { open: openChat } = useChatSidebar();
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
    <main className="mx-auto max-w-7xl space-y-10 px-4 py-6 sm:px-6">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-950 via-violet-900 to-indigo-800 px-6 py-10 text-white sm:px-10 sm:py-14">
        <div className="pointer-events-none absolute -right-20 -top-24 size-80 rounded-full bg-fuchsia-500/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 left-1/3 size-80 rounded-full bg-sky-400/20 blur-3xl" />
        <div className="relative grid items-center gap-10 lg:grid-cols-[1.3fr_1fr]">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium backdrop-blur">
              <Sparkles className="size-3.5" /> AI-powered shopping
            </span>
            <h1 className="mt-4 text-4xl font-bold tracking-tight sm:text-5xl">
              Find what you love,
              <br />
              <span className="bg-gradient-to-r from-fuchsia-300 to-sky-300 bg-clip-text text-transparent">
                just by asking.
              </span>
            </h1>
            <p className="mt-4 max-w-md text-sm text-white/75 sm:text-base">
              Chat or talk with our AI assistant, search with a photo, and check out securely in seconds.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Button size="lg" className="gap-2 bg-white text-indigo-950 hover:bg-white/90" onClick={openChat}>
                <Sparkles className="size-4" /> Ask the AI assistant
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="gap-2 border-white/30 bg-white/5 text-white hover:bg-white/15 hover:text-white"
                asChild
              >
                <Link href="/ai-search">
                  <ImageIcon className="size-4" /> Search by image
                </Link>
              </Button>
            </div>
          </div>
          <div className="hidden gap-3 sm:grid">
            {[
              { icon: Sparkles, title: "Shopping assistant", text: "\u201cShow me running shoes under $50\u201d" },
              { icon: ImageIcon, title: "Visual search", text: "Upload a photo, find similar products" },
              { icon: Mic, title: "Voice", text: "Talk to the assistant, hear its answers" },
            ].map(({ icon: Icon, title, text }) => (
              <div
                key={title}
                className="flex items-center gap-4 rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur"
              >
                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/15">
                  <Icon className="size-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold">{title}</p>
                  <p className="text-xs text-white/70">{text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {trending.length > 0 && (
        <section>
          <div className="mb-4 flex items-end justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-xl font-semibold tracking-tight">
                <TrendingUp className="size-5 text-violet-600" /> Trending now
              </h2>
              <p className="text-sm text-muted-foreground">Based on reviews and sales</p>
            </div>
          </div>
          <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
            {trending.map((p, i) => (
              <Link
                key={p.id}
                href={`/product/${p.id}`}
                className="group flex w-64 shrink-0 snap-start items-center gap-3 rounded-2xl border bg-card p-3 transition-all hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="relative flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-muted/50">
                  {p.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.imageUrl} alt={p.title} className="size-full object-contain p-1" />
                  ) : (
                    <Package className="size-6 text-muted-foreground" />
                  )}
                  <span className="absolute left-1 top-1 flex size-5 items-center justify-center rounded-full bg-foreground text-[10px] font-semibold text-background">
                    {i + 1}
                  </span>
                </div>
                <div className="min-w-0">
                  <p className="line-clamp-2 text-sm font-medium leading-snug group-hover:underline">{p.title}</p>
                  <p className="mt-1 text-sm font-semibold">{formatPrice(p.price)}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold tracking-tight">Shop all products</h2>
            <p className="text-sm text-muted-foreground">
              {products === null ? "Loading…" : `${products.length} product${products.length === 1 ? "" : "s"}`}
            </p>
          </div>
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

        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" role="tablist" aria-label="Category">
          {CATEGORIES.map((c) => {
            const Icon = CATEGORY_ICONS[c.value] ?? LayoutGrid;
            const active = category === c.value;
            return (
              <button
                key={c.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setCategory(c.value)}
                className={cn(
                  "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-medium transition-colors",
                  active
                    ? "border-foreground bg-foreground text-background"
                    : "bg-background text-muted-foreground hover:border-foreground/40 hover:text-foreground"
                )}
              >
                <Icon className="size-4" />
                {c.value === "all" ? "All" : c.label}
              </button>
            );
          })}
        </div>

        {error ? (
          <p className="rounded-xl border border-dashed p-10 text-center text-sm text-destructive">{error}</p>
        ) : products === null ? (
          <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <ProductCardSkeleton key={i} />
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed p-12 text-center">
            <Package className="size-10 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              {category === "all" ? "No products yet." : "No products in this category yet."}
            </p>
            <Button variant="outline" size="sm" className="gap-1.5" asChild>
              <Link href="/seller">
                Become a seller <ArrowRight className="size-3.5" />
              </Link>
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
            {products.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
