import { Router, Request, Response } from "express";
import { Client } from "pg";
import { PostgresConnection } from "../types";

const router = Router();

async function withClient<T>(
  connection: PostgresConnection,
  fn: (client: Client) => Promise<T>
): Promise<T> {
  const client = new Client({
    host: connection.host,
    port: connection.port,
    database: connection.database,
    user: connection.user,
    password: connection.password,
    ssl: connection.ssl ? { rejectUnauthorized: false } : false,
    connectionTimeoutMillis: 10000,
  });
  await client.connect();
  try {
    return await fn(client);
  } finally {
    await client.end().catch(() => {});
  }
}

// Test a connection
router.post("/test", async (req: Request, res: Response) => {
  const connection = req.body as PostgresConnection;
  try {
    await withClient(connection, async (client) => {
      await client.query("SELECT 1");
    });
    res.json({ success: true, message: "Connection successful" });
  } catch (err) {
    res
      .status(400)
      .json({ success: false, message: err instanceof Error ? err.message : "Connection failed" });
  }
});

// List tables
router.post("/tables", async (req: Request, res: Response) => {
  const connection = req.body as PostgresConnection;
  try {
    const tables = await withClient(connection, async (client) => {
      const result = await client.query<{ table_name: string; table_schema: string }>(
        `SELECT table_schema, table_name
         FROM information_schema.tables
         WHERE table_type = 'BASE TABLE'
           AND table_schema NOT IN ('pg_catalog', 'information_schema')
         ORDER BY table_schema, table_name`
      );
      return result.rows;
    });
    res.json(tables);
  } catch (err) {
    res
      .status(400)
      .json({ error: err instanceof Error ? err.message : "Query failed" });
  }
});

// Get table schema (columns)
router.post("/schema", async (req: Request, res: Response) => {
  const { connection, table, schema = "public" } = req.body as {
    connection: PostgresConnection;
    table: string;
    schema?: string;
  };

  try {
    const columns = await withClient(connection, async (client) => {
      const result = await client.query<{
        column_name: string;
        data_type: string;
        is_nullable: string;
        column_default: string | null;
      }>(
        `SELECT column_name, data_type, is_nullable, column_default
         FROM information_schema.columns
         WHERE table_schema = $1 AND table_name = $2
         ORDER BY ordinal_position`,
        [schema, table]
      );
      return result.rows;
    });
    res.json(columns);
  } catch (err) {
    res
      .status(400)
      .json({ error: err instanceof Error ? err.message : "Query failed" });
  }
});

export default router;
