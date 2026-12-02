import { API_URL, getToken } from "@/lib/auth";
import type { ProductCard } from "@/lib/store/api";

export type ChatMessage = { role: "user" | "assistant"; content: string };

export type AssistantAction =
  | { type: "navigate"; path: string }
  | {
      type: "add_to_cart";
      product: { id: string; title: string; price: number; imageUrl: string | null };
      quantity: number;
    };

export type StoreDraft = {
  storeName: string;
  description: string;
  contactEmail: string;
  returnPolicy: string;
};

function authHeaders(): Record<string, string> {
  const token = getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function postJson<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Request failed");
  return data as T;
}

export function askAssistant(body: { messages: ChatMessage[]; productId?: string; path?: string }) {
  return postJson<{ reply: string; actions: AssistantAction[] }>("/api/ai/chat", body);
}

export function storeSetupTurn(body: { messages: ChatMessage[]; draft: StoreDraft }) {
  return postJson<{ reply: string; draft: StoreDraft; complete: boolean }>("/api/ai/store-setup", body);
}

export async function aiSearch(params: {
  query?: string;
  category?: string;
  imageUrl?: string;
  file?: File | null;
}) {
  const form = new FormData();
  if (params.query) form.append("query", params.query);
  if (params.category && params.category !== "all") form.append("category", params.category);
  if (params.imageUrl) form.append("imageUrl", params.imageUrl);
  if (params.file) form.append("file", params.file);
  const res = await fetch(`${API_URL}/api/ai/search`, { method: "POST", body: form });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Search failed");
  return data as { results: ProductCard[]; imageDescription: string | null; mode: "semantic" | "keyword" };
}

export type GeneratedProduct = {
  title: string;
  description: string;
  category: string;
  price: number | null;
  imageUrls: string[];
  warnings: string[];
};

export async function generateProductWithAI(file: File, context?: string) {
  const form = new FormData();
  form.append("file", file);
  if (context?.trim()) form.append("context", context.trim());
  const res = await fetch(`${API_URL}/api/ai/generate-product`, {
    method: "POST",
    headers: authHeaders(),
    body: form,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "AI generation failed");
  return data as GeneratedProduct;
}
