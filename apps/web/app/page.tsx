import { ProductCard } from "../components/commerce";
import { AuthNotice } from "../components/notices";
import { serverApi } from "../lib/server-api";

type Product = { id: string; name: string; slug: string; category: string; priceCents: number; stock: number; rating: number; imageUrl: string; description: string };
type Catalog = { items: Product[]; total: number; page: number; pageSize: number; categories: string[] };

export default async function CatalogPage({ searchParams }: { searchParams: Promise<{ q?: string; category?: string; page?: string }> }) {
  const params = await searchParams;
  const query = new URLSearchParams({ q: params.q || "", category: params.category || "", page: params.page || "1" });
  const result = await serverApi<Catalog>(`/products?${query}`);
  if (!result.data) return <AuthNotice status={result.status} area="the catalog" />;
  const data = result.data;
  const lastPage = Math.max(1, Math.ceil(data.total / data.pageSize));
  const pageLink = (page: number) => {
    const link = new URLSearchParams();
    if (params.q) link.set("q", params.q);
    if (params.category) link.set("category", params.category);
    link.set("page", String(Math.min(lastPage, Math.max(1, page))));
    return `/?${link}`;
  };
  return (
    <section>
      <div className="hero">
        <h1>E-commerce target for automation studies</h1>
        <p>Stable, realistic flows with authentication, catalog, cart, checkout, orders and admin operations.</p>
      </div>
      <form className="toolbar" action="/">
        <input name="q" defaultValue={params.q || ""} placeholder="Search products" />
        <select name="category" defaultValue={params.category || ""}>
          <option value="">All categories</option>
          {data.categories.map((category) => <option key={category}>{category}</option>)}
        </select>
        <button>Filter</button>
      </form>
      <div className="grid">
        {data.items.length === 0 ? <p className="empty">No products found.</p> : data.items.map((product) => <ProductCard key={product.id} product={product} />)}
      </div>
      <footer className="pagination">
        <a className="button secondary" aria-disabled={data.page <= 1} href={pageLink(data.page - 1)}>Previous</a>
        <span>Page {data.page} of {lastPage}</span>
        <a className="button secondary" aria-disabled={data.page >= lastPage} href={pageLink(data.page + 1)}>Next</a>
      </footer>
    </section>
  );
}
