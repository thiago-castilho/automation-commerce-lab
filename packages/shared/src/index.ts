export const roles = ["customer", "operator", "admin"] as const;
export type Role = (typeof roles)[number];

export const orderStatuses = [
  "created",
  "paid",
  "packing",
  "shipped",
  "delivered",
  "cancelled",
  "payment_declined"
] as const;
export type OrderStatus = (typeof orderStatuses)[number];

export const devScenarios = [
  "low-stock",
  "payment-declined",
  "cancelled-order",
  "empty-cart"
] as const;
export type DevScenario = (typeof devScenarios)[number];

export type ProductSummary = {
  id: string;
  name: string;
  slug: string;
  category: string;
  priceCents: number;
  stock: number;
  rating: number;
  imageUrl: string;
};

export type CartLine = {
  productId: string;
  quantity: number;
};

export type AuthUser = {
  id: string;
  name: string;
  email: string;
  role: Role;
};

export const seededUsers = [
  { email: "customer@acl.local", password: "Customer123!", role: "customer" },
  { email: "operator@acl.local", password: "Operator123!", role: "operator" },
  { email: "admin@acl.local", password: "Admin123!", role: "admin" }
] as const;
