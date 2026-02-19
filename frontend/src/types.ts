export type FileFormat = "csv" | "tsv" | "json" | "excel" | "unknown";

export interface Dataset {
  id: string;
  name: string;
  originalName: string;
  format: FileFormat;
  uploadedAt: string;
  recordCount: number;
  fields: string[];
  sampleRecord: Record<string, unknown>;
}

export interface PipelineMapping {
  sourceField: string;
  targetColumn: string;
}

export interface PostgresConnection {
  host: string;
  port: number;
  database: string;
  user: string;
  password: string;
  ssl?: boolean;
}

export interface PostgresColumn {
  column_name: string;
  data_type: string;
  is_nullable: string;
  column_default: string | null;
}

export interface PostgresTable {
  table_schema: string;
  table_name: string;
}

export interface Pipeline {
  id: string;
  name: string;
  datasetId: string;
  connection: PostgresConnection;
  targetTable: string;
  mappings: PipelineMapping[];
  createdAt: string;
  updatedAt: string;
  lastRunAt?: string;
  lastRunStatus?: "success" | "error";
  lastRunMessage?: string;
}

export interface PipelineRunResult {
  success: boolean;
  rowsInserted: number;
  message: string;
  errors?: string[];
}
