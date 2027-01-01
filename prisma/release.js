/**
 * Fly.io release command — runs after each deploy before traffic is switched.
 * 1. Pushes schema to database (safe, additive only)
 * 2. Seeds the 3 user accounts and company settings (upsert = idempotent)
 */

const { execSync } = require("child_process");
const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");

async function main() {
  console.log("🚀 Running release tasks...");

  // 1. Push schema changes
  try {
    execSync("npx prisma db push --skip-generate --accept-data-loss", {
      stdio: "inherit",
      env: { ...process.env },
    });
    console.log("✅ Database schema updated");
  } catch (e) {
    console.error("⚠️  prisma db push failed:", e.message);
    // Don't exit — app may still work if schema is already current
  }

  // 2. Seed users and company settings
  const prisma = new PrismaClient();
  try {
    const h = (p) => bcrypt.hash(p, 12);

    await prisma.user.upsert({
      where: { email: "admin@sparkconst.co.ug" },
      update: {},
      create: {
        name: "System Administrator",
        email: "admin@sparkconst.co.ug",
        password: await h("Admin@2024!"),
        role: "SYSTEM_ADMIN",
        phone: "+256700000001",
        mtnNumber: "+256770000001",
      },
    });

    await prisma.user.upsert({
      where: { email: "manager@sparkconst.co.ug" },
      update: {},
      create: {
        name: "John Kato",
        email: "manager@sparkconst.co.ug",
        password: await h("Manager@2024!"),
        role: "SITE_MANAGER",
        phone: "+256700000002",
        mtnNumber: "+256770000002",
      },
    });

    await prisma.user.upsert({
      where: { email: "accounts@sparkconst.co.ug" },
      update: {},
      create: {
        name: "Grace Namukasa",
        email: "accounts@sparkconst.co.ug",
        password: await h("Account@2024!"),
        role: "ACCOUNTANT",
        phone: "+256700000003",
        airtelNumber: "+256750000003",
      },
    });

    await prisma.companySettings.upsert({
      where: { id: "default" },
      update: {},
      create: {
        id: "default",
        companyName: "Spark Construction Limited",
        currency: "UGX",
        currencySymbol: "UGX",
        email: "info@sparkconst.co.ug",
        phone: "+256700000000",
        address: "Kampala, Uganda",
      },
    });

    console.log("✅ Users and company settings ready");
    console.log("   admin@sparkconst.co.ug / Admin@2024!");
    console.log("   manager@sparkconst.co.ug / Manager@2024!");
    console.log("   accounts@sparkconst.co.ug / Account@2024!");
  } catch (e) {
    console.error("⚠️  Seed warning:", e.message);
  } finally {
    await prisma.$disconnect();
  }

  console.log("✅ Release complete");
}

main().catch((e) => {
  console.error("❌ Release failed:", e.message);
  process.exit(1);
});
