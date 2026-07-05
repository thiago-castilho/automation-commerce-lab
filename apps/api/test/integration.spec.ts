import "../src/env";
import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { AppModule } from "../src/app.module";
import { configureApp } from "../src/app-setup";
import { PrismaService } from "../src/prisma.service";
import { resetDatabase } from "../src/seed-data";

/**
 * Integration tests against the real Nest application and the local Postgres
 * database. Requires the database from docker-compose to be running:
 *   npm run docker:postgres && npm run db:migrate
 */
describe("API integration", () => {
  let app: INestApplication;
  let prisma: PrismaService;

  async function login(email: string, password: string) {
    const response = await request(app.getHttpServer()).post("/api/auth/login").send({ email, password });
    return response;
  }

  async function tokenFor(email: string, password: string) {
    const response = await login(email, password);
    expect(response.status).toBe(201);
    return response.body.token as string;
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = configureApp(moduleRef.createNestApplication());
    await app.init();
    prisma = app.get(PrismaService);
    try {
      await resetDatabase(prisma);
    } catch (error) {
      throw new Error(
        `Could not reset the database. Integration tests need Postgres running (npm run docker:postgres && npm run db:migrate). Original error: ${String(error)}`
      );
    }
  }, 30000);

  afterAll(async () => {
    await app?.close();
  });

  beforeEach(async () => {
    await resetDatabase(prisma);
  });

  describe("auth", () => {
    it("logs in with valid credentials and returns a usable token", async () => {
      const token = await tokenFor("customer@acl.local", "Customer123!");
      const me = await request(app.getHttpServer()).get("/api/auth/me").set("Authorization", `Bearer ${token}`);
      expect(me.status).toBe(200);
      expect(me.body).toMatchObject({ email: "customer@acl.local", role: "customer" });
    });

    it("rejects invalid credentials with 401", async () => {
      const response = await login("customer@acl.local", "wrong-password");
      expect(response.status).toBe(401);
    });

    it("rejects malformed login payloads with 400", async () => {
      const response = await request(app.getHttpServer()).post("/api/auth/login").send({ email: "not-an-email" });
      expect(response.status).toBe(400);
    });

    it("rejects requests without a token with 401", async () => {
      const response = await request(app.getHttpServer()).get("/api/cart");
      expect(response.status).toBe(401);
    });

    it("rejects expired sessions with 401", async () => {
      const response = await request(app.getHttpServer())
        .post("/api/auth/login")
        .send({ email: "customer@acl.local", password: "Customer123!", ttlSeconds: 5 });
      expect(response.status).toBe(201);
      // jsonwebtoken applies a small clock tolerance, so simulate the passage of time instead of waiting.
      const realNow = Date.now;
      Date.now = () => realNow() + 10 * 60 * 1000;
      try {
        const me = await request(app.getHttpServer()).get("/api/auth/me").set("Authorization", `Bearer ${response.body.token}`);
        expect(me.status).toBe(401);
      } finally {
        Date.now = realNow;
      }
    });
  });

  describe("rbac", () => {
    it("denies customers access to admin endpoints", async () => {
      const token = await tokenFor("customer@acl.local", "Customer123!");
      const response = await request(app.getHttpServer()).get("/api/admin/users").set("Authorization", `Bearer ${token}`);
      expect(response.status).toBe(403);
    });

    it("allows operators to list products but not users", async () => {
      const token = await tokenFor("operator@acl.local", "Operator123!");
      const products = await request(app.getHttpServer()).get("/api/admin/products").set("Authorization", `Bearer ${token}`);
      expect(products.status).toBe(200);
      const users = await request(app.getHttpServer()).get("/api/admin/users").set("Authorization", `Bearer ${token}`);
      expect(users.status).toBe(403);
    });
  });

  describe("catalog", () => {
    it("lists seeded products with pagination metadata", async () => {
      const response = await request(app.getHttpServer()).get("/api/products");
      expect(response.status).toBe(200);
      expect(response.body.total).toBe(8);
      expect(response.body.items).toHaveLength(6);
      expect(response.body.categories).toContain("Peripherals");
    });

    it("filters by search term", async () => {
      const response = await request(app.getHttpServer()).get("/api/products?q=keyboard");
      expect(response.status).toBe(200);
      expect(response.body.items.map((item: { slug: string }) => item.slug)).toEqual(["ergo-keyboard-pro"]);
    });

    it("returns 200 with page 1 for invalid page params", async () => {
      const response = await request(app.getHttpServer()).get("/api/products?page=abc");
      expect(response.status).toBe(200);
      expect(response.body.page).toBe(1);
    });

    it("returns 404 for an unknown product", async () => {
      const response = await request(app.getHttpServer()).get("/api/products/does-not-exist");
      expect(response.status).toBe(404);
    });
  });

  describe("cart", () => {
    it("returns the seeded cart and updates quantities", async () => {
      const token = await tokenFor("customer@acl.local", "Customer123!");
      const cart = await request(app.getHttpServer()).get("/api/cart").set("Authorization", `Bearer ${token}`);
      expect(cart.status).toBe(200);
      expect(cart.body.items).toHaveLength(2);

      const updated = await request(app.getHttpServer())
        .put("/api/cart/items/prod-qa-notebook-set")
        .set("Authorization", `Bearer ${token}`)
        .send({ quantity: 5 });
      expect(updated.status).toBe(200);
      const notebook = updated.body.items.find((item: { productId: string }) => item.productId === "prod-qa-notebook-set");
      expect(notebook.quantity).toBe(5);

      const removed = await request(app.getHttpServer())
        .put("/api/cart/items/prod-qa-notebook-set")
        .set("Authorization", `Bearer ${token}`)
        .send({ quantity: 0 });
      expect(removed.status).toBe(200);
      expect(removed.body.items).toHaveLength(1);
    });

    it("rejects invalid cart payloads with 400", async () => {
      const token = await tokenFor("customer@acl.local", "Customer123!");
      const response = await request(app.getHttpServer())
        .post("/api/cart/items")
        .set("Authorization", `Bearer ${token}`)
        .send({ productId: "prod-qa-notebook-set", quantity: 0 });
      expect(response.status).toBe(400);
    });

    it("normalizes coupons to uppercase", async () => {
      const token = await tokenFor("customer@acl.local", "Customer123!");
      const response = await request(app.getHttpServer())
        .post("/api/cart/coupon")
        .set("Authorization", `Bearer ${token}`)
        .send({ coupon: "poc10" });
      expect(response.status).toBe(201);
      expect(response.body.coupon).toBe("POC10");
    });
  });

  describe("checkout", () => {
    const shipping = { shippingName: "Carla Customer", shippingZip: "01310-000" };

    it("approves payment, applies the coupon and decrements stock", async () => {
      const token = await tokenFor("customer@acl.local", "Customer123!");
      const response = await request(app.getHttpServer())
        .post("/api/orders/checkout")
        .set("Authorization", `Bearer ${token}`)
        .send({ paymentMethod: "card", ...shipping });
      expect(response.status).toBe(201);
      expect(response.body).toMatchObject({ status: "paid", totalCents: 69273, coupon: "POC10" });

      const keyboard = await prisma.product.findUniqueOrThrow({ where: { slug: "ergo-keyboard-pro" } });
      expect(keyboard.stock).toBe(13);
      const cart = await request(app.getHttpServer()).get("/api/cart").set("Authorization", `Bearer ${token}`);
      expect(cart.body.items).toHaveLength(0);
    });

    it("declines payment without touching stock or cart", async () => {
      const token = await tokenFor("customer@acl.local", "Customer123!");
      const response = await request(app.getHttpServer())
        .post("/api/orders/checkout")
        .set("Authorization", `Bearer ${token}`)
        .send({ paymentMethod: "declined-card", ...shipping });
      expect(response.status).toBe(201);
      expect(response.body.status).toBe("payment_declined");

      const keyboard = await prisma.product.findUniqueOrThrow({ where: { slug: "ergo-keyboard-pro" } });
      expect(keyboard.stock).toBe(14);
      const cart = await request(app.getHttpServer()).get("/api/cart").set("Authorization", `Bearer ${token}`);
      expect(cart.body.items).toHaveLength(2);
    });

    it("rejects checkout without shipping data with 400", async () => {
      const token = await tokenFor("customer@acl.local", "Customer123!");
      const response = await request(app.getHttpServer())
        .post("/api/orders/checkout")
        .set("Authorization", `Bearer ${token}`)
        .send({ paymentMethod: "card" });
      expect(response.status).toBe(400);
    });

    it("blocks checkout for non-customer roles", async () => {
      const token = await tokenFor("admin@acl.local", "Admin123!");
      const response = await request(app.getHttpServer())
        .post("/api/orders/checkout")
        .set("Authorization", `Bearer ${token}`)
        .send({ paymentMethod: "card", ...shipping });
      expect(response.status).toBe(403);
    });

    it("reports out-of-stock items", async () => {
      await prisma.product.update({ where: { slug: "ergo-keyboard-pro" }, data: { stock: 0 } });
      const token = await tokenFor("customer@acl.local", "Customer123!");
      const response = await request(app.getHttpServer())
        .post("/api/orders/checkout")
        .set("Authorization", `Bearer ${token}`)
        .send({ paymentMethod: "card", ...shipping });
      expect(response.status).toBe(201);
      expect(response.body).toMatchObject({ status: "out_of_stock", product: "Ergo Keyboard Pro" });
    });
  });

  describe("orders management", () => {
    it("lets operators change order status and rejects invalid statuses", async () => {
      const token = await tokenFor("operator@acl.local", "Operator123!");
      const ok = await request(app.getHttpServer())
        .put("/api/orders/order-seed-shipped/status")
        .set("Authorization", `Bearer ${token}`)
        .send({ status: "delivered" });
      expect(ok.status).toBe(200);
      expect(ok.body.status).toBe("delivered");

      const bad = await request(app.getHttpServer())
        .put("/api/orders/order-seed-shipped/status")
        .set("Authorization", `Bearer ${token}`)
        .send({ status: "not-a-status" });
      expect(bad.status).toBe(400);
    });
  });

  describe("dev endpoints", () => {
    it("resets to the deterministic baseline", async () => {
      await prisma.product.update({ where: { slug: "ergo-keyboard-pro" }, data: { stock: 0 } });
      const response = await request(app.getHttpServer()).post("/api/dev/reset");
      expect(response.status).toBe(201);
      const keyboard = await prisma.product.findUniqueOrThrow({ where: { slug: "ergo-keyboard-pro" } });
      expect(keyboard.stock).toBe(14);
    });

    it("keeps sessions valid across resets thanks to fixed user ids", async () => {
      const token = await tokenFor("customer@acl.local", "Customer123!");
      await request(app.getHttpServer()).post("/api/dev/reset");
      const cart = await request(app.getHttpServer()).get("/api/cart").set("Authorization", `Bearer ${token}`);
      expect(cart.status).toBe(200);
    });

    it("applies the low-stock scenario", async () => {
      const response = await request(app.getHttpServer()).post("/api/dev/seed/low-stock");
      expect(response.status).toBe(201);
      const numpad = await prisma.product.findUniqueOrThrow({ where: { slug: "mechanical-numpad" } });
      expect(numpad.stock).toBe(1);
    });

    it("applies the payment-declined scenario", async () => {
      const response = await request(app.getHttpServer()).post("/api/dev/seed/payment-declined");
      expect(response.status).toBe(201);
      const declined = await prisma.order.findFirst({ where: { status: "payment_declined" } });
      expect(declined).not.toBeNull();
    });

    it("applies the empty-cart scenario", async () => {
      const response = await request(app.getHttpServer()).post("/api/dev/seed/empty-cart");
      expect(response.status).toBe(201);
      expect(await prisma.cartItem.count()).toBe(0);
    });

    it("rejects unknown scenarios with 400", async () => {
      const response = await request(app.getHttpServer()).post("/api/dev/seed/unknown-thing");
      expect(response.status).toBe(400);
    });
  });
});
