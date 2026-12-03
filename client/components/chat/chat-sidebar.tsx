"use client";

import { Sparkles } from "lucide-react";
import { useChatSidebar } from "@/contexts/chat-sidebar-context";
import { AssistantChat } from "./assistant-chat";
import { StoreSetupChat } from "@/components/seller/store-setup-chat";

/** Floating chat button + panel, mounted once in the root layout (available on every page). */
export function ChatSidebar() {
  const { isOpen, mode, open, close } = useChatSidebar();

  return (
    <>
      {isOpen && (
        <div className="fixed bottom-4 right-4 z-[60] flex h-[min(600px,calc(100vh-2rem))] w-[min(400px,calc(100vw-2rem))] flex-col overflow-hidden rounded-3xl border bg-background shadow-2xl shadow-indigo-500/10 animate-in fade-in slide-in-from-bottom-4 duration-200">
          {mode === "store-setup" ? <StoreSetupChat onClose={close} /> : <AssistantChat onClose={close} />}
        </div>
      )}
      {!isOpen && (
        <button
          type="button"
          onClick={open}
          className="fixed bottom-5 right-5 z-[60] flex h-12 items-center gap-2 rounded-full bg-gradient-to-br from-violet-600 to-indigo-600 px-4 text-white shadow-lg shadow-indigo-500/30 transition-transform hover:scale-105 sm:px-5"
          aria-label="Open store assistant"
          title="Store assistant"
        >
          <Sparkles className="size-5" />
          <span className="hidden text-sm font-medium sm:inline">Ask AI</span>
        </button>
      )}
    </>
  );
}
