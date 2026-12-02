"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import type { ChatMessage } from "@/lib/ai";

export type ChatMode = "assistant" | "store-setup";

type ChatSidebarContextValue = {
  isOpen: boolean;
  mode: ChatMode;
  /** Open the shopping assistant. */
  open: () => void;
  /** Open the seller "Store setup with AI" chat. */
  openStoreSetup: () => void;
  close: () => void;
  toggle: () => void;
  /** Conversation history per mode, kept while navigating between pages. */
  messages: Record<ChatMode, ChatMessage[]>;
  setMessages: (mode: ChatMode, update: (prev: ChatMessage[]) => ChatMessage[]) => void;
};

const ChatSidebarContext = createContext<ChatSidebarContextValue | null>(null);

export function ChatSidebarProvider({ children }: { children: React.ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [mode, setMode] = useState<ChatMode>("assistant");
  const [messages, setAllMessages] = useState<Record<ChatMode, ChatMessage[]>>({
    assistant: [],
    "store-setup": [],
  });

  const open = useCallback(() => {
    setMode("assistant");
    setIsOpen(true);
  }, []);
  const openStoreSetup = useCallback(() => {
    setMode("store-setup");
    setIsOpen(true);
  }, []);
  const close = useCallback(() => setIsOpen(false), []);
  const toggle = useCallback(() => setIsOpen((v) => !v), []);
  const setMessages = useCallback(
    (m: ChatMode, update: (prev: ChatMessage[]) => ChatMessage[]) =>
      setAllMessages((prev) => ({ ...prev, [m]: update(prev[m]) })),
    []
  );

  const value = useMemo(
    () => ({ isOpen, mode, open, openStoreSetup, close, toggle, messages, setMessages }),
    [isOpen, mode, open, openStoreSetup, close, toggle, messages, setMessages]
  );

  return <ChatSidebarContext.Provider value={value}>{children}</ChatSidebarContext.Provider>;
}

export function useChatSidebar() {
  const ctx = useContext(ChatSidebarContext);
  if (!ctx) throw new Error("useChatSidebar must be used inside ChatSidebarProvider");
  return ctx;
}
