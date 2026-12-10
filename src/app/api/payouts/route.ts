import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { walletBalance, reservePayout } from "@/lib/marketplace";
import { Role, WalletType } from "@prisma/client";
import { ARAB_CURRENCY_CODES } from "@/lib/arab-countries";
export const runtime = "nodejs";

export async function GET() {
  try {
    const user = await requireUser([Role.SELLER, Role.COURIER]);
    const walletType = user.role === Role.SELLER ? WalletType.SELLER : WalletType.COURIER;
    const [entries, payouts] = await Promise.all([
      db.ledgerEntry.findMany({ where: { walletType, walletOwnerId: user.id }, orderBy: { createdAt: "desc" }, take: 100 }),
      db.payoutRequest.findMany({ where: { userId: user.id }, select: { id:true, amountMinor:true, currency:true, method:true, destinationMasked:true, status:true, createdAt:true, providerReference:true }, orderBy: { createdAt: "desc" } })
    ]);
    const balances = await Promise.all([...new Set(entries.map(x => x.currency))].map(async currency => ({ currency, availableMinor: await walletBalance(walletType, user.id, currency) })));
    return NextResponse.json({ entries, payouts, balances });
  } catch { return NextResponse.json({ error: "يلزم تسجيل الدخول بحساب تاجر أو مندوب" }, { status: 401 }); }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser([Role.SELLER, Role.COURIER]);
    const walletType = user.role === Role.SELLER ? WalletType.SELLER : WalletType.COURIER;
    const body = await req.json();
    const amountMinor = Number(body.amountMinor);
    const currency = String(body.currency || user.preferredCurrency).toUpperCase();
    const method = String(body.method || "BANK_TRANSFER");
    const destination = String(body.destination || "").trim();
    if (!Number.isSafeInteger(amountMinor) || amountMinor <= 0 || !ARAB_CURRENCY_CODES.has(currency) || currency !== user.preferredCurrency || destination.length < 6 || !["BANK_TRANSFER", "LOCAL_WALLET", "MOBILE_WALLET"].includes(method)) {
      return NextResponse.json({ error: "أدخلي مبلغًا صحيحًا ووسيلة استلام صالحة بعملة بلد حسابك." }, { status: 400 });
    }
    const payout = await reservePayout({ walletType, userId: user.id, amountMinor, currency, method, destination, requestedById: user.id });
    return NextResponse.json({ payout: { id: payout.id, status: payout.status, amountMinor: payout.amountMinor, currency, destinationMasked: payout.destinationMasked }, message: "تم حجز الرصيد وإرسال طلب السحب للإدارة." }, { status: 201 });
  } catch (e) {
    const message = e instanceof Error && e.message === "INSUFFICIENT_BALANCE" ? "المبلغ أكبر من رصيدك المتاح بعد حجز طلبات السحب القائمة." : e instanceof Error ? e.message : "تعذر إنشاء طلب السحب";
    return NextResponse.json({ error: message }, { status: message.includes("الرصيد") ? 409 : 400 });
  }
}
