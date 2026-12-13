import { config } from "dotenv";
config({ path: ".env.local" });
config();

async function main() {
  const { getDb, dbKind } = await import("../src/server/db/client");
  const { runMigrations } = await import("../src/server/db/migrate");
  const { seed, seedIfEmpty } = await import("../src/server/db/seed");
  console.log(`Seeding SYNTHETIC demo data into ${dbKind()} database…`);
  await runMigrations();
  const r = process.argv.includes("--if-empty") ? await seedIfEmpty(getDb()) : await seed(getDb());
  if (r) console.log("Seeded:", r);
  else console.log("Existing accounts found. Synthetic seed skipped.");
  process.exit(0);
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
