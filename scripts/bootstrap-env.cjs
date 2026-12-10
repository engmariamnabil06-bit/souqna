
const fs = require("node:fs");
const crypto = require("node:crypto");
const path = require("node:path");

const envPath = path.join(process.cwd(), ".env");
const examplePath = path.join(process.cwd(), ".env.example");

if (!fs.existsSync(envPath)) {
  if (!fs.existsSync(examplePath)) throw new Error(".env.example is missing.");
  fs.copyFileSync(examplePath, envPath);
  console.log("Created .env from .env.example");
}

let content = fs.readFileSync(envPath, "utf8");
function ensureSecret(key) {
  const pattern = new RegExp(`^${key}=(.*)$`, "m");
  const match = content.match(pattern);
  const existing = match ? match[1].trim().replace(/^['"]|['"]$/g, "") : "";
  if (!existing || existing.includes("REPLACE_WITH") || existing.length < 32) {
    const value = crypto.randomBytes(48).toString("base64url");
    if (match) content = content.replace(pattern, `${key}="${value}"`);
    else content += `\n${key}="${value}"\n`;
    console.log(`Generated a local secret for ${key}`);
  }
}

ensureSecret("SESSION_SECRET");
ensureSecret("PAYOUT_ENCRYPTION_KEY");
if (!/^DATABASE_URL=/m.test(content)) content += '\nDATABASE_URL="file:./dev.db"\n';
if (!/^NEXT_PUBLIC_SITE_URL=/m.test(content)) content += '\nNEXT_PUBLIC_SITE_URL="http://localhost:3000"\n';
fs.writeFileSync(envPath, content, { encoding: "utf8", mode: 0o600 });
console.log("Local environment is ready. Keep .env private and never upload it to GitHub.");
