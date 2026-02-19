import fs from "fs";
import path from "path";
import { Dataset, Pipeline } from "../types";

const DATA_DIR = path.resolve(process.cwd(), "data");
const UPLOADS_DIR = path.join(DATA_DIR, "uploads");
const JSON_DIR = path.join(DATA_DIR, "json");
const DATASETS_FILE = path.join(DATA_DIR, "datasets.json");
const PIPELINES_FILE = path.join(DATA_DIR, "pipelines.json");

function ensureDirs() {
  [DATA_DIR, UPLOADS_DIR, JSON_DIR].forEach((dir) => {
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  });
}

function readJson<T>(file: string, fallback: T): T {
  if (!fs.existsSync(file)) return fallback;
  try {
    return JSON.parse(fs.readFileSync(file, "utf-8")) as T;
  } catch {
    return fallback;
  }
}

function writeJson(file: string, data: unknown) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2), "utf-8");
}

// Datasets

export function getDatasets(): Dataset[] {
  ensureDirs();
  return readJson<Dataset[]>(DATASETS_FILE, []);
}

export function getDataset(id: string): Dataset | null {
  return getDatasets().find((d) => d.id === id) ?? null;
}

export function saveDataset(dataset: Dataset) {
  ensureDirs();
  const datasets = getDatasets().filter((d) => d.id !== dataset.id);
  datasets.unshift(dataset);
  writeJson(DATASETS_FILE, datasets);
}

export function deleteDataset(id: string) {
  ensureDirs();
  const datasets = getDatasets().filter((d) => d.id !== id);
  writeJson(DATASETS_FILE, datasets);
  const jsonFile = path.join(JSON_DIR, `${id}.json`);
  if (fs.existsSync(jsonFile)) fs.unlinkSync(jsonFile);
}

// Records

export function saveRecords(id: string, records: Record<string, unknown>[]) {
  ensureDirs();
  writeJson(path.join(JSON_DIR, `${id}.json`), records);
}

export function getRecords(id: string): Record<string, unknown>[] {
  ensureDirs();
  return readJson<Record<string, unknown>[]>(
    path.join(JSON_DIR, `${id}.json`),
    []
  );
}

// Pipelines

export function getPipelines(): Pipeline[] {
  ensureDirs();
  return readJson<Pipeline[]>(PIPELINES_FILE, []);
}

export function getPipeline(id: string): Pipeline | null {
  return getPipelines().find((p) => p.id === id) ?? null;
}

export function savePipeline(pipeline: Pipeline) {
  ensureDirs();
  const pipelines = getPipelines().filter((p) => p.id !== pipeline.id);
  pipelines.unshift(pipeline);
  writeJson(PIPELINES_FILE, pipelines);
}

export function deletePipeline(id: string) {
  ensureDirs();
  const pipelines = getPipelines().filter((p) => p.id !== id);
  writeJson(PIPELINES_FILE, pipelines);
}

export { UPLOADS_DIR };
