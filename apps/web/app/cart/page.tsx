import { CartView } from "../../components/commerce";
import { AuthNotice } from "../../components/notices";
import { serverApi } from "../../lib/server-api";

type Product = { id: string; name: string; slug: string; category: string; priceCents: number; stock: number; rating: number; imageUrl: string; description: string };
type Cart = { coupon?: string; items: Array<{ quantity: number; product: Product }> };

export default async function CartPage() {
  const result = await serverApi<Cart>("/cart");
  if (!result.data) return <AuthNotice status={result.status} area="your cart" />;
  return <CartView initialCart={result.data} />;
}
