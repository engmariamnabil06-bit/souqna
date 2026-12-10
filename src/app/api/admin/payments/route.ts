import { settleDeliveredOrder } from "@/lib/marketplace";
import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { Role, PaymentStatus } from "@prisma/client";
export async function GET() {
  try { await requireUser([Role.ADMIN]); const orders = await db.order.findMany({ where: { status: { not: "CANCELLED" }, OR: [{ paymentStatus: PaymentStatus.REVIEW }, { paymentStatus: PaymentStatus.COD_PENDING, status: "DELIVERED" }] }, include: { buyer: { select: { name: true, email: true } } }, orderBy: { createdAt: "asc" }, take: 100 }); return NextResponse.json({ orders }); }
  catch { return NextResponse.json({ error: "غير مسموح" }, { status: 403 }); }
}
export async function PATCH(req: NextRequest) {
  try {
    await requireUser([Role.ADMIN]);
    const body = await req.json();
    const orderId = String(body.orderId || "");
    const status = String(body.status || "") as PaymentStatus;
    if (status !== PaymentStatus.PAID && status !== PaymentStatus.FAILED) {
  return NextResponse.json(
    { error: "الحالة غير مسموح بها" },
    { status: 400 }
    );
   }
    const order = await db.order.findUnique({ where: { id: orderId } });
    if (!order) return NextResponse.json({ error: "الطلب غير موجود" }, { status: 404 });
    if (order.status === "CANCELLED") return NextResponse.json({ error: "هذا الطلب ملغى بالفعل ولا يمكن تأكيد تحصيله." }, { status: 409 });
    const manualTransfer = order.paymentMethod === "BANK_TRANSFER" && order.paymentStatus === PaymentStatus.REVIEW;
    const deliveredCod = order.paymentMethod === "COD" && order.paymentStatus === PaymentStatus.COD_PENDING && order.status === "DELIVERED";
    if (!manualTransfer && !deliveredCod) return NextResponse.json({ error: "المراجعة متاحة للتحويلات المعلقة أو مبالغ الدفع عند الاستلام بعد التسليم فقط." }, { status: 409 });
    if (deliveredCod && status === PaymentStatus.FAILED) return NextResponse.json({ error: "لا ترفضي تحصيل الدفع بعد التسليم. افتحي حالة نزاع/تحصيل متأخر بدل تغيير سجل النقد." }, { status: 409 });
    await db.$transaction(async tx => {
      const current = await tx.order.findUnique({ where: { id: orderId }, include: { items: true } });
      if (!current) throw new Error("الطلب غير موجود.");
      if (status === PaymentStatus.FAILED) {
        if (!manualTransfer || current.paymentStatus !== PaymentStatus.REVIEW || current.status !== "PLACED") {
          throw new Error("لا يمكن رفض هذا التحويل بعد بدء تجهيز الطلب.");
        }
        for (const item of current.items) {
          await tx.product.update({ where: { id: item.productId }, data: { stock: { increment: item.quantity } } });
        }
        await tx.order.update({ where: { id: orderId }, data: { paymentStatus: PaymentStatus.FAILED, status: "CANCELLED" } });
      } else {
        await tx.order.update({ where: { id: orderId }, data: {
          paymentStatus: PaymentStatus.PAID,
          ...(deliveredCod ? { paymentReference: current.paymentReference || "COD-COLLECTED-ADMIN-RECONCILED" } : {}),
          ...(manualTransfer && current.status === "PLACED" ? { status: "CONFIRMED" } : {})
        } });
      }
      await tx.payment.update({ where: { orderId }, data: { status, rawStatus: deliveredCod ? "admin-confirmed-cod-cash" : status === PaymentStatus.PAID ? "admin-reviewed-bank-transfer" : "admin-rejected-bank-transfer" } });
    });
    if (status === PaymentStatus.PAID && order.status === "DELIVERED") await settleDeliveredOrder(orderId);
    return NextResponse.json({ ok: true, message: deliveredCod ? "تم تأكيد استلام المبلغ من العميل. سجّلي توريد المندوب للنقد إلى الشركة في قسم تسويات الدفع عند الاستلام." : status === PaymentStatus.FAILED ? "تم رفض التحويل وإلغاء الطلب وإرجاع الكمية للمخزون." : "تم تأكيد التحويل ونقل الطلب إلى مرحلة التجهيز." });
  } catch { return NextResponse.json({ error: "غير مسموح أو تعذر تحديث الدفع" }, { status: 403 }); }
}
