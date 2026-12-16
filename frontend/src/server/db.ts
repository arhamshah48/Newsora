import postgres from "postgres";
import { config } from "./config";

/**
 * One small pool per server instance. `prepare: false` keeps it compatible with transaction-mode
 * poolers (Supabase Supavisor on port 6543). Every query uses bound parameters.
 */
const g = globalThis as unknown as { __wnpSql?: postgres.Sql };

export function sql(): postgres.Sql {
  if (!g.__wnpSql) {
    if (!config.databaseUrl) throw new Error("DATABASE_URL is not configured");
    g.__wnpSql = postgres(config.databaseUrl, {
      max: Number(process.env.DATABASE_POOL_SIZE ?? 5),
      prepare: false,
      idle_timeout: 20,
      connect_timeout: 15,
      ssl: /localhost|127\.0\.0\.1/.test(config.databaseUrl) ? false : "require",
      types: { bigint: { to: 20, from: [20], serialize: (x: number) => String(x), parse: (x: string) => Number(x) } },
      connection: { search_path: "wnp" },
      transform: { undefined: null },
    });
  }
  return g.__wnpSql;
}

export type Sql = postgres.Sql;
