import { PrismaClient } from "@prisma/client";

/**
 * The database is Postgres, so DATABASE_URL has to point at it. On Vercel it is
 * provided by the project's Postgres integration; locally, copy it into .env.
 */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };
export const db = globalForPrisma.prisma ?? new PrismaClient({ log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"] });
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
