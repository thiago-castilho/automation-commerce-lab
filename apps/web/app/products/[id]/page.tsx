import { notFound } from "next/navigation";
import { money } from "../../../lib/api";
import { serverApi } from "../../../lib/server-api";
import { AuthNotice } from "../../../components/notices";

type Product = { name: string; category: string; priceCents: number; stock: number; rating: number; imageUrl: string; description: string };

export default async function ProductDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const result = await serverApi<Product>(`/products/${id}`);
  if (result.status === 404) notFound();
  if (!result.data) return <AuthNotice status={result.status} area="this product" />;
  const product = result.data;
  return (
    <article className="detail">
      <img src={product.imageUrl} alt="" />
      <div>
        <span className="pill">{product.category}</span>
        <h1>{product.name}</h1>
        <p>{product.description}</p>
        <strong>{money(product.priceCents)}</strong>
        <p>{product.stock} units available | customer rating {product.rating}</p>
        <a className="button" href="/">Back to catalog</a>
      </div>
    </article>
  );
}
