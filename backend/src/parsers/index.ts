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

  if (Array.isArray(parsed)) {
    return parsed as Record<string, unknown>[];
  }

  // If it's an object, wrap it
  if (typeof parsed === "object" && parsed !== null) {
    // Check if any value is an array (common pattern: { data: [...] })
    const entries = Object.entries(parsed as Record<string, unknown>);
    for (const [, value] of entries) {
      if (Array.isArray(value)) {
        return value as Record<string, unknown>[];
      }
    }
    return [parsed as Record<string, unknown>];
  }

  return [];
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
