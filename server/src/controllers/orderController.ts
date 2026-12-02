import { Request, Response } from "express";
import Stripe from "stripe";
import { prisma } from "../config/db.js";
import { env } from "../config/env.js";
import type { JwtPayload } from "../middleware/authMiddleware.js";

type AuthRequest = Request & { user?: JwtPayload };

export type OrderItem = {
  productId: string;
  title: string;
  quantity: number;
  price: number;
  imageUrl: string | null;
  sellerId: string;
};

let stripe: Stripe | null = null;
function getStripe(): Stripe | null {
  if (!env.stripeSecretKey) return null;
  if (!stripe) stripe = new Stripe(env.stripeSecretKey);
  return stripe;
}

const orderSelect = {
  id: true,
  amountTotal: true,
  status: true,
  items: true,
  customerEmail: true,
  customerPhone: true,
  createdAt: true,
  updatedAt: true,
} as const;

/** POST /api/orders/checkout  { items: [{ productId, quantity }] } → { url } (Stripe Checkout) */
export async function createCheckoutSession(req: AuthRequest, res: Response) {
  const stripeClient = getStripe();
  if (!stripeClient) {
    res.status(503).json({ error: "Checkout is not configured. Set STRIPE_SECRET_KEY in server/.env." });
    return;
  }

  const raw = (req.body as { items?: unknown }).items;
  if (!Array.isArray(raw) || raw.length === 0) {
    res.status(400).json({ error: "Your cart is empty." });
    return;
  }
  const wanted = new Map<string, number>();
  for (const it of raw as Array<{ productId?: unknown; quantity?: unknown }>) {
    if (typeof it?.productId !== "string") continue;
    const q = Math.max(1, Math.min(99, Math.floor(Number(it.quantity) || 1)));
    wanted.set(it.productId, (wanted.get(it.productId) ?? 0) + q);
  }

  // Prices always come from the database, never from the client.
  const products = await prisma.product.findMany({
    where: { id: { in: [...wanted.keys()] } },
    select: { id: true, title: true, price: true, imageUrl: true, imageUrls: true, sellerId: true },
  });
  if (products.length === 0) {
    res.status(400).json({ error: "None of the products in your cart exist anymore." });
    return;
  }
  const items: OrderItem[] = products.map((p) => ({
    productId: p.id,
    title: p.title,
    quantity: wanted.get(p.id) ?? 1,
    price: p.price,
    imageUrl: p.imageUrl ?? p.imageUrls[0] ?? null,
    sellerId: p.sellerId,
  }));
  const amountTotal = items.reduce((a, i) => a + Math.round(i.price * 100) * i.quantity, 0);
  if (amountTotal < 50) {
    res.status(400).json({ error: "Order total must be at least $0.50 for card payments." });
    return;
  }

  let email: string | undefined;
  if (req.user) {
    const user = await prisma.user.findUnique({ where: { id: req.user.userId }, select: { email: true } });
    email = user?.email;
  }

  const order = await prisma.order.create({
    data: {
      amountTotal,
      status: "PENDING",
      items: items as unknown as object,
      userId: req.user?.userId ?? null,
      customerEmail: email ?? null,
    },
    select: { id: true },
  });

  try {
    const session = await stripeClient.checkout.sessions.create({
      mode: "payment",
      line_items: items.map((i) => ({
        quantity: i.quantity,
        price_data: {
          currency: "usd",
          unit_amount: Math.round(i.price * 100),
          product_data: {
            name: i.title.slice(0, 250),
            ...(i.imageUrl && /^https:\/\//.test(i.imageUrl) ? { images: [i.imageUrl] } : {}),
          },
        },
      })),
      ...(email ? { customer_email: email } : {}),
      phone_number_collection: { enabled: true },
      metadata: { orderId: order.id },
      success_url: `${env.clientUrl}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${env.clientUrl}/cart`,
    });
    await prisma.order.update({ where: { id: order.id }, data: { stripeSessionId: session.id } });
    res.json({ url: session.url, orderId: order.id });
  } catch (err) {
    console.error("Stripe checkout error:", err);
    await prisma.order.update({ where: { id: order.id }, data: { status: "FAILED" } });
    res.status(502).json({ error: "Couldn't start checkout with Stripe." });
  }
}

/** Mark an order paid (idempotent) and add to each seller's total sales. */
async function markOrderPaid(session: Stripe.Checkout.Session) {
  const orderId = session.metadata?.orderId;
  if (!orderId) return;
  let chargeId: string | null = null;
  const pi = session.payment_intent;
  if (pi) {
    try {
      const intent =
        typeof pi === "string"
          ? await getStripe()!.paymentIntents.retrieve(pi)
          : pi;
      chargeId =
        typeof intent.latest_charge === "string" ? intent.latest_charge : intent.latest_charge?.id ?? null;
    } catch (err) {
      console.error("Couldn't load payment intent:", err);
    }
  }

  const updated = await prisma.order.updateMany({
    where: { id: orderId, status: "PENDING" },
    data: {
      status: "PAID",
      stripeChargeId: chargeId,
      customerEmail: session.customer_details?.email ?? undefined,
      customerPhone: session.customer_details?.phone ?? undefined,
    },
  });
  if (updated.count === 0) return; // already processed

  const order = await prisma.order.findUnique({ where: { id: orderId }, select: { items: true } });
  const items = (order?.items ?? []) as unknown as OrderItem[];
  const perSeller = new Map<string, number>();
  for (const i of items) {
    if (!i.sellerId) continue;
    perSeller.set(i.sellerId, (perSeller.get(i.sellerId) ?? 0) + i.price * i.quantity);
  }
  for (const [sellerId, amount] of perSeller) {
    await prisma.seller.update({ where: { id: sellerId }, data: { totalSales: { increment: amount } } }).catch(() => {});
  }
}

async function adjustSellerSales(items: OrderItem[], sign: 1 | -1) {
  const perSeller = new Map<string, number>();
  for (const i of items) {
    if (!i.sellerId) continue;
    perSeller.set(i.sellerId, (perSeller.get(i.sellerId) ?? 0) + i.price * i.quantity);
  }
  for (const [sellerId, amount] of perSeller) {
    await prisma.seller
      .update({ where: { id: sellerId }, data: { totalSales: { increment: sign * amount } } })
      .catch(() => {});
  }
}

/** GET /api/orders/confirm?session_id=  — called by the success page (works without webhooks). */
export async function confirmCheckout(req: Request, res: Response) {
  const stripeClient = getStripe();
  const sessionId = typeof req.query.session_id === "string" ? req.query.session_id : "";
  if (!stripeClient || !sessionId) {
    res.status(400).json({ error: "Missing session" });
    return;
  }
  try {
    const session = await stripeClient.checkout.sessions.retrieve(sessionId);
    if (session.payment_status === "paid") await markOrderPaid(session);
    const order = await prisma.order.findUnique({
      where: { stripeSessionId: sessionId },
      select: orderSelect,
    });
    res.json({ order });
  } catch (err) {
    console.error("Confirm checkout error:", err);
    res.status(500).json({ error: "Couldn't confirm payment" });
  }
}

/** POST /api/stripe/webhook  (raw body) */
export async function stripeWebhook(req: Request, res: Response) {
  const stripeClient = getStripe();
  if (!stripeClient) {
    res.status(503).end();
    return;
  }
  let event: Stripe.Event;
  try {
    if (env.stripeWebhookSecret) {
      event = stripeClient.webhooks.constructEvent(
        req.body as Buffer,
        req.headers["stripe-signature"] as string,
        env.stripeWebhookSecret
      );
    } else {
      event = JSON.parse((req.body as Buffer).toString("utf8"));
      // Without a webhook secret we can't trust the payload, so re-fetch the session from Stripe.
      if (event.type.startsWith("checkout.session.")) {
        const id = (event.data.object as Stripe.Checkout.Session).id;
        (event.data as { object: unknown }).object = await stripeClient.checkout.sessions.retrieve(id);
      }
    }
  } catch (err) {
    console.error("Webhook signature verification failed:", err);
    res.status(400).send("Invalid signature");
    return;
  }

  try {
    if (
      event.type === "checkout.session.completed" ||
      event.type === "checkout.session.async_payment_succeeded"
    ) {
      const session = event.data.object as Stripe.Checkout.Session;
      if (session.payment_status === "paid") await markOrderPaid(session);
    } else if (event.type === "checkout.session.expired") {
      const session = event.data.object as Stripe.Checkout.Session;
      if (session.metadata?.orderId) {
        await prisma.order.updateMany({
          where: { id: session.metadata.orderId, status: "PENDING" },
          data: { status: "FAILED" },
        });
      }
    }
    res.json({ received: true });
  } catch (err) {
    console.error("Webhook handling error:", err);
    res.status(500).end();
  }
}

/** GET /api/orders/my */
export async function getMyOrders(req: AuthRequest, res: Response) {
  const user = await prisma.user.findUnique({
    where: { id: req.user!.userId },
    select: { id: true, email: true },
  });
  if (!user) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }
  const orders = await prisma.order.findMany({
    where: {
      OR: [{ userId: user.id }, { customerEmail: user.email }],
      NOT: { status: "PENDING" },
    },
    orderBy: { createdAt: "desc" },
    select: orderSelect,
  });
  res.json({ orders });
}

