import fs from "fs";
import path from "path";
import Papa from "papaparse";
import * as XLSX from "xlsx";
import { FileFormat } from "../types";

export function detectFormat(filename: string): FileFormat {
  const ext = path.extname(filename).toLowerCase();
  switch (ext) {
    case ".csv":
      return "csv";
    case ".tsv":
      return "tsv";
    case ".json":
      return "json";
    case ".xlsx":
    case ".xls":
    case ".ods":
      return "excel";
    default:
      return "unknown";
  }
}

/**
 * Recursively flatten a nested object into dot-notation keys so that every
 * leaf value becomes a direct, mappable field in the pipeline builder.
 *
 * - Nested objects  → "parent.child" keys (up to maxDepth levels)
 * - Arrays          → JSON-stringified string (keeps them as a single column)
 * - Primitive / null → preserved as-is
 */
export function flattenRecord(
  obj: Record<string, unknown>,
  prefix = "",
  depth = 0,
  maxDepth = 5
): Record<string, unknown> {
  const result: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;

    if (
      depth < maxDepth &&
      value !== null &&
      typeof value === "object" &&
      !Array.isArray(value)
    ) {
      Object.assign(
        result,
        flattenRecord(
          value as Record<string, unknown>,
          fullKey,
          depth + 1,
          maxDepth
        )
      );
    } else if (Array.isArray(value)) {
      // Stringify arrays so they map to a single TEXT column
      result[fullKey] = JSON.stringify(value);
    } else {
      result[fullKey] = value;
    }
  }

  return result;
}

export function parseFile(
  filepath: string,
  format: FileFormat
): Record<string, unknown>[] {
  switch (format) {
    case "csv":
      return parseDsv(filepath, ",");
    case "tsv":
      return parseDsv(filepath, "\t");
    case "json":
      return parseJson(filepath);
    case "excel":
      return parseExcel(filepath);
    default:
      // Try CSV as a best guess
      return parseDsv(filepath, ",");
  }
}

function parseDsv(
  filepath: string,
  delimiter: string
): Record<string, unknown>[] {
  const content = fs.readFileSync(filepath, "utf-8");
  const result = Papa.parse<Record<string, unknown>>(content, {
    header: true,
    delimiter,
    skipEmptyLines: true,
    dynamicTyping: true,
  });
  return result.data;
}

function parseJson(filepath: string): Record<string, unknown>[] {
  const content = fs.readFileSync(filepath, "utf-8");
  const parsed = JSON.parse(content) as unknown;

  let records: Record<string, unknown>[];

  if (Array.isArray(parsed)) {
    records = parsed as Record<string, unknown>[];
  } else if (typeof parsed === "object" && parsed !== null) {
    // Envelope pattern: unwrap the first array-valued property (e.g. { data: [...] })
    const entries = Object.entries(parsed as Record<string, unknown>);
    let found = false;
    records = [];
    for (const [, value] of entries) {
      if (Array.isArray(value)) {
        records = value as Record<string, unknown>[];
        found = true;
        break;
      }
    }
    if (!found) records = [parsed as Record<string, unknown>];
  } else {
    records = [];
  }

  // Flatten nested objects so every leaf field is available for pipeline mapping
  return records.map((r) => flattenRecord(r));
}

function parseExcel(filepath: string): Record<string, unknown>[] {
  const workbook = XLSX.readFile(filepath);
  const sheetName = workbook.SheetNames[0];
  const sheet = workbook.Sheets[sheetName];
  return XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: null,
  });
}

export function extractFields(records: Record<string, unknown>[]): string[] {
  if (records.length === 0) return [];
  const fieldSet = new Set<string>();
  // Sample up to 20 records to capture all possible fields
  records.slice(0, 20).forEach((r) => {
    Object.keys(r).forEach((k) => fieldSet.add(k));
  });
  return Array.from(fieldSet);
}
