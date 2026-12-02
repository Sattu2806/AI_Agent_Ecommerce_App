import type {
  ChatCompletionMessageParam,
  ChatCompletionTool,
} from "openai/resources/chat/completions";
import { prisma } from "../../config/db.js";
import { getAzureClient, chatModel } from "./azure.js";
import { searchProducts, getCardsByIds } from "../catalog.js";

export type ChatMessage = { role: "user" | "assistant"; content: string };

/** Keep only well-formed user/assistant turns, capped to the last N. */
export function sanitizeMessages(input: unknown, max = 20): ChatMessage[] {
  if (!Array.isArray(input)) return [];
  return input
    .filter(
      (m): m is ChatMessage =>
        !!m &&
        typeof m === "object" &&
        (m.role === "user" || m.role === "assistant") &&
        typeof m.content === "string" &&
        m.content.trim().length > 0
    )
    .map((m) => ({ role: m.role, content: m.content.slice(0, 4000) }))
    .slice(-max);
}

/* ------------------------------------------------------------------ */
/* Store assistant (shoppers)                                          */
/* ------------------------------------------------------------------ */

export type AssistantAction =
  | { type: "navigate"; path: string }
  | {
      type: "add_to_cart";
      product: { id: string; title: string; price: number; imageUrl: string | null };
      quantity: number;
    };

