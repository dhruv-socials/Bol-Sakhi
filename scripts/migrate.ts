import { config } from "dotenv";
config({ path: ".env.local" });
config();

async function main() {
  const { runMigrations } = await import("../src/server/db/migrate");
  const { dbKind } = await import("../src/server/db/client");
  console.log(`Applying migrations to ${dbKind()} database…`);
  await runMigrations();
  console.log("Migrations applied.");
  process.exit(0);
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
