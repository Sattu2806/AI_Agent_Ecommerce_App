"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Sparkles, Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { generateProductWithAI, type GeneratedProduct } from "@/lib/ai";

type MakeProductAIDialogProps = {
  open: boolean;
  onClose: () => void;
  onResult: (result: GeneratedProduct) => void;
};

/** Upload a product photo (+ optional context) → AI title, description, category and extra images. */
export function MakeProductAIDialog({ open, onClose, onResult }: MakeProductAIDialogProps) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [context, setContext] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && !loading) onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, loading, onClose]);

  if (!open) return null;

  function pick(f: File | undefined) {
    if (!f) return;
    if (!/^image\/(jpeg|png|webp|gif)$/.test(f.type)) {
      setError("Use a JPEG, PNG, WebP or GIF image.");
      return;
    }
    if (f.size > 5 * 1024 * 1024) {
      setError("Image must be 5MB or smaller.");
      return;
    }
    setError("");
    setFile(f);
  }

  async function generate() {
    if (!file) {
      setError("Upload a product image first.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const result = await generateProductWithAI(file, context);
      onResult(result);
      setFile(null);
      setContext("");
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "AI generation failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onMouseDown={(e) => e.target === e.currentTarget && !loading && onClose()}
    >
      <div role="dialog" aria-modal="true" aria-labelledby="ai-dialog-title" className="w-full max-w-md rounded-2xl bg-background p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex gap-3">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Sparkles className="size-4" />
            </div>
            <div>
              <h2 id="ai-dialog-title" className="font-semibold">
                Make product with AI
              </h2>
              <p className="text-xs text-muted-foreground">
                Upload an image and optional context. We&apos;ll generate the title, description, and more product images.
              </p>
            </div>
          </div>
          <Button variant="ghost" size="icon" className="size-8" onClick={onClose} disabled={loading} aria-label="Close">
            <X className="size-4" />
          </Button>
        </div>

        <div className="mt-5 space-y-4">
          <div className="space-y-1.5">
            <span className="text-sm font-medium">Product image *</span>
            <input
              ref={inputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              className="hidden"
              onChange={(e) => pick(e.target.files?.[0])}
            />
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                pick(e.dataTransfer.files?.[0]);
              }}
              disabled={loading}
              className="flex h-40 w-full flex-col items-center justify-center gap-2 overflow-hidden rounded-xl border border-dashed bg-muted/30 text-sm text-muted-foreground hover:bg-muted/50"
            >
              {preview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={preview} alt="Selected product" className="size-full object-contain p-2" />
              ) : (
                <>
                  <Upload className="size-5" />
                  Click to upload image
                </>
              )}
            </button>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="ai-context" className="text-sm font-medium">
              Extra context (optional)
            </label>
            <Textarea
              id="ai-context"
              value={context}
              onChange={(e) => setContext(e.target.value)}
              placeholder="e.g. Premium wireless headphones, noise cancelling, 30h battery"
              rows={3}
              disabled={loading}
            />
          </div>
          {error && <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
          {loading && (
            <p className="text-xs text-muted-foreground">
              Writing your listing and generating more product images. This can take up to a minute…
            </p>
          )}
          <div className="flex gap-2">
            <Button onClick={generate} disabled={loading || !file} className="gap-2">
              {loading && <Loader2 className="size-4 animate-spin" />}
              {loading ? "Generating…" : "Generate"}
            </Button>
            <Button variant="outline" onClick={onClose} disabled={loading}>
              Cancel
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
