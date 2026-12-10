import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getArabCountry } from "@/lib/arab-countries";
import { canUseMyFatoorah } from "@/lib/myfatoorah";
import { canUsePayTabs } from "@/lib/paytabs";

export async function GET(req: NextRequest) {
  const code = (req.nextUrl.searchParams.get("countryCode") || "SD").toUpperCase();
  const country = getArabCountry(code);
  if (!country) return NextResponse.json({ error: "سوقنا متاح للدول العربية فقط." }, { status: 400 });
  const zone = await db.deliveryZone.findUnique({ where: { countryCode: code } });
  if (!zone || !zone.isActive) return NextResponse.json({ country, active: false, currency: country.currency, options: [], shippingFeeMinor: 0, message: "التوصيل لم يُفعّل بعد في هذه الدولة." });
  const configured = JSON.parse(zone.paymentMethods || "[]") as string[];
  const options = [
    ...(configured.includes("COD") ? [{ id: "COD", label: "الدفع عند الاستلام", note: "تأكيد استلام المبلغ عند التسليم مطلوب." }] : []),
    ...(configured.includes("BANK_TRANSFER") && zone.paymentInstructions.trim().length >= 8 ? [{ id: "BANK_TRANSFER", label: "تحويل بنكي أو محفظة محلية (يدوي)", note: `${zone.paymentInstructions} — وسائل الدولة الإرشادية: ${country.localMethods.filter((method) => !method.includes("الدفع عند الاستلام")).join("، ")} — أدخلي مرجع العملية بعد التحويل، ولن يتم اعتماد الدفع إلا بعد مطابقته من الإدارة.` }] : []),
    ...(configured.includes("MYFATOORAH") && canUseMyFatoorah(code) ? [{ id: "MYFATOORAH", label: country.onlineLabel || "الدفع الإلكتروني عبر MyFatoorah", note: "ستظهر فقط وسائل الدفع التي فعّلها مزود الخدمة لحساب التاجر." }] : []),
    ...(configured.includes("PAYTABS") && canUsePayTabs(code) ? [{ id: "PAYTABS", label: "بطاقات ووسائل الدفع المتاحة بحساب PayTabs", note: "ستنتقلي إلى صفحة دفع مستضافة آمنة. الخيارات الظاهرة يحددها ملف التاجر المعتمد في هذه الدولة." }] : [])
  ];
  return NextResponse.json({ country, active: true, currency: zone.currency, shippingFeeMinor: zone.shippingFeeMinor, options, message: options.length ? "" : "لا توجد وسيلة دفع مفعّلة في هذه الدولة حاليًا." });
}
