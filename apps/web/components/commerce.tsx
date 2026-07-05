"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { seededUsers } from "@acl/shared";
import { api, ApiError, money } from "../lib/api";
import { Toast, useToast } from "./toast";

type Product = { id: string; name: string; slug: string; category: string; priceCents: number; stock: number; rating: number; imageUrl: string; description: string };
type Cart = { coupon?: string | null; items: Array<{ quantity: number; product: Product }> };
type SessionUser = { id: string; name: string; role: string };

function errorMessage(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 401) return "Sign in to continue (session missing or expired).";
    if (error.status === 403) return "Your role does not allow this action.";
    return error.message;
  }
  return "Unexpected error. Check that the API is running.";
}

export function ProductCard({ product }: { product: Product }) {
  const { toast, showToast, clearToast } = useToast();
  async function addToCart() {
    try {
      await api("/cart/items", { method: "POST", body: JSON.stringify({ productId: product.id, quantity: 1 }) });
      showToast(`${product.name} added to cart`);
    } catch (error) {
      showToast(errorMessage(error), "error");
    }
  }
  return (
    <article className="card" data-testid={`product-${product.slug}`}>
      <img src={product.imageUrl} alt="" />
      <div>
        <span className="pill">{product.category}</span>
        <h3>{product.name}</h3>
        <p>{product.description}</p>
        <strong>{money(product.priceCents)}</strong>
        <small>{product.stock} in stock | rating {product.rating}</small>
        <div className="actions">
          <a className="button secondary" href={`/products/${product.slug}`}>Details</a>
          <button onClick={addToCart} disabled={product.stock === 0}>{product.stock === 0 ? "Out of stock" : "Add"}</button>
        </div>
        {toast ? <Toast toast={toast} onClose={clearToast} /> : null}
      </div>
    </article>
  );
}

export function LoginPanel() {
  const router = useRouter();
  const [email, setEmail] = useState<string>(seededUsers[0].email);
  const [password, setPassword] = useState<string>(seededUsers[0].password);
  const { toast, showToast, clearToast } = useToast();
  const [user, setUser] = useState<SessionUser | null>(null);

  useEffect(() => {
    api<SessionUser>("/auth/me").then(setUser).catch(() => setUser(null));
  }, []);

  async function login() {
    if (!email || !password) {
      showToast("Email and password are required.", "error");
      return;
    }
    try {
      const result = await api<{ user: SessionUser }>("/auth/login", { method: "POST", body: JSON.stringify({ email, password }) });
      setUser(result.user);
      showToast(`Signed in as ${result.user.name} (${result.user.role})`);
      router.refresh();
    } catch (error) {
      setUser(null);
      showToast(error instanceof ApiError && error.status === 401 ? "Invalid email or password." : errorMessage(error), "error");
    }
  }

  async function logout() {
    try {
      await api("/auth/logout", { method: "POST" });
      setUser(null);
      showToast("Signed out.");
      router.refresh();
    } catch (error) {
      showToast(errorMessage(error), "error");
    }
  }

  return (
    <section className="panel" aria-label="Login">
      <h2>Login</h2>
      {user ? <p data-testid="session-user">Signed in: <strong>{user.name}</strong> ({user.role})</p> : <p className="empty" data-testid="session-anonymous">Not signed in.</p>}
      <label>Email<input value={email} onChange={(event) => setEmail(event.target.value)} /></label>
      <label>Password<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} /></label>
      <div className="actions">
        <button onClick={login}>Sign in</button>
        <button className="secondary" onClick={logout}>Sign out</button>
      </div>
      {toast ? <Toast toast={toast} onClose={clearToast} /> : null}
      <details>
        <summary>Seeded users</summary>
        <ul>
          {seededUsers.map((seeded) => <li key={seeded.email}><small>{seeded.role}: {seeded.email} / {seeded.password}</small></li>)}
        </ul>
      </details>
    </section>
  );
}

