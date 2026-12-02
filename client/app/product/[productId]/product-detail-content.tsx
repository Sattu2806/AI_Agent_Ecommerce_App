"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, Package, ShoppingCart, Store } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { StarRating } from "@/components/store/star-rating";
import { useCart } from "@/contexts/cart-context";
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
      <Link href="/" className="mb-5 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Back to store
      </Link>

      <div className="grid gap-10 md:grid-cols-2">
        <div className="space-y-3">
          <div className="flex aspect-square items-center justify-center overflow-hidden rounded-2xl border bg-white">
            {images[activeImage] ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={images[activeImage]} alt={product.title} className="size-full object-contain p-6" />
            ) : (
              <Package className="size-16 text-muted-foreground" />
            )}
          </div>
          {images.length > 1 && (
            <div className="flex gap-2">
              {images.map((src, i) => (
                <button
                  key={src}
                  type="button"
                  onClick={() => setActiveImage(i)}
                  className={cn(
                    "size-16 overflow-hidden rounded-lg border-2 bg-white",
                    i === activeImage ? "border-primary" : "border-transparent opacity-70 hover:opacity-100"
                  )}
                  aria-label={`Show image ${i + 1}`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={src} alt="" className="size-full object-contain" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-5">
          <div className="space-y-2">
            <Badge variant="secondary" className="capitalize">
              {product.category}
            </Badge>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{product.title}</h1>
            {product.seller && (
              <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                <Store className="size-4" /> {product.seller.storeName}
              </p>
            )}
            <div className="flex items-center gap-2 text-sm">
              <StarRating value={product.avgRating} size="sm" />
              <span className="text-muted-foreground">
                {product.avgRating || 0} · {product.reviewCount} review{product.reviewCount === 1 ? "" : "s"}
              </span>
            </div>
          </div>
          <p className="text-3xl font-semibold">{formatPrice(product.price)}</p>
          <p className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground">{product.description}</p>
          <Button
            size="lg"
            className="gap-2"
            variant={inCart ? "secondary" : "default"}
            onClick={() =>
              addItem({
                productId: product.id,
                title: product.title,
                price: product.price,
                imageUrl: images[0] ?? null,
              })
            }
          >
            {inCart ? <Check className="size-4" /> : <ShoppingCart className="size-4" />}
            {inCart ? "Add another" : "Add to cart"}
          </Button>
          {inCart && (
            <Link href="/cart" className="ml-3 text-sm font-medium underline">
              View cart
            </Link>
          )}

          <Separator />

          <ReviewsSection
            productId={product.id}
            reviews={reviews}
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
        </div>
      </div>
    </main>
  );
}

function ReviewsSection({
  productId,
  reviews,
  onAdded,
}: {
  productId: string;
  reviews: Review[];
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
    <section className="space-y-5">
      <h2 className="text-lg font-semibold">Reviews</h2>
      <form onSubmit={onSubmit} className="space-y-3">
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
        <Button type="submit" variant="outline" disabled={submitting}>
          {submitting ? "Submitting…" : "Submit review"}
        </Button>
      </form>

      <div className="space-y-4">
        {reviews.length === 0 ? (
          <p className="text-sm text-muted-foreground">No reviews yet. Be the first!</p>
        ) : (
          reviews.map((r) => (
            <div key={r.id} className="space-y-1 rounded-xl border p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-medium">{r.reviewerName}</p>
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
