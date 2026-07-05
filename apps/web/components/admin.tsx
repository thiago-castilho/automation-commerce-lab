"use client";

import { useMemo, useRef, useState } from "react";
import { api, ApiError, money } from "../lib/api";
import { Toast, useToast } from "./toast";

export type AdminProduct = { id: string; name: string; slug: string; category: string; priceCents: number; stock: number; active: boolean };
export type AdminOrder = { id: string; status: string; totalCents: number; user?: { email: string } };
export type AdminUser = { id: string; name: string; email: string; role: string };

const orderStatuses = ["created", "paid", "packing", "shipped", "delivered", "cancelled", "payment_declined"];
const roles = ["customer", "operator", "admin"];

function errorMessage(error: unknown) {
  if (error instanceof ApiError) return error.message;
  return "Unexpected error. Check that the API is running.";
}

export function AdminPanel({ role, initialProducts, initialOrders, initialUsers }: { role: string; initialProducts: AdminProduct[]; initialOrders: AdminOrder[]; initialUsers: AdminUser[] }) {
  const isAdmin = role === "admin";
  const [products, setProducts] = useState(initialProducts);
  const [orders, setOrders] = useState(initialOrders);
  const [users, setUsers] = useState(initialUsers);
  const [filter, setFilter] = useState("");
  const { toast, showToast, clearToast } = useToast();
  const dialogRef = useRef<HTMLDialogElement>(null);

  const visibleProducts = useMemo(() => {
    const term = filter.trim().toLowerCase();
    if (!term) return products;
    return products.filter((product) => product.name.toLowerCase().includes(term) || product.category.toLowerCase().includes(term));
  }, [products, filter]);

  function replaceProduct(updated: AdminProduct) {
    setProducts((current) => current.map((product) => (product.id === updated.id ? { ...product, ...updated } : product)));
  }

  async function saveStock(product: AdminProduct, stock: number) {
    try {
      replaceProduct(await api<AdminProduct>(`/admin/products/${product.id}`, { method: "PUT", body: JSON.stringify({ stock }) }));
      showToast(`Stock of ${product.name} updated to ${stock}.`);
    } catch (error) {
      showToast(errorMessage(error), "error");
    }
  }

  async function toggleActive(product: AdminProduct) {
    try {
      replaceProduct(await api<AdminProduct>(`/admin/products/${product.id}`, { method: "PUT", body: JSON.stringify({ active: !product.active }) }));
      showToast(`${product.name} is now ${product.active ? "hidden" : "active"}.`);
    } catch (error) {
      showToast(errorMessage(error), "error");
    }
  }

  async function uploadImage(product: AdminProduct, file: File | undefined) {
    if (!file) return;
    const form = new FormData();
    form.append("file", file);
    try {
      await api(`/admin/products/${product.id}/image`, { method: "POST", body: form });
      showToast(`Image of ${product.name} updated.`);
    } catch (error) {
      showToast(errorMessage(error), "error");
    }
  }

  async function createProduct(formData: FormData) {
    const payload = {
      name: String(formData.get("name") || ""),
      slug: String(formData.get("slug") || ""),
      category: String(formData.get("category") || ""),
      priceCents: Number(formData.get("priceCents") || 0),
      stock: Number(formData.get("stock") || 0),
      description: String(formData.get("description") || "")
    };
    try {
      const created = await api<AdminProduct>("/admin/products", { method: "POST", body: JSON.stringify(payload) });
      setProducts((current) => [...current, created].sort((a, b) => a.name.localeCompare(b.name)));
      showToast(`Product ${created.name} created.`);
      dialogRef.current?.close();
    } catch (error) {
      showToast(errorMessage(error), "error");
    }
  }

  async function changeOrderStatus(order: AdminOrder, status: string) {
    try {
      const updated = await api<AdminOrder>(`/orders/${order.id}/status`, { method: "PUT", body: JSON.stringify({ status }) });
      setOrders((current) => current.map((item) => (item.id === order.id ? { ...item, status: updated.status } : item)));
      showToast(`Order ${order.id.slice(-8)} moved to ${status}.`);
    } catch (error) {
      showToast(errorMessage(error), "error");
    }
  }

  async function changeUserRole(user: AdminUser, newRole: string) {
    try {
      const updated = await api<AdminUser>(`/admin/users/${user.id}/role`, { method: "PUT", body: JSON.stringify({ role: newRole }) });
      setUsers((current) => current.map((item) => (item.id === user.id ? { ...item, role: updated.role } : item)));
      showToast(`${user.name} is now ${newRole}.`);
    } catch (error) {
      showToast(errorMessage(error), "error");
    }
  }

  return (
    <section className="admin">
      <h1>Backoffice</h1>
      <div className="stats">
        <span>{products.length} products</span>
        <span>{orders.length} orders</span>
        <span>{isAdmin ? `${users.length} users` : "users: admin only"}</span>
      </div>
      {toast ? <Toast toast={toast} onClose={clearToast} testId="admin-toast" /> : null}

      <section className="panel">
        <div className="actions">
          <h2>Products</h2>
          {isAdmin ? <button onClick={() => dialogRef.current?.showModal()} data-testid="open-create-product">New product</button> : null}
        </div>
        <label>Filter by name or category<input value={filter} onChange={(event) => setFilter(event.target.value)} placeholder="e.g. Peripherals" data-testid="product-filter" /></label>
        <div className="table">
          <div className="thead"><span>Name</span><span>Category</span><span>Stock</span><span>Price</span><span>State</span></div>
          {visibleProducts.length === 0 ? <p className="empty">No products match the filter.</p> : visibleProducts.map((product) => (
            <div className="tr" key={product.id} data-testid={`admin-product-${product.slug}`}>
              <span>{product.name}</span>
              <span>{product.category}</span>
              <span>
                <input
                  type="number"
                  min={0}
                  defaultValue={product.stock}
                  aria-label={`Stock of ${product.name}`}
                  onBlur={(event) => {
                    const stock = Number(event.target.value);
                    if (Number.isInteger(stock) && stock >= 0 && stock !== product.stock) void saveStock(product, stock);
                  }}
                />
              </span>
              <span>{money(product.priceCents)}</span>
              <span className="actions">
                <span className="pill">{product.active ? "Active" : "Hidden"}</span>
                <button className="secondary" onClick={() => toggleActive(product)}>{product.active ? "Hide" : "Show"}</button>
                {isAdmin ? (
                  <label className="upload">
                    Upload
                    <input type="file" accept="image/*" hidden aria-label={`Image for ${product.name}`} onChange={(event) => uploadImage(product, event.target.files?.[0])} />
                  </label>
                ) : null}
              </span>
            </div>
          ))}
        </div>
      </section>

      <section className="panel">
        <h2>Orders</h2>
        {orders.length === 0 ? <p className="empty">No orders yet.</p> : orders.map((order) => (
          <div className="row" key={order.id} data-testid={`admin-order-${order.id.slice(-8)}`}>
            <span>{order.id.slice(-8)}</span>
            <span>{order.user?.email || "customer"}</span>
            <span className={`status ${order.status}`}>{order.status}</span>
            <strong>{money(order.totalCents)}</strong>
            <select value={order.status} aria-label={`Status of order ${order.id.slice(-8)}`} onChange={(event) => changeOrderStatus(order, event.target.value)}>
              {orderStatuses.map((status) => <option key={status} value={status}>{status}</option>)}
            </select>
          </div>
        ))}
      </section>

      {isAdmin ? (
        <section className="panel">
          <h2>Users</h2>
          {users.map((user) => (
            <div className="row" key={user.id}>
              <span>{user.name}</span>
              <span>{user.email}</span>
              <select value={user.role} aria-label={`Role of ${user.email}`} onChange={(event) => changeUserRole(user, event.target.value)}>
                {roles.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </div>
          ))}
        </section>
      ) : null}

      <dialog ref={dialogRef} className="modal">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void createProduct(new FormData(event.currentTarget));
          }}
        >
          <h2>New product</h2>
          <label>Name<input name="name" required /></label>
          <label>Slug<input name="slug" required pattern="[a-z0-9-]+" title="lowercase letters, numbers and dashes" /></label>
          <label>Category<input name="category" required /></label>
          <label>Price (cents)<input name="priceCents" type="number" min={0} required /></label>
          <label>Stock<input name="stock" type="number" min={0} required /></label>
          <label>Description<input name="description" required /></label>
          <div className="actions">
            <button type="submit">Create</button>
            <button type="button" className="secondary" onClick={() => dialogRef.current?.close()}>Cancel</button>
          </div>
        </form>
      </dialog>
    </section>
  );
}
