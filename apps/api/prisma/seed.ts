import { PrismaClient } from "@prisma/client";
import { resetDatabase } from "../src/seed-data";

const prisma = new PrismaClient();

export async function main() {
  await resetDatabase(prisma);
  console.log("Seed completed with deterministic users, products, cart and order.");
}

if (require.main === module) {
  main()
    .catch((error) => {
      console.error(error);
      process.exit(1);
    })
    .finally(async () => prisma.$disconnect());
}
