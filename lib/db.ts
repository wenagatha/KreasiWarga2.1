import { Pool, types, type QueryResultRow } from "pg";

const globalForPool = globalThis as typeof globalThis & {
  kreasiWargaPool?: Pool;
};

types.setTypeParser(20, (value) => {
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed)) {
    throw new RangeError("A database bigint exceeded JavaScript's safe integer range.");
  }
  return parsed;
});
types.setTypeParser(1114, (value) => value);

function createPool(): Pool {
  const connectionString = process.env.DB_URL ?? process.env.DATABASE_URL;
  const schema = process.env.DB_SCHEMA ?? "public";
  const timezone = process.env.DB_TIMEZONE ?? process.env.APP_TIMEZONE ?? "Asia/Jakarta";
  const sslMode = process.env.DB_SSLMODE ?? "prefer";

  if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(schema)) {
    throw new Error("DB_SCHEMA must be a valid PostgreSQL schema identifier.");
  }
  if (!/^[A-Za-z0-9_+/-]+$/.test(timezone)) {
    throw new Error("DB_TIMEZONE must be a valid PostgreSQL timezone identifier.");
  }
  if (!["disable", "prefer", "require", "verify-ca", "verify-full"].includes(sslMode)) {
    throw new Error("DB_SSLMODE must be a supported PostgreSQL SSL mode.");
  }

  return new Pool({
    connectionString,
    host: connectionString ? undefined : process.env.DB_HOST ?? "127.0.0.1",
    port: connectionString ? undefined : Number(process.env.DB_PORT ?? 5432),
    database: connectionString ? undefined : process.env.DB_DATABASE ?? "postgres",
    user: connectionString ? undefined : process.env.DB_USERNAME ?? "root",
    password: connectionString ? undefined : process.env.DB_PASSWORD,
    ssl: sslMode === "disable"
      ? false
      : {
          rejectUnauthorized: sslMode === "verify-ca" || sslMode === "verify-full",
        },
    options: `-c search_path=${schema} -c timezone=${timezone}`,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
    keepAlive: true,
  });
}

export const pool = globalForPool.kreasiWargaPool ?? createPool();

if (process.env.NODE_ENV !== "production") {
  globalForPool.kreasiWargaPool = pool;
}

export async function query<Row extends QueryResultRow = QueryResultRow>(
  text: string,
  values: unknown[] = [],
): Promise<Row[]> {
  try {
    const result = await pool.query<Row>(text, values);
    return result.rows;
  } catch (error) {
    const isConnectionReset =
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "ECONNRESET";
    const isReadOnlySelect =
      /^\s*SELECT\b/i.test(text) &&
      !/\b(?:INTO|FOR\s+(?:UPDATE|NO\s+KEY\s+UPDATE|SHARE|KEY\s+SHARE))\b/i.test(text);

    if (!isConnectionReset || !isReadOnlySelect) {
      throw error;
    }

    const result = await pool.query<Row>(text, values);
    return result.rows;
  }
}

export async function transaction<T>(
  callback: (client: import("pg").PoolClient) => Promise<T>,
): Promise<T> {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    const result = await callback(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
