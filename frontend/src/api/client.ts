import axios from "axios";
import type {
  Dataset,
  Pipeline,
  PipelineRunResult,
  PostgresColumn,
  PostgresConnection,
  PostgresTable,
} from "../types";

const api = axios.create({ baseURL: "/api" });

// Datasets
export const uploadFile = (file: File, name?: string) => {
  const form = new FormData();
  form.append("file", file);
  if (name) form.append("name", name);
  return api.post<{ success: boolean; dataset: Dataset }>("/upload", form);
};

export const getDatasets = () => api.get<Dataset[]>("/data");

export const getDataset = (id: string) => api.get<Dataset>(`/data/${id}`);

export const getRecords = (id: string, page = 1, limit = 100) =>
  api.get<{ total: number; page: number; limit: number; records: Record<string, unknown>[] }>(
    `/data/${id}/records`,
    { params: { page, limit } }
  );

export const deleteDataset = (id: string) => api.delete(`/data/${id}`);

// Pipelines
export const getPipelines = () => api.get<Pipeline[]>("/pipelines");

export const getPipeline = (id: string) => api.get<Pipeline>(`/pipelines/${id}`);

export const createPipeline = (data: Omit<Pipeline, "id" | "createdAt" | "updatedAt">) =>
  api.post<Pipeline>("/pipelines", data);

export const updatePipeline = (id: string, data: Partial<Pipeline>) =>
  api.put<Pipeline>(`/pipelines/${id}`, data);

export const deletePipeline = (id: string) => api.delete(`/pipelines/${id}`);

export const runPipeline = (id: string) =>
  api.post<PipelineRunResult>(`/pipelines/${id}/run`);

// Postgres
export const testConnection = (connection: PostgresConnection) =>
  api.post<{ success: boolean; message: string }>("/postgres/test", connection);

export const listTables = (connection: PostgresConnection) =>
  api.post<PostgresTable[]>("/postgres/tables", connection);

export const getTableSchema = (
  connection: PostgresConnection,
  table: string,
  schema = "public"
) =>
  api.post<PostgresColumn[]>("/postgres/schema", { connection, table, schema });
