"use client";

import { MessageCircle } from "lucide-react";
import { useChatSidebar } from "@/contexts/chat-sidebar-context";
import { AssistantChat } from "./assistant-chat";
import { StoreSetupChat } from "@/components/seller/store-setup-chat";

/** Floating chat button + panel, mounted once in the root layout (available on every page). */
export function ChatSidebar() {
  const { isOpen, mode, open, close } = useChatSidebar();

  return (
    <>
      {isOpen && (
        <div className="fixed bottom-4 right-4 z-[60] flex h-[min(600px,calc(100vh-2rem))] w-[min(400px,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border bg-background shadow-2xl">
          {mode === "store-setup" ? <StoreSetupChat onClose={close} /> : <AssistantChat onClose={close} />}
        </div>
      )}
      {!isOpen && (
        <button
          type="button"
          onClick={open}
          className="fixed bottom-5 right-5 z-[60] flex size-12 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg transition-transform hover:scale-105"
          aria-label="Open store assistant"
          title="Store assistant"
        >
          <MessageCircle className="size-5" />
        </button>
      )}
    </>
  );
}
