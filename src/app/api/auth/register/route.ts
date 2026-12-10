import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { createSession } from "@/lib/auth";
import { registerSchema } from "@/lib/validators";
export const runtime = "nodejs";
export async function POST(req: NextRequest) {
  try {
    const parsed = registerSchema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || "بيانات غير صحيحة" }, { status: 400 });
    const { name, email, password, phone, countryCode, preferredCurrency } = parsed.data;
    const { requestedRole, storeName } = parsed.data;
    const exists = await db.user.findFirst({ where: { OR: [{ email: email.toLowerCase() }, ...(phone ? [{ phone }] : [])] } });
    if (exists) return NextResponse.json({ error: "البريد الإلكتروني أو الهاتف مسجل بالفعل" }, { status: 409 });
    const passwordHash = await bcrypt.hash(password, 12);
    const user = await db.user.create({ data: { name, email: email.toLowerCase(), passwordHash, phone: phone || null, countryCode, preferredCurrency, role: requestedRole, ...(requestedRole === "COURIER" ? { isActive: false } : {}), ...(requestedRole === "SELLER" ? { store: { create: { name: (storeName || `${name} Store`).trim(), slug: `${email.toLowerCase().split("@")[0].replace(/[^a-z0-9]+/g,"-")}-${Math.random().toString(36).slice(2,6)}`, countryCode, status: "PENDING" } } } : {}) } });
    if (user.role !== "COURIER") await createSession(user);
    return NextResponse.json({ user: { id: user.id, name: user.name, email: user.email, role: user.role }, pendingApproval: user.role === "COURIER" }, { status: 201 });
  } catch (e) { console.error(e); return NextResponse.json({ error: "تعذر إنشاء الحساب" }, { status: 500 }); }
}