/** POST /api/orders/:orderId/cancel — buyer cancels before shipping (refunds if paid). */
export async function cancelMyOrder(req: AuthRequest, res: Response) {
  const orderId = req.params.orderId as string;
  const user = await prisma.user.findUnique({
    where: { id: req.user!.userId },
    select: { id: true, email: true },
  });
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: { id: true, userId: true, customerEmail: true, status: true, stripeChargeId: true, stripeSessionId: true, items: true },
  });
  if (!user || !order || (order.userId !== user.id && order.customerEmail !== user.email)) {
    res.status(404).json({ error: "Order not found" });
    return;
  }
  if (!["PENDING", "PAID", "PROCESSING"].includes(order.status)) {
    res.status(400).json({ error: "This order can no longer be cancelled." });
    return;
  }

  let newStatus: "CANCELLED" | "REFUNDED" = "CANCELLED";
  if (order.status !== "PENDING") {
    const stripeClient = getStripe();
    if (!stripeClient) {
      res.status(503).json({ error: "Refunds need STRIPE_SECRET_KEY configured." });
      return;
    }
    try {
      let chargeId = order.stripeChargeId;
      if (!chargeId && order.stripeSessionId) {
        const session = await stripeClient.checkout.sessions.retrieve(order.stripeSessionId, {
          expand: ["payment_intent"],
        });
        const pi = session.payment_intent as Stripe.PaymentIntent | null;
        chargeId = typeof pi?.latest_charge === "string" ? pi.latest_charge : pi?.latest_charge?.id ?? null;
      }
      if (!chargeId) throw new Error("No charge to refund");
      await stripeClient.refunds.create({ charge: chargeId });
      newStatus = "REFUNDED";
      await adjustSellerSales(order.items as unknown as OrderItem[], -1);
    } catch (err) {
      console.error("Refund error:", err);
      res.status(502).json({ error: "Refund failed. Please contact support." });
      return;
    }
  }

  const updated = await prisma.order.update({
    where: { id: order.id },
    data: { status: newStatus },
    select: orderSelect,
  });
  res.json({ order: updated });
}

