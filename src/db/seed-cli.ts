import { seedDemoWorkspace } from "./seed";

async function main() {
  console.log("Seeding LeadPilot AI demo workspace...");
  const res = await seedDemoWorkspace();
  console.log("Seed complete:", res);
  process.exit(0);
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
