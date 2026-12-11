import { PrismaClient, Role, StoreStatus } from "@prisma/client";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { ARAB_COUNTRIES } from "../src/lib/arab-countries";
const prisma = new PrismaClient();

// Seeded accounts never carry a password written in the repo. The hosted
// deployment supplies SEED_SELLER_PASSWORD, everything else gets a random one.
const sellerPassword = process.env.SEED_SELLER_PASSWORD?.trim();
const randomPassword = () => randomBytes(18).toString("base64url");

type CatalogProduct = { id: string; title: string; description: string; priceMinor: number; stock: number; categorySlug: string; imageId?: string; imageUrl?: string; storeSlug: string };

const stores = [
  { slug: "nile-store", name: "متجر النيل", description: "إلكترونيات وأجهزة مختارة بعناية.", countryCode: "SD", currency: "SDG", email: "seller@souqna.local", password: sellerPassword ?? randomPassword(), ownerName: "سارة عبد الرحمن" },
  { slug: "bayt-sudan", name: "بيت السودان", description: "كل احتياجات البيت والعناية اليومية.", countryCode: "SD", currency: "SDG", email: "seller2@souqna.local", password: sellerPassword ?? randomPassword(), ownerName: "متجر بيت السودان" },
  { slug: "khartoum-fashion", name: "أزياء الخرطوم", description: "ملابس وإكسسوارات بأسعار مناسبة.", countryCode: "SD", currency: "SDG", email: "seller3@souqna.local", password: sellerPassword ?? randomPassword(), ownerName: "متجر أزياء الخرطوم" },
  { slug: "cairo-store", name: "متجر القاهرة", description: "إلكترونيات وموبايلات بضمان محلي.", countryCode: "EG", currency: "EGP", email: "seller4@souqna.local", password: sellerPassword ?? randomPassword(), ownerName: "متجر القاهرة" },
  { slug: "bayt-misr", name: "بيت مصر", description: "مستلزمات المنزل والعناية.", countryCode: "EG", currency: "EGP", email: "seller5@souqna.local", password: sellerPassword ?? randomPassword(), ownerName: "متجر بيت مصر" }
];

