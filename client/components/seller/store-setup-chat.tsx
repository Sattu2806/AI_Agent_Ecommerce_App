"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ChatPanel } from "@/components/chat/chat-panel";
import { useChatSidebar } from "@/contexts/chat-sidebar-context";
import { storeSetupTurn, type StoreDraft } from "@/lib/ai";
import {
  fetchSellerMe,
  setupStore,
  updateSellerProfile,
  SELLER_UPDATED_EVENT,
  type Seller,
} from "@/lib/seller";

const EMPTY: StoreDraft = { storeName: "", description: "", contactEmail: "", returnPolicy: "" };

type StoreSetupChatProps = {
  onClose?: () => void;
  /** Shown on the /seller/setup page to go back to the manual form. */
  onBackToForm?: () => void;
  className?: string;
};

/** "Store setup with AI": the AI asks questions, fills a draft, then the seller saves it. */
export function StoreSetupChat({ onClose, onBackToForm, className }: StoreSetupChatProps) {
  const router = useRouter();
  const { messages: all, setMessages } = useChatSidebar();
  const messages = all["store-setup"];
  const [seller, setSeller] = useState<Seller | null>(null);
  const [draft, setDraft] = useState<StoreDraft>(EMPTY);
  const [complete, setComplete] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Start from the existing store (update) or an empty draft (new store).
  useEffect(() => {
    let cancelled = false;
    fetchSellerMe()
      .then((s) => {
        if (cancelled) return;
        setSeller(s);
        if (s) {
          setDraft({
            storeName: s.storeName,
            description: s.description ?? "",
            contactEmail: s.contactEmail ?? "",
            returnPolicy: s.returnPolicy ?? "",
          });
        }
        setMessages("store-setup", (prev) =>
          prev.length > 0
            ? prev
            : [
                {
                  role: "assistant",
                  content: s
                    ? `Hi! Let's update "${s.storeName}". You can change the store name, description, contact email or return/refund policy. What would you like to change?`
                    : "Hi! I'll help you set up your store in a few quick questions. What would you like to name your store?",
                },
              ]
        );
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [setMessages]);

  async function send(text: string) {
    const next = [...messages, { role: "user" as const, content: text }];
    setMessages("store-setup", () => next);
    setLoading(true);
    setError(null);
    setSaved(false);
    try {
      const res = await storeSetupTurn({ messages: next, draft });
      setDraft(res.draft);
      if (res.complete) setComplete(true);
      setMessages("store-setup", (prev) => [...prev, { role: "assistant", content: res.reply }]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  async function save() {
    if (draft.storeName.trim().length < 2) {
      setError("Your store needs a name first.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      let result: Seller;
      if (seller) {
        result = await updateSellerProfile({
          storeName: draft.storeName,
          description: draft.description || null,
          contactEmail: draft.contactEmail || null,
          returnPolicy: draft.returnPolicy || null,
        });
      } else {
        result = await setupStore(draft.storeName, draft.description, {
          contactEmail: draft.contactEmail,
          returnPolicy: draft.returnPolicy,
        });
      }
      setSeller(result);
      setSaved(true);
      setComplete(false);
      window.dispatchEvent(new CustomEvent(SELLER_UPDATED_EVENT));
      setMessages("store-setup", () => []);
      if (!seller) {
        onClose?.();
        router.push(`/seller/${result.id}`);
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save your store");
    } finally {
      setSaving(false);
    }
  }

  const hasChanges =
    draft.storeName !== (seller?.storeName ?? "") ||
    draft.description !== (seller?.description ?? "") ||
    draft.contactEmail !== (seller?.contactEmail ?? "") ||
    draft.returnPolicy !== (seller?.returnPolicy ?? "");

  const footer =
    saved ? (
      <p className="flex items-center justify-center gap-2 text-sm text-emerald-600">
        <Check className="size-4" /> Store saved
      </p>
    ) : complete || (hasChanges && draft.storeName.length >= 2 && messages.length > 2) ? (
      <Button className="w-full" onClick={save} disabled={saving || loading}>
        {saving ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
        Save my store
      </Button>
    ) : onBackToForm ? (
      <Button variant="ghost" size="sm" className="w-full gap-2" onClick={onBackToForm}>
        <ArrowLeft className="size-4" /> Use the form instead
      </Button>
    ) : null;

  return (
    <ChatPanel
      className={className}
      title="Store setup with AI"
      subtitle="Answer a few questions. Type or use the mic. Ask me anything about the questions."
      messages={messages}
      loading={loading}
      error={error}
      onSend={send}
      onClose={onClose}
      footer={footer}
    />
  );
}
