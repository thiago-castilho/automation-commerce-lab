import { Body, Controller, Get, Param, Post, Put, Req, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiParam, ApiResponse, ApiTags } from "@nestjs/swagger";
import { OrderStatus } from "@prisma/client";
import { AuthGuard, ExistingUserGuard, RequestWithUser, Roles, RolesGuard } from "./auth";
import { AddCartItemDto, CheckoutDto, CouponDto, UpdateCartItemDto, UpdateOrderStatusDto } from "./dto";
import { PrismaService } from "./prisma.service";

async function getOrCreateCart(prisma: PrismaService, userId: string) {
  return prisma.cart.upsert({ where: { userId }, create: { userId }, update: {}, include: { items: { include: { product: true } } } });
}

const cartExample = {
  id: "cart-customer",
  userId: "user-customer",
  coupon: "POC10",
  createdAt: "2026-07-05T00:00:00.000Z",
  updatedAt: "2026-07-05T00:00:00.000Z",
  items: [
    {
      id: "cmcart0001",
      cartId: "cart-customer",
      productId: "prod-ergo-keyboard-pro",
      quantity: 1,
      product: {
        id: "prod-ergo-keyboard-pro",
        name: "Ergo Keyboard Pro",
        slug: "ergo-keyboard-pro",
        category: "Peripherals",
        priceCents: 64990,
        stock: 14
      }
    }
  ]
};

const orderExample = {
  id: "order-seed-shipped",
  userId: "user-customer",
  status: "shipped",
  totalCents: 69273,
  coupon: "POC10",
  paymentMethod: "card",
  shippingName: "Carla Customer",
  shippingZip: "01310-000",
  createdAt: "2026-07-05T00:00:00.000Z",
  updatedAt: "2026-07-05T00:00:00.000Z",
  items: [
    { id: "cmitem0001", orderId: "order-seed-shipped", productId: "prod-ergo-keyboard-pro", productName: "Ergo Keyboard Pro", unitPriceCents: 64990, quantity: 1 },
    { id: "cmitem0002", orderId: "order-seed-shipped", productId: "prod-qa-notebook-set", productName: "QA Notebook Set", unitPriceCents: 5990, quantity: 2 }
  ]
};

@ApiTags("cart")
@Controller("cart")
@UseGuards(AuthGuard, ExistingUserGuard)
@ApiBearerAuth()
export class CartController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOperation({ summary: "Current user's cart (created on first access)" })
  @ApiResponse({ status: 200, schema: { example: cartExample } })
  @ApiResponse({ status: 401, description: "Missing or expired session." })
  get(@Req() request: RequestWithUser) {
    return getOrCreateCart(this.prisma, request.user.id);
  }

  @Post("items")
  @ApiOperation({ summary: "Add a product to the cart (increments existing lines)" })
  @ApiResponse({ status: 201, description: "Updated cart.", schema: { example: cartExample } })
  @ApiResponse({ status: 400, description: "Validation error or unknown product." })
  async add(@Req() request: RequestWithUser, @Body() body: AddCartItemDto) {
    const cart = await getOrCreateCart(this.prisma, request.user.id);
    await this.prisma.cartItem.upsert({
      where: { cartId_productId: { cartId: cart.id, productId: body.productId } },
      create: { cartId: cart.id, productId: body.productId, quantity: body.quantity },
      update: { quantity: { increment: body.quantity } }
    });
    return getOrCreateCart(this.prisma, request.user.id);
  }

  @Put("items/:productId")
  @ApiOperation({ summary: "Set the quantity of a cart line (0 removes it)" })
  @ApiParam({ name: "productId", description: "Product id of the cart line.", example: "prod-ergo-keyboard-pro" })
  @ApiResponse({ status: 200, description: "Updated cart.", schema: { example: cartExample } })
  @ApiResponse({ status: 404, description: "Cart line not found." })
  async update(@Req() request: RequestWithUser, @Param("productId") productId: string, @Body() body: UpdateCartItemDto) {
    const cart = await getOrCreateCart(this.prisma, request.user.id);
    if (body.quantity <= 0) await this.prisma.cartItem.deleteMany({ where: { cartId: cart.id, productId } });
    else await this.prisma.cartItem.update({ where: { cartId_productId: { cartId: cart.id, productId } }, data: { quantity: body.quantity } });
    return getOrCreateCart(this.prisma, request.user.id);
  }

  @Post("coupon")
  @ApiOperation({ summary: "Apply a coupon to the cart", description: "The code is stored uppercased. Only POC10 grants a discount (10%) at checkout; other codes are accepted but have no effect." })
  @ApiResponse({ status: 201, description: "Updated cart.", schema: { example: cartExample } })
  async coupon(@Req() request: RequestWithUser, @Body() body: CouponDto) {
    const cart = await getOrCreateCart(this.prisma, request.user.id);
    return this.prisma.cart.update({ where: { id: cart.id }, data: { coupon: body.coupon.toUpperCase() }, include: { items: { include: { product: true } } } });
  }
}

