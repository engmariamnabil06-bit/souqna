// Prepares the Postgres database during a Vercel build: creates the tables and
// fills in the starter catalog. Skipped when no Postgres URL is configured, so
// local builds without a database still work.
const { spawnSync } = require("node:child_process");

const url = process.env.DATABASE_URL || "";
if (!url.startsWith("postgres")) {
  console.log("setup-database: no Postgres DATABASE_URL, skipping.");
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
run("npx", ["tsx", "prisma/seed.ts"], {
  ALLOW_CATALOG_SEED: "true",
  // The hosted storefront must not ship a known administrator password.
  SEED_ADMIN: process.env.VERCEL_ENV === "production" ? "false" : "true",
});
