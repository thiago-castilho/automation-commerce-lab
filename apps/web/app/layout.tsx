import "./styles.css";
import type { Metadata } from "next";
import { LoginPanel } from "../components/commerce";
import { serverApi } from "../lib/server-api";

export const metadata: Metadata = {
  title: "Automation Commerce Lab",
  description: "Independent e-commerce target for automation POCs"
};

type Me = { id: string; role: string };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const me = await serverApi<Me>("/auth/me");
  const isAdmin = me.data?.role === "admin";
  return (
    <html lang="en">
      <body>
        <header className="topbar">
          <a className="brand" href="/">Automation Commerce Lab</a>
          <nav>
            <a href="/">Catalog</a>
            <a href="/cart">Cart</a>
            <a href="/orders">Orders</a>
            {isAdmin ? <a href="/admin" data-testid="nav-admin">Admin</a> : null}
          </nav>
        </header>
        <main className="shell">
          <aside><LoginPanel /></aside>
          <div>{children}</div>
        </main>
      </body>
    </html>
  );
}
