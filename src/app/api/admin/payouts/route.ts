import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { walletBalance, reservePayout } from "@/lib/marketplace";
import { Role, WalletType, PayoutStatus, LedgerKind } from "@prisma/client";
import { ARAB_CURRENCY_CODES } from "@/lib/arab-countries";
export const runtime = "nodejs";

export async function GET() {
  try {
    await requireUser([Role.ADMIN]);
    const [payouts, ledger] = await Promise.all([
      db.payoutRequest.findMany({ select: { id:true, userId:true, walletType:true, amountMinor:true, currency:true, method:true, destinationMasked:true, status:true, providerReference:true, adminNote:true, requestedById:true, approvedById:true, paidById:true, createdAt:true, user: { select: { name: true, email: true, role: true } } }, orderBy: { createdAt: "desc" }, take: 150 }),
      db.ledgerEntry.findMany({ where: { walletType: WalletType.PLATFORM }, orderBy: { createdAt: "desc" }, take: 150 })
    ]);
    const currencies = [...new Set(ledger.map(x => x.currency))];
    const platformBalances = await Promise.all(currencies.map(async currency => ({ currency, availableMinor: await walletBalance(WalletType.PLATFORM, null, currency) })));
    return NextResponse.json({ payouts, ledger, platformBalances });
  } catch { return NextResponse.json({ error: "غير مسموح" }, { status: 403 }); }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await requireUser([Role.ADMIN]);
    const body = await req.json();
    const walletType = String(body.walletType || "PLATFORM") as WalletType;
    const amountMinor = Number(body.amountMinor);
    const currency = String(body.currency || "SDG").toUpperCase();
    const method = String(body.method || "BANK_TRANSFER");
    const destination = String(body.destination || "").trim();
    if (!Object.values(WalletType).includes(walletType) || !Number.isSafeInteger(amountMinor) || amountMinor <= 0 || !ARAB_CURRENCY_CODES.has(currency) || destination.length < 6 || !["BANK_TRANSFER", "LOCAL_WALLET", "MOBILE_WALLET"].includes(method)) {
      return NextResponse.json({ error: "راجعي مبلغ السحب والعملة العربية وطريقة وبيانات الاستلام." }, { status: 400 });
    }
    const userId: string | null = walletType === WalletType.PLATFORM ? null : String(body.userId || "");
    if (walletType !== WalletType.PLATFORM) {
      const account = await db.user.findUnique({ where: { id: userId! } });
      if (!account || (walletType === WalletType.SELLER && account.role !== Role.SELLER) || (walletType === WalletType.COURIER && account.role !== Role.COURIER)) return NextResponse.json({ error: "المستفيد غير صحيح" }, { status: 400 });
    }
    const payout = await reservePayout({ walletType, userId, amountMinor, currency, method, destination, requestedById: admin.id, adminNote: `طلبه ${admin.email}` });
    await db.auditLog.create({ data: { actorId: admin.id, action: "PAYOUT_REQUEST_CREATED", targetId: payout.id, detail: `${walletType} ${amountMinor} ${currency}` } });
    return NextResponse.json({ payout: { id: payout.id, status: payout.status, amountMinor: payout.amountMinor, currency, destinationMasked: payout.destinationMasked }, notice: "تم حجز الرصيد لطلب السحب. يلزم اعتماد منفصل ثم تنفيذ التحويل من حساب الشركة." }, { status: 201 });
  } catch (e) {
    const message = e instanceof Error && e.message === "INSUFFICIENT_BALANCE" ? "الرصيد المتاح لا يكفي بعد خصم طلبات السحب القائمة." : e instanceof Error ? e.message : "تعذر إنشاء طلب السحب";
    return NextResponse.json({ error: message }, { status: message.includes("الرصيد") ? 409 : 400 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const admin = await requireUser([Role.ADMIN]);
    const body = await req.json();
    const payoutId = String(body.payoutId || "");
    const status = String(body.status || "") as PayoutStatus;
    const reference = String(body.providerReference || "").trim();
    const note = String(body.adminNote || "").slice(0, 1000);
    if (
  status !== PayoutStatus.APPROVED &&
  status !== PayoutStatus.PAID &&
  status !== PayoutStatus.REJECTED
 ) {
  return NextResponse.json(
    { error: "حالة التسوية غير صالحة" },
    { status: 400 }
  );
  }

      if (!payoutId) {
      return NextResponse.json(
        { error: "رقم طلب السحب مطلوب" },
        { status: 400 }
      );
    }

    const payout = await db.payoutRequest.findUnique({
      where: { id: payoutId }
    });

    if (!payout) {
      return NextResponse.json(
        { error: "طلب السحب غير موجود" },
        { status: 404 }
      );
    }
    if (status === PayoutStatus.APPROVED && payout.status !== PayoutStatus.PENDING) return NextResponse.json({ error: "يمكن اعتماد الطلب المعلق فقط." }, { status: 409 });
    if (status === PayoutStatus.REJECTED && payout.status !== PayoutStatus.PENDING) return NextResponse.json({ error: "يمكن رفض الطلب المعلق فقط." }, { status: 409 });
    if (status === PayoutStatus.PAID && payout.status !== PayoutStatus.APPROVED) return NextResponse.json({ error: "يجب اعتماد طلب السحب أولًا." }, { status: 409 });
    if (status === PayoutStatus.APPROVED && payout.walletType === WalletType.PLATFORM && payout.requestedById === admin.id) return NextResponse.json({ error: "اعتماد سحب أرباح المنصة يتطلب مديرًا ماليًا آخر غير منشئ الطلب." }, { status: 403 });
    if (status === PayoutStatus.PAID && payout.walletType === WalletType.PLATFORM && payout.approvedById === admin.id) return NextResponse.json({ error: "تسجيل التحويل يتطلب مسؤولًا مختلفًا عن مسؤول الاعتماد." }, { status: 403 });
    if (status === PayoutStatus.PAID && reference.length < 4) return NextResponse.json({ error: "أدخلي رقم مرجع التحويل البنكي بعد تنفيذه فعليًا." }, { status: 400 });
    await db.$transaction(async tx => {
      const changed = await tx.payoutRequest.updateMany({ where: { id: payoutId, status: payout.status }, data: {
        status,
        ...(status === PayoutStatus.APPROVED ? { approvedById: admin.id } : {}),
        ...(status === PayoutStatus.PAID ? { paidById: admin.id, providerReference: reference } : {}),
        adminNote: note
      } });
      if (changed.count !== 1) throw new Error("تغيرت حالة طلب السحب. حدّثي الصفحة وحاولي مرة أخرى.");
      if (status === PayoutStatus.PAID) await tx.ledgerEntry.create({ data: { walletType: payout.walletType, walletOwnerId: payout.userId, kind: LedgerKind.PAYOUT, amountMinor: -payout.amountMinor, currency: payout.currency, reference: `payout:${payout.id}:paid`, note: `تحويل خارجي موثق بالمرجع ${reference}` } });
      await tx.auditLog.create({ data: { actorId: admin.id, action: `PAYOUT_${status}`, targetId: payout.id, detail: reference ? `مرجع التحويل: ${reference}` : note } });
    }, { isolationLevel: "Serializable" });
    return NextResponse.json({ ok: true, notice: status === PayoutStatus.PAID ? "سُجل التحويل الخارجي بعد إدخال مرجعه. سوقنا لا يرسل الأموال إلى البنك دون تفعيل مزود تحويل معتمد." : "تم تحديث طلب السحب." });
  } catch (e) { return NextResponse.json({ error: e instanceof Error ? e.message : "تعذر تحديث التسوية" }, { status: 400 }); }
}