const SELLER_STATUSES = ["PENDING", "PAID", "PROCESSING", "SHIPPED", "DELIVERED", "FAILED", "REFUNDED", "CANCELLED"] as const;

/** PATCH /api/seller/orders/:orderId/status  { status } */
export async function updateOrderStatusAsSeller(req: AuthRequest, res: Response) {
  const orderId = req.params.orderId as string;
  const status = String((req.body as { status?: string }).status ?? "").toUpperCase();
  if (!SELLER_STATUSES.includes(status as (typeof SELLER_STATUSES)[number])) {
    res.status(400).json({ error: "Invalid status" });
    return;
  }
  const seller = await prisma.seller.findUnique({ where: { userId: req.user!.userId }, select: { id: true } });
  if (!seller) {
    res.status(403).json({ error: "Seller profile required" });
    return;
  }
  const order = await prisma.order.findUnique({ where: { id: orderId }, select: { id: true, items: true } });
  const items = (order?.items ?? []) as unknown as OrderItem[];
  if (!order || !items.some((i) => i.sellerId === seller.id)) {
    // Older orders may not store sellerId on items; fall back to product ownership.
    const owns = order
      ? await prisma.product.count({
          where: { sellerId: seller.id, id: { in: items.map((i) => i.productId) } },
        })
      : 0;
    if (!owns) {
      res.status(404).json({ error: "Order not found" });
      return;
    }
  }
  const updated = await prisma.order.update({
    where: { id: orderId },
    data: { status: status as (typeof SELLER_STATUSES)[number] },
    select: { id: true, status: true },
  });
  res.json({ order: updated });
}
