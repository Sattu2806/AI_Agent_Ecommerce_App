"use client";

import Link from "next/link";
import { Minus, Package, Plus, ShoppingCart, Trash2 } from "lucide-react";
import { StoreHeader } from "@/components/layout/store-header";
import { Button } from "@/components/ui/button";
import { useCart } from "@/contexts/cart-context";
import { formatPrice } from "@/lib/store/api";

export default function CartPage() {
  const { items, totalCount, subtotal, setQuantity, removeItem } = useCart();

  return (
    <div className="min-h-screen bg-background">
      <StoreHeader />
      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        <h1 className="text-2xl font-bold tracking-tight">Your cart</h1>
        <p className="text-sm text-muted-foreground">
          {totalCount} item{totalCount === 1 ? "" : "s"} in your cart
        </p>

        {items.length === 0 ? (
          <div className="mt-8 flex flex-col items-center gap-3 rounded-2xl border border-dashed p-12 text-center">
            <ShoppingCart className="size-10 text-muted-foreground" />
            <p className="text-muted-foreground">Your cart is empty.</p>
            <Button asChild>
              <Link href="/">Start shopping</Link>
            </Button>
          </div>
        ) : (
          <>
            <div className="mt-6 divide-y rounded-2xl border">
              {items.map((item) => (
                <div key={item.productId} className="flex items-center gap-4 p-4">
                  <Link
                    href={`/product/${item.productId}`}
                    className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white"
                  >
                    {item.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={item.imageUrl} alt="" className="size-full object-contain" />
                    ) : (
                      <Package className="size-8 text-muted-foreground" />
                    )}
                  </Link>
                  <div className="min-w-0 flex-1">
                    <Link href={`/product/${item.productId}`} className="line-clamp-2 text-sm font-medium hover:underline">
                      {item.title}
                    </Link>
                    <p className="mt-1 font-semibold">{formatPrice(item.price)}</p>
                  </div>
                  <div className="flex items-center gap-1 rounded-lg border">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8"
                      onClick={() => setQuantity(item.productId, item.quantity - 1)}
                      aria-label="Decrease quantity"
                    >
                      <Minus className="size-3.5" />
                    </Button>
                    <span className="w-6 text-center text-sm">{item.quantity}</span>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8"
                      onClick={() => setQuantity(item.productId, item.quantity + 1)}
                      aria-label="Increase quantity"
                    >
                      <Plus className="size-3.5" />
                    </Button>
                  </div>
                  <p className="hidden w-20 text-right text-sm font-medium sm:block">
                    {formatPrice(item.price * item.quantity)}
                  </p>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-8 text-muted-foreground hover:text-destructive"
                    onClick={() => removeItem(item.productId)}
                    aria-label="Remove item"
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              ))}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
              <Button variant="outline" asChild>
                <Link href="/">Continue shopping</Link>
              </Button>
              <div className="flex items-center gap-4">
                <p className="text-lg font-semibold">Subtotal: {formatPrice(subtotal)}</p>
                <Button asChild>
                  <Link href="/checkout">Proceed to checkout</Link>
                </Button>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
