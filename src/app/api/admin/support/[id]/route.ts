import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { Role, SupportStatus } from "@prisma/client";
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requireUser([Role.ADMIN]);
    const { id } = await params;
    const body = await req.json();
    const status = String(body.status || "") as SupportStatus;
    const adminNote = String(body.adminNote || "").trim().slice(0, 1500);
    if (!Object.values(SupportStatus).includes(status)) return NextResponse.json({ error: "حالة غير صالحة" }, { status: 400 });
    const ticket = await db.supportTicket.update({ where: { id }, data: { status, adminNote } });
    await db.auditLog.create({ data: { actorId: admin.id, action: "SUPPORT_TICKET_UPDATED", targetId: id, detail: `Status: ${status}; Note: ${adminNote}` } });
    return NextResponse.json({ ticket });
  } catch { return NextResponse.json({ error: "تعذر تحديث طلب الدعم" }, { status: 400 }); }
}
