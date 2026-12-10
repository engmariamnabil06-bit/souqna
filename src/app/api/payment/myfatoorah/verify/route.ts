import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { verifyMyFatoorahPayment } from "@/lib/myfatoorah";
import { currencyExponent } from "@/lib/money";
import { OrderStatus, PaymentStatus } from "@prisma/client";
export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "سجّلي الدخول لمراجعة الطلب." }, { status: 401 });
    const paymentId = req.nextUrl.searchParams.get("paymentId") || "";
    const orderCode = req.nextUrl.searchParams.get("orderCode") || "";
    if (!/^\d{1,25}$/.test(paymentId) || !/^[A-Za-z0-9_-]{4,80}$/.test(orderCode)) {
      return NextResponse.json({ error: "رابط العودة لا يحتوي بيانات تحقق كافية." }, { status: 400 });
    }
    const order = await db.order.findFirst({ where: { code: orderCode, buyerId: user.id }, include: { payment: true, items: true } });
    if (!order || !order.payment || order.payment.provider !== "MYFATOORAH" || !order.payment.providerReference) {
      return NextResponse.json({ error: "الطلب أو فاتورة الدفع غير موجودين لهذا الحساب." }, { status: 404 });
    }
    const verified = await verifyMyFatoorahPayment(paymentId, order.countryCode);
    const invoiceId = String(verified.Invoice?.Id || "");
    if (!invoiceId || invoiceId !== order.payment.providerReference || String(verified.Transaction?.PaymentId || paymentId) !== paymentId) {
      return NextResponse.json({ error: "الفاتورة لا تطابق هذا الطلب أو الحساب." }, { status: 404 });
    }
    const amountMinor = Math.round(Number(verified.Amount?.ValueInDisplayCurrency) * 10 ** currencyExponent(order.currency));
    if (verified.Amount?.DisplayCurrency !== order.currency || !Number.isSafeInteger(amountMinor) || amountMinor !== order.totalMinor) {
      return NextResponse.json({ error: "قيمة أو عملة الفاتورة لا تطابق الطلب." }, { status: 409 });
    }
    const invoiceState = String(verified.Invoice?.Status || "").toUpperCase();
    const transactionState = String(verified.Transaction?.Status || "").toUpperCase();
    if (invoiceState !== "PAID" || transactionState !== "SUCCESS") {
      if (["FAILED", "CANCELED", "CANCELLED"].includes(transactionState) && order.status === OrderStatus.PLACED && order.paymentStatus !== PaymentStatus.PAID) {
        await db.$transaction(async tx => {
          const current = await tx.order.findUnique({ where: { id: order.id }, include: { items: true } });
          if (current && current.status === OrderStatus.PLACED && current.paymentStatus !== PaymentStatus.PAID) {
            for (const item of current.items) await tx.product.update({ where: { id: item.productId }, data: { stock: { increment: item.quantity } } });
            await tx.order.update({ where: { id: current.id }, data: { status: OrderStatus.CANCELLED, paymentStatus: PaymentStatus.FAILED } });
            await tx.payment.update({ where: { orderId: current.id }, data: { status: PaymentStatus.FAILED, rawStatus: `myfatoorah-${transactionState.toLowerCase()}` } });
          }
        });
        return NextResponse.json({ paid: false, status: transactionState, message: "لم يكتمل الدفع، وأُلغي الطلب وأُعيدت الكمية إلى المخزون." });
      }
      return NextResponse.json({ paid: false, status: transactionState || invoiceState || "PENDING", message: "لم يؤكد مزود الدفع نجاح العملية بعد. لا تعيدي الدفع الآن؛ يمكنك تحديث الحالة لاحقًا." });
    }
    await db.$transaction(async tx => {
      const current = await tx.order.findUnique({ where: { id: order.id } });
      if (!current) throw new Error("الطلب غير موجود.");
      if (current.status === OrderStatus.CANCELLED) throw new Error("وصل تأكيد دفع لطلب ملغى. يلزم تدخل الإدارة للتحقق من الاسترداد.");
      if (current.paymentStatus !== PaymentStatus.PAID) {
        await tx.order.update({ where: { id: order.id }, data: { paymentStatus: PaymentStatus.PAID, status: OrderStatus.CONFIRMED, paymentReference: paymentId } });
        await tx.payment.update({ where: { orderId: order.id }, data: { status: PaymentStatus.PAID, rawStatus: "verified-myfatoorah-v3", providerReference: invoiceId } });
      }
    });
    return NextResponse.json({ paid: true, orderCode: order.code, message: "تم تأكيد الدفع من مزود الدفع بنجاح، وطلبك قيد التجهيز." });
  } catch (error) {
    console.error("MyFatoorah verification:", error);
    return NextResponse.json({ error: "تعذر التحقق من الدفع الآن. لا تعيدي الدفع قبل مراجعة حالة الطلب." }, { status: 502 });
  }
}
