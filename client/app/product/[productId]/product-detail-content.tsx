"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  ChevronRight,
  Lock,
  Minus,
  Package,
  Plus,
  RotateCcw,
  ShoppingCart,
  Sparkles,
  Star,
  Store,
  Truck,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { StarRating } from "@/components/store/star-rating";
import { useCart } from "@/contexts/cart-context";
import { useChatSidebar } from "@/contexts/chat-sidebar-context";
import { getToken } from "@/lib/auth";
import { cn } from "@/lib/utils";
import {
  fetchProduct,
  formatPrice,
  submitReview,
  type ProductDetail,
  type Review,
} from "@/lib/store/api";

export function ProductDetailContent({ productId }: { productId: string }) {
  const { addItem, isInCart } = useCart();
  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "notfound" | "error">("loading");
  const [activeImage, setActiveImage] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const { open: openChat } = useChatSidebar();

  useEffect(() => {
    fetchProduct(productId)
      .then((data) => {
        if (!data) return setState("notfound");
        setProduct(data.product);
        setReviews(data.reviews);
        setActiveImage(0);
        setState("ready");
      })
      .catch(() => setState("error"));
  }, [productId]);

  if (state === "loading") {
    return (
      <main className="mx-auto grid max-w-6xl gap-10 px-4 py-8 sm:px-6 md:grid-cols-2">
        <div className="aspect-square animate-pulse rounded-2xl bg-muted" />
        <div className="space-y-4">
          <div className="h-8 w-3/4 animate-pulse rounded bg-muted" />
          <div className="h-6 w-24 animate-pulse rounded bg-muted" />
          <div className="h-24 animate-pulse rounded bg-muted" />
        </div>
      </main>
    );
  }

  if (state !== "ready" || !product) {
    return (
      <main className="mx-auto max-w-6xl px-4 py-16 text-center">
        <p className="text-muted-foreground">
          {state === "notfound" ? "This product doesn't exist." : "Couldn't load this product."}
        </p>
        <Button variant="outline" className="mt-4" asChild>
          <Link href="/">Back to store</Link>
        </Button>
      </main>
    );
  }

  const images = Array.from(new Set([product.imageUrl, ...product.imageUrls].filter(Boolean))) as string[];
  const inCart = isInCart(product.id);

  return (
    <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      <nav className="mb-5 flex items-center gap-1 text-sm text-muted-foreground">
        <Link href="/" className="inline-flex items-center gap-1.5 hover:text-foreground">
          <ArrowLeft className="size-4" /> Store
        </Link>
        <ChevronRight className="size-3.5" />
        <span className="capitalize">{product.category}</span>
        <ChevronRight className="size-3.5" />
        <span className="truncate text-foreground">{product.title}</span>
      </nav>

      <div className="grid gap-8 md:grid-cols-2 lg:gap-14">
        <div className="space-y-3 md:sticky md:top-24 md:self-start">
          <div className="flex aspect-square items-center justify-center overflow-hidden rounded-3xl bg-gradient-to-b from-muted/40 to-muted/80">
            {images[activeImage] ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={images[activeImage]}
                alt={product.title}
                className="size-full object-contain p-8 mix-blend-multiply"
              />
            ) : (
              <Package className="size-16 text-muted-foreground" />
            )}
          </div>
          {images.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {images.map((src, i) => (
                <button
                  key={src}
                  type="button"
                  onClick={() => setActiveImage(i)}
                  className={cn(
                    "size-20 shrink-0 overflow-hidden rounded-xl border-2 bg-muted/50 transition-all",
                    i === activeImage ? "border-foreground" : "border-transparent opacity-70 hover:opacity-100"
                  )}
                  aria-label={`Show image ${i + 1}`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={src} alt="" className="size-full object-contain mix-blend-multiply" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-6">
          <div className="space-y-3">
            <Badge variant="secondary" className="capitalize">
              {product.category}
            </Badge>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{product.title}</h1>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
              <a href="#reviews" className="flex items-center gap-2 hover:underline">
                <StarRating value={product.avgRating} size="sm" />
                <span className="text-muted-foreground">
                  {product.reviewCount > 0
                    ? `${product.avgRating.toFixed(1)} (${product.reviewCount} review${product.reviewCount === 1 ? "" : "s"})`
                    : "No reviews yet"}
                </span>
              </a>
              {product.seller && (
                <span className="flex items-center gap-1.5 text-muted-foreground">
                  <Store className="size-4" /> {product.seller.storeName}
                </span>
              )}
            </div>
          </div>

          <p className="text-4xl font-bold tracking-tight">{formatPrice(product.price)}</p>
          <p className="whitespace-pre-line leading-relaxed text-muted-foreground">{product.description}</p>

          <div className="space-y-3 rounded-2xl border p-4">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center rounded-lg border">
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-10"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                >
                  <Minus className="size-4" />
                </Button>
                <span className="w-8 text-center text-sm font-medium">{quantity}</span>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-10"
                  onClick={() => setQuantity((q) => Math.min(99, q + 1))}
                  aria-label="Increase quantity"
                >
                  <Plus className="size-4" />
                </Button>
              </div>
              <Button
                size="lg"
                className="h-10 flex-1 gap-2"
                onClick={() => {
                  addItem(
                    {
                      productId: product.id,
                      title: product.title,
                      price: product.price,
                      imageUrl: images[0] ?? null,
                    },
                    quantity
                  );
                  setQuantity(1);
                }}
              >
                {inCart ? <Check className="size-4" /> : <ShoppingCart className="size-4" />}
                {inCart ? "Add more to cart" : "Add to cart"}
              </Button>
            </div>
            {inCart && (
              <Button variant="outline" className="w-full" asChild>
                <Link href="/cart">View cart &amp; checkout</Link>
              </Button>
            )}
            <button
              type="button"
              onClick={openChat}
              className="flex w-full items-center gap-3 rounded-xl bg-gradient-to-r from-violet-50 to-indigo-50 p-3 text-left transition-colors hover:from-violet-100 hover:to-indigo-100"
            >
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-violet-600 to-indigo-600 text-white">
                <Sparkles className="size-4" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-medium">Ask AI about this product</p>
                <p className="text-xs text-muted-foreground">Sizing, quality, what reviewers say…</p>
              </div>
              <ChevronRight className="ml-auto size-4 text-muted-foreground" />
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center text-xs text-muted-foreground">
            {[
              { icon: Truck, label: "Fast shipping" },
              { icon: RotateCcw, label: "Cancel before shipping" },
              { icon: Lock, label: "Secure Stripe checkout" },
            ].map(({ icon: Icon, label }) => (
              <div key={label} className="flex flex-col items-center gap-1.5 rounded-xl bg-muted/50 px-2 py-3">
                <Icon className="size-4 text-foreground" />
                {label}
              </div>
            ))}
          </div>
        </div>
      </div>

      <Separator className="my-12" />

      <ReviewsSection
        productId={product.id}
        reviews={reviews}
        avgRating={product.avgRating}
        onAdded={(r) => {
          const next = [r, ...reviews];
          setReviews(next);
          setProduct({
            ...product,
            reviewCount: next.length,
            avgRating: Math.round((next.reduce((a, x) => a + x.rating, 0) / next.length) * 10) / 10,
          });
        }}
      />
    </main>
  );
}

function ReviewsSection({
  productId,
  reviews,
  avgRating,
  onAdded,
}: {
  productId: string;
  reviews: Review[];
  avgRating: number;
  onAdded: (r: Review) => void;
}) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [name, setName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [loggedIn, setLoggedIn] = useState(false);

  useEffect(() => {
    setLoggedIn(!!getToken());
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (rating < 1) {
      setError("Please choose a rating.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const review = await submitReview(productId, {
        rating,
        comment: comment.trim() || undefined,
        reviewerName: loggedIn ? undefined : name.trim() || undefined,
      });
      onAdded(review);
      setRating(0);
      setComment("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit review");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section id="reviews" className="grid scroll-mt-24 gap-10 md:grid-cols-[320px_1fr]">
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Customer reviews</h2>
          <div className="mt-3 flex items-center gap-3">
            <span className="text-4xl font-bold">{reviews.length ? avgRating.toFixed(1) : "–"}</span>
            <div>
              <StarRating value={avgRating} size="sm" />
              <p className="text-xs text-muted-foreground">
                {reviews.length} review{reviews.length === 1 ? "" : "s"}
              </p>
            </div>
          </div>
          <div className="mt-4 space-y-1.5">
            {[5, 4, 3, 2, 1].map((n) => {
              const count = reviews.filter((r) => r.rating === n).length;
              const pct = reviews.length ? (count / reviews.length) * 100 : 0;
              return (
                <div key={n} className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span className="flex w-6 items-center gap-0.5">
                    {n} <Star className="size-3 fill-current" />
                  </span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-amber-400" style={{ width: `${pct}%` }} />
                  </div>
                  <span className="w-5 text-right">{count}</span>
                </div>
              );
            })}
          </div>
        </div>
      <form onSubmit={onSubmit} className="space-y-3 rounded-2xl border p-4">
        <p className="font-semibold">Write a review</p>
        <div className="space-y-1">
          <label className="text-sm font-medium">Your rating *</label>
          <StarRating value={rating} onChange={setRating} size="lg" />
        </div>
        {!loggedIn && (
          <div className="space-y-1">
            <label className="text-sm font-medium" htmlFor="reviewerName">
              Your name (optional)
            </label>
            <Input id="reviewerName" value={name} onChange={(e) => setName(e.target.value)} placeholder="Guest" />
          </div>
        )}
        <div className="space-y-1">
          <label className="text-sm font-medium" htmlFor="comment">
            Comment (optional)
          </label>
          <Textarea
            id="comment"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Share your experience with this product..."
            rows={3}
          />
        </div>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <Button type="submit" className="w-full" disabled={submitting}>
          {submitting ? "Submitting…" : "Submit review"}
        </Button>
      </form>
      </div>

      <div className="space-y-4">
        {reviews.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed p-12 text-center">
            <Star className="size-8 text-muted-foreground/50" />
            <p className="font-medium">No reviews yet</p>
            <p className="text-sm text-muted-foreground">Be the first to share your experience.</p>
          </div>
        ) : (
          reviews.map((r) => (
            <div key={r.id} className="space-y-2 rounded-2xl border p-5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="flex size-8 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-indigo-500 text-xs font-semibold uppercase text-white">
                    {r.reviewerName?.[0] ?? "?"}
                  </div>
                  <p className="text-sm font-medium">{r.reviewerName}</p>
                </div>
                <span className="text-xs text-muted-foreground">
                  {new Date(r.createdAt).toLocaleDateString()}
                </span>
              </div>
              <StarRating value={r.rating} size="sm" />
              {r.comment && <p className="text-sm text-muted-foreground">{r.comment}</p>}
            </div>
          ))
        )}
      </div>
    </section>
  );
}
