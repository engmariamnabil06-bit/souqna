import { NextResponse } from "next/server";
import { db, databaseMode } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await db.$queryRaw`SELECT 1`;
    return NextResponse.json({
      status: "ok",
      database: "connected",
      databaseMode,
      environment: process.env.NODE_ENV || "development",
      time: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Souqna health check failed:", error);
    return NextResponse.json({
      status: "error",
      database: "unavailable",
      hint: "Run npm run db:generate and npm run db:push from the folder containing package.json.",
    }, { status: 503 });
  }
}
