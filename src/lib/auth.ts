import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { db, databaseMode } from "@/lib/db";
import type { Role } from "@prisma/client";
const COOKIE = "souqna_session";
const DEMO_SESSION_SECRET = "souqna-demo-session-secret-set-SESSION_SECRET-to-replace-me";
function secret() {
  const value = process.env.SESSION_SECRET;
  if (value && value.length >= 32) return new TextEncoder().encode(value);
  // The public demo deployment runs on the bundled catalog, so sign-in still works
  // without a configured secret. Any real database must set SESSION_SECRET.
  if (databaseMode === "demo") {
    console.warn("SESSION_SECRET is not set; the demo deployment signs sessions with the built-in demo secret.");
    return new TextEncoder().encode(DEMO_SESSION_SECRET);
  }
  throw new Error("SESSION_SECRET must be set to at least 32 characters.");
}
export async function createSession(user: { id: string; role: Role }) {
  const token = await new SignJWT({ role: user.role }).setProtectedHeader({ alg: "HS256" }).setSubject(user.id).setIssuedAt().setExpirationTime("7d").sign(secret());
  const jar = await cookies();
  jar.set(COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 7 });
}
export async function clearSession() { const jar = await cookies(); jar.set(COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 }); }
export async function getCurrentUser() {
  const jar = await cookies(); const token = jar.get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    if (!payload.sub) return null;
    return await db.user.findUnique({ where: { id: payload.sub }, select: { id: true, name: true, email: true, phone: true, role: true, countryCode: true, preferredCurrency: true, isActive: true, store: { select: { id: true, name: true, slug: true, status: true } } } });
  } catch { return null; }
}
export async function requireUser(roles?: Role[]) {
  const user = await getCurrentUser();
  if (!user || !user.isActive) throw new Error("UNAUTHORIZED");
  if (roles && !roles.includes(user.role)) throw new Error("FORBIDDEN");
  return user;
}
