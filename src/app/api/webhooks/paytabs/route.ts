import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { verifyPayTabsTransaction } from "@/lib/paytabs";
import { currencyExponent } from "@/lib/money";
import { OrderStatus, PaymentStatus } from "@prisma/client";
export const runtime = "nodejs";
export async function POST(req: NextRequest) {
  try {
    const event = await req.json(); const orderCode = String(event?.cart_id || ""); const tranRef = String(event?.tran_ref || "");
    if (!orderCode || !tranRef) return NextResponse.json({ received: true, ignored: true });
    const payment = await db.payment.findFirst({ where: { provider: "PAYTABS", providerReference: tranRef }, include: { order: true } });
    if (!payment || payment.order.code !== orderCode) return NextResponse.json({ error: "العملية لا تطابق طلب سوقنا." }, { status: 404 });
    // Callback content is not trusted by itself. Re-query the transaction from the country-specific PayTabs endpoint.
    const verified = await verifyPayTabsTransaction(payment.order.countryCode, tranRef);
    const amountMinor = Math.round(Number(verified.cart_amount || verified.tran_total) * (10 ** currencyExponent(payment.currency)));
    if (verified.tran_ref !== tranRef || verified.cart_id !== payment.order.code || verified.cart_currency !== payment.currency || amountMinor !== payment.amountMinor) return NextResponse.json({ error: "قيمة أو عملة أو مرجع العملية غير مطابق." }, { status: 409 });
    if (verified.payment_result?.response_status !== "A") {
      const failed = ["D", "R", "X"].includes(String(verified.payment_result?.response_status || "").toUpperCase());
      if (failed) {
        const current = await db.order.findUnique({ where: { id: payment.orderId }, include: { items: true } });
        if (current && current.status === OrderStatus.PLACED && current.paymentStatus !== PaymentStatus.PAID) {
          await db.$transaction(async tx => {
            for (const item of current.items) await tx.product.update({ where: { id: item.productId }, data: { stock: { increment: item.quantity } } });
            await tx.order.update({ where: { id: current.id }, data: { status: OrderStatus.CANCELLED, paymentStatus: PaymentStatus.FAILED } });
            await tx.payment.update({ where: { orderId: current.id }, data: { status: PaymentStatus.FAILED, rawStatus: `paytabs-${String(verified.payment_result?.response_status).toLowerCase()}` } });
          });
        }
      }
      return NextResponse.json({ received: true, pending: !failed });
    }
    await db.$transaction(async tx => {
      const current = await tx.order.findUnique({ where: { id: payment.orderId } });
      if (!current || current.status === OrderStatus.CANCELLED || current.paymentStatus === PaymentStatus.PAID) return;
      await tx.order.update({ where: { id: current.id }, data: { paymentStatus: PaymentStatus.PAID, status: OrderStatus.CONFIRMED, paymentReference: tranRef } });
      await tx.payment.update({ where: { orderId: current.id }, data: { status: PaymentStatus.PAID, rawStatus: "verified-paytabs-webhook" } });
    });
    return NextResponse.json({ received: true, processed: true });
  } catch (e) { console.error("PayTabs webhook:", e); return NextResponse.json({ error: "تعذر معالجة إشعار PayTabs." }, { status: 500 }); }
}
