"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2, Lock } from "lucide-react";
import { StoreHeader } from "@/components/layout/store-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { useCart } from "@/contexts/cart-context";
import { getToken } from "@/lib/auth";
import { startCheckout } from "@/lib/orders";
import { formatPrice } from "@/lib/store/api";

export default function CheckoutPage() {
  const { items, subtotal } = useCart();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [loggedIn, setLoggedIn] = useState(true);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoggedIn(!!getToken());
  }, []);

  async function pay() {
    setLoading(true);
    setError("");
    try {
      const url = await startCheckout(items.map((i) => ({ productId: i.productId, quantity: i.quantity })));
      window.location.href = url;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Checkout failed");
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-muted/30">
      <StoreHeader />
      <main className="mx-auto max-w-lg px-4 py-8">
        <Link href="/cart" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" /> Back to cart
        </Link>
        <Card>
          <CardHeader>
            <CardTitle>Checkout</CardTitle>
            <CardDescription>Review your order, then pay securely with Stripe.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {items.length === 0 ? (
              <p className="text-sm text-muted-foreground">Your cart is empty.</p>
            ) : (
              items.map((i) => (
                <div key={i.productId} className="flex justify-between gap-4 text-sm">
                  <span className="line-clamp-1">
                    {i.quantity} × {i.title}
                  </span>
                  <span className="shrink-0 font-medium">{formatPrice(i.price * i.quantity)}</span>
                </div>
              ))
            )}
            <Separator />
            <div className="flex justify-between font-semibold">
              <span>Total</span>
              <span>{formatPrice(subtotal)}</span>
            </div>
            {!loggedIn && (
              <p className="rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
                <Link href="/sign-in?redirect=/checkout" className="font-medium text-foreground underline">
                  Sign in
                </Link>{" "}
                to see this order in My orders later. You can also check out as a guest.
              </p>
            )}
            {error && <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
          </CardContent>
          <CardFooter>
            <Button className="w-full gap-2" onClick={pay} disabled={loading || items.length === 0}>
              {loading ? <Loader2 className="size-4 animate-spin" /> : <Lock className="size-4" />}
              Pay {formatPrice(subtotal)} with Stripe
            </Button>
          </CardFooter>
        </Card>
      </main>
    </div>
  );
}
