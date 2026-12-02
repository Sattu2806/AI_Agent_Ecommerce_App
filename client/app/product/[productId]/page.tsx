import { StoreHeader } from "@/components/layout/store-header";
import { ProductDetailContent } from "./product-detail-content";

type PageProps = { params: Promise<{ productId: string }> };

export default async function ProductPage({ params }: PageProps) {
  const { productId } = await params;
  return (
    <div className="min-h-screen bg-background">
      <StoreHeader />
      <ProductDetailContent productId={productId} />
    </div>
  );
}
