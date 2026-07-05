import { money } from "../../lib/api";
import { serverApi } from "../../lib/server-api";
import { AuthNotice } from "../../components/notices";

type Order = { id: string; status: string; totalCents: number; paymentMethod: string; createdAt: string; items: Array<{ productName: string; quantity: number }> };

export default async function OrdersPage() {
  const result = await serverApi<Order[]>("/orders");
  if (!result.data) return <AuthNotice status={result.status} area="orders" />;
  const orders = result.data;
  return (
    <section className="panel">
      <h1>Orders</h1>
      {orders.length === 0 ? <p className="empty">No orders yet.</p> : orders.map((order) => (
        <article className="order" key={order.id}>
          <header><strong>{order.id.slice(-8)}</strong><span className={`status ${order.status}`}>{order.status}</span></header>
          <p>{money(order.totalCents)} via {order.paymentMethod}</p>
          <small>{new Date(order.createdAt).toLocaleString()}</small>
          <ul>{order.items.map((item) => <li key={item.productName}>{item.quantity}x {item.productName}</li>)}</ul>
        </article>
      ))}
    </section>
  );
}