const assistantTools: ChatCompletionTool[] = [
  {
    type: "function",
    function: {
      name: "search_products",
      description:
        "Search the store catalog. Use for any question about what products are available, recommendations, or prices.",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "What the customer is looking for, e.g. 'running shoes'" },
          category: {
            type: "string",
            enum: ["all", "general", "electronics", "clothing", "home", "sports"],
          },
          max_price: { type: "number", description: "Maximum price in USD, if the customer gave a budget" },
        },
        required: ["query"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_product_details",
      description: "Get full details and customer reviews for one product.",
      parameters: {
        type: "object",
        properties: { product_id: { type: "string" } },
        required: ["product_id"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "navigate_to",
      description:
        "Open a page for the customer. Use when they ask to go to / open / show / navigate to a product or page. Paths: /product/<id>, /cart, /my-orders, /ai-search, /.",
      parameters: {
        type: "object",
        properties: { path: { type: "string" } },
        required: ["path"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "add_to_cart",
      description: "Add a product to the customer's cart when they ask for it.",
      parameters: {
        type: "object",
        properties: {
          product_id: { type: "string" },
          quantity: { type: "integer", minimum: 1, default: 1 },
        },
        required: ["product_id"],
      },
    },
  },
];

async function productDetails(productId: string) {
  const product = await prisma.product.findUnique({
    where: { id: productId },
    select: {
      id: true,
      title: true,
      description: true,
      price: true,
      category: true,
      imageUrl: true,
      seller: { select: { storeName: true, returnPolicy: true, contactEmail: true } },
      reviews: {
        orderBy: { createdAt: "desc" },
        take: 20,
        select: { reviewerName: true, rating: true, comment: true },
      },
    },
  });
  if (!product) return null;
  const avg =
    product.reviews.length > 0
      ? product.reviews.reduce((a, r) => a + r.rating, 0) / product.reviews.length
      : null;
  return {
    id: product.id,
    title: product.title,
    description: product.description,
    price: product.price,
    category: product.category,
    link: `/product/${product.id}`,
    store: product.seller?.storeName,
    returnPolicy: product.seller?.returnPolicy ?? "Not specified",
    averageRating: avg ? Math.round(avg * 10) / 10 : "No reviews yet",
    reviews: product.reviews,
  };
}

const ASSISTANT_SYSTEM = `You are the friendly shopping assistant for "AI Commerce Store".
- Always use the tools to look up products, prices and reviews. Never invent products, prices or reviews.
- When you mention a product, link it in markdown using its link, e.g. [Product Title](/product/<id>), followed by " - $price".
- When the customer asks to go to, open or navigate to something, call navigate_to and also include the link in your reply.
- When they ask to add something to their cart, call add_to_cart.
- Summarize what customers say when asked about reviews or quality.
- Keep replies short and conversational (2-4 sentences, or a short numbered list). Replies may be read aloud.
- Only help with shopping in this store.`;

export async function runStoreAssistant(params: {
  messages: ChatMessage[];
  productId?: string;
  path?: string;
}): Promise<{ reply: string; actions: AssistantAction[] }> {
  const azure = getAzureClient();
  const actions: AssistantAction[] = [];

  let context = "";
  if (params.productId) {
    const details = await productDetails(params.productId);
    if (details) {
      context = `\n\nThe customer is currently viewing this product:\n${JSON.stringify(details)}`;
    }
  } else if (params.path) {
    context = `\n\nThe customer is on page: ${params.path}`;
  }

  const convo: ChatCompletionMessageParam[] = [
    { role: "system", content: ASSISTANT_SYSTEM + context },
    ...params.messages,
  ];

  for (let step = 0; step < 6; step++) {
    const res = await azure.chat.completions.create({
      model: chatModel(),
      temperature: 0.4,
      messages: convo,
      tools: assistantTools,
    });
    const msg = res.choices[0]?.message;
    if (!msg) break;

    const toolCalls = (msg.tool_calls ?? []).filter((c) => c.type === "function");
    if (toolCalls.length === 0) {
      return { reply: msg.content?.trim() || "Sorry, I couldn't come up with an answer.", actions };
    }

    convo.push({ role: "assistant", content: msg.content ?? "", tool_calls: toolCalls });

    for (const call of toolCalls) {
      let result: unknown;
      try {
        const args = JSON.parse(call.function.arguments || "{}");
        switch (call.function.name) {
          case "search_products": {
            const { results } = await searchProducts(String(args.query ?? ""), {
              limit: 6,
              category: typeof args.category === "string" ? args.category : undefined,
              maxPrice: typeof args.max_price === "number" ? args.max_price : undefined,
            });
            result = results.map((p) => ({
              id: p.id,
              title: p.title,
              price: p.price,
              category: p.category,
              link: `/product/${p.id}`,
              averageRating: p.avgRating,
              reviewCount: p.reviewCount,
              description: p.description.slice(0, 300),
            }));
            break;
          }
          case "get_product_details": {
            result = (await productDetails(String(args.product_id))) ?? { error: "Product not found" };
            break;
          }
          case "navigate_to": {
            const path = String(args.path ?? "/");
            if (/^\/[A-Za-z0-9/_\-?=&.]*$/.test(path)) {
              actions.push({ type: "navigate", path });
              result = { ok: true, navigatedTo: path };
            } else {
              result = { error: "Invalid path" };
            }
            break;
          }
          case "add_to_cart": {
            const [card] = await getCardsByIds([String(args.product_id)]);
            if (!card) {
              result = { error: "Product not found" };
            } else {
              const quantity = Math.max(1, Math.min(20, Number(args.quantity) || 1));
              actions.push({
                type: "add_to_cart",
                product: { id: card.id, title: card.title, price: card.price, imageUrl: card.imageUrl },
                quantity,
              });
              result = { ok: true, added: card.title, quantity };
            }
            break;
          }
          default:
            result = { error: "Unknown tool" };
        }
      } catch (err) {
        result = { error: err instanceof Error ? err.message : "Tool failed" };
      }
      convo.push({ role: "tool", tool_call_id: call.id, content: JSON.stringify(result) });
    }
  }
  return { reply: "Sorry, that took too many steps. Could you rephrase?", actions };
}

/* ------------------------------------------------------------------ */
/* Store setup with AI (sellers)                                       */
/* ------------------------------------------------------------------ */

export type StoreDraft = {
  storeName: string;
  description: string;
  contactEmail: string;
  returnPolicy: string;
};

export function sanitizeDraft(input: unknown): StoreDraft {
  const d = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === "string" ? v.trim().slice(0, 2000) : "");
  return {
    storeName: str(d.storeName),
    description: str(d.description),
    contactEmail: str(d.contactEmail),
    returnPolicy: str(d.returnPolicy),
  };
}

const storeSetupTools: ChatCompletionTool[] = [
  {
    type: "function",
    function: {
      name: "update_store_draft",
      description:
        "Save the seller's answers into the store draft. Call it whenever the seller gives or changes a value, or skips a question.",
      parameters: {
        type: "object",
        properties: {
          storeName: { type: "string" },
          description: { type: "string", description: "Short store description, polished from what the seller said" },
          contactEmail: { type: "string" },
          returnPolicy: { type: "string" },
          complete: {
            type: "boolean",
            description: "true once every question has been answered or skipped",
          },
        },
      },
    },
  },
];

function storeSetupSystem(draft: StoreDraft, isUpdate: boolean) {
  return `You help a seller ${isUpdate ? "update" : "set up"} their store on "AI Commerce Store".
Collect these fields, one question at a time, in this order:
1. storeName (required, at least 2 characters)
2. description (optional)
3. contactEmail (optional, must look like an email)
4. returnPolicy (optional, their return/refund policy)

Rules:
- Every time the seller gives or changes a value, call update_store_draft with it.
- If they say no / skip / nothing for an optional field, leave it unchanged and move on.
- Confirm briefly ("Got it! Your store name will be \\"X\\".") then ask the next unanswered question.
- The seller may ask questions about the fields; answer briefly, then continue.
- When every field has been answered or skipped, call update_store_draft with complete=true and tell them "Your store setup is complete!" and to click "Save my store".
- Keep replies to 1-3 short sentences. Replies may be read aloud.

Current draft: ${JSON.stringify(draft)}`;
}

export async function runStoreSetup(params: {
  messages: ChatMessage[];
  draft: StoreDraft;
  isUpdate: boolean;
}): Promise<{ reply: string; draft: StoreDraft; complete: boolean }> {
  const azure = getAzureClient();
  const draft = { ...params.draft };
  let complete = false;

  const convo: ChatCompletionMessageParam[] = [
    { role: "system", content: storeSetupSystem(draft, params.isUpdate) },
    ...params.messages,
  ];

  for (let step = 0; step < 4; step++) {
    const res = await azure.chat.completions.create({
      model: chatModel(),
      temperature: 0.3,
      messages: convo,
      tools: storeSetupTools,
    });
    const msg = res.choices[0]?.message;
    if (!msg) break;
    const toolCalls = (msg.tool_calls ?? []).filter((c) => c.type === "function");
    if (toolCalls.length === 0) {
      return { reply: msg.content?.trim() || "Could you say that again?", draft, complete };
    }
    convo.push({ role: "assistant", content: msg.content ?? "", tool_calls: toolCalls });
    for (const call of toolCalls) {
      try {
        const args = JSON.parse(call.function.arguments || "{}") as Partial<StoreDraft> & {
          complete?: boolean;
        };
        for (const key of ["storeName", "description", "contactEmail", "returnPolicy"] as const) {
          if (typeof args[key] === "string" && args[key]!.trim()) draft[key] = args[key]!.trim();
        }
        if (args.complete === true && draft.storeName.length >= 2) complete = true;
        convo.push({
          role: "tool",
          tool_call_id: call.id,
          content: JSON.stringify({ ok: true, draft, complete }),
        });
      } catch {
        convo.push({ role: "tool", tool_call_id: call.id, content: JSON.stringify({ error: "Bad arguments" }) });
      }
    }
  }
  return { reply: "Got it.", draft, complete };
}
