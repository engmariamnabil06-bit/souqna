import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { Role, WalletType, LedgerKind } from "@prisma/client";
import { ARAB_CURRENCY_CODES } from "@/lib/arab-countries";

export async function POST(req: NextRequest) {
  try {
    const admin = await requireUser([Role.ADMIN]);
    const body = await req.json();
    const amountMinor = Number(body.amountMinor);
    const currency = String(body.currency || "").toUpperCase();
    const category = String(body.category || "OTHER");
    const note = String(body.note || "").trim().slice(0, 500);
    if (!Number.isSafeInteger(amountMinor) || amountMinor <= 0 || !ARAB_CURRENCY_CODES.has(currency) || !["PROVIDER_FEE", "TAX", "REFUND", "OPERATING_EXPENSE", "OTHER"].includes(category) || note.length < 8) {
      return NextResponse.json({ error: "أدخلي مبلغًا صحيحًا وعملة عربية وتصنيفًا وشرحًا للتسوية" }, { status: 400 });
    }
    const reference = `finance-adjustment:${randomUUID()}`;
    await db.$transaction(async tx => {
      const entry = await tx.ledgerEntry.create({ data: { walletType: WalletType.PLATFORM, kind: category === "REFUND" ? LedgerKind.REFUND : LedgerKind.ADJUSTMENT, amountMinor: -amountMinor, currency, reference, note: `${category}: ${note}` } });
      await tx.auditLog.create({ data: { actorId: admin.id, action: "PLATFORM_FINANCE_ADJUSTMENT", targetId: entry.id, detail: `${category} ${amountMinor} ${currency} — ${note}` } });
    });
    return NextResponse.json({ ok: true, message: "تم تسجيل التسوية وخصمها من الرصيد الدفتري لسوقنا." }, { status: 201 });
  } catch (e) { return NextResponse.json({ error: e instanceof Error ? e.message : "تعذر تسجيل التسوية" }, { status: 400 }); }
}
