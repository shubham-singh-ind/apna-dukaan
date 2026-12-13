// One-time step after the "multiple owners per shop" deploy (Dec 2026), run right after `npm run db:push`:
//   npm run db:copy-shop-owners
// Copies each shop's legacy single owner (Shop.ownerId) into the ShopOwner table. Safe to run again:
// links that already exist are skipped, and nothing is deleted.
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const copied = await prisma.$executeRaw`
    INSERT IGNORE INTO ShopOwner (shopId, ownerId, createdAt)
    SELECT s.id, s.ownerId, NOW(3)
    FROM Shop s
    JOIN Owner o ON o.id = s.ownerId
    WHERE s.ownerId IS NOT NULL`;
  const total = await prisma.shopOwner.count();
  console.log(`Copied ${copied} shop-owner link(s). ShopOwner now has ${total} row(s).`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
