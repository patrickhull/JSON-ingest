import { Router, Request, Response } from "express";
import { v4 as uuidv4 } from "uuid";
import { Client } from "pg";
import {
  deletePipeline,
  getDataset,
  getPipeline,
  getPipelines,
  getRecords,
  savePipeline,
} from "../storage";
import { Pipeline, PipelineRunResult } from "../types";

const router = Router();

// List pipelines
router.get("/", (_req: Request, res: Response) => {
  res.json(getPipelines());
});

// Get single pipeline
router.get("/:id", (req: Request, res: Response) => {
  const pipeline = getPipeline(req.params.id);
  if (!pipeline) {
    res.status(404).json({ error: "Pipeline not found" });
    return;
  }
  res.json(pipeline);
});

// Create pipeline
router.post("/", (req: Request, res: Response) => {
  const { name, datasetId, connection, targetTable, mappings } = req.body as Partial<Pipeline>;

  if (!name || !datasetId || !connection || !targetTable || !mappings) {
    res.status(400).json({ error: "Missing required fields" });
    return;
  }

  if (!getDataset(datasetId)) {
    res.status(400).json({ error: "Dataset not found" });
    return;
  }

  const now = new Date().toISOString();
  const pipeline: Pipeline = {
    id: uuidv4(),
    name,
    datasetId,
    connection,
    targetTable,
    mappings,
    createdAt: now,
    updatedAt: now,
  };

  savePipeline(pipeline);
  res.status(201).json(pipeline);
});

// Update pipeline
router.put("/:id", (req: Request, res: Response) => {
  const existing = getPipeline(req.params.id);
  if (!existing) {
    res.status(404).json({ error: "Pipeline not found" });
    return;
  }

  const updated: Pipeline = {
    ...existing,
    ...req.body as Partial<Pipeline>,
    id: existing.id,
    createdAt: existing.createdAt,
    updatedAt: new Date().toISOString(),
  };

  savePipeline(updated);
  res.json(updated);
});

// Delete pipeline
router.delete("/:id", (req: Request, res: Response) => {
  if (!getPipeline(req.params.id)) {
    res.status(404).json({ error: "Pipeline not found" });
    return;
  }
  deletePipeline(req.params.id);
  res.json({ success: true });
});

// Run pipeline
router.post("/:id/run", async (req: Request, res: Response) => {
  const pipeline = getPipeline(req.params.id);
  if (!pipeline) {
    res.status(404).json({ error: "Pipeline not found" });
    return;
  }

  const dataset = getDataset(pipeline.datasetId);
  if (!dataset) {
    res.status(400).json({ error: "Source dataset not found" });
    return;
  }

  const records = getRecords(pipeline.datasetId);
  const { connection, targetTable, mappings } = pipeline;

  const client = new Client({
    host: connection.host,
    port: connection.port,
    database: connection.database,
    user: connection.user,
    password: connection.password,
    ssl: connection.ssl ? { rejectUnauthorized: false } : false,
    connectionTimeoutMillis: 10000,
  });

  const result: PipelineRunResult = {
    success: false,
    rowsInserted: 0,
    message: "",
  };

  try {
    await client.connect();

    const columns = mappings.map((m) => m.targetColumn);
    const placeholders = columns.map((_, i) => `$${i + 1}`).join(", ");
    const quotedColumns = columns.map((c) => `"${c}"`).join(", ");
    const sql = `INSERT INTO "${targetTable}" (${quotedColumns}) VALUES (${placeholders})`;

    let inserted = 0;
    const errors: string[] = [];

    await client.query("BEGIN");
    for (const record of records) {
      try {
        const values = mappings.map((m) => record[m.sourceField] ?? null);
        await client.query(sql, values);
        inserted++;
      } catch (rowErr) {
        errors.push(
          rowErr instanceof Error ? rowErr.message : String(rowErr)
        );
        if (errors.length > 10) break; // stop collecting after 10 errors
      }
    }
    await client.query("COMMIT");

    result.success = true;
    result.rowsInserted = inserted;
    result.message = `Inserted ${inserted} of ${records.length} rows`;
    if (errors.length > 0) result.errors = errors;
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    result.message = err instanceof Error ? err.message : "Execution error";
  } finally {
    await client.end().catch(() => {});
  }

  // Update pipeline run status
  const updated: Pipeline = {
    ...pipeline,
    updatedAt: new Date().toISOString(),
    lastRunAt: new Date().toISOString(),
    lastRunStatus: result.success ? "success" : "error",
    lastRunMessage: result.message,
  };
  savePipeline(updated);

  res.json(result);
});

export default router;
