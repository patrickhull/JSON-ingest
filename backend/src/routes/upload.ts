import { Router, Request, Response } from "express";
import multer from "multer";
import path from "path";
import { v4 as uuidv4 } from "uuid";
import { detectFormat, extractFields, parseFile } from "../parsers";
import { saveDataset, saveRecords, UPLOADS_DIR } from "../storage";
import { Dataset } from "../types";

const upload = multer({
  dest: UPLOADS_DIR,
  limits: { fileSize: 100 * 1024 * 1024 }, // 100 MB
});

const router = Router();

router.post(
  "/",
  upload.single("file"),
  async (req: Request, res: Response) => {
    if (!req.file) {
      res.status(400).json({ error: "No file uploaded" });
      return;
    }

    try {
      const id = uuidv4();
      const originalName = req.file.originalname;
      const format = detectFormat(originalName);

      const records = parseFile(req.file.path, format);

      if (records.length === 0) {
        res.status(400).json({ error: "File parsed to 0 records" });
        return;
      }

      const fields = extractFields(records);

      const dataset: Dataset = {
        id,
        name: req.body.name || path.parse(originalName).name,
        originalName,
        format,
        uploadedAt: new Date().toISOString(),
        recordCount: records.length,
        fields,
        sampleRecord: records[0],
      };

      saveDataset(dataset);
      saveRecords(id, records);

      res.json({ success: true, dataset });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Parse error";
      res.status(500).json({ error: message });
    }
  }
);

export default router;
