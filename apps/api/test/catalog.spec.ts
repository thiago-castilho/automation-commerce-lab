import { CatalogController } from "../src/catalog";
import { PrismaService } from "../src/prisma.service";

function buildPrisma(overrides: { items?: unknown[]; total?: number; categories?: string[] } = {}) {
  const categories = (overrides.categories || ["Peripherals"]).map((category) => ({ category }));
  return {
    product: {
      findMany: jest
        .fn()
        .mockResolvedValueOnce(overrides.items || [{ id: "p1", name: "Keyboard" }])
        .mockResolvedValueOnce(categories),
      count: jest.fn().mockResolvedValue(overrides.total ?? 1)
    }
  } as unknown as PrismaService;
}

describe("CatalogController", () => {
  it("returns paginated catalog data", async () => {
    const controller = new CatalogController(buildPrisma());
    await expect(controller.list("", "", "1")).resolves.toMatchObject({
      total: 1,
      page: 1,
      pageSize: 6,
      categories: ["Peripherals"]
    });
  });

  it("falls back to page 1 when the page param is invalid", async () => {
    const prisma = buildPrisma();
    const controller = new CatalogController(prisma);
    const result = await controller.list("", "", "abc");
    expect(result.page).toBe(1);
    expect((prisma.product.findMany as jest.Mock).mock.calls[0][0]).toMatchObject({ skip: 0, take: 6 });
  });

  it("applies search and category filters", async () => {
    const prisma = buildPrisma();
    const controller = new CatalogController(prisma);
    await controller.list("key", "Peripherals", "2");
    expect((prisma.product.findMany as jest.Mock).mock.calls[0][0]).toMatchObject({
      where: {
        active: true,
        name: { contains: "key", mode: "insensitive" },
        category: "Peripherals"
      },
      skip: 6
    });
  });
});
