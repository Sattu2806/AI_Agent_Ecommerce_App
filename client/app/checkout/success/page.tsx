"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import { StoreHeader } from "@/components/layout/store-header";
import { Button } from "@/components/ui/button";
import { useCart } from "@/contexts/cart-context";
import { confirmCheckout, type Order } from "@/lib/orders";

function SuccessContent() {
  const params = useSearchParams();
  const sessionId = params.get("session_id");
  const { clear } = useCart();
  const [order, setOrder] = useState<Order | null>(null);
  const [state, setState] = useState<"loading" | "paid" | "pending" | "error">("loading");
  const done = useRef(false);

  useEffect(() => {
    if (!sessionId || done.current) return;
    done.current = true;
    confirmCheckout(sessionId)
      .then((o) => {
        setOrder(o);
        if (o && o.status !== "PENDING" && o.status !== "FAILED") {
          setState("paid");
          clear();
        } else setState("pending");
      })
      .catch(() => setState("error"));
  }, [sessionId, clear]);

  if (!sessionId) {
    return <p className="text-muted-foreground">Missing checkout session.</p>;
  }

  return (
    <div className="flex flex-col items-center gap-4 text-center">
      {state === "loading" && <Loader2 className="size-10 animate-spin text-muted-foreground" />}
      {state === "paid" && <CheckCircle2 className="size-12 text-emerald-500" />}
      {(state === "pending" || state === "error") && <XCircle className="size-12 text-amber-500" />}
      <h1 className="text-2xl font-bold">
        {state === "loading"
          ? "Confirming your payment…"
          : state === "paid"
            ? "Thank you for your order!"
            : state === "pending"
              ? "Payment not completed yet"
              : "We couldn't confirm your payment"}
      </h1>
      {order && state === "paid" && (
        <p className="text-sm text-muted-foreground">
          Order <span className="font-mono">{order.id.slice(0, 8)}</span> · ${(order.amountTotal / 100).toFixed(2)}
          {order.customerEmail ? ` · receipt sent to ${order.customerEmail}` : ""}
        </p>
      )}
      <div className="flex gap-3">
        <Button variant="outline" asChild>
          <Link href="/">Continue shopping</Link>
        </Button>
        <Button asChild>
          <Link href="/my-orders">My orders</Link>
        </Button>
      </div>
    </div>
  );
}

export default function CheckoutSuccessPage() {
  return (
    <div className="min-h-screen bg-background">
      <StoreHeader />
      <main className="mx-auto max-w-xl px-4 py-16">
        <Suspense fallback={<Loader2 className="mx-auto size-10 animate-spin text-muted-foreground" />}>
          <SuccessContent />
        </Suspense>
      </main>
    </div>
  );
}
