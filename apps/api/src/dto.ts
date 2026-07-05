import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { OrderStatus, Role } from "@prisma/client";
import { IsBoolean, IsEmail, IsEnum, IsIn, IsInt, IsNotEmpty, IsOptional, IsString, Matches, Max, Min } from "class-validator";

export const paymentMethods = ["card", "declined-card", "invoice"] as const;

export class LoginDto {
  @ApiProperty({ description: "Seeded user email.", example: "customer@acl.local" })
  @IsEmail()
  email!: string;

  @ApiProperty({ description: "Seeded user password (local environment only).", example: "Customer123!" })
  @IsString()
  @IsNotEmpty()
  password!: string;

  @ApiPropertyOptional({
    description: "Development-only: shortens the session lifetime (seconds) so expired-session flows can be automated. Ignored in production.",
    example: 10,
    minimum: 5,
    maximum: 7200
  })
  @IsOptional()
  @IsInt()
  @Min(5)
  @Max(7200)
  ttlSeconds?: number;
}

export class AddCartItemDto {
  @ApiProperty({ description: "Product id. Seeded products use the fixed pattern prod-<slug>.", example: "prod-ergo-keyboard-pro" })
  @IsString()
  @IsNotEmpty()
  productId!: string;

  @ApiProperty({ description: "Quantity to add (increments the existing line).", example: 1, minimum: 1, maximum: 99 })
  @IsInt()
  @Min(1)
  @Max(99)
  quantity!: number;
}

export class UpdateCartItemDto {
  @ApiProperty({ description: "New absolute quantity. Use 0 to remove the item from the cart.", example: 2, minimum: 0, maximum: 99 })
  @IsInt()
  @Min(0)
  @Max(99)
  quantity!: number;
}

export class CouponDto {
  @ApiProperty({ description: "Coupon code (stored uppercased). POC10 applies a 10% discount at checkout.", example: "POC10" })
  @IsString()
  @IsNotEmpty()
  coupon!: string;
}

export class CheckoutDto {
  @ApiProperty({
    description: "Payment method. Use 'declined-card' to simulate a declined payment.",
    enum: paymentMethods,
    example: "card"
  })
  @IsIn(paymentMethods)
  paymentMethod!: string;

  @ApiProperty({ description: "Shipping recipient name.", example: "Carla Customer" })
  @IsString()
  @IsNotEmpty()
  shippingName!: string;

  @ApiProperty({ description: "Shipping ZIP code.", example: "01310-000" })
  @IsString()
  @IsNotEmpty()
  shippingZip!: string;
}

export class CreateProductDto {
  @ApiProperty({ example: "Wireless Mouse" })
  @IsString()
  @IsNotEmpty()
  name!: string;

  @ApiProperty({ description: "Unique URL-friendly identifier.", example: "wireless-mouse", pattern: "^[a-z0-9-]+$" })
  @IsString()
  @Matches(/^[a-z0-9-]+$/, { message: "slug must contain only lowercase letters, numbers and dashes" })
  slug!: string;

  @ApiProperty({ example: "Peripherals" })
  @IsString()
  @IsNotEmpty()
  category!: string;

  @ApiProperty({ description: "Price in cents.", example: 19990, minimum: 0 })
  @IsInt()
  @Min(0)
  priceCents!: number;

  @ApiProperty({ description: "Initial stock.", example: 25, minimum: 0 })
  @IsInt()
  @Min(0)
  stock!: number;

  @ApiProperty({ example: "Ergonomic wireless mouse for automation demos." })
  @IsString()
  @IsNotEmpty()
  description!: string;

  @ApiPropertyOptional({ description: "Image URL. A placeholder is used when omitted.", example: "https://placehold.co/900x600" })
  @IsOptional()
  @IsString()
  imageUrl?: string;
}

export class UpdateProductDto {
  @ApiPropertyOptional({ description: "New stock value.", example: 5, minimum: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  stock?: number;

  @ApiPropertyOptional({ description: "Whether the product appears in the public catalog.", example: true })
  @IsOptional()
  @IsBoolean()
  active?: boolean;

  @ApiPropertyOptional({ description: "New price in cents.", example: 24990, minimum: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  priceCents?: number;
}

export class UpdateOrderStatusDto {
  @ApiProperty({ description: "New order status.", enum: OrderStatus, example: OrderStatus.shipped })
  @IsEnum(OrderStatus)
  status!: OrderStatus;
}

export class UpdateUserRoleDto {
  @ApiProperty({ description: "New role for the user.", enum: Role, example: Role.operator })
  @IsEnum(Role)
  role!: Role;
}
