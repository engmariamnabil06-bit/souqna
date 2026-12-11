import { PrismaClient } from "@prisma/client";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

/**
 * Souqna stores its data in SQLite. Hosts such as Vercel ship the app with a
 * read-only filesystem, so a database file kept inside the project can be read
 * but never opened for writing. When no writable SQLite file is configured we
 * copy the bundled demo database into the writable temp directory and point
 * Prisma there. A configured non-file DATABASE_URL (for example Postgres)
 * always wins and is left untouched.
 */
const BUNDLED_DEMO_DATABASE = path.join(process.cwd(), "prisma", "demo.db");
const RUNTIME_DATABASE = path.join(os.tmpdir(), "souqna", "app.db");

function sqliteFilePath(url: string) {
  const raw = url.slice("file:".length);
  return path.isAbsolute(raw) ? raw : path.join(process.cwd(), "prisma", raw);
}

function isWritableFile(file: string) {
  try {
    fs.accessSync(file, fs.constants.R_OK | fs.constants.W_OK);
    return true;
  } catch {
    return false;
  }
}

function installBundledDatabase() {
  try {
    fs.mkdirSync(path.dirname(RUNTIME_DATABASE), { recursive: true });
    if (!fs.existsSync(RUNTIME_DATABASE)) fs.copyFileSync(BUNDLED_DEMO_DATABASE, RUNTIME_DATABASE);
    return `file:${RUNTIME_DATABASE}`;
  } catch (error) {
    console.error("Souqna could not install the bundled demo database:", error);
    return null;
  }
}

function resolveDatabase(): { url?: string; mode: "configured" | "demo" } {
  const configured = process.env.DATABASE_URL?.trim();
  if (configured && !configured.startsWith("file:")) return { url: configured, mode: "configured" };
  if (configured) {
    const file = sqliteFilePath(configured);
    if (fs.existsSync(file) && isWritableFile(file)) return { url: configured, mode: "configured" };
  }
  if (fs.existsSync(BUNDLED_DEMO_DATABASE)) {
    const url = installBundledDatabase();
    if (url) {
      console.warn("Souqna is serving the bundled demo catalog from the writable temp directory. Set DATABASE_URL to a persistent database to keep changes.");
      return { url, mode: "demo" };
    }
  }
  return { url: configured, mode: "configured" };
}

const resolved = resolveDatabase();
if (resolved.url) process.env.DATABASE_URL = resolved.url;

/** "demo" means the bundled catalog is being served from the temp directory, so nothing written to it survives a restart. */
export const databaseMode = resolved.mode;

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };
export const db = globalForPrisma.prisma ?? new PrismaClient({ log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"] });
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
