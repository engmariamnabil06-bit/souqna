import { PrismaClient, Role, StoreStatus } from "@prisma/client";
import bcrypt from "bcryptjs";
import { ARAB_COUNTRIES } from "../src/lib/arab-countries";
const prisma = new PrismaClient();
async function main() {
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_DEMO_SEED !== "true") {
    throw new Error("Demo seeding is disabled in production. Set ALLOW_DEMO_SEED=true only for an explicitly isolated test environment.");
  }
  const demos = [
    { name: "مدير سوقنا", email: "admin@souqna.local", password: "Admin12345!", role: Role.ADMIN, countryCode: "SD", preferredCurrency: "SDG" },
    { name: "تاجر تجريبي", email: "seller@souqna.local", password: "Seller12345!", role: Role.SELLER, countryCode: "SD", preferredCurrency: "SDG" },
    { name: "مشتري تجريبي", email: "customer@souqna.local", password: "Customer12345!", role: Role.CUSTOMER, countryCode: "SD", preferredCurrency: "SDG" },
    { name: "مندوب تجريبي", email: "courier@souqna.local", password: "Courier12345!", role: Role.COURIER, countryCode: "SD", preferredCurrency: "SDG" }
  ];
  const users: Record<string,string> = {};
  for (const demo of demos) {
    const passwordHash = await bcrypt.hash(demo.password, 12);
    const u = await prisma.user.upsert({ where: { email: demo.email }, update: {}, create: { name: demo.name, email: demo.email, passwordHash, role: demo.role, countryCode: demo.countryCode, preferredCurrency: demo.preferredCurrency } });
    users[demo.role] = u.id;
  }
  const store = await prisma.store.upsert({ where: { ownerId: users.SELLER }, update: { status: StoreStatus.APPROVED }, create: { ownerId: users.SELLER, name: "متجر النيل", slug: "nile-store", description: "منتجات مختارة من متجر النيل", status: StoreStatus.APPROVED, countryCode: "SD" } });
  const cats = [
    ["إلكترونيات", "electronics", "monitor"], ["أزياء", "fashion", "shirt"], ["المنزل", "home", "home"], ["الجمال والعناية", "beauty", "sparkles"], ["مستلزمات يومية", "daily", "package"]
  ];
  const categoryIds: string[] = [];
  for (const [name,slug,icon] of cats) {
    const c = await prisma.category.upsert({ where: { slug }, update: { name, icon }, create: { name, slug, icon } });
    categoryIds.push(c.id);
  }
  const products = [
    { title: "سماعة لاسلكية", description: "سماعة يومية بصوت واضح وتصميم مريح.", priceMinor: 2850000, categoryId: categoryIds[0], imageUrl: "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=900" },
    { title: "ساعة أنيقة", description: "ساعة بتصميم بسيط يناسب الاستخدام اليومي.", priceMinor: 4200000, categoryId: categoryIds[0], imageUrl: "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=900" },
    { title: "حقيبة عملية", description: "حقيبة عملية للاستخدام اليومي والسفر.", priceMinor: 1950000, categoryId: categoryIds[1], imageUrl: "https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=900" },
    { title: "مصباح مكتبي", description: "إضاءة مريحة للمكتب أو غرفة الدراسة.", priceMinor: 1600000, categoryId: categoryIds[2], imageUrl: "https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=900" },
    { title: "مجموعة عناية", description: "مجموعة عناية شخصية للاستخدام اليومي.", priceMinor: 2350000, categoryId: categoryIds[3], imageUrl: "https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?w=900" },
    { title: "زجاجة مياه", description: "زجاجة قابلة لإعادة الاستخدام.", priceMinor: 650000, categoryId: categoryIds[4], imageUrl: "https://images.unsplash.com/photo-1602143407151-7111542de6e8?w=900" }
  ];
  for (const p of products) {
    await prisma.product.upsert({ where: { id: `seed-${p.title}` }, update: { ...p, sellerId: users.SELLER, currency: "SDG", stock: 25, isActive: true }, create: { id: `seed-${p.title}`, ...p, sellerId: users.SELLER, currency: "SDG", stock: 25, isActive: true } });
  }
  await prisma.platformSetting.upsert({ where: { id: "main" }, update: {}, create: { id: "main", commissionBps: Number(process.env.PLATFORM_COMMISSION_BPS || 700), courierPayoutBps: Number(process.env.COURIER_PAYOUT_BPS || 7000), defaultShippingFeeMinor: Number(process.env.DEFAULT_SHIPPING_FEE_MINOR || 300), platformCurrency: "SDG" } });
  for (const country of ARAB_COUNTRIES) {
    const isSudan = country.code === "SD";
    const methods = isSudan ? ["COD", "BANK_TRANSFER"] : ["COD", "BANK_TRANSFER", ...(country.onlineProvider === "MYFATOORAH" ? ["MYFATOORAH"] : [])];
    await prisma.deliveryZone.upsert({
      where: { countryCode: country.code },
      // Preserve operator-managed activation, tariffs, instructions and payment methods on repeat seeds.
      update: { countryName: country.name, currency: country.currency },
      create: { countryCode: country.code, countryName: country.name, currency: country.currency, shippingFeeMinor: country.code === "SD" ? 300 : 0, paymentMethods: JSON.stringify(methods), isActive: isSudan }
    });
  }
  console.log("Souqna demo database ready.");
  console.log("Demo login passwords are documented in OPEN-ME-AR.txt. Change them before deployment.");
}
main().catch(e => { console.error(e); process.exit(1); }).finally(async () => prisma.$disconnect());
