/** One-off seed against the proxied Fly Postgres. Run:
 *  DATABASE_URL=postgres://...@127.0.0.1:16380/fly-db?sslmode=disable node scripts/seed-fly.js
 */
const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");
const prisma = new PrismaClient();

async function main() {
  const h = (p) => bcrypt.hash(p, 12);
  await prisma.user.upsert({ where: { email: "admin@sparkconst.co.ug" }, update: {}, create: {
    name: "System Administrator", email: "admin@sparkconst.co.ug", password: await h("Admin@2024!"),
    role: "SYSTEM_ADMIN", phone: "+256700000001", mtnNumber: "+256770000001" }});
  await prisma.user.upsert({ where: { email: "manager@sparkconst.co.ug" }, update: {}, create: {
    name: "John Kato", email: "manager@sparkconst.co.ug", password: await h("Manager@2024!"),
    role: "SITE_MANAGER", phone: "+256700000002", mtnNumber: "+256770000002" }});
  await prisma.user.upsert({ where: { email: "accounts@sparkconst.co.ug" }, update: {}, create: {
    name: "Grace Namukasa", email: "accounts@sparkconst.co.ug", password: await h("Account@2024!"),
    role: "ACCOUNTANT", phone: "+256700000003", airtelNumber: "+256750000003" }});
  await prisma.companySettings.upsert({ where: { id: "default" }, update: {}, create: {
    id: "default", companyName: "Spark Construction Limited", currency: "UGX", currencySymbol: "UGX",
    email: "info@sparkconst.co.ug", phone: "+256700000000", address: "Kampala, Uganda" }});
  const users = await prisma.user.findMany({ select: { email: true, role: true } });
  console.log("Seeded users:", users.map(u => `${u.email} (${u.role})`).join(", "));
}

main().catch(e => { console.error("seed error:", e.message); process.exit(1); })
  .finally(() => prisma.$disconnect());
