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
    <div className="group flex flex-col overflow-hidden rounded-2xl border border-border/70 bg-card shadow-xs transition-shadow hover:shadow-md">
      <Link href={`/product/${product.id}`} className="block aspect-square overflow-hidden bg-white">
        {product.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={product.imageUrl}
            alt={product.title}
            className="size-full object-contain p-4 transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex size-full items-center justify-center bg-muted">
            <Package className="size-12 text-muted-foreground" />
          </div>
        )}
      </Link>
      <div className="flex flex-1 flex-col gap-1.5 p-4">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
          {product.category}
        </p>
        <Link href={`/product/${product.id}`} className="line-clamp-2 text-sm font-medium leading-snug hover:underline">
          {product.title}
        </Link>
        <div className="flex items-center gap-1 text-xs text-muted-foreground">
          <Star className="size-3.5 fill-amber-400 text-amber-400" />
          <span className="font-medium text-foreground">{product.avgRating || 0}</span>
          <span>·</span>
          <span>
            {product.reviewCount} review{product.reviewCount === 1 ? "" : "s"}
          </span>
        </div>
        <p className="mt-auto pt-1 text-lg font-semibold">{formatPrice(product.price)}</p>
        <Button
          variant={inCart ? "secondary" : "outline"}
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
      <div className="aspect-square animate-pulse bg-muted" />
      <div className="space-y-2 p-4">
        <div className="h-3 w-16 animate-pulse rounded bg-muted" />
        <div className="h-4 w-full animate-pulse rounded bg-muted" />
        <div className="h-5 w-20 animate-pulse rounded bg-muted" />
      </div>
    </div>
  );
}
