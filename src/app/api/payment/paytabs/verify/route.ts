import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { verifyPayTabsTransaction } from "@/lib/paytabs";
import { currencyExponent } from "@/lib/money";
import { OrderStatus, PaymentStatus } from "@prisma/client";
export const runtime = "nodejs";
export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser(); if (!user) return NextResponse.json({ error: "سجّلي الدخول لمراجعة طلبك." }, { status: 401 });
    const orderCode = req.nextUrl.searchParams.get("orderCode") || ""; const tranRef = req.nextUrl.searchParams.get("tranRef") || "";
    const order = await db.order.findFirst({ where: { code: orderCode, buyerId: user.id }, include: { payment: true } });
    if (!order || !order.payment || order.payment.provider !== "PAYTABS" || order.payment.providerReference !== tranRef) return NextResponse.json({ error: "مرجع الدفع لا يطابق طلبك." }, { status: 404 });
    const verified = await verifyPayTabsTransaction(order.countryCode, tranRef);
    const result = verified.payment_result?.response_status;
    const amountMinor = Math.round(Number(verified.cart_amount || verified.tran_total) * (10 ** currencyExponent(order.currency)));
    if (verified.tran_ref !== tranRef || verified.cart_id !== order.code || verified.cart_currency !== order.currency || amountMinor !== order.totalMinor) return NextResponse.json({ error: "بيانات عملية PayTabs لا تطابق قيمة أو عملة الطلب." }, { status: 409 });
    if (result !== "A") return NextResponse.json({ paid: false, status: result || "PENDING", message: verified.payment_result?.response_message || "لم يؤكد مزود الدفع نجاح العملية بعد." });
    await db.$transaction(async tx => {
      const current = await tx.order.findUnique({ where: { id: order.id } }); if (!current) throw new Error("الطلب غير موجود.");
      if (current.status === OrderStatus.CANCELLED) throw new Error("وصل تأكيد دفع لطلب ملغى. يلزم تدخل الإدارة لمراجعة الاسترداد.");
      if (current.paymentStatus !== PaymentStatus.PAID) {
        await tx.order.update({ where: { id: order.id }, data: { paymentStatus: PaymentStatus.PAID, status: OrderStatus.CONFIRMED, paymentReference: tranRef } });
        await tx.payment.update({ where: { orderId: order.id }, data: { status: PaymentStatus.PAID, rawStatus: "verified-paytabs-return" } });
      }
    });
    return NextResponse.json({ paid: true, orderCode: order.code, message: "تم التحقق من الدفع لدى PayTabs بنجاح." });
  } catch (e) { console.error("PayTabs verify:", e); return NextResponse.json({ error: "تعذر التحقق من العملية لدى PayTabs. لا تعيدي الدفع قبل مراجعة حالة الطلب." }, { status: 502 }); }
}
