import { API_URL, getToken } from "@/lib/auth";

export type OrderStatus =
  | "PENDING"
  | "PAID"
  | "PROCESSING"
  | "SHIPPED"
  | "DELIVERED"
  | "FAILED"
  | "REFUNDED"
  | "CANCELLED";

export type OrderItem = {
  productId: string;
  title: string;
  quantity: number;
  price: number;
  imageUrl: string | null;
};

export type Order = {
  id: string;
  amountTotal: number; // cents
  status: OrderStatus;
  items: OrderItem[];
  customerEmail: string | null;
  customerPhone: string | null;
  createdAt: string;
};

function authHeaders(): Record<string, string> {
  const token = getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

/** Starts Stripe Checkout and returns the URL to redirect to. */
export async function startCheckout(items: { productId: string; quantity: number }[]) {
  const res = await fetch(`${API_URL}/api/orders/checkout`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ items }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "Checkout failed");
  return data.url as string;
}

export async function confirmCheckout(sessionId: string) {
  const res = await fetch(`${API_URL}/api/orders/confirm?session_id=${encodeURIComponent(sessionId)}`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "Couldn't confirm payment");
  return data.order as Order | null;
}

export async function fetchMyOrders() {
  const res = await fetch(`${API_URL}/api/orders/my`, { headers: authHeaders() });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "Failed to load orders");
  return data.orders as Order[];
}

export async function cancelOrder(orderId: string) {
  const res = await fetch(`${API_URL}/api/orders/${encodeURIComponent(orderId)}/cancel`, {
    method: "POST",
    headers: authHeaders(),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "Couldn't cancel order");
  return data.order as Order;
}

export async function updateOrderStatusAsSeller(orderId: string, status: string) {
  const res = await fetch(`${API_URL}/api/seller/orders/${encodeURIComponent(orderId)}/status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ status }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "Couldn't update status");
  return data.order as { id: string; status: OrderStatus };
}
