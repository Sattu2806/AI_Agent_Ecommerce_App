import { StoreHeader } from "@/components/layout/store-header";
import { StorefrontContent } from "@/components/store/storefront-content";

export default function Home() {
  return (
    <div className="min-h-screen bg-background">
      <StoreHeader />
      <StorefrontContent />
    </div>
  );
}
