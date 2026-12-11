// Prepares the Postgres database during a Vercel build: creates the tables and
// fills in the starter catalog. Skipped when no Postgres URL is configured, so
// local builds without a database still work.
const { spawnSync } = require("node:child_process");

const url = process.env.DATABASE_URL || "";
if (!url.startsWith("postgres")) {
  console.log("setup-database: no Postgres DATABASE_URL, skipping.");
  process.exit(0);
}

// Preview deployments share the production database, and seeding them would
// rotate the catalog and the account passwords. Only production sets it up.
if (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== "production") {
  console.log(`setup-database: skipping for ${process.env.VERCEL_ENV}.`);
  process.exit(0);
}

function run(command, args, extraEnv = {}) {
  const result = spawnSync(command, args, { stdio: "inherit", env: { ...process.env, ...extraEnv } });
  if (result.status !== 0) {
    console.error(`setup-database: ${command} ${args.join(" ")} failed`);
    process.exit(result.status || 1);
  }
}

run("npx", ["prisma", "db", "push", "--skip-generate", "--accept-data-loss"]);

// A throwaway account created while testing registration; it has no place in the
// real catalog and this keeps it from coming back.
const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();
prisma.user.deleteMany({ where: { email: "qa.mariam@example.com" } })
  .then((result) => console.log(`setup-database: removed ${result.count} test account(s).`))
  .catch((error) => console.error("setup-database: cleanup failed", error))
  .finally(() => prisma.$disconnect());
run("npx", ["tsx", "prisma/seed.ts"], {
  ALLOW_CATALOG_SEED: "true",
  // The hosted storefront must not ship a known administrator password.
  SEED_ADMIN: process.env.VERCEL_ENV === "production" ? "false" : "true",
});
