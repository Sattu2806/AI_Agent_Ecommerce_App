"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Mic, MicOff, Send, Volume2, VolumeX, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { ChatMessage } from "@/lib/ai";
import { speak, stopSpeaking, useSpeech } from "@/hooks/use-speech";
import { ChatMarkdown } from "./chat-markdown";

type ChatPanelProps = {
  title: string;
  subtitle: string;
  messages: ChatMessage[];
  loading: boolean;
  error: string | null;
  onSend: (text: string) => void;
  onClose?: () => void;
  emptyState?: React.ReactNode;
  /** Rendered above the input (e.g. "Save my store"). */
  footer?: React.ReactNode;
  onLinkClick?: () => void;
  className?: string;
};

/** Shared chat UI: message list + input with mic (speech-to-text) and speaker (read replies aloud). */
export function ChatPanel({
  title,
  subtitle,
  messages,
  loading,
  error,
  onSend,
  onClose,
  emptyState,
  footer,
  onLinkClick,
  className,
}: ChatPanelProps) {
  const [input, setInput] = useState("");
  const [speakReplies, setSpeakReplies] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const lastSpokenRef = useRef(messages.length);

  const speech = useSpeech({
    onInterim: (t) => setInput(t),
    onFinalTranscript: (t) => {
      setInput("");
      if (t) {
        setSpeakReplies(true); // talking to it? answer out loud
        onSend(t);
      }
    },
  });

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, loading]);

  // Read new assistant replies aloud when the speaker is on.
  useEffect(() => {
    const last = messages[messages.length - 1];
    if (messages.length > lastSpokenRef.current && last?.role === "assistant" && speakReplies) {
      speak(last.content);
    }
    lastSpokenRef.current = messages.length;
  }, [messages, speakReplies]);

  useEffect(() => () => stopSpeaking(), []);

  function submit(e?: React.FormEvent) {
    e?.preventDefault();
    const text = input.trim();
    if (!text || loading) return;
    setInput("");
    onSend(text);
  }

  return (
    <div className={cn("flex h-full flex-col bg-background", className)}>
      <div className="flex items-start justify-between gap-3 border-b px-4 py-3">
        <div className="min-w-0">
          <p className="font-semibold">{title}</p>
          <p className="text-xs text-muted-foreground">{subtitle}</p>
        </div>
        {onClose && (
          <Button variant="ghost" size="icon" className="size-8 shrink-0" onClick={onClose} aria-label="Close chat">
            <X className="size-4" />
          </Button>
        )}
      </div>

      <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
        {messages.length === 0 && emptyState}
        {messages.map((m, i) => (
          <div key={i} className={cn("flex", m.role === "user" ? "justify-end" : "justify-start")}>
            <div
              className={cn(
                "max-w-[85%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed",
                m.role === "user"
                  ? "rounded-br-md bg-primary text-primary-foreground"
                  : "rounded-bl-md bg-muted text-foreground"
              )}
            >
              {m.role === "assistant" ? <ChatMarkdown text={m.content} onLinkClick={onLinkClick} /> : m.content}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex justify-start">
            <div className="flex items-center gap-1 rounded-2xl rounded-bl-md bg-muted px-3.5 py-3">
              <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground [animation-delay:-0.3s]" />
              <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground [animation-delay:-0.15s]" />
              <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground" />
            </div>
          </div>
        )}
        {(error || speech.error) && (
          <p className="rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive">{error || speech.error}</p>
        )}
      </div>

      {footer && <div className="border-t px-4 py-3">{footer}</div>}

      <form onSubmit={submit} className="flex items-center gap-1.5 border-t p-3">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={speech.listening ? "Listening…" : "Type or use the mic..."}
          className="h-9 min-w-0 flex-1 rounded-lg border border-input bg-transparent px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40"
          disabled={loading}
        />
        <Button
          type="button"
          variant={speech.listening ? "destructive" : "ghost"}
          size="icon"
          className="size-9"
          onClick={speech.listening ? speech.stop : speech.start}
          title={speech.supported ? (speech.listening ? "Stop listening" : "Speak") : "Voice input needs Chrome or Edge"}
          aria-label="Voice input"
        >
          {speech.listening ? <MicOff className="size-4" /> : <Mic className="size-4" />}
        </Button>
        <Button
          type="button"
          variant={speakReplies ? "secondary" : "ghost"}
          size="icon"
          className="size-9"
          onClick={() => {
            if (speakReplies) stopSpeaking();
            setSpeakReplies((v) => !v);
          }}
          title={speakReplies ? "Stop reading replies aloud" : "Read replies aloud"}
          aria-label="Read replies aloud"
          aria-pressed={speakReplies}
        >
          {speakReplies ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}
        </Button>
        <Button type="submit" size="icon" className="size-9" disabled={loading || !input.trim()} aria-label="Send">
          {loading ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
        </Button>
      </form>
    </div>
  );
}
