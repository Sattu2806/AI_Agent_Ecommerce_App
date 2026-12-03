"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Package, ShoppingBag } from "lucide-react";
import { StoreHeader } from "@/components/layout/store-header";
import { StoreFooter } from "@/components/layout/store-footer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getToken } from "@/lib/auth";
import { cancelOrder, fetchMyOrders, type Order } from "@/lib/orders";
import { formatPrice } from "@/lib/store/api";

const statusVariant: Record<string, "default" | "secondary" | "outline" | "destructive"> = {
  PAID: "default",
  PROCESSING: "default",
  SHIPPED: "outline",
  DELIVERED: "default",
  FAILED: "destructive",
  REFUNDED: "secondary",
  CANCELLED: "secondary",
  PENDING: "secondary",
};

export default function MyOrdersPage() {
  const router = useRouter();
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [error, setError] = useState("");
  const [cancelling, setCancelling] = useState<string | null>(null);

  useEffect(() => {
    if (!getToken()) {
      router.replace("/sign-in?redirect=/my-orders");
      return;
    }
    fetchMyOrders()
      .then(setOrders)
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load orders"));
  }, [router]);

  async function onCancel(order: Order) {
    const paid = order.status !== "PENDING";
    if (!confirm(paid ? "Cancel this order and get a full refund?" : "Cancel this order?")) return;
    setCancelling(order.id);
    setError("");
    try {
      const updated = await cancelOrder(order.id);
      setOrders((prev) => prev?.map((o) => (o.id === order.id ? { ...o, status: updated.status } : o)) ?? null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't cancel order");
    } finally {
      setCancelling(null);
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <StoreHeader />
      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        <h1 className="text-2xl font-bold tracking-tight">My orders</h1>
        <p className="text-sm text-muted-foreground">You can cancel an order (with a full refund) until it ships.</p>
        {error && <p className="mt-4 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}

        {orders === null && !error ? (
          <div className="mt-6 space-y-3">
            {[0, 1].map((i) => (
              <div key={i} className="h-28 animate-pulse rounded-2xl bg-muted" />
            ))}
          </div>
        ) : orders && orders.length === 0 ? (
          <div className="mt-8 flex flex-col items-center gap-3 rounded-2xl border border-dashed p-12 text-center">
            <ShoppingBag className="size-10 text-muted-foreground" />
            <p className="text-muted-foreground">No orders yet.</p>
            <Button asChild>
              <Link href="/">Start shopping</Link>
            </Button>
          </div>
        ) : (
          <div className="mt-6 space-y-4">
            {orders?.map((order) => (
              <div key={order.id} className="rounded-2xl border p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-mono text-sm font-medium">#{order.id.slice(0, 8)}</p>
                    <p className="text-xs text-muted-foreground">{new Date(order.createdAt).toLocaleString()}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-semibold">${(order.amountTotal / 100).toFixed(2)}</span>
                    <Badge variant={statusVariant[order.status] ?? "secondary"} className="capitalize">
                      {order.status.toLowerCase()}
                    </Badge>
                  </div>
                </div>
                <div className="mt-3 space-y-2">
                  {order.items.map((item) => (
                    <div key={item.productId} className="flex items-center gap-3">
                      <div className="flex size-10 items-center justify-center overflow-hidden rounded-md bg-white">
                        {item.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={item.imageUrl} alt="" className="size-full object-contain" />
                        ) : (
                          <Package className="size-5 text-muted-foreground" />
                        )}
                      </div>
                      <Link href={`/product/${item.productId}`} className="line-clamp-1 flex-1 text-sm hover:underline">
                        {item.quantity} × {item.title}
                      </Link>
                      <span className="text-sm text-muted-foreground">{formatPrice(item.price * item.quantity)}</span>
                    </div>
                  ))}
                </div>
                {["PAID", "PROCESSING"].includes(order.status) && (
                  <div className="mt-3 flex justify-end">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onCancel(order)}
                      disabled={cancelling === order.id}
                    >
                      {cancelling === order.id ? "Cancelling…" : "Cancel order"}
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </main>
      <StoreFooter />
    </div>
  );
}