export function CartView({ initialCart }: { initialCart: Cart }) {
  const [cart, setCart] = useState(initialCart);
  const [coupon, setCoupon] = useState(initialCart.coupon || "POC10");
  const { toast, showToast, clearToast } = useToast();
  const [removal, setRemoval] = useState<Product | null>(null);
  const confirmRef = useRef<HTMLDialogElement>(null);
  const total = cart.items.reduce((sum, item) => sum + item.quantity * item.product.priceCents, 0);

  async function applyCoupon() {
    try {
      setCart(await api<Cart>("/cart/coupon", { method: "POST", body: JSON.stringify({ coupon }) }));
      showToast(`Coupon ${coupon.toUpperCase()} applied.`);
    } catch (error) {
      showToast(errorMessage(error), "error");
    }
  }

  async function changeQuantity(product: Product, quantity: number) {
    try {
      setCart(await api<Cart>(`/cart/items/${product.id}`, { method: "PUT", body: JSON.stringify({ quantity }) }));
      if (quantity === 0) showToast(`${product.name} removed from cart.`);
    } catch (error) {
      showToast(errorMessage(error), "error");
    }
  }

  function requestRemoval(product: Product) {
    setRemoval(product);
    confirmRef.current?.showModal();
  }

  function closeRemoval() {
    confirmRef.current?.close();
    setRemoval(null);
  }

  async function confirmRemoval() {
    if (removal) await changeQuantity(removal, 0);
    closeRemoval();
  }

  return (
    <section className="panel">
      <h1>Cart</h1>
      {cart.items.length === 0 ? <p className="empty">Your cart is empty.</p> : cart.items.map((item) => (
        <div className="row" key={item.product.id} data-testid={`cart-${item.product.slug}`}>
          <span>{item.product.name}</span>
          <span className="actions">
            <button
              className="secondary"
              aria-label={`Decrease ${item.product.name}`}
              onClick={() => (item.quantity <= 1 ? requestRemoval(item.product) : changeQuantity(item.product, item.quantity - 1))}
            >
              -
            </button>
            <span>Qty {item.quantity}</span>
            <button className="secondary" aria-label={`Increase ${item.product.name}`} onClick={() => changeQuantity(item.product, item.quantity + 1)}>+</button>
            <button className="secondary" aria-label={`Remove ${item.product.name}`} onClick={() => requestRemoval(item.product)}>Remove</button>
          </span>
          <strong>{money(item.quantity * item.product.priceCents)}</strong>
        </div>
      ))}
      <label>Coupon<input value={coupon} onChange={(event) => setCoupon(event.target.value)} /></label>
      <button onClick={applyCoupon}>Apply coupon</button>
      <h2>Total {money(cart.coupon === "POC10" ? Math.round(total * 0.9) : total)}</h2>
      {cart.coupon === "POC10" ? <small>Coupon POC10 applied: 10% off.</small> : null}
      <a className="button" href="/checkout">Checkout</a>
      {toast ? <Toast toast={toast} onClose={clearToast} /> : null}

      <dialog ref={confirmRef} className="modal" data-testid="remove-confirm">
        <h2>Remove item</h2>
        <p>Remove <strong>{removal?.name}</strong> from your cart?</p>
        <div className="actions">
          <button onClick={confirmRemoval}>Remove</button>
          <button className="secondary" onClick={closeRemoval}>Cancel</button>
        </div>
      </dialog>
    </section>
  );
}

export function CheckoutForm() {
  const [paymentMethod, setPaymentMethod] = useState("card");
  const [shippingName, setShippingName] = useState("Carla Customer");
  const [shippingZip, setShippingZip] = useState("01310-000");
  const { toast, showToast, clearToast } = useToast();
  const [submitting, setSubmitting] = useState(false);

  async function submit() {
    if (!shippingName.trim() || !shippingZip.trim()) {
      showToast("Shipping name and ZIP are required.", "error");
      return;
    }
    setSubmitting(true);
    try {
      const result = await api<{ status: string; id?: string; product?: string }>("/orders/checkout", {
        method: "POST",
        body: JSON.stringify({ paymentMethod, shippingName, shippingZip })
      });
      if (result.status === "out_of_stock") showToast(`Out of stock: ${result.product}`, "error");
      else if (result.status === "empty_cart") showToast("Your cart is empty. Add products before checking out.", "error");
      else if (result.status === "payment_declined") showToast(`Payment declined for order ${result.id?.slice(-8)}. Try another payment method.`, "error");
      else showToast(`Order ${result.id?.slice(-8)} placed successfully (${result.status}).`);
    } catch (error) {
      showToast(errorMessage(error), "error");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="panel">
      <h1>Checkout</h1>
      <label>Name<input value={shippingName} onChange={(event) => setShippingName(event.target.value)} /></label>
      <label>ZIP<input value={shippingZip} onChange={(event) => setShippingZip(event.target.value)} /></label>
      <label>Payment<select value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value)}><option value="card">Approved card</option><option value="declined-card">Declined card</option><option value="invoice">Invoice</option></select></label>
      <button onClick={submit} disabled={submitting}>{submitting ? "Placing order…" : "Place order"}</button>
      {toast ? <Toast toast={toast} onClose={clearToast} /> : null}
      <a className="button secondary" href="/orders">View orders</a>
    </section>
  );
}