const products: CatalogProduct[] = [
  { id: "seed-1", title: "سماعة لاسلكية", description: "سماعة يومية بصوت واضح وتصميم مريح، بطارية تكفي يوم كامل.", priceMinor: 2850000, stock: 24, categorySlug: "electronics", imageId: "photo-1505740420928-5e560c06d30e", storeSlug: "nile-store" },
  { id: "seed-2", title: "ساعة يد كلاسيكية", description: "ساعة بتصميم بسيط يناسب الشغل والخروج اليومي.", priceMinor: 4200000, stock: 15, categorySlug: "electronics", imageId: "photo-1523275335684-37898b6baf30", storeSlug: "nile-store" },
  { id: "seed-3", title: "لابتوب للأعمال", description: "جهاز خفيف للشغل والدراسة، مع ذاكرة تكفي البرامج اليومية.", priceMinor: 28500000, stock: 6, categorySlug: "electronics", imageId: "photo-1496181133206-80ce9b88a853", storeSlug: "nile-store" },
  { id: "seed-4", title: "كيبورد ميكانيكي", description: "كيبورد بضغطات مريحة وإضاءة خفيفة للمكتب.", priceMinor: 6750000, stock: 11, categorySlug: "electronics", imageId: "photo-1587829741301-dc798b83add3", storeSlug: "nile-store" },
  { id: "seed-5", title: "حقيبة ظهر عملية", description: "حقيبة عملية للاستخدام اليومي والسفر، بجيوب مرتبة.", priceMinor: 1950000, stock: 30, categorySlug: "fashion", imageId: "photo-1553062407-98eeb64c6a62", storeSlug: "khartoum-fashion" },
  { id: "seed-6", title: "حذاء رياضي خفيف", description: "حذاء خفيف للجري والمشي اليومي.", priceMinor: 3200000, stock: 18, categorySlug: "fashion", imageId: "photo-1542291026-7eec264c27ff", storeSlug: "khartoum-fashion" },
  { id: "seed-7", title: "عباية قطنية مريحة", description: "عباية قطنية بقصة واسعة، مناسبة للاستخدام اليومي.", priceMinor: 5400000, stock: 12, categorySlug: "fashion", imageId: "photo-1595777457583-95e059d581b8", storeSlug: "khartoum-fashion" },
  { id: "seed-8", title: "مصباح مكتبي", description: "إضاءة مريحة للمكتب أو غرفة الدراسة.", priceMinor: 1600000, stock: 22, categorySlug: "home", imageId: "photo-1507473885765-e6ed057f782c", storeSlug: "bayt-sudan" },
  { id: "seed-9", title: "طقم أكواب زجاجية", description: "طقم أكواب زجاجية للشاي والضيافة، ست قطع.", priceMinor: 1250000, stock: 26, categorySlug: "home", imageId: "photo-1544787219-7f47ccb76574", storeSlug: "bayt-sudan" },
  { id: "seed-10", title: "سجادة صغيرة للصالة", description: "سجادة ناعمة بمقاس مناسب للصالة أو غرفة الجلوس.", priceMinor: 4300000, stock: 8, categorySlug: "home", imageId: "photo-1600166898405-da9535204843", storeSlug: "bayt-sudan" },
  { id: "seed-11", title: "مجموعة عناية بالبشرة", description: "مجموعة عناية شخصية للاستخدام اليومي.", priceMinor: 2350000, stock: 20, categorySlug: "beauty", imageId: "photo-1608248543803-ba4f8c70ae0b", storeSlug: "bayt-sudan" },
  { id: "seed-12", title: "عطر شرقي", description: "عطر شرقي بريحة دافئة وثبات طويل.", priceMinor: 3800000, stock: 14, categorySlug: "beauty", imageId: "photo-1541643600914-78b084683601", storeSlug: "bayt-sudan" },
  { id: "seed-13", title: "زجاجة مياه", description: "زجاجة قابلة لإعادة الاستخدام، تحافظ على برودة الماء.", priceMinor: 650000, stock: 40, categorySlug: "daily", imageId: "photo-1602143407151-7111542de6e8", storeSlug: "bayt-sudan" },
  { id: "seed-14", title: "عسل طبيعي", description: "عسل طبيعي معبأ في برطمان زجاجي، مناسب للفطار.", priceMinor: 1850000, stock: 25, categorySlug: "daily", imageUrl: "/images/honey.jpg", storeSlug: "bayt-sudan" },
  { id: "seed-15", title: "ساعة ذكية", description: "ساعة ذكية تتابع الخطوات والنوم وتنبيهات الموبايل.", priceMinor: 145000, stock: 17, categorySlug: "electronics", imageId: "photo-1524805444758-089113d48a6d", storeSlug: "cairo-store" },
  { id: "seed-16", title: "موبايل اقتصادي", description: "موبايل بذاكرة مناسبة للاستخدام اليومي وبطارية تكفي اليوم.", priceMinor: 620000, stock: 9, categorySlug: "electronics", imageId: "photo-1511707171634-5f897ff02aa9", storeSlug: "cairo-store" },
  { id: "seed-17", title: "حقيبة يد جلد", description: "حقيبة يد بتصميم بسيط تناسب الشغل والخروج.", priceMinor: 89000, stock: 13, categorySlug: "fashion", imageId: "photo-1584917865442-de89df76afd3", storeSlug: "cairo-store" },
  { id: "seed-18", title: "تيشيرت قطن", description: "تيشيرت قطن خفيف، مقاسات من S إلى XL.", priceMinor: 45000, stock: 35, categorySlug: "fashion", imageId: "photo-1519238263530-99bdd11df2ea", storeSlug: "cairo-store" },
  { id: "seed-19", title: "كنبة قماش لمجلس", description: "كنبة قماش بمقاس مريح لمجلس البيت.", priceMinor: 540000, stock: 4, categorySlug: "home", imageId: "photo-1555041469-a586c61ea9bc", storeSlug: "bayt-misr" },
  { id: "seed-20", title: "خلاط كهربائي", description: "خلاط كهربائي بقوة مناسبة للمطبخ اليومي.", priceMinor: 210000, stock: 10, categorySlug: "home", imageId: "photo-1585515320310-259814833e62", storeSlug: "bayt-misr" },
  { id: "seed-21", title: "عطر فرنسي", description: "عطر خفيف بريحة منعشة تناسب النهار.", priceMinor: 76000, stock: 21, categorySlug: "beauty", imageId: "photo-1594035910387-fea47794261f", storeSlug: "bayt-misr" },
  { id: "seed-22", title: "حقيبة سفر", description: "حقيبة سفر متوسطة بعجلات هادئة ومقبض قوي.", priceMinor: 95000, stock: 7, categorySlug: "daily", imageId: "photo-1548036328-c9fa89d128fa", storeSlug: "bayt-misr" }
];

