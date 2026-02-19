import { Router, Request, Response } from "express";
import { deleteDataset, getDataset, getDatasets, getRecords } from "../storage";

const router = Router();

// List all datasets
router.get("/", (_req: Request, res: Response) => {
  res.json(getDatasets());
});

// Get dataset metadata
router.get("/:id", (req: Request, res: Response) => {
  const dataset = getDataset(req.params.id);
  if (!dataset) {
    res.status(404).json({ error: "Dataset not found" });
    return;
  }
  res.json(dataset);
});

// Get dataset records (paginated)
router.get("/:id/records", (req: Request, res: Response) => {
  const dataset = getDataset(req.params.id);
  if (!dataset) {
    res.status(404).json({ error: "Dataset not found" });
    return;
  }

  const page = Math.max(1, parseInt(String(req.query.page ?? "1")));
  const limit = Math.min(500, Math.max(1, parseInt(String(req.query.limit ?? "100"))));
  const offset = (page - 1) * limit;

  const all = getRecords(req.params.id);
  const records = all.slice(offset, offset + limit);

  res.json({
    total: all.length,
    page,
    limit,
    records,
  });
});

// Delete a dataset
router.delete("/:id", (req: Request, res: Response) => {
  const dataset = getDataset(req.params.id);
  if (!dataset) {
    res.status(404).json({ error: "Dataset not found" });
    return;
  }
  deleteDataset(req.params.id);
  res.json({ success: true });
});

export default router;
