import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { Role } from "@prisma/client";

export async function GET() {
  try {
    const user = await requireUser();
    const tickets = await db.supportTicket.findMany({
      where: user.role === Role.ADMIN ? {} : { userId: user.id },
      include: { user: { select: { id: true, name: true, email: true, countryCode: true } } },
      orderBy: { createdAt: "desc" }, take: 100
    });
    return NextResponse.json({ tickets });
  } catch { return NextResponse.json({ error: "سجلي الدخول لعرض طلبات الدعم." }, { status: 401 }); }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser();
    const body = await req.json();
    const subject = String(body.subject || "").trim().slice(0, 120);
    const message = String(body.message || "").trim().slice(0, 3000);
    if (subject.length < 4 || message.length < 10) return NextResponse.json({ error: "اكتبي عنوانًا واضحًا ورسالة من 10 أحرف على الأقل." }, { status: 400 });
    const active = await db.supportTicket.count({ where: { userId: user.id, status: { in: ["OPEN", "IN_PROGRESS"] } } });
    if (active >= 5) return NextResponse.json({ error: "لديك 5 طلبات دعم مفتوحة. تابعي الطلبات الحالية أولًا." }, { status: 429 });
    const ticket = await db.supportTicket.create({ data: { userId: user.id, subject, message } });
    return NextResponse.json({ ok: true, ticket, message: "تم إرسال طلبك إلى فريق سوقنا." }, { status: 201 });
  } catch { return NextResponse.json({ error: "تعذر إرسال طلب الدعم." }, { status: 400 }); }
}
