import { OrdersController } from "../src/cart-orders";
import { PrismaService } from "../src/prisma.service";
import { RequestWithUser } from "../src/auth";
import { CheckoutDto } from "../src/dto";

type CartItem = { productId: string; quantity: number; product: { name: string; priceCents: number; stock: number } };

function buildPrisma(items: CartItem[], coupon: string | null = null) {
  return {
    cart: { upsert: jest.fn().mockResolvedValue({ id: "cart-1", coupon, items }) },
    order: { create: jest.fn().mockImplementation(({ data }: { data: Record<string, unknown> }) => Promise.resolve({ id: "order-1", ...data })) },
    product: { update: jest.fn() },
    cartItem: { deleteMany: jest.fn() }
  };
}

const request = { user: { id: "user-customer", email: "customer@acl.local", role: "customer", name: "Carla" } } as RequestWithUser;
const body: CheckoutDto = { paymentMethod: "card", shippingName: "Carla", shippingZip: "01310-000" };

describe("OrdersController.checkout", () => {
  it("rejects an empty cart", async () => {
    const prisma = buildPrisma([]);
    const controller = new OrdersController(prisma as unknown as PrismaService);
    await expect(controller.checkout(request, body)).resolves.toMatchObject({ status: "empty_cart" });
    expect(prisma.order.create).not.toHaveBeenCalled();
  });

  it("rejects when an item exceeds available stock", async () => {
    const prisma = buildPrisma([{ productId: "p1", quantity: 5, product: { name: "Ergo Keyboard Pro", priceCents: 64990, stock: 2 } }]);
    const controller = new OrdersController(prisma as unknown as PrismaService);
    await expect(controller.checkout(request, body)).resolves.toMatchObject({ status: "out_of_stock", product: "Ergo Keyboard Pro" });
  });

  it("applies the POC10 discount and clears the cart on approved payment", async () => {
    const prisma = buildPrisma(
      [
        { productId: "p1", quantity: 1, product: { name: "Ergo Keyboard Pro", priceCents: 64990, stock: 14 } },
        { productId: "p2", quantity: 2, product: { name: "QA Notebook Set", priceCents: 5990, stock: 55 } }
      ],
      "POC10"
    );
    const controller = new OrdersController(prisma as unknown as PrismaService);
    const order = await controller.checkout(request, body);
    expect(order).toMatchObject({ status: "paid", totalCents: 69273, coupon: "POC10" });
    expect(prisma.product.update).toHaveBeenCalledTimes(2);
    expect(prisma.cartItem.deleteMany).toHaveBeenCalledWith({ where: { cartId: "cart-1" } });
  });

  it("keeps stock and cart intact when payment is declined", async () => {
    const prisma = buildPrisma([{ productId: "p1", quantity: 1, product: { name: "Ergo Keyboard Pro", priceCents: 64990, stock: 14 } }]);
    const controller = new OrdersController(prisma as unknown as PrismaService);
    const order = await controller.checkout(request, { ...body, paymentMethod: "declined-card" });
    expect(order).toMatchObject({ status: "payment_declined", totalCents: 64990 });
    expect(prisma.product.update).not.toHaveBeenCalled();
    expect(prisma.cartItem.deleteMany).not.toHaveBeenCalled();
  });
});
