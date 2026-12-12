/**
 * Vercel build (runs on Vercel with the production env; keys never leave Vercel):
 *  1. prisma generate
 *  2. production only: add new tables/columns (prisma db push WITHOUT --accept-data-loss,
 *     so anything destructive FAILS the build and the old version stays live)
 *  3. production only: re-lock every table from Supabase's public API (idempotent)
 *  4. production only: make sure the DDA Studio course exists as a DRAFT (idempotent)
 *  5. next build
 */
import { execSync } from "node:child_process";

const run = (cmd) => {
  console.log(`\n▶ ${cmd}`);
  execSync(cmd, { stdio: "inherit" });
};
const prod = process.env.VERCEL_ENV === "production";

run("npx prisma generate");
if (prod && process.env.DATABASE_URL) {
  run("npx prisma db push --skip-generate");
  run("npx prisma db execute --file scripts/supabase-lockdown.sql --schema prisma/schema.prisma");
  run("npx tsx scripts/setup-academy-course.mts");
} else {
  console.log(`(skipping database steps: VERCEL_ENV=${process.env.VERCEL_ENV ?? "local"})`);
}
run("npx next build");
