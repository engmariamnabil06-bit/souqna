import { PrismaClient, Role } from "@prisma/client";

const prisma = new PrismaClient();
async function main() {
  const email = String(process.argv[2] || "").trim().toLowerCase();
  if (!email || !email.includes("@")) throw new Error("Usage: npm run admin:promote -- trusted-person@example.com");
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) throw new Error("The account must register first. No account was found for this email.");
  await prisma.user.update({ where: { id: user.id }, data: { role: Role.ADMIN, isActive: true } });
  console.log(`Granted ADMIN to ${email}. Keep this account restricted to a trusted finance administrator.`);
}
main().catch(error => { console.error(error); process.exitCode = 1; }).finally(async () => prisma.$disconnect());
