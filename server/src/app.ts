import express from 'express'
import cors from "cors";
import {prisma} from "./config/db.js"
import { Request, Response } from 'express';
import authRoutes from "./routes/authRoutes.js";
import sellerRoutes from "./routes/sellerRoute.js"
import uploadRoutes from "./routes/uploadRoutes.js";
import productRoutes from "./routes/productRoutes.js"
import aiRoutes from "./routes/aiRoutes.js";
import orderRoutes from "./routes/orderRoutes.js";
import { stripeWebhook } from "./controllers/orderController.js";
import { UPLOADS_DIR } from "./services/storage.js";

const app = express()

app.use(
  cors({
    origin: process.env.CLIENT_URL ?? "http://localhost:3000",
    credentials: true,
  })
);
// Stripe webhooks need the raw body for signature checks, so register before express.json()
app.post("/api/stripe/webhook", express.raw({ type: "application/json" }), stripeWebhook);

app.use(express.json({ limit: "1mb" }))
app.use(express.urlencoded({extended:true}))

app.get('/', (req, res) => {
  res.send('Hello, World! This is a simple Express server using import syntax.');
});

app.get("/health", async (_req: Request, res: Response) => {
  let db = "disconnected";
  try {
    await prisma.$connect();
    db = "connected";
  } catch {
    // ignore
  } finally {
    await prisma.$disconnect();
  }
  res.json({
    status: "ok",
    timestamp: new Date().toISOString(),
    database: db,
  });
});

// Images saved locally when Cloudinary isn't configured
app.use("/uploads", express.static(UPLOADS_DIR, { maxAge: "7d" }))

app.use("/api/auth",authRoutes)
app.use("/api/seller",sellerRoutes)
app.use("/api/products",productRoutes)
app.use("/api/upload",uploadRoutes)
app.use("/api/ai", aiRoutes)
app.use("/api/orders", orderRoutes)
export default app