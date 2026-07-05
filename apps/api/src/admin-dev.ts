import { BadRequestException, Body, Controller, Get, Param, Post, Put, Req, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiParam, ApiResponse, ApiTags } from "@nestjs/swagger";
import { OrderStatus } from "@prisma/client";
import { AuthGuard, ExistingUserGuard, RequestWithUser, Roles, RolesGuard } from "./auth";
import { UpdateUserRoleDto } from "./dto";
import { PrismaService } from "./prisma.service";
import { resetDatabase } from "./seed-data";

const devScenarios = ["low-stock", "payment-declined", "cancelled-order", "empty-cart"] as const;
type DevScenario = (typeof devScenarios)[number];

const userExample = { id: "user-customer", name: "Carla Customer", email: "customer@acl.local", role: "customer", createdAt: "2026-07-05T00:00:00.000Z" };

@ApiTags("admin")
@Controller("admin/users")
@UseGuards(AuthGuard, RolesGuard, ExistingUserGuard)
@ApiBearerAuth()
export class AdminUsersController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @Roles("admin")
  @ApiOperation({ summary: "List users (admin)" })
  @ApiResponse({ status: 200, schema: { example: [userExample] } })
  @ApiResponse({ status: 401, description: "Missing or expired session." })
  @ApiResponse({ status: 403, description: "Admin role required." })
  list() {
    return this.prisma.user.findMany({ select: { id: true, name: true, email: true, role: true, createdAt: true }, orderBy: { email: "asc" } });
  }

  @Put(":id/role")
  @Roles("admin")
  @ApiOperation({ summary: "Change a user's role (admin)", description: "Admins cannot change their own role." })
  @ApiParam({ name: "id", description: "User id.", example: "user-operator" })
  @ApiResponse({ status: 200, schema: { example: { ...userExample, id: "user-operator", name: "Otavio Operator", email: "operator@acl.local", role: "admin" } } })
  @ApiResponse({ status: 400, description: "Invalid role or attempt to change your own role." })
  @ApiResponse({ status: 404, description: "User not found." })
  async updateRole(@Req() request: RequestWithUser, @Param("id") id: string, @Body() body: UpdateUserRoleDto) {
    if (id === request.user.id) throw new BadRequestException("You cannot change your own role.");
    return this.prisma.user.update({
      where: { id },
      data: { role: body.role },
      select: { id: true, name: true, email: true, role: true, createdAt: true }
    });
  }
}

@ApiTags("development")
@Controller("dev")
export class DevController {
  constructor(private readonly prisma: PrismaService) {}

  private assertDevelopment() {
    if (process.env.NODE_ENV === "production") {
      throw new BadRequestException("Development endpoints are disabled in production.");
    }
  }

  @Post("reset")
  @ApiOperation({
    summary: "Reset the database to the deterministic baseline",
    description: "Recreates users, products, the customer cart and a shipped order with fixed ids. Sessions remain valid. Disabled when NODE_ENV=production."
  })
  @ApiResponse({ status: 201, schema: { example: { ok: true, message: "Database reset to deterministic baseline." } } })
  @ApiResponse({ status: 400, description: "Disabled in production." })
  async reset() {
    this.assertDevelopment();
    await resetDatabase(this.prisma);
    return { ok: true, message: "Database reset to deterministic baseline." };
  }

  @Post("seed/:scenario")
  @ApiOperation({
    summary: "Reset and apply a named scenario",
    description: "Resets the database and applies one scenario: low-stock (mechanical-numpad with stock 1), payment-declined (declined order for the customer), cancelled-order (latest order cancelled) or empty-cart (no cart items, no coupon)."
  })
  @ApiParam({ name: "scenario", enum: devScenarios, description: "Scenario to apply.", example: "low-stock" })
  @ApiResponse({ status: 201, schema: { example: { ok: true, scenario: "low-stock" } } })
  @ApiResponse({ status: 400, description: "Unknown scenario or disabled in production." })
  async scenario(@Param("scenario") scenario: DevScenario) {
    this.assertDevelopment();
    if (!devScenarios.includes(scenario)) throw new BadRequestException(`Unknown scenario: ${scenario}`);
    await resetDatabase(this.prisma);

    if (scenario === "low-stock") {
      await this.prisma.product.update({ where: { slug: "mechanical-numpad" }, data: { stock: 1 } });
    }

    if (scenario === "payment-declined") {
      const customer = await this.prisma.user.findUniqueOrThrow({ where: { email: "customer@acl.local" } });
      const product = await this.prisma.product.findUniqueOrThrow({ where: { slug: "noise-cancel-headset" } });
      await this.prisma.order.create({
        data: {
          userId: customer.id,
          status: OrderStatus.payment_declined,
          totalCents: product.priceCents,
          paymentMethod: "declined-card",
          shippingName: customer.name,
          shippingZip: "01310-000",
          items: { create: [{ productId: product.id, productName: product.name, unitPriceCents: product.priceCents, quantity: 1 }] }
        }
      });
    }

    if (scenario === "cancelled-order") {
      const order = await this.prisma.order.findFirstOrThrow({ orderBy: { createdAt: "desc" } });
      await this.prisma.order.update({ where: { id: order.id }, data: { status: OrderStatus.cancelled } });
    }

    if (scenario === "empty-cart") {
      await this.prisma.cartItem.deleteMany();
      await this.prisma.cart.updateMany({ data: { coupon: null } });
    }

    return { ok: true, scenario };
  }
}
