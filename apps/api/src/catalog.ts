import { BadRequestException, Body, Controller, Get, Param, Post, Put, Query, UploadedFile, UseGuards, UseInterceptors } from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiOperation, ApiParam, ApiQuery, ApiResponse, ApiTags } from "@nestjs/swagger";
import { PrismaService } from "./prisma.service";
import { AuthGuard, ExistingUserGuard, Roles, RolesGuard } from "./auth";
import { CreateProductDto, UpdateProductDto } from "./dto";

function parsePage(raw: string) {
  const page = Number.parseInt(raw, 10);
  return Number.isNaN(page) || page < 1 ? 1 : page;
}

const productExample = {
  id: "prod-ergo-keyboard-pro",
  name: "Ergo Keyboard Pro",
  slug: "ergo-keyboard-pro",
  description: "Ergo Keyboard Pro built for realistic automation practice with deterministic data and clear user-facing states.",
  category: "Peripherals",
  priceCents: 64990,
  stock: 14,
  rating: 4.8,
  imageUrl: "https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=900&q=80",
  active: true,
  createdAt: "2026-07-05T00:00:00.000Z",
  updatedAt: "2026-07-05T00:00:00.000Z"
};

@ApiTags("catalog")
@Controller("products")
export class CatalogController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOperation({ summary: "Public catalog with search, category filter and pagination" })
  @ApiQuery({ name: "q", required: false, description: "Case-insensitive search on the product name.", example: "keyboard" })
  @ApiQuery({ name: "category", required: false, description: "Exact category filter.", example: "Peripherals" })
  @ApiQuery({ name: "page", required: false, description: "1-based page number (6 items per page). Invalid values fall back to 1.", example: 1 })
  @ApiResponse({
    status: 200,
    schema: {
      example: {
        items: [productExample],
        total: 8,
        page: 1,
        pageSize: 6,
        categories: ["Apparel", "Audio", "Displays", "Office", "Peripherals"]
      }
    }
  })
  async list(@Query("q") q = "", @Query("category") category = "", @Query("page") pageRaw = "1") {
    const take = 6;
    const page = parsePage(pageRaw);
    const where = {
      active: true,
      ...(q ? { name: { contains: q, mode: "insensitive" as const } } : {}),
      ...(category ? { category } : {})
    };
    const [items, total, categories] = await Promise.all([
      this.prisma.product.findMany({ where, orderBy: { name: "asc" }, skip: (page - 1) * take, take }),
      this.prisma.product.count({ where }),
      this.prisma.product.findMany({ where: { active: true }, select: { category: true }, distinct: ["category"], orderBy: { category: "asc" } })
    ]);
    return { items, total, page, pageSize: take, categories: categories.map((item) => item.category) };
  }

  @Get(":id")
  @ApiOperation({ summary: "Product detail by id or slug" })
  @ApiParam({ name: "id", description: "Product id or slug.", example: "ergo-keyboard-pro" })
  @ApiResponse({ status: 200, schema: { example: productExample } })
  @ApiResponse({ status: 404, description: "Product not found." })
  async detail(@Param("id") id: string) {
    // P2025 from findFirstOrThrow is translated to 404 by PrismaExceptionFilter.
    return this.prisma.product.findFirstOrThrow({ where: { OR: [{ id }, { slug: id }] } });
  }
}

@ApiTags("admin")
@Controller("admin/products")
@UseGuards(AuthGuard, RolesGuard, ExistingUserGuard)
@ApiBearerAuth()
export class AdminProductsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @Roles("operator", "admin")
  @ApiOperation({ summary: "List all products, including inactive (operator/admin)" })
  @ApiResponse({ status: 200, schema: { example: [productExample] } })
  @ApiResponse({ status: 401, description: "Missing or expired session." })
  @ApiResponse({ status: 403, description: "Role not allowed." })
  list() {
    return this.prisma.product.findMany({ orderBy: { name: "asc" } });
  }

  @Post()
  @Roles("admin")
  @ApiOperation({ summary: "Create a product (admin)" })
  @ApiResponse({ status: 201, schema: { example: productExample } })
  @ApiResponse({ status: 400, description: "Validation error." })
  @ApiResponse({ status: 409, description: "Slug already exists." })
  create(@Body() body: CreateProductDto) {
    return this.prisma.product.create({
      data: {
        ...body,
        imageUrl: body.imageUrl || "https://placehold.co/900x600?text=New+product"
      }
    });
  }

  @Put(":id")
  @Roles("operator", "admin")
  @ApiOperation({ summary: "Update stock, price or visibility (operator/admin)" })
  @ApiParam({ name: "id", description: "Product id.", example: "prod-ergo-keyboard-pro" })
  @ApiResponse({ status: 200, schema: { example: { ...productExample, stock: 5 } } })
  @ApiResponse({ status: 404, description: "Product not found." })
  update(@Param("id") id: string, @Body() body: UpdateProductDto) {
    return this.prisma.product.update({ where: { id }, data: body });
  }

  @Post(":id/image")
  @Roles("admin")
  @UseInterceptors(FileInterceptor("file"))
  @ApiOperation({ summary: "Upload a product image (admin)", description: "Accepts an image up to 2MB in the multipart field 'file'. The image is stored as a data URL in imageUrl." })
  @ApiParam({ name: "id", description: "Product id.", example: "prod-ergo-keyboard-pro" })
  @ApiConsumes("multipart/form-data")
  @ApiBody({
    schema: {
      type: "object",
      required: ["file"],
      properties: { file: { type: "string", format: "binary", description: "Image file (max 2MB)." } }
    }
  })
  @ApiResponse({ status: 201, schema: { example: { ...productExample, imageUrl: "data:image/png;base64,iVBORw0K..." } } })
  @ApiResponse({ status: 400, description: "Missing file, non-image file or file larger than 2MB." })
  uploadImage(@Param("id") id: string, @UploadedFile() file?: Express.Multer.File) {
    if (!file) throw new BadRequestException("Send an image file in the 'file' field.");
    if (!file.mimetype.startsWith("image/")) throw new BadRequestException("Only image files are accepted.");
    if (file.size > 2 * 1024 * 1024) throw new BadRequestException("Image must be smaller than 2MB.");
    // Stored as a data URL to keep the app self-contained (no file storage dependency).
    const dataUrl = `data:${file.mimetype};base64,${file.buffer.toString("base64")}`;
    return this.prisma.product.update({ where: { id }, data: { imageUrl: dataUrl } });
  }
}
