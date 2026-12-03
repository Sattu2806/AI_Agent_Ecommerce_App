import Link from "next/link";
import { Image as ImageIcon, Lock, Package, RotateCcw, Sparkles, Truck } from "lucide-react";

const PERKS = [
  { icon: Truck, title: "Fast shipping", text: "On every order" },
  { icon: RotateCcw, title: "Easy returns", text: "Cancel before it ships" },
  { icon: Lock, title: "Secure checkout", text: "Payments by Stripe" },
  { icon: Sparkles, title: "AI assistant", text: "Help on every page" },
];

export function StoreFooter() {
  return (
    <footer className="sticky top-[100vh] mt-16 border-t bg-muted/30">
      <div className="mx-auto grid max-w-7xl grid-cols-2 gap-6 px-4 py-8 sm:px-6 md:grid-cols-4">
        {PERKS.map(({ icon: Icon, title, text }) => (
          <div key={title} className="flex items-center gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border bg-background">
              <Icon className="size-4.5" />
            </div>
            <div>
              <p className="text-sm font-medium">{title}</p>
              <p className="text-xs text-muted-foreground">{text}</p>
            </div>
          </div>
        ))}
      </div>
      <div className="border-t">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-5 text-sm text-muted-foreground sm:flex-row sm:px-6">
          <div className="flex items-center gap-2">
            <div className="flex size-6 items-center justify-center rounded-md bg-gradient-to-br from-violet-600 to-indigo-600 text-white">
              <Package className="size-3.5" />
            </div>
            <span>© {new Date().getFullYear()} AI Commerce Store</span>
          </div>
          <nav className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <Link href="/" className="hover:text-foreground">Shop</Link>
            <Link href="/ai-search" className="inline-flex items-center gap-1 hover:text-foreground">
              <ImageIcon className="size-3.5" /> AI Search
            </Link>
            <Link href="/my-orders" className="hover:text-foreground">My orders</Link>
            <Link href="/seller" className="hover:text-foreground">Sell with us</Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}
