"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ImageIcon, Loader2, Search, Sparkles, Upload, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { StoreHeader } from "@/components/layout/store-header";
import { StoreFooter } from "@/components/layout/store-footer";
import { ProductCard } from "@/components/store/product-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { aiSearch } from "@/lib/ai";
import { CATEGORIES } from "@/lib/store/products";
import type { ProductCard as ProductCardData } from "@/lib/store/api";

function AISearchContent() {
  const params = useSearchParams();
  const [query, setQuery] = useState(params.get("q") ?? "");
  const [category, setCategory] = useState("all");
  const [imageUrl, setImageUrl] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [results, setResults] = useState<ProductCardData[] | null>(null);
  const [imageDescription, setImageDescription] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const ranInitial = useRef(false);

  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  async function run(e?: React.FormEvent) {
    e?.preventDefault();
    if (!query.trim() && !imageUrl.trim() && !file) {
      setError("Enter search text and/or add an image.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await aiSearch({ query: query.trim(), category, imageUrl: imageUrl.trim(), file });
      setResults(res.results);
      setImageDescription(res.imageDescription);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Search failed");
    } finally {
      setLoading(false);
    }
  }

  // Search right away when arriving from the header search (?q=...)
  useEffect(() => {
    if (!ranInitial.current && params.get("q")) {
      ranInitial.current = true;
      void run();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      <div className="text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-violet-100 to-indigo-100 px-3 py-1 text-xs font-medium text-violet-700">
          <Sparkles className="size-3.5" /> Powered by AI vision + semantic search
        </span>
        <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">AI Search</h1>
        <p className="mt-2 text-muted-foreground">
          Describe what you want in your own words, or show us a photo. We&apos;ll find the closest matches.
        </p>
      </div>

      <form onSubmit={run} className="space-y-5 rounded-3xl border bg-card p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap gap-4">
          <div className="min-w-60 flex-1 space-y-1.5">
            <label htmlFor="q" className="text-sm font-medium">
              Search text
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="q"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="e.g. wireless headphones, blue sneakers"
                className="pl-9"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <span className="text-sm font-medium">Category</span>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CATEGORIES.map((c) => (
                  <SelectItem key={c.value} value={c.value}>
                    {c.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="space-y-2">
          <span className="text-sm font-medium">Image (optional)</span>
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0] ?? null;
              setFile(f);
              if (f) setImageUrl("");
            }}
          />
          {preview || imageUrl ? (
            <div className="flex items-center gap-4 rounded-2xl border bg-muted/30 p-3">
              <div className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={preview ?? imageUrl}
                  alt="Search image"
                  className="size-24 rounded-xl border bg-white object-contain"
                />
                <button
                  type="button"
                  onClick={() => {
                    setFile(null);
                    setImageUrl("");
                    if (fileRef.current) fileRef.current.value = "";
                  }}
                  className="absolute -right-2 -top-2 rounded-full bg-foreground p-1 text-background"
                  aria-label="Remove image"
                >
                  <X className="size-3" />
                </button>
              </div>
              <div className="min-w-0 text-sm">
                <p className="font-medium">{file ? file.name : "Image from URL"}</p>
                <p className="text-muted-foreground">AI will describe this image and find similar products.</p>
                {file && (
                  <button
                    type="button"
                    className="mt-1 text-xs font-medium underline"
                    onClick={() => fileRef.current?.click()}
                  >
                    Change image
                  </button>
                )}
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                const f = e.dataTransfer.files?.[0];
                if (f && f.type.startsWith("image/")) {
                  setFile(f);
                  setImageUrl("");
                }
              }}
              className={cn(
                "flex w-full flex-col items-center gap-2 rounded-2xl border-2 border-dashed px-4 py-8 text-center transition-colors",
                dragging ? "border-violet-500 bg-violet-50" : "hover:border-violet-300 hover:bg-violet-50/50"
              )}
            >
              <div className="flex size-11 items-center justify-center rounded-full bg-gradient-to-br from-violet-600 to-indigo-600 text-white">
                <Upload className="size-5" />
              </div>
              <p className="text-sm font-medium">Drop a photo here or click to upload</p>
              <p className="text-xs text-muted-foreground">JPEG, PNG, WebP or GIF, up to 5MB</p>
            </button>
          )}
          {!file && (
            <div className="flex items-center gap-2">
              <ImageIcon className="size-4 shrink-0 text-muted-foreground" />
              <Input
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://example.com/image.jpg"
                className="flex-1"
                aria-label="Or paste an image URL"
              />
            </div>
          )}
        </div>

        {error && <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {["comfy running shoes", "gift for a gamer", "something for the kitchen"].map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => setQuery(q)}
                className="rounded-full border px-3 py-1 text-xs text-muted-foreground transition-colors hover:border-foreground/40 hover:text-foreground"
              >
                {q}
              </button>
            ))}
          </div>
          <Button type="submit" size="lg" className="gap-2 bg-gradient-to-br from-violet-600 to-indigo-600 text-white hover:opacity-90" disabled={loading}>
            {loading ? <Loader2 className="size-4 animate-spin" /> : <Search className="size-4" />}
            Search
          </Button>
        </div>
      </form>

      {imageDescription && (
        <p className="flex items-start gap-2 rounded-2xl border border-violet-200 bg-violet-50 px-4 py-3 text-sm">
          <Sparkles className="mt-0.5 size-4 shrink-0 text-violet-600" />
          <span>
            <span className="font-medium">AI saw:</span> {imageDescription}
          </span>
        </p>
      )}

      {results === null ? (
        <div className="flex flex-col items-center gap-2 p-6 text-center">
          <p className="text-sm text-muted-foreground">Results will appear here.</p>
          <Button variant="link" size="sm" asChild>
            <Link href="/">Or browse all products</Link>
          </Button>
        </div>
      ) : results.length === 0 ? (
        <p className="rounded-2xl border border-dashed p-10 text-center text-sm text-muted-foreground">
          No matching products found.
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
          {results.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </main>
  );
}

export default function AISearchPage() {
  return (
    <div className="min-h-screen bg-background">
      <StoreHeader />
      <Suspense>
        <AISearchContent />
      </Suspense>
      <StoreFooter />
    </div>
  );
}
