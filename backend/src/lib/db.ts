import { Pool, PoolClient } from "pg";

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

export async function nextPrefixedId(
  client: PoolClient | Pool,
  table: string,
  column: string,
  prefix: "CU" | "OR" | "PY" | "PR" | "EM"
): Promise<string> {
  const { rows } = await client.query<{ max_num: number | null }>(
    `SELECT MAX(CAST(SUBSTRING(${column} FROM 3) AS INTEGER)) AS max_num
     FROM ${table}
     WHERE ${column} ~ $1`,
    [`^${prefix}[0-9]{4}$`]
  );
  const next = (rows[0]?.max_num ?? 0) + 1;
  return `${prefix}${String(next).padStart(4, "0")}`;
}
