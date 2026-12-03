"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useChatSidebar } from "@/contexts/chat-sidebar-context";
import { useCart } from "@/contexts/cart-context";
import { askAssistant } from "@/lib/ai";
import { ChatPanel } from "./chat-panel";

/** Shopping assistant: RAG over the catalog + reviews, can navigate and add to cart. */
export function AssistantChat({ onClose }: { onClose?: () => void }) {
  const router = useRouter();
  const pathname = usePathname();
  const { addItem } = useCart();
  const { messages: all, setMessages } = useChatSidebar();
  const messages = all.assistant;
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const productId = pathname.match(/^\/product\/([^/]+)/)?.[1];

  async function send(text: string) {
    const next = [...messages, { role: "user" as const, content: text }];
    setMessages("assistant", () => next);
    setLoading(true);
    setError(null);
    try {
      const res = await askAssistant({ messages: next, productId, path: pathname });
      setMessages("assistant", (prev) => [...prev, { role: "assistant", content: res.reply }]);
      for (const action of res.actions ?? []) {
        if (action.type === "navigate") router.push(action.path);
        if (action.type === "add_to_cart") {
          addItem(
            {
              productId: action.product.id,
              title: action.product.title,
              price: action.product.price,
              imageUrl: action.product.imageUrl,
            },
            action.quantity
          );
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <ChatPanel
      title="Store assistant"
      subtitle={
        productId
          ? "Ask about this product or customer reviews."
          : "Ask about products or reviews. Available on every page."
      }
      messages={messages}
      loading={loading}
      error={error}
      onSend={send}
      onClose={onClose}
      emptyState={
        <div className="px-4 pt-6 text-center">
          <p className="text-lg font-semibold">Hi! How can I help? 👋</p>
          <p className="mt-1 text-sm text-muted-foreground">
            I can find products, compare prices, summarize reviews, open pages and add things to your cart.
            Type or tap the mic.
          </p>
        </div>
      }
      suggestions={
        productId
          ? ["What do customers say about this?", "Is this good value for money?", "Add this to my cart"]
          : ["Show me running shoes", "What's popular right now?", "Find something under $50"]
      }
    />
  );
}