@ApiTags("orders")
@Controller("orders")
@UseGuards(AuthGuard, RolesGuard, ExistingUserGuard)
@ApiBearerAuth()
export class OrdersController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOperation({ summary: "List orders", description: "Customers see only their own orders; operators and admins see all orders." })
  @ApiResponse({ status: 200, schema: { example: [{ ...orderExample, user: { name: "Carla Customer", email: "customer@acl.local" } }] } })
  async list(@Req() request: RequestWithUser) {
    const where = request.user.role === "customer" ? { userId: request.user.id } : {};
    return this.prisma.order.findMany({ where, include: { items: true, user: { select: { name: true, email: true } } }, orderBy: { createdAt: "desc" } });
  }

  @Post("checkout")
  @Roles("customer")
  @ApiOperation({
    summary: "Checkout the current cart (customer only)",
    description: "Creates an order from the cart. 'declined-card' produces a payment_declined order without touching stock or cart. Business outcomes (empty cart, out of stock) are returned with status 201 and a descriptive body."
  })
  @ApiResponse({
    status: 201,
    description: "Order created, or a business outcome.",
    content: {
      "application/json": {
        examples: {
          paid: { summary: "Approved payment", value: { ...orderExample, status: "paid" } },
          declined: { summary: "Declined payment", value: { ...orderExample, status: "payment_declined" } },
          emptyCart: { summary: "Empty cart", value: { status: "empty_cart", message: "Cart is empty." } },
          outOfStock: { summary: "Item without stock", value: { status: "out_of_stock", product: "Ergo Keyboard Pro" } }
        }
      }
    }
  })
  @ApiResponse({ status: 400, description: "Validation error (missing shipping data or invalid payment method)." })
  @ApiResponse({ status: 403, description: "Only customers can check out." })
  async checkout(@Req() request: RequestWithUser, @Body() body: CheckoutDto) {
    const cart = await getOrCreateCart(this.prisma, request.user.id);
    if (cart.items.length === 0) return { status: "empty_cart", message: "Cart is empty." };
    const unavailable = cart.items.find((item) => item.quantity > item.product.stock);
    if (unavailable) return { status: "out_of_stock", product: unavailable.product.name };

    const subtotal = cart.items.reduce((sum, item) => sum + item.product.priceCents * item.quantity, 0);
    const discount = cart.coupon === "POC10" ? Math.round(subtotal * 0.1) : 0;
    const declined = body.paymentMethod === "declined-card";
    const order = await this.prisma.order.create({
      data: {
        userId: request.user.id,
        status: declined ? OrderStatus.payment_declined : OrderStatus.paid,
        totalCents: subtotal - discount,
        coupon: cart.coupon,
        paymentMethod: body.paymentMethod,
        shippingName: body.shippingName,
        shippingZip: body.shippingZip,
        items: {
          create: cart.items.map((item) => ({
            productId: item.productId,
            productName: item.product.name,
            unitPriceCents: item.product.priceCents,
            quantity: item.quantity
          }))
        }
      }
    });
    if (!declined) {
      for (const item of cart.items) await this.prisma.product.update({ where: { id: item.productId }, data: { stock: { decrement: item.quantity } } });
      await this.prisma.cartItem.deleteMany({ where: { cartId: cart.id } });
    }
    return order;
  }

  @Put(":id/status")
  @Roles("operator", "admin")
  @ApiOperation({ summary: "Change an order status (operator/admin)" })
  @ApiParam({ name: "id", description: "Order id.", example: "order-seed-shipped" })
  @ApiResponse({ status: 200, schema: { example: { ...orderExample, status: "delivered" } } })
  @ApiResponse({ status: 400, description: "Invalid status value." })
  @ApiResponse({ status: 404, description: "Order not found." })
  updateStatus(@Param("id") id: string, @Body() body: UpdateOrderStatusDto) {
    return this.prisma.order.update({ where: { id }, data: { status: body.status }, include: { items: true } });
  }
}
