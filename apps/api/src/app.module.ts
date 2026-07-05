import { Module } from "@nestjs/common";
import { JwtModule } from "@nestjs/jwt";
import { AdminProductsController, CatalogController } from "./catalog";
import { AdminUsersController, DevController } from "./admin-dev";
import { AuthController, AuthGuard, ExistingUserGuard, RolesGuard } from "./auth";
import { CartController, OrdersController } from "./cart-orders";
import { PrismaService } from "./prisma.service";

@Module({
  imports: [
    JwtModule.register({
      secret: process.env.JWT_SECRET || "local-dev-secret-change-me"
    })
  ],
  controllers: [
    AuthController,
    CatalogController,
    CartController,
    OrdersController,
    AdminProductsController,
    AdminUsersController,
    DevController
  ],
  providers: [PrismaService, AuthGuard, RolesGuard, ExistingUserGuard]
})
export class AppModule {}
