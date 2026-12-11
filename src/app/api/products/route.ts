import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser, requireUser } from "@/lib/auth";
import { Role, StoreStatus } from "@prisma/client";
import { getArabCountry } from "@/lib/arab-countries";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q")?.trim();
  const category = req.nextUrl.searchParams.get("category");
  const requestedCountry = req.nextUrl.searchParams.get("countryCode");
  const viewer = await getCurrentUser();
  const countryCode = (requestedCountry || viewer?.countryCode || "SD").toUpperCase();
  if (!getArabCountry(countryCode)) return NextResponse.json({ error: "سوقنا مخصص للدول العربية فقط." }, { status: 400 });
  const products = await db.product.findMany({
    where: {
      isActive: true,
      seller: {
        countryCode,
        OR: [{ role: Role.ADMIN }, { store: { status: StoreStatus.APPROVED } }]
      },
      ...(q ? { OR: [{ title: { contains: q } }, { description: { contains: q } }] } : {}),
      ...(category ? { category: { slug: category } } : {})
    },
    include: { category: true, seller: { select: { id: true, countryCode: true, name: true, store: { select: { name: true, slug: true } } } } },
    orderBy: { createdAt: "desc" }, take: 48
  });
  return NextResponse.json({ products }, { headers: { "Cache-Control": "no-store" } });
}
export async function POST(req: NextRequest) {
  try {
    const user = await requireUser([Role.SELLER, Role.ADMIN]);
    if (user.role === Role.SELLER && user.store?.status !== StoreStatus.APPROVED) return NextResponse.json({ error: "يجب اعتماد متجرك قبل نشر المنتجات" }, { status: 403 });
    const body = await req.json();
    const title = String(body.title || "").trim(); const description = String(body.description || ""); const imageUrl = String(body.imageUrl || "/images/product-placeholder.svg"); const categoryId = String(body.categoryId || ""); const currency = String(body.currency || user.preferredCurrency || "SDG").toUpperCase(); const priceMinor = Number(body.priceMinor); const stock = Number(body.stock);
    const country = getArabCountry(user.countryCode);
    if (title.length < 3 || title.length > 120 || !Number.isSafeInteger(priceMinor) || priceMinor < 1 || !Number.isInteger(stock) || stock < 0 || stock > 100000 || !country || currency !== country.currency) return NextResponse.json({ error: "راجعي اسم المنتج والسعر والمخزون. يجب أن تطابق العملة سوق بلد حسابك." }, { status: 400 });
    const category = await db.category.findUnique({ where: { id: categoryId } }); if (!category) return NextResponse.json({ error: "اختاري قسمًا صحيحًا" }, { status: 400 });
    const localImage = imageUrl.startsWith("/images/") || imageUrl.startsWith("/uploads/");
    let remoteImage = false;
    try { const parsed = new URL(imageUrl); remoteImage = parsed.protocol === "https:" || parsed.protocol === "http:"; } catch {}
    if ((!localImage && !remoteImage) || imageUrl.startsWith("//") || imageUrl.length > 1500) return NextResponse.json({ error: "رابط الصورة يجب أن يكون محليًا من مجلد الصور/الرفع أو رابط HTTPS/HTTP صالحًا." }, { status: 400 });
    const product = await db.product.create({ data: { sellerId: user.id, title, description, imageUrl, categoryId, currency, priceMinor, stock, isActive: true } });
    return NextResponse.json({ product }, { status: 201 });
  } catch (e) { return NextResponse.json({ error: e instanceof Error && e.message === "UNAUTHORIZED" ? "سجلي الدخول أولًا" : e instanceof Error && e.message === "FORBIDDEN" ? "غير مسموح" : "تعذر إضافة المنتج" }, { status: 400 }); }
}
