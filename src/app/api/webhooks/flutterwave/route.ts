import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { verifyFlutterwaveTransaction } from "@/lib/flutterwave";
import { PaymentStatus, OrderStatus } from "@prisma/client";
export const runtime = "nodejs";
export async function POST(req: NextRequest) {
  const webhookHash = process.env.FLW_WEBHOOK_HASH;
  const supplied = req.headers.get("verif-hash");
  if (!webhookHash || !supplied || supplied !== webhookHash) return NextResponse.json({ error: "Invalid webhook signature" }, { status: 401 });
  try {
    const event = await req.json(); const txId = String(event?.data?.id || ""); if (!txId) return NextResponse.json({ received: true });
    const verified = await verifyFlutterwaveTransaction(txId);
    if (verified.status !== "successful") return NextResponse.json({ received: true, ignored: true });
    const order = await db.order.findUnique({ where: { code: String(verified.tx_ref) } });
    if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });
    const amountMajor = Number(verified.amount); const exponent = order.currency === "JPY" ? 0 : ["KWD","BHD","OMR","JOD","TND"].includes(order.currency) ? 3 : 2; const paidMinor = Math.round(amountMajor * (10 ** exponent));
    if (verified.currency !== order.currency || paidMinor !== order.totalMinor) return NextResponse.json({ error: "Amount/currency mismatch" }, { status: 409 });
    await db.$transaction([db.order.update({ where: { id: order.id }, data: { paymentStatus: PaymentStatus.PAID, status: OrderStatus.CONFIRMED, paymentReference: String(txId) } }), db.payment.update({ where: { orderId: order.id }, data: { status: PaymentStatus.PAID, providerReference: String(txId), rawStatus: "verified-webhook" } })]);
    return NextResponse.json({ received: true });
  } catch (e) { console.error("Flutterwave webhook:",e); return NextResponse.json({ error: "Webhook processing failed" }, { status: 500 }); }
}
