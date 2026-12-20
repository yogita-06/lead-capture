import fs from "node:fs";
import path from "node:path";
import { pgliteClient } from "./index";

let bootstrapPromise: Promise<void> | null = null;

export async function ensureDbReady(): Promise<void> {
  if (!pgliteClient) {
    return;
  }
  if (!bootstrapPromise) {
    bootstrapPromise = (async () => {
      const check = await pgliteClient.query<{ count: string }>(
        `SELECT count(*)::text AS count FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'rate_limit_buckets';`
      );
      if (Number(check.rows[0]?.count ?? 0) > 0) {
        return;
      }

      const drizzleDir = path.join(process.cwd(), "drizzle");
      if (!fs.existsSync(drizzleDir)) return;
      const sqlFiles = fs
        .readdirSync(drizzleDir)
        .filter((f) => f.endsWith(".sql"))
        .sort();

      for (const file of sqlFiles) {
        const rawSql = fs.readFileSync(path.join(drizzleDir, file), "utf8");
        const statements = rawSql
          .split("--> statement-breakpoint")
          .map((s) =>
            s
              .trim()
              .replace(/^CREATE TABLE "/i, 'CREATE TABLE IF NOT EXISTS "')
              .replace(/^CREATE INDEX "/i, 'CREATE INDEX IF NOT EXISTS "')
              .replace(/^CREATE UNIQUE INDEX "/i, 'CREATE UNIQUE INDEX IF NOT EXISTS "')
          )
          .filter(Boolean);
        for (const stmt of statements) {
          try {
            await pgliteClient.exec(stmt);
          } catch (err: unknown) {
            const code = (err as { code?: string })?.code;
            // Ignore already-exists errors (42P07 table/relation, 42710 constraint/object)
            if (code !== "42P07" && code !== "42710") {
              throw err;
            }
          }
        }
      }
    })();
  }
  return bootstrapPromise;
}

export function resetBootstrapCache(): void {
  bootstrapPromise = null;
}
