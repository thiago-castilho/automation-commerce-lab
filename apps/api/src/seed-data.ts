import { PrismaClient, Role, OrderStatus } from "@prisma/client";
import { hash } from "bcryptjs";

// [id, name, slug, category, priceCents, stock, rating, imageUrl]
export const products = [
  ["prod-ergo-keyboard-pro", "Ergo Keyboard Pro", "ergo-keyboard-pro", "Peripherals", 64990, 14, 4.8, "https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=900&q=80"],
  ["prod-usb-c-dock-station", "USB-C Dock Station", "usb-c-dock-station", "Peripherals", 82990, 9, 4.6, "https://images.unsplash.com/photo-1625842268584-8f3296236761?auto=format&fit=crop&w=900&q=80"],
  ["prod-noise-cancel-headset", "Noise Cancel Headset", "noise-cancel-headset", "Audio", 119990, 22, 4.7, "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=900&q=80"],
  ["prod-portable-monitor-16", "Portable Monitor 16", "portable-monitor-16", "Displays", 159990, 6, 4.5, "https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?auto=format&fit=crop&w=900&q=80"],
  ["prod-automation-lab-hoodie", "Automation Lab Hoodie", "automation-lab-hoodie", "Apparel", 18990, 40, 4.3, "https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&w=900&q=80"],
  ["prod-qa-notebook-set", "QA Notebook Set", "qa-notebook-set", "Office", 5990, 55, 4.4, "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=900&q=80"],
  ["prod-smart-desk-lamp", "Smart Desk Lamp", "smart-desk-lamp", "Office", 24990, 11, 4.2, "https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=900&q=80"],
  ["prod-mechanical-numpad", "Mechanical Numpad", "mechanical-numpad", "Peripherals", 22990, 3, 4.1, "https://images.unsplash.com/photo-1618384887929-16ec33fab9ef?auto=format&fit=crop&w=900&q=80"]
] as const;

// Fixed IDs keep the dataset fully deterministic and keep active sessions valid across /dev/reset.
export const seedUserIds = {
  customer: "user-customer",
  operator: "user-operator",
  admin: "user-admin"
} as const;

export async function resetDatabase(prisma = new PrismaClient()) {
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.cartItem.deleteMany();
  await prisma.cart.deleteMany();
  await prisma.product.deleteMany();
  await prisma.user.deleteMany();

  const passwordHashes = {
    customer: await hash("Customer123!", 10),
    operator: await hash("Operator123!", 10),
    admin: await hash("Admin123!", 10)
  };

  await prisma.user.createMany({
    data: [
      { id: seedUserIds.customer, name: "Carla Customer", email: "customer@acl.local", role: Role.customer, passwordHash: passwordHashes.customer },
      { id: seedUserIds.operator, name: "Otavio Operator", email: "operator@acl.local", role: Role.operator, passwordHash: passwordHashes.operator },
      { id: seedUserIds.admin, name: "Aline Admin", email: "admin@acl.local", role: Role.admin, passwordHash: passwordHashes.admin }
    ]
  });

  await prisma.product.createMany({
    data: products.map(([id, name, slug, category, priceCents, stock, rating, imageUrl]) => ({
      id,
      name,
      slug,
      category,
      priceCents,
      stock,
      rating,
      imageUrl,
      description: `${name} built for realistic automation practice with deterministic data and clear user-facing states.`
    }))
  });

  const cart = await prisma.cart.create({ data: { id: "cart-customer", userId: seedUserIds.customer, coupon: "POC10" } });
  const keyboard = await prisma.product.findUniqueOrThrow({ where: { slug: "ergo-keyboard-pro" } });
  const notebook = await prisma.product.findUniqueOrThrow({ where: { slug: "qa-notebook-set" } });
  await prisma.cartItem.createMany({
    data: [
      { cartId: cart.id, productId: keyboard.id, quantity: 1 },
      { cartId: cart.id, productId: notebook.id, quantity: 2 }
    ]
  });

  // 64990 + 2x5990 = 76970; POC10 applies 10% off => 69273.
  await prisma.order.create({
    data: {
      id: "order-seed-shipped",
      userId: seedUserIds.customer,
      status: OrderStatus.shipped,
      totalCents: 69273,
      coupon: "POC10",
      paymentMethod: "card",
      shippingName: "Carla Customer",
      shippingZip: "01310-000",
      items: {
        create: [
          { productId: keyboard.id, productName: keyboard.name, unitPriceCents: keyboard.priceCents, quantity: 1 },
          { productId: notebook.id, productName: notebook.name, unitPriceCents: notebook.priceCents, quantity: 2 }
        ]
      }
    }
  });
}
