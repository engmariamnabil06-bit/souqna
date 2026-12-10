import { NextResponse } from "next/server";
export function jsonError(message: string, status = 400) { return NextResponse.json({ error: message }, { status }); }
export function authError(error: unknown) {
  const msg = error instanceof Error ? error.message : "حدث خطأ غير متوقع";
  if (msg === "UNAUTHORIZED") return jsonError("يجب تسجيل الدخول أولًا", 401);
  if (msg === "FORBIDDEN") return jsonError("ليس لديك صلاحية لتنفيذ هذا الإجراء", 403);
  return jsonError(msg, 400);
}
