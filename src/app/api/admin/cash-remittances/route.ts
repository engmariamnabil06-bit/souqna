import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { Role, PaymentMethod, PaymentStatus, OrderStatus } from "@prisma/client";
import { settleDeliveredOrder } from "@/lib/marketplace";

export async function GET() {
  try {
    await requireUser([Role.ADMIN]);
    const orders = await db.order.findMany({
      where: { paymentMethod: PaymentMethod.COD, paymentStatus: PaymentStatus.PAID, status: OrderStatus.DELIVERED, courierId: { not: null }, cashRemittedAt: null },
      include: { courier: { select: { id: true, name: true, phone: true } }, buyer: { select: { name: true } } },
      orderBy: { deliveredAt: "asc" }, take: 150
    });
    return NextResponse.json({ orders });
  } catch { return NextResponse.json({ error: "غير مسموح" }, { status: 403 }); }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await requireUser([Role.ADMIN]);
    const body = await req.json();
    const orderId = String(body.orderId || "");
    const reference = String(body.reference || "").trim().slice(0, 120);
    if (!orderId || reference.length < 4) return NextResponse.json({ error: "أدخلي مرجع إيصال توريد النقد" }, { status: 400 });
    const order = await db.order.findUnique({ where: { id: orderId } });
    if (!order || order.paymentMethod !== PaymentMethod.COD || order.paymentStatus !== PaymentStatus.PAID || order.status !== OrderStatus.DELIVERED || !order.courierId) {
      return NextResponse.json({ error: "الطلب لا يطابق شروط تسوية نقد الدفع عند الاستلام" }, { status: 409 });
    }
    if (!order.cashRemittedAt) {
      await db.$transaction(async tx => {
        const changed = await tx.order.updateMany({ where: { id: orderId, cashRemittedAt: null, paymentStatus: PaymentStatus.PAID, status: OrderStatus.DELIVERED }, data: { cashRemittedAt: new Date(), cashRemittanceReference: reference, cashRemittedById: admin.id } });
        if (changed.count !== 1) throw new Error("تغيرت حالة الطلب. حدّثي الصفحة وحاولي مرة أخرى.");
        await tx.auditLog.create({ data: { actorId: admin.id, action: "COD_CASH_REMITTED", targetId: orderId, detail: `Cash remittance confirmed. Reference: ${reference}` } });
      });
    }
    // Retriable/idempotent: if ledger posting previously failed after remittance was recorded, a repeat call safely completes it.
    await settleDeliveredOrder(orderId);
    return NextResponse.json({ ok: true, message: "تم تسجيل توريد النقد، وأصبحت مستحقات الطلب قابلة للتسوية." });
  } catch (e) { return NextResponse.json({ error: e instanceof Error ? e.message : "تعذر تسجيل التوريد" }, { status: 400 }); }
}
