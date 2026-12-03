"use client";

import Link from "next/link";
import { Check, Package, ShoppingCart, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCart } from "@/contexts/cart-context";
import { formatPrice, type ProductCard as ProductCardData } from "@/lib/store/api";

export function ProductCard({ product }: { product: ProductCardData }) {
  const { addItem, isInCart } = useCart();
  const inCart = isInCart(product.id);

  return (
    <div className="group flex flex-col overflow-hidden rounded-2xl border border-border/70 bg-card shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-border hover:shadow-lg">
      <Link
        href={`/product/${product.id}`}
        className="relative m-2 mb-0 block aspect-square overflow-hidden rounded-xl bg-gradient-to-b from-muted/40 to-muted/80"
      >
        <span className="absolute left-2 top-2 z-10 rounded-full bg-background/90 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground shadow-xs backdrop-blur">
          {product.category}
        </span>
        {product.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={product.imageUrl}
            alt={product.title}
            className="size-full object-contain p-5 mix-blend-multiply transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex size-full items-center justify-center">
            <Package className="size-12 text-muted-foreground" />
          </div>
        )}
      </Link>
      <div className="flex flex-1 flex-col gap-1.5 p-3 sm:p-4">
        <Link href={`/product/${product.id}`} className="line-clamp-2 text-sm font-medium leading-snug hover:underline">
          {product.title}
        </Link>
        {product.storeName && <p className="truncate text-xs text-muted-foreground">{product.storeName}</p>}
        <div className="flex items-center gap-1 text-xs text-muted-foreground">
          {product.reviewCount > 0 ? (
            <>
              <Star className="size-3.5 fill-amber-400 text-amber-400" />
              <span className="font-medium text-foreground">{product.avgRating.toFixed(1)}</span>
              <span>
                ({product.reviewCount} review{product.reviewCount === 1 ? "" : "s"})
              </span>
            </>
          ) : (
            <>
              <Star className="size-3.5 text-muted-foreground/50" />
              <span>No reviews yet</span>
            </>
          )}
        </div>
        <p className="mt-auto pt-1 text-lg font-bold tracking-tight">{formatPrice(product.price)}</p>
        <Button
          variant={inCart ? "secondary" : "default"}
          size="sm"
          className="mt-1 w-full gap-2"
          onClick={() =>
            !inCart &&
            addItem({
              productId: product.id,
              title: product.title,
              price: product.price,
              imageUrl: product.imageUrl,
            })
          }
        >
          {inCart ? <Check className="size-4" /> : <ShoppingCart className="size-4" />}
          {inCart ? "In cart" : "Add to cart"}
        </Button>
      </div>
    </div>
  );
}

export function ProductCardSkeleton() {
  return (
    <div className="flex flex-col overflow-hidden rounded-2xl border border-border/70 bg-card">
      <div className="m-2 mb-0 aspect-square animate-pulse rounded-xl bg-muted" />
      <div className="space-y-2 p-4">
        <div className="h-3 w-16 animate-pulse rounded bg-muted" />
        <div className="h-4 w-full animate-pulse rounded bg-muted" />
        <div className="h-5 w-20 animate-pulse rounded bg-muted" />
      </div>
    </div>
  );
}
