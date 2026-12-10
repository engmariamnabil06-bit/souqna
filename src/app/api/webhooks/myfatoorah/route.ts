import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { verifyMyFatoorahPayment, verifyMyFatoorahWebhookSignature } from "@/lib/myfatoorah";
import { currencyExponent } from "@/lib/money";
import { OrderStatus, PaymentStatus } from "@prisma/client";
export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const event = body?.Event || {};
    const data = body?.Data || body?.data || body;
    const invoice = data?.Invoice || {};
    const transaction = data?.Transaction || {};
    const invoiceId = String(invoice.Id || "");
    const paymentId = String(transaction.PaymentId || "");
    if (Number(event.Code ?? body?.EventType ?? 0) !== 1 || !invoiceId || !paymentId) return NextResponse.json({ received: true, ignored: true });
    const payment = await db.payment.findFirst({ where: { provider: "MYFATOORAH", providerReference: invoiceId }, include: { order: true } });
    if (!payment) return NextResponse.json({ error: "الفاتورة لا تطابق أي طلب معروف." }, { status: 404 });
    // Verify the signature using the secret key belonging to the country portal that created this invoice.
    const signatureValid = verifyMyFatoorahWebhookSignature({ Invoice: invoice, Transaction: transaction }, req.headers.get("myfatoorah-signature"), payment.order.countryCode);
    if (!signatureValid) return NextResponse.json({ error: "توقيع إشعار الدفع غير صالح." }, { status: 403 });
    // A webhook is only a notification: verify the exact payment with the country-specific API and token.
    const verified = await verifyMyFatoorahPayment(paymentId, payment.order.countryCode);
    const verifiedInvoiceId = String(verified.Invoice?.Id || "");
    const verifiedOrderCode = String(verified.Invoice?.ExternalIdentifier || verified.Order?.ExternalIdentifier || "");
    const transactionStatus = String(verified.Transaction?.Status || "").toUpperCase();
    if (verifiedInvoiceId !== invoiceId || verifiedOrderCode !== payment.order.code) return NextResponse.json({ error: "بيانات الفاتورة لا تطابق الطلب." }, { status: 404 });
    const current = await db.order.findUnique({ where: { id: payment.orderId }, include: { items: true } });
    if (!current || current.status === OrderStatus.CANCELLED || current.paymentStatus === PaymentStatus.PAID) return NextResponse.json({ received: true, alreadyProcessed: true });
    if (String(verified.Invoice?.Status || "").toUpperCase() === "PAID" && transactionStatus === "SUCCESS") {
      const amountMinor = Math.round(Number(verified.Amount?.ValueInDisplayCurrency) * 10 ** currencyExponent(current.currency));
      if (verified.Amount?.DisplayCurrency !== current.currency || amountMinor !== current.totalMinor) return NextResponse.json({ error: "قيمة أو عملة العملية غير مطابقة للطلب." }, { status: 409 });
      await db.$transaction([
        db.order.update({ where: { id: current.id }, data: { paymentStatus: PaymentStatus.PAID, status: OrderStatus.CONFIRMED, paymentReference: paymentId } }),
        db.payment.update({ where: { orderId: current.id }, data: { status: PaymentStatus.PAID, rawStatus: "verified-myfatoorah-v3-webhook" } })
      ]);
      return NextResponse.json({ received: true, processed: true });
    }
    if (["FAILED", "CANCELED", "CANCELLED"].includes(transactionStatus) && current.status === OrderStatus.PLACED) {
      await db.$transaction(async tx => {
        for (const item of current.items) await tx.product.update({ where: { id: item.productId }, data: { stock: { increment: item.quantity } } });
        await tx.order.update({ where: { id: current.id }, data: { status: OrderStatus.CANCELLED, paymentStatus: PaymentStatus.FAILED } });
        await tx.payment.update({ where: { orderId: current.id }, data: { status: PaymentStatus.FAILED, rawStatus: `myfatoorah-${transactionStatus.toLowerCase()}` } });
      });
    }
    return NextResponse.json({ received: true, pending: true });
  } catch (error) { console.error("MyFatoorah webhook:", error); return NextResponse.json({ error: "تعذر معالجة إشعار MyFatoorah." }, { status: 500 }); }
}
