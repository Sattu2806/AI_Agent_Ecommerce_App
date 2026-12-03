"use client";

import Link from "next/link";
import { ArrowLeft, Lock, Minus, Package, Plus, ShoppingCart, Trash2 } from "lucide-react";
import { StoreHeader } from "@/components/layout/store-header";
import { StoreFooter } from "@/components/layout/store-footer";
import { Button } from "@/components/ui/button";
import { useCart } from "@/contexts/cart-context";
import { formatPrice } from "@/lib/store/api";

export default function CartPage() {
  const { items, totalCount, subtotal, setQuantity, removeItem } = useCart();

  return (
    <div className="min-h-screen bg-background">
      <StoreHeader />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <h1 className="text-2xl font-bold tracking-tight">Your cart</h1>
        <p className="text-sm text-muted-foreground">
          {totalCount} item{totalCount === 1 ? "" : "s"} in your cart
        </p>

        {items.length === 0 ? (
          <div className="mt-8 flex flex-col items-center gap-3 rounded-3xl border border-dashed p-16 text-center">
            <div className="flex size-16 items-center justify-center rounded-full bg-muted">
              <ShoppingCart className="size-7 text-muted-foreground" />
            </div>
            <p className="text-lg font-semibold">Your cart is empty</p>
            <p className="text-sm text-muted-foreground">Find something you love, or ask the AI assistant for ideas.</p>
            <Button asChild>
              <Link href="/">Start shopping</Link>
            </Button>
          </div>
        ) : (
          <div className="mt-6 grid items-start gap-8 lg:grid-cols-[1fr_360px]">
            <div className="space-y-4">
            <div className="divide-y rounded-2xl border">
              {items.map((item) => (
                <div key={item.productId} className="flex items-center gap-4 p-4">
                  <Link
                    href={`/product/${item.productId}`}
                    className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-muted/60 sm:size-24"
                  >
                    {item.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={item.imageUrl} alt="" className="size-full object-contain p-1.5 mix-blend-multiply" />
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

              <Button variant="ghost" className="gap-1.5" asChild>
                <Link href="/">
                  <ArrowLeft className="size-4" /> Continue shopping
                </Link>
              </Button>
            </div>

            <aside className="space-y-4 rounded-2xl border bg-muted/30 p-5 lg:sticky lg:top-24">
              <h2 className="font-semibold">Order summary</h2>
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">
                    Subtotal ({totalCount} item{totalCount === 1 ? "" : "s"})
                  </dt>
                  <dd>{formatPrice(subtotal)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Shipping</dt>
                  <dd className="font-medium text-emerald-600">Free</dd>
                </div>
                <div className="flex justify-between border-t pt-3 text-base font-semibold">
                  <dt>Total</dt>
                  <dd>{formatPrice(subtotal)}</dd>
                </div>
              </dl>
              <Button size="lg" className="w-full" asChild>
                <Link href="/checkout">Proceed to checkout</Link>
              </Button>
              <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                <Lock className="size-3" /> Secure payment with Stripe
              </p>
            </aside>
          </div>
        )}
      </main>
      <StoreFooter />
    </div>
  );
}
