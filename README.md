# AI-Powered E‑commerce App

Full-stack e‑commerce store with an AI shopping assistant, AI search (text + image), AI product generation, Stripe payments, a seller dashboard, and order management.

## Structure

- **`client/`** – Next.js 16 frontend (React 19, Tailwind, shadcn/ui)
- **`server/`** – Express API (TypeScript, Prisma, Neon/Postgres), Gemini or Azure OpenAI, Pinecone, Stripe, Cloudinary

## Features

- **Storefront** – Product grid with categories and sorting, trending products, live header search, product pages with image gallery and reviews
- **Cart & checkout** – Cart saved in the browser, Stripe Checkout, order confirmation
- **Orders** – My orders, cancel before shipping (automatic Stripe refund), seller order status updates
- **Auth** – Email/password and Google OAuth, JWT
- **AI search** (`/ai-search`) – Search by text and/or an image; the image is described by the vision model and matched with vector search
- **Store assistant** – Chat on every page (RAG over products + reviews). It links products, can open pages ("navigate me to the first listing") and add items to the cart. Voice input and spoken replies use the browser's Web Speech API.
- **Store setup with AI** – Sellers create or update their store by chatting (type or talk), then click "Save my store"
- **Make product with AI** – Upload a product photo; AI writes the title, description, category and price, and adds 3-5 more product images (demo images from `server/mock-images`, or real generation with Azure)
- **Sellers** – Dashboard, products, orders and status updates

## Quick start

1. **Server**

   ```bash
   cd server
   cp .env.example .env   # then fill in DATABASE_URL (+ the keys for the features you want)
   npm install
   npx prisma generate
   npx prisma db push      # creates the tables
   npm run dev
   ```

   API: [http://localhost:3001](http://localhost:3001)

2. **Client**

   ```bash
   cd client
   cp .env.example .env.local
   npm install
   npm run dev
   ```

   App: [http://localhost:3000](http://localhost:3000)

3. **AI search index** – after adding the Gemini (or Azure) + Pinecone keys, index your existing products once:

   ```bash
   cd server
   npm run reindex
   ```

   New and edited products are indexed automatically. Add `-- --prune` to also delete
   vectors that don't belong to a current product (e.g. ones from an older version of the app).

4. **Demo images** (optional) – put 3-5 images per product in `server/mock-images/<name>/`
   for "Make product with AI". See [`server/mock-images/README.md`](server/mock-images/README.md).

## Environment

See [`server/.env.example`](server/.env.example) for every variable. Only `DATABASE_URL` is required; each group of keys turns on more features:

| Keys | Turns on |
|------|----------|
| `DATABASE_URL` | Everything (Neon or any Postgres) |
| `GOOGLE_CLIENT_ID/SECRET` | Google sign-in |
| `CLOUDINARY_*` | Image hosting (without it, images are saved in `server/uploads`) |
| `GEMINI_API_KEY` (free tier) | Store assistant, store setup with AI, image search, make product with AI |
| `PINECONE_API_KEY` + `PINECONE_INDEX` | Semantic search (keyword search is used until set). Embeddings use `gemini-embedding-001` at 1536 dimensions. |
| `IMAGE_GENERATION=mock` | Extra images in "Make product with AI" come from `server/mock-images` |
| `AI_PROVIDER=azure` + `AZURE_OPENAI_*` | Use Azure OpenAI instead of Gemini (`IMAGE_GENERATION=ai` for real image generation) |
| `STRIPE_SECRET_KEY` | Checkout and refunds (use a `sk_test_` key) |
| `STRIPE_WEBHOOK_SECRET` | Optional: verified webhooks. The success page also confirms payments without it. |

To test webhooks locally:

```bash
stripe listen --forward-to localhost:3001/api/stripe/webhook
```

Test card: `4242 4242 4242 4242`, any future date, any CVC.

## Scripts

| Location | Command          | Description                          |
|----------|------------------|--------------------------------------|
| `server/`| `npm run dev`    | API with tsx watch                   |
| `server/`| `npm run build`  | Compile TypeScript                   |
| `server/`| `npm start`      | Run compiled `dist/`                 |
| `server/`| `npm run reindex`| Create the Pinecone index and index all products (`-- --prune` removes stale vectors) |
| `client/`| `npm run dev`    | Next.js dev server                   |
| `client/`| `npm run build`  | Next.js production build             |
| `client/`| `npm start`      | Next.js production server            |

## Docs

- [Client README](client/README.md) – Frontend setup and scripts
