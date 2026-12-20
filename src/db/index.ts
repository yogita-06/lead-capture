import { drizzle as drizzleNeon } from "drizzle-orm/neon-serverless";
import { Pool } from "@neondatabase/serverless";
import { drizzle as drizzlePglite, type PgliteDatabase } from "drizzle-orm/pglite";
import { PGlite } from "@electric-sql/pglite";
import * as schema from "./schema";
import path from "node:path";
import fs from "node:fs";

export type AppDatabase = PgliteDatabase<typeof schema>;

const globalForDb = globalThis as unknown as {
  __leadpilotDb?: AppDatabase;
  __leadpilotPglite?: PGlite;
};

function createDb(): { db: AppDatabase; client?: PGlite } {
  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (databaseUrl && databaseUrl.length > 0) {
    const pool = new Pool({ connectionString: databaseUrl });
    const db = drizzleNeon(pool, { schema }) as unknown as AppDatabase;
    return { db };
  }

  const isBuild = process.env.NEXT_PHASE === "phase-production-build";
  const isTest = process.env.NODE_ENV === "test" || process.env.VITEST === "true";

  // Fail securely in production runtime if DATABASE_URL is missing
  if (
    process.env.NODE_ENV === "production" &&
    !isBuild &&
    !isTest &&
    process.env.ALLOW_LOCAL_PGLITE !== "true"
  ) {
    throw new Error(
      "FATAL: DATABASE_URL is required in production. Local PGlite filesystem fallback is disabled in production."
    );
  }

  if (isTest || isBuild) {
    const client = new PGlite("memory://");
    const db = drizzlePglite(client, { schema });
    return { db, client };
  }

  const dataDir = path.join(process.cwd(), ".data", "pglite");
  fs.mkdirSync(dataDir, { recursive: true });
  const client = new PGlite(dataDir);
  const db = drizzlePglite(client, { schema });
  return { db, client };
}

const initialized = createDb();
export const db: AppDatabase = globalForDb.__leadpilotDb ?? initialized.db;
export const pgliteClient: PGlite | undefined = globalForDb.__leadpilotPglite ?? initialized.client;

if (process.env.NODE_ENV !== "production") {
  globalForDb.__leadpilotDb = db;
  globalForDb.__leadpilotPglite = pgliteClient;
}
