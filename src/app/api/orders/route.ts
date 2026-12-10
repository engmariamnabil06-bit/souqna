import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { Role, OrderStatus, PaymentStatus } from "@prisma/client";
import { settleDeliveredOrder } from "@/lib/marketplace";
export const runtime = "nodejs";
export async function GET() {
  try {
    const user = await requireUser();
    const where = user.role === Role.ADMIN ? {} : user.role === Role.COURIER ? { courierId: user.id } : user.role === Role.SELLER ? { items: { some: { sellerId: user.id } } } : { buyerId: user.id };
    const orders = await db.order.findMany({ where, include: { buyer: { select: { name: true, phone: true } }, courier: { select: { name: true, phone: true } }, items: { ...(user.role === Role.SELLER ? { where: { sellerId: user.id } } : {}), include: { seller: { select: { name: true } } } }, payment: true }, orderBy: { createdAt: "desc" }, take: 100 });
    return NextResponse.json({ orders });
  } catch { return NextResponse.json({ error: "سجلي الدخول" }, { status: 401 }); }
}
export async function PATCH(req: NextRequest) {
  try {
    const user = await requireUser([Role.ADMIN, Role.COURIER, Role.SELLER, Role.CUSTOMER]); const body = await req.json(); const orderId = String(body.orderId || "");
    if (user.role === Role.ADMIN && body.courierId) {
      const courier = await db.user.findFirst({ where: { id: String(body.courierId), role: Role.COURIER, isActive: true } });
      const targetOrder = await db.order.findUnique({ where: { id: orderId } });
      if (!courier || !targetOrder || courier.countryCode !== targetOrder.countryCode) return NextResponse.json({ error: "المندوب غير معتمد أو لا يغطي بلد الطلب" }, { status: 400 });
      const assigned = await db.order.update({ where: { id: orderId }, data: { courierId: courier.id } });
      return NextResponse.json({ order: assigned });
    }
    const status = String(body.status || "") as OrderStatus;
    if (!Object.values(OrderStatus).includes(status)) return NextResponse.json({ error: "حالة طلب غير صحيحة" }, { status: 400 });
    const order = await db.order.findUnique({ where: { id: orderId } }); if (!order) return NextResponse.json({ error: "الطلب غير موجود" }, { status: 404 });
    if (user.role === Role.COURIER && order.courierId !== user.id) return NextResponse.json({ error: "هذا الطلب غير مسند إليك" }, { status: 403 });
    if (user.role === Role.SELLER && !(await db.orderItem.count({ where: { orderId, sellerId: user.id } }))) return NextResponse.json({ error: "هذا الطلب لا يخص متجرك" }, { status: 403 });
    if (user.role === Role.CUSTOMER && order.buyerId !== user.id) return NextResponse.json({ error: "هذا الطلب لا يخص حسابك" }, { status: 403 });
    const sellerAllowed: Record<string, string[]> = { CONFIRMED: ["PROCESSING"], PROCESSING: ["READY_FOR_PICKUP"] };
    const courierAllowed: Record<string, string[]> = { READY_FOR_PICKUP: ["IN_DELIVERY"], IN_DELIVERY: ["DELIVERED"] };
    const customerAllowed: Record<string, string[]> = { PLACED: ["CANCELLED"] };
    if (status === OrderStatus.CONFIRMED && order.paymentStatus !== PaymentStatus.PAID && order.paymentStatus !== PaymentStatus.COD_PENDING) {
      return NextResponse.json({ error: "لا يمكن تأكيد تجهيز الطلب قبل التحقق من الدفع أو اختيار الدفع عند الاستلام." }, { status: 409 });
    }
    if (user.role === Role.SELLER && order.paymentStatus !== PaymentStatus.PAID && order.paymentStatus !== PaymentStatus.COD_PENDING) {
      return NextResponse.json({ error: "لا يمكن بدء التجهيز قبل تأكيد الدفع." }, { status: 409 });
    }
    if (user.role === Role.SELLER && !sellerAllowed[order.status]?.includes(status)) return NextResponse.json({ error: "لا يمكن لمتجرك الانتقال إلى هذه الحالة" }, { status: 409 });
    if (user.role === Role.COURIER && !courierAllowed[order.status]?.includes(status)) return NextResponse.json({ error: "لا يمكن الانتقال إلى هذه الحالة" }, { status: 409 });
    if (user.role === Role.COURIER && status === OrderStatus.DELIVERED && order.paymentMethod !== "COD" && order.paymentStatus !== PaymentStatus.PAID) {
      return NextResponse.json({ error: "لا يمكن تسليم طلب غير مدفوع. راجعي الدفع أولًا." }, { status: 409 });
    }
    if (user.role === Role.CUSTOMER && (!customerAllowed[order.status]?.includes(status) || order.paymentStatus === PaymentStatus.PAID)) return NextResponse.json({ error: "لا يمكن إلغاء الطلب بعد بدء التجهيز أو تأكيد الدفع" }, { status: 409 });
    if (status === "CANCELLED" && order.paymentStatus === PaymentStatus.PAID) return NextResponse.json({ error: "الطلب مدفوع. نفّذي الاسترداد لدى مزود الدفع أولًا؛ الاسترداد المالي الآلي غير مفعّل في هذه النسخة." }, { status: 409 });
    if (
  status === "CANCELLED" &&
  (
    order.status === OrderStatus.READY_FOR_PICKUP ||
    order.status === OrderStatus.IN_DELIVERY ||
    order.status === OrderStatus.DELIVERED
  )
) {
  return NextResponse.json(
    {
      error: "لا يمكن إلغاء طلب خرج للتوصيل أو تم تسليمه. افتحي طلب إرجاع/نزاع مع الإدارة."
    },
    { status: 409 }
  );
}
    const codCollected = body.codCollected === true && order.paymentMethod === "COD" && status === "DELIVERED" && (user.role === Role.COURIER || user.role === Role.ADMIN);
    const updated = await db.$transaction(async tx => {
      if (status === "CANCELLED" && order.status !== "CANCELLED") {
        const items = await tx.orderItem.findMany({ where: { orderId } });
        for (const item of items) await tx.product.update({ where: { id: item.productId }, data: { stock: { increment: item.quantity } } });
      }
      const result = await tx.order.update({ where: { id: orderId }, data: { status, ...(status === "DELIVERED" ? { deliveredAt: new Date(), ...(codCollected ? { paymentStatus: PaymentStatus.PAID, paymentReference: `COD-COLLECTED:${user.id}` } : {}) } : {}) } });
      if (status === OrderStatus.CANCELLED && order.paymentStatus !== PaymentStatus.PAID) {
        await tx.payment.updateMany({ where: { orderId }, data: { status: PaymentStatus.FAILED, rawStatus: "order-cancelled-before-payment" } });
      }
      if (codCollected) {
        await tx.payment.update({ where: { orderId }, data: { status: PaymentStatus.PAID, rawStatus: "cash-collected-at-delivery" } });
        await tx.auditLog.create({ data: { actorId: user.id, action: "COD_CASH_COLLECTED", targetId: orderId, detail: `Cash collected at delivery by ${user.role}` } });
      }
      return result;
    });
    if (status === "DELIVERED" && (updated.paymentStatus === PaymentStatus.PAID || codCollected)) await settleDeliveredOrder(orderId);
    return NextResponse.json({ order: updated });
  } catch (e) { return NextResponse.json({ error: e instanceof Error ? e.message : "تعذر تحديث الطلب" }, { status: 400 }); }
}
