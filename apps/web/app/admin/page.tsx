import { AdminOrder, AdminPanel, AdminProduct, AdminUser } from "../../components/admin";
import { AuthNotice } from "../../components/notices";
import { serverApi } from "../../lib/server-api";

type Me = { id: string; role: string };

export default async function AdminPage() {
  const me = await serverApi<Me>("/auth/me");
  if (!me.data) return <AuthNotice status={me.status} area="the backoffice" />;
  // The backoffice screen is restricted to admin users only.
  if (me.data.role !== "admin") return <AuthNotice status={403} area="the backoffice" />;

  const [products, orders, users] = await Promise.all([
    serverApi<AdminProduct[]>("/admin/products"),
    serverApi<AdminOrder[]>("/orders"),
    serverApi<AdminUser[]>("/admin/users")
  ]);
  if (!products.data) return <AuthNotice status={products.status} area="the backoffice" />;

  return (
    <AdminPanel
      role={me.data.role}
      initialProducts={products.data}
      initialOrders={orders.data || []}
      initialUsers={users?.data || []}
    />
  );
}
