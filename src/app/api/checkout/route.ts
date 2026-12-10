import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { getSettings } from "@/lib/marketplace";
import { createFlutterwaveCheckout } from "@/lib/flutterwave";
import { createMyFatoorahInvoice, canUseMyFatoorah } from "@/lib/myfatoorah";
import { createPayTabsPayment, canUsePayTabs } from "@/lib/paytabs";
import { getArabCountry } from "@/lib/arab-countries";
import { fromMinor } from "@/lib/money";
import { PaymentMethod, PaymentStatus, OrderStatus, Role } from "@prisma/client";
export const runtime = "nodejs";
export async function POST(req: NextRequest) {
  try {
    const user = await requireUser(); const body = await req.json();
    const itemsInput = Array.isArray(body.items) ? body.items : [];
    if (!itemsInput.length || itemsInput.length > 30) return NextResponse.json({ error: "السلة فارغة أو تحتوي على عدد منتجات غير مسموح" }, { status: 400 });
    const paymentReference = String(body.paymentReference || "").trim().slice(0,120);
    const recipientName = String(body.recipientName || user.name).trim(); const recipientPhone = String(body.recipientPhone || user.phone || "").trim(); const countryCode = String(body.countryCode || user.countryCode).toUpperCase(); const city = String(body.city || "").trim(); const addressLine = String(body.addressLine || "").trim();
    if (!recipientName || recipientPhone.length < 6 || !getArabCountry(countryCode) || city.length < 2 || addressLine.length < 5) return NextResponse.json({ error: "أكملي بيانات التوصيل واختاري دولة عربية من القائمة" }, { status: 400 });
    const method = String(body.paymentMethod || "COD") as PaymentMethod;
    if (method === PaymentMethod.BANK_TRANSFER && paymentReference.length < 4) return NextResponse.json({ error: "أدخلي رقم مرجع التحويل حتى تراجعه الإدارة" }, { status: 400 });
    if (!Object.values(PaymentMethod).includes(method)) return NextResponse.json({ error: "وسيلة الدفع غير مدعومة" }, { status: 400 });
    if (method === PaymentMethod.BINANCE_PAY) return NextResponse.json({ error: "Binance Pay غير مفعّل. يلزم اعتماد التاجر والتحقق من أهلية الدولة والقطاع قبل عرضه للعملاء." }, { status: 400 });
    if (method === PaymentMethod.MYFATOORAH && !canUseMyFatoorah(countryCode)) return NextResponse.json({ error: "MyFatoorah غير مفعّلة لهذا البلد أو لم يتم إعداد مفتاح حساب التاجر المعتمد." }, { status: 400 });
    if (method === PaymentMethod.PAYTABS && !canUsePayTabs(countryCode)) return NextResponse.json({ error: "PayTabs غير مفعّلة لهذا البلد. يلزم ملف تاجر معتمد وعنوان HTTPS عام." }, { status: 400 });
    const ids = itemsInput.map((x: { id: string }) => String(x.id));
    if (new Set(ids).size !== ids.length) return NextResponse.json({ error: "احذفي تكرار المنتجات من السلة" }, { status: 400 });
    const products = await db.product.findMany({ where: { id: { in: ids }, isActive: true }, include: { seller: { select: { countryCode: true, store: { select: { status: true } } } } } });
    if (products.length !== ids.length) return NextResponse.json({ error: "بعض المنتجات لم تعد متاحة" }, { status: 409 });
    const qtyById = new Map<string, number>();
    for (const item of itemsInput) { const qty = Number(item.quantity); if (!Number.isInteger(qty) || qty < 1 || qty > 20) return NextResponse.json({ error: "كمية غير صحيحة" }, { status: 400 }); qtyById.set(String(item.id), qty); }
    if (products.some(p => p.seller.store?.status !== "APPROVED")) return NextResponse.json({ error: "أحد المتاجر غير معتمد حاليًا" }, { status: 409 });
    if (products.some(p => p.seller.countryCode !== countryCode)) return NextResponse.json({ error: "البيع والتوصيل متاحان حاليًا داخل سوق الدولة نفسها. لا يدعم هذا الإصدار الشحن بين الدول." }, { status: 400 });
    if (new Set(products.map(p => p.sellerId)).size > 1) return NextResponse.json({ error: "كل متجر له تجهيز وتوصيل مستقل. أكملي طلب منتجات متجر واحد في كل مرة، ثم أكملي طلب المتجر التالي." }, { status: 400 });
    const currency = products[0].currency;
    if (products.some(p => p.currency !== currency)) return NextResponse.json({ error: "لا يمكن جمع عملات مختلفة في طلب واحد. أنشئي طلبًا منفصلًا لكل عملة." }, { status: 400 });
    for (const p of products) if (p.stock < (qtyById.get(p.id) || 0)) return NextResponse.json({ error: `الكمية غير متاحة حاليًا للمنتج: ${p.title}` }, { status: 409 });
    const zone = await db.deliveryZone.findUnique({ where: { countryCode } });
    if (!zone?.isActive) return NextResponse.json({ error: "التوصيل غير متاح حاليًا في هذه الدولة. اختاري دولة ضمن مناطق التغطية النشطة." }, { status: 409 });
    if (zone.currency !== currency) return NextResponse.json({ error: `عملة منتجات السلة (${currency}) لا تطابق عملة منطقة التوصيل (${zone.currency}).` }, { status: 400 });
    const couriersAvailable = await db.user.count({ where: { role: Role.COURIER, isActive: true, countryCode } });
    if (couriersAvailable < 1) return NextResponse.json({ error: "لا يوجد مندوبون معتمدون في منطقة التوصيل حاليًا." }, { status: 409 });
    const enabledMethods = JSON.parse(zone.paymentMethods || "[]") as string[];
    if (!enabledMethods.includes(method)) return NextResponse.json({ error: "وسيلة الدفع غير مفعلة في دولة التوصيل." }, { status: 400 });
    if (method === PaymentMethod.MYFATOORAH && !canUseMyFatoorah(countryCode)) return NextResponse.json({ error: "حساب MyFatoorah غير جاهز لهذا البلد." }, { status: 400 });
    if (method === PaymentMethod.PAYTABS && !canUsePayTabs(countryCode)) return NextResponse.json({ error: "ملف PayTabs غير جاهز لهذا السوق أو عنوان الموقع ليس HTTPS عامًا." }, { status: 400 });
    const settings = await getSettings(); const subtotal = products.reduce((s,p) => s + p.priceMinor * (qtyById.get(p.id) || 0), 0); const shipping = zone.shippingFeeMinor; const commission = products.reduce((s,p) => s + Math.floor(p.priceMinor * (qtyById.get(p.id) || 0) * settings.commissionBps / 10000), 0); const total = subtotal + shipping;
    const code = `SQ-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2,6).toUpperCase()}`;
    const order = await db.$transaction(async tx => {
      for (const p of products) { const qty = qtyById.get(p.id)!; const changed = await tx.product.updateMany({ where: { id: p.id, stock: { gte: qty } }, data: { stock: { decrement: qty } } }); if (changed.count !== 1) throw new Error(`نفدت كمية ${p.title}`); }
      return tx.order.create({ data: { code, buyerId: user.id, status: OrderStatus.PLACED, paymentStatus: method === PaymentMethod.COD ? PaymentStatus.COD_PENDING : method === PaymentMethod.BANK_TRANSFER ? PaymentStatus.REVIEW : PaymentStatus.PENDING, paymentMethod: method, currency, subtotalMinor: subtotal, shippingFeeMinor: shipping, commissionMinor: commission, totalMinor: total, recipientName, recipientPhone, countryCode, city, addressLine, paymentReference, customerNote: String(body.customerNote || "").slice(0,500), items: { create: products.map(p => { const qty=qtyById.get(p.id)!; const line=p.priceMinor*qty; return { productId:p.id, sellerId:p.sellerId, titleSnapshot:p.title, quantity:qty, unitPriceMinor:p.priceMinor, lineTotalMinor:line, commissionMinor:Math.floor(line*settings.commissionBps/10000) }; }) } } });
    });
    await db.payment.create({ data: { orderId: order.id, provider: method, amountMinor: total, currency, status: order.paymentStatus } });
    if (method === PaymentMethod.MYFATOORAH) {
      try {
        const country = getArabCountry(countryCode)!;
        const userInfo = await db.user.findUnique({ where: { id: user.id } });
        if (!userInfo) throw new Error("الحساب غير موجود");
        const invoice = await createMyFatoorahInvoice({ orderCode: order.code, amount: fromMinor(total, currency), currency, customerName: recipientName, customerEmail: userInfo.email, countryCode, siteUrl: process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000" });
        await db.payment.update({ where: { orderId: order.id }, data: { checkoutUrl: invoice.paymentUrl, providerReference: invoice.invoiceId, rawStatus: `invoice-created:${country.code}` } });
        return NextResponse.json({ orderCode: order.code, checkoutUrl: invoice.paymentUrl, message: "تم إنشاء فاتورة آمنة لدى مزود الدفع." }, { status: 201 });
      } catch (error) {
        await db.$transaction(async tx => {
          const current = await tx.order.findUnique({ where: { id: order.id }, include: { items: true } });
          if (current && current.status !== OrderStatus.CANCELLED) {
            for (const item of current.items) await tx.product.update({ where: { id: item.productId }, data: { stock: { increment: item.quantity } } });
            await tx.order.update({ where: { id: order.id }, data: { status: OrderStatus.CANCELLED, paymentStatus: PaymentStatus.FAILED } });
            await tx.payment.update({ where: { orderId: order.id }, data: { status: PaymentStatus.FAILED, rawStatus: "invoice-creation-failed" } });
          }
        });
        throw error;
      }
    }
    if (method === PaymentMethod.PAYTABS) {
      try {
        const userInfo = await db.user.findUnique({ where: { id: user.id } });
        if (!userInfo) throw new Error("الحساب غير موجود");
        const payment = await createPayTabsPayment({ countryCode, orderCode: order.code, amount: fromMinor(total, currency), currency, customerName: recipientName, customerEmail: userInfo.email, customerPhone: recipientPhone, city, address: addressLine, siteUrl: process.env.NEXT_PUBLIC_SITE_URL || "" });
        await db.payment.update({ where: { orderId: order.id }, data: { checkoutUrl: payment.paymentUrl, providerReference: payment.tranRef, rawStatus: "paytabs-payment-page-created" } });
        return NextResponse.json({ orderCode: order.code, checkoutUrl: payment.paymentUrl, message: "تم إنشاء صفحة دفع آمنة لدى PayTabs." }, { status: 201 });
      } catch (error) {
        await db.$transaction(async tx => {
          const current = await tx.order.findUnique({ where: { id: order.id }, include: { items: true } });
          if (current && current.status !== OrderStatus.CANCELLED) {
            for (const item of current.items) await tx.product.update({ where: { id: item.productId }, data: { stock: { increment: item.quantity } } });
            await tx.order.update({ where: { id: order.id }, data: { status: OrderStatus.CANCELLED, paymentStatus: PaymentStatus.FAILED } });
            await tx.payment.update({ where: { orderId: order.id }, data: { status: PaymentStatus.FAILED, rawStatus: "paytabs-invoice-creation-failed" } });
          }
        });
        throw error;
      }
    }
    if (method === PaymentMethod.FLUTTERWAVE) {
      const userInfo = await db.user.findUnique({ where: { id: user.id } });
      if (!userInfo) return NextResponse.json({ error: "الحساب غير موجود" }, { status: 404 });
      try {
        const link = await createFlutterwaveCheckout({ txRef: order.code, amount: fromMinor(total, currency), currency, email: userInfo.email, name: userInfo.name, phone: recipientPhone, redirectUrl: process.env.FLW_REDIRECT_URL || `${process.env.NEXT_PUBLIC_SITE_URL}/payment/callback` });
        await db.payment.update({ where: { orderId: order.id }, data: { checkoutUrl: link, providerReference: order.code } });
        return NextResponse.json({ orderCode: order.code, checkoutUrl: link, message: "تم إنشاء طلبك. انتقلي إلى صفحة الدفع الآمنة." }, { status: 201 });
      } catch (error) {
        await db.$transaction(async tx => {
          const current = await tx.order.findUnique({ where: { id: order.id }, include: { items: true } });
          if (current && current.status !== OrderStatus.CANCELLED) {
            for (const item of current.items) await tx.product.update({ where: { id: item.productId }, data: { stock: { increment: item.quantity } } });
            await tx.order.update({ where: { id: order.id }, data: { status: OrderStatus.CANCELLED, paymentStatus: PaymentStatus.FAILED } });
            await tx.payment.update({ where: { orderId: order.id }, data: { status: PaymentStatus.FAILED, rawStatus: "invoice-creation-failed" } });
          }
        });
        throw error;
      }
    }
    return NextResponse.json({ orderCode: order.code, message: method === PaymentMethod.COD ? "تم استلام طلبك. الدفع عند الاستلام." : "تم تسجيل الطلب بانتظار مراجعة إثبات التحويل من الإدارة." }, { status: 201 });
  } catch (e) { console.error(e); return NextResponse.json({ error: e instanceof Error ? e.message : "تعذر إنشاء الطلب" }, { status: 400 }); }
}
