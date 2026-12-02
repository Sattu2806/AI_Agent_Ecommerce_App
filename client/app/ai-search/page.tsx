"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ImageIcon, Loader2, Search, Sparkles, X } from "lucide-react";
import { StoreHeader } from "@/components/layout/store-header";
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
      <div>
        <h1 className="text-2xl font-bold tracking-tight">AI Search</h1>
        <p className="text-sm text-muted-foreground">Search by text or upload an image to find similar products.</p>
      </div>

      <form onSubmit={run} className="space-y-4 rounded-2xl border bg-card p-5 shadow-xs">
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

        <div className="space-y-1.5">
          <span className="text-sm font-medium">Image (optional)</span>
          <p className="text-xs text-muted-foreground">
            Paste an image URL or upload a file. Image will be described by AI and used to find similar products.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Input
              value={imageUrl}
              onChange={(e) => {
                setImageUrl(e.target.value);
                if (e.target.value) setFile(null);
              }}
              placeholder="https://example.com/image.jpg"
              className="min-w-60 flex-1"
              disabled={!!file}
            />
            <span className="text-xs text-muted-foreground">or</span>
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
            <Button type="button" variant="outline" className="gap-2" onClick={() => fileRef.current?.click()}>
              <ImageIcon className="size-4" />
              {file ? "Change image" : "Choose file"}
            </Button>
          </div>
          {(preview || imageUrl) && (
            <div className="relative mt-2 inline-block">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={preview ?? imageUrl} alt="Search image" className="h-24 rounded-lg border bg-white object-contain" />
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
          )}
        </div>

        {error && <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
        <Button type="submit" className="gap-2" disabled={loading}>
          {loading ? <Loader2 className="size-4 animate-spin" /> : <Search className="size-4" />}
          Search
        </Button>
      </form>

      {imageDescription && (
        <p className="flex items-start gap-2 rounded-xl bg-muted/60 px-4 py-3 text-sm">
          <Sparkles className="mt-0.5 size-4 shrink-0" />
          <span>
            <span className="font-medium">AI saw:</span> {imageDescription}
          </span>
        </p>
      )}

      {results === null ? (
        <div className="flex flex-col items-center gap-2 rounded-2xl border bg-muted/30 p-12 text-center">
          <Search className="size-8 text-muted-foreground" />
          <p className="font-medium">Search above</p>
          <p className="text-sm text-muted-foreground">Enter text and/or add an image, then click Search.</p>
          <Button variant="outline" size="sm" className="mt-2" asChild>
            <Link href="/">Browse all products</Link>
          </Button>
        </div>
      ) : results.length === 0 ? (
        <p className="rounded-2xl border border-dashed p-10 text-center text-sm text-muted-foreground">
          No matching products found.
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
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
    </div>
  );
}