const categories = [
  { name: "إلكترونيات", slug: "electronics", icon: "monitor" },
  { name: "أزياء", slug: "fashion", icon: "shirt" },
  { name: "المنزل", slug: "home", icon: "home" },
  { name: "الجمال والعناية", slug: "beauty", icon: "sparkles" },
  { name: "مستلزمات يومية", slug: "daily", icon: "package" }
];

async function main() {
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_CATALOG_SEED !== "true") {
    throw new Error("Seeding is disabled in production. Set ALLOW_CATALOG_SEED=true only for an isolated test environment.");
  }

  const seedUsers = [
    // A hosted deployment must not carry a known administrator password, so the
    // admin account is only seeded locally unless it is asked for explicitly.
    ...(process.env.SEED_ADMIN === "false" ? [] : [{ name: "إدارة سوقنا", email: "admin@souqna.local", password: process.env.SEED_ADMIN_PASSWORD ?? randomPassword(), role: Role.ADMIN, countryCode: "SD", preferredCurrency: "SDG" }]),
    { name: "محمد فتحي", email: "customer@souqna.local", password: randomPassword(), role: Role.CUSTOMER, countryCode: "SD", preferredCurrency: "SDG" },
    { name: "خالد إبراهيم", email: "courier@souqna.local", password: randomPassword(), role: Role.COURIER, countryCode: "SD", preferredCurrency: "SDG" }
  ];
  for (const account of seedUsers) {
    const passwordHash = await bcrypt.hash(account.password, 12);
    await prisma.user.upsert({ where: { email: account.email }, update: { name: account.name, passwordHash }, create: { name: account.name, email: account.email, passwordHash, role: account.role, countryCode: account.countryCode, preferredCurrency: account.preferredCurrency } });
  }

  const storeIds: Record<string, string> = {};
  const sellerIds: Record<string, string> = {};
  for (const store of stores) {
    const passwordHash = await bcrypt.hash(store.password, 12);
    const owner = await prisma.user.upsert({
      where: { email: store.email },
      update: { name: store.ownerName, countryCode: store.countryCode, preferredCurrency: store.currency, passwordHash },
      create: { name: store.ownerName, email: store.email, passwordHash, role: Role.SELLER, countryCode: store.countryCode, preferredCurrency: store.currency }
    });
    sellerIds[store.slug] = owner.id;
    const created = await prisma.store.upsert({
      where: { ownerId: owner.id },
      update: { name: store.name, slug: store.slug, description: store.description, countryCode: store.countryCode, status: StoreStatus.APPROVED },
      create: { ownerId: owner.id, name: store.name, slug: store.slug, description: store.description, countryCode: store.countryCode, status: StoreStatus.APPROVED }
    });
    storeIds[store.slug] = created.id;
  }

  const categoryIds: Record<string, string> = {};
  for (const category of categories) {
    const row = await prisma.category.upsert({ where: { slug: category.slug }, update: { name: category.name, icon: category.icon }, create: category });
    categoryIds[category.slug] = row.id;
  }

  for (const product of products) {
    const store = stores.find((s) => s.slug === product.storeSlug);
    if (!store) throw new Error(`Unknown store ${product.storeSlug}`);
    const data = {
      title: product.title,
      description: product.description,
      priceMinor: product.priceMinor,
      currency: store.currency,
      stock: product.stock,
      isActive: true,
      categoryId: categoryIds[product.categorySlug],
      sellerId: sellerIds[product.storeSlug],
      imageUrl: product.imageUrl ?? `https://images.unsplash.com/${product.imageId}?w=900&q=80&auto=format&fit=crop`
    };
    await prisma.product.upsert({ where: { id: product.id }, update: data, create: { id: product.id, ...data } });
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

  console.log(`Souqna catalog ready: ${stores.length} stores, ${products.length} products, ${categories.length} categories.`);
  console.log("Seeded account passwords are documented in OPEN-ME-AR.txt. Change them before deployment.");
}
main().catch(e => { console.error(e); process.exit(1); }).finally(async () => prisma.$disconnect());
