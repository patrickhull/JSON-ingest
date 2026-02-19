import { useEffect, useState } from "react";
import { useSearchParams, useParams, useNavigate } from "react-router-dom";
import {
  getDatasets,
  getDataset,
  testConnection,
  listTables,
  getTableSchema,
  createPipeline,
  updatePipeline,
  getPipeline,
} from "../api/client";
import PipelineBuilder from "../components/PipelineBuilder";
import type {
  Dataset,
  Pipeline,
  PipelineMapping,
  PostgresColumn,
  PostgresConnection,
  PostgresTable,
} from "../types";

const DEFAULT_CONN: PostgresConnection = {
  host: "localhost",
  port: 5432,
  database: "",
  user: "postgres",
  password: "",
  ssl: false,
};

type Step = "source" | "connection" | "mapping" | "review";

export default function PipelineBuilderPage() {
  const { id } = useParams<{ id?: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const isEdit = Boolean(id);

  const [step, setStep] = useState<Step>("source");
  const [datasets, setDatasets] = useState<Dataset[]>([]);
  const [selectedDataset, setSelectedDataset] = useState<Dataset | null>(null);
  const [conn, setConn] = useState<PostgresConnection>(DEFAULT_CONN);
  const [connStatus, setConnStatus] = useState<"idle" | "testing" | "ok" | "error">("idle");
  const [connMessage, setConnMessage] = useState("");
  const [tables, setTables] = useState<PostgresTable[]>([]);
  const [selectedTable, setSelectedTable] = useState("");
  const [selectedSchema, setSelectedSchema] = useState("public");
  const [targetColumns, setTargetColumns] = useState<PostgresColumn[]>([]);
  const [mappings, setMappings] = useState<PipelineMapping[]>([]);
  const [pipelineName, setPipelineName] = useState("");
  const [saving, setSaving] = useState(false);
  const [loadingColumns, setLoadingColumns] = useState(false);

  // Load datasets and possibly pre-select one
  useEffect(() => {
    getDatasets().then(({ data }) => {
      setDatasets(data);
      const preselect = searchParams.get("datasetId");
      if (preselect) {
        const ds = data.find((d) => d.id === preselect);
        if (ds) setSelectedDataset(ds);
      }
    });

    if (isEdit && id) {
      getPipeline(id).then(({ data: p }) => {
        setPipelineName(p.name);
        setConn(p.connection);
        setSelectedTable(p.targetTable);
        setMappings(p.mappings);
        getDataset(p.datasetId).then(({ data: ds }) => setSelectedDataset(ds));
      });
    }
  }, []);

  const handleTestConnection = async () => {
    setConnStatus("testing");
    setConnMessage("");
    try {
      const { data } = await testConnection(conn);
      setConnStatus(data.success ? "ok" : "error");
      setConnMessage(data.message);
      if (data.success) {
        const { data: tbls } = await listTables(conn);
        setTables(tbls);
      }
    } catch {
      setConnStatus("error");
      setConnMessage("Connection failed");
    }
  };

  const handleTableSelect = async (table: string) => {
    const [schema, name] = table.includes(".")
      ? table.split(".")
      : ["public", table];
    setSelectedTable(name);
    setSelectedSchema(schema);
    setLoadingColumns(true);
    try {
      const { data } = await getTableSchema(conn, name, schema);
      setTargetColumns(data);
      setMappings([]);
    } finally {
      setLoadingColumns(false);
    }
  };

  const handleSave = async () => {
    if (!selectedDataset || !selectedTable || !pipelineName) return;
    setSaving(true);
    try {
      const payload = {
        name: pipelineName,
        datasetId: selectedDataset.id,
        connection: conn,
        targetTable: selectedTable,
        mappings,
      };
      if (isEdit && id) {
        await updatePipeline(id, payload);
      } else {
        await createPipeline(payload);
      }
      navigate("/pipelines");
    } finally {
      setSaving(false);
    }
  };

  const steps: { key: Step; label: string }[] = [
    { key: "source", label: "1. Source" },
    { key: "connection", label: "2. Target DB" },
    { key: "mapping", label: "3. Mapping" },
    { key: "review", label: "4. Review" },
  ];

  return (
    <div className="max-w-5xl mx-auto">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">
        {isEdit ? "Edit Pipeline" : "New Pipeline"}
      </h1>

      {/* Step indicator */}
      <div className="flex gap-1 mb-8">
        {steps.map((s, i) => (
          <button
            key={s.key}
            onClick={() => setStep(s.key)}
            className={`flex-1 py-2 text-sm font-medium rounded-lg transition-colors ${
              step === s.key
                ? "bg-blue-600 text-white"
                : "bg-gray-100 text-gray-600 hover:bg-gray-200"
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {/* ── Step 1: Source ── */}
      {step === "source" && (
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <h2 className="font-semibold text-gray-800 mb-4">Select source dataset</h2>
          <div className="grid gap-3 max-h-96 overflow-y-auto">
            {datasets.map((d) => (
              <label
                key={d.id}
                className={`flex items-center gap-3 p-4 rounded-lg border-2 cursor-pointer transition-colors ${
                  selectedDataset?.id === d.id
                    ? "border-blue-500 bg-blue-50"
                    : "border-gray-200 hover:border-gray-300"
                }`}
              >
                <input
                  type="radio"
                  name="dataset"
                  className="hidden"
                  checked={selectedDataset?.id === d.id}
                  onChange={() => setSelectedDataset(d)}
                />
                <div className="w-3 h-3 rounded-full flex-shrink-0 border-2 border-current transition-colors" />
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-gray-900">{d.name}</p>
                  <p className="text-sm text-gray-500">
                    {d.recordCount.toLocaleString()} records &middot; {d.fields.length} fields &middot; {d.format.toUpperCase()}
                  </p>
                </div>
              </label>
            ))}
          </div>
          <div className="mt-6 flex justify-end">
            <button
              onClick={() => setStep("connection")}
              disabled={!selectedDataset}
              className="px-5 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-40 transition-colors"
            >
              Next →
            </button>
          </div>
        </div>
      )}

      {/* ── Step 2: Connection ── */}
      {step === "connection" && (
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <h2 className="font-semibold text-gray-800 mb-4">Postgres connection</h2>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Host</label>
              <input
                type="text"
                value={conn.host}
                onChange={(e) => setConn({ ...conn, host: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
                placeholder="localhost"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Port</label>
              <input
                type="number"
                value={conn.port}
                onChange={(e) => setConn({ ...conn, port: parseInt(e.target.value) || 5432 })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Database</label>
              <input
                type="text"
                value={conn.database}
                onChange={(e) => setConn({ ...conn, database: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
                placeholder="mydb"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">User</label>
              <input
                type="text"
                value={conn.user}
                onChange={(e) => setConn({ ...conn, user: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
                placeholder="postgres"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
              <input
                type="password"
                value={conn.password}
                onChange={(e) => setConn({ ...conn, password: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
              />
            </div>
            <div className="flex items-end">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={conn.ssl}
                  onChange={(e) => setConn({ ...conn, ssl: e.target.checked })}
                  className="rounded"
                />
                <span className="text-sm text-gray-700">Use SSL</span>
              </label>
            </div>
          </div>

          <div className="mt-4 flex items-center gap-3">
            <button
              onClick={handleTestConnection}
              disabled={connStatus === "testing"}
              className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 text-sm transition-colors disabled:opacity-50"
            >
              {connStatus === "testing" ? "Testing..." : "Test connection"}
            </button>
            {connStatus === "ok" && (
              <span className="text-sm text-green-600">✓ {connMessage}</span>
            )}
            {connStatus === "error" && (
              <span className="text-sm text-red-500">✗ {connMessage}</span>
            )}
          </div>

          {/* Table selector */}
          {tables.length > 0 && (
            <div className="mt-6">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Target table
              </label>
              <select
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
                value={selectedTable ? `${selectedSchema}.${selectedTable}` : ""}
                onChange={(e) => handleTableSelect(e.target.value)}
              >
                <option value="">Select a table...</option>
                {tables.map((t) => (
                  <option
                    key={`${t.table_schema}.${t.table_name}`}
                    value={`${t.table_schema}.${t.table_name}`}
                  >
                    {t.table_schema}.{t.table_name}
                  </option>
                ))}
              </select>
              {loadingColumns && (
                <p className="text-xs text-gray-400 mt-1">Loading columns...</p>
              )}
              {targetColumns.length > 0 && (
                <p className="text-xs text-green-600 mt-1">
                  ✓ {targetColumns.length} columns loaded
                </p>
              )}
            </div>
          )}

          <div className="mt-6 flex justify-between">
            <button
              onClick={() => setStep("source")}
              className="px-5 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
            >
              ← Back
            </button>
            <button
              onClick={() => setStep("mapping")}
              disabled={!selectedTable || targetColumns.length === 0}
              className="px-5 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-40 transition-colors"
            >
              Next →
            </button>
          </div>
        </div>
      )}

      {/* ── Step 3: Mapping ── */}
      {step === "mapping" && selectedDataset && (
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <div className="flex items-center justify-between mb-2">
            <h2 className="font-semibold text-gray-800">Map fields to columns</h2>
            <span className="text-sm text-gray-500">
              Drag source fields onto target columns
            </span>
          </div>
          <p className="text-sm text-gray-500 mb-5">
            Source: <strong>{selectedDataset.name}</strong> → Target:{" "}
            <strong>
              {selectedSchema}.{selectedTable}
            </strong>
          </p>

          <PipelineBuilder
            sourceFields={selectedDataset.fields}
            targetColumns={targetColumns}
            mappings={mappings}
            onChange={setMappings}
          />

          <div className="mt-6 flex justify-between">
            <button
              onClick={() => setStep("connection")}
              className="px-5 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
            >
              ← Back
            </button>
            <button
              onClick={() => setStep("review")}
              disabled={mappings.length === 0}
              className="px-5 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-40 transition-colors"
            >
              Next →
            </button>
          </div>
        </div>
      )}

      {/* ── Step 4: Review & Save ── */}
      {step === "review" && (
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <h2 className="font-semibold text-gray-800 mb-4">Review & save pipeline</h2>

          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Pipeline name
            </label>
            <input
              type="text"
              value={pipelineName}
              onChange={(e) => setPipelineName(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
              placeholder="e.g. Vendor A → customers table"
            />
          </div>

          <div className="bg-gray-50 rounded-lg p-4 text-sm space-y-2 mb-6">
            <p>
              <span className="text-gray-500">Source:</span>{" "}
              <strong>{selectedDataset?.name}</strong> (
              {selectedDataset?.recordCount.toLocaleString()} records)
            </p>
            <p>
              <span className="text-gray-500">Target:</span>{" "}
              <strong>
                {conn.host}:{conn.port}/{conn.database} → {selectedSchema}.{selectedTable}
              </strong>
            </p>
            <p>
              <span className="text-gray-500">Mappings:</span>{" "}
              <strong>{mappings.length}</strong> field(s) mapped
            </p>
          </div>

          <div className="border border-gray-200 rounded-lg overflow-hidden mb-6">
            <table className="w-full text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500 uppercase">Source field</th>
                  <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500 uppercase">→ Target column</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {mappings.map((m) => (
                  <tr key={m.targetColumn}>
                    <td className="px-4 py-2 font-mono text-blue-700">{m.sourceField}</td>
                    <td className="px-4 py-2 font-mono text-gray-700">{m.targetColumn}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex justify-between">
            <button
              onClick={() => setStep("mapping")}
              className="px-5 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
            >
              ← Back
            </button>
            <button
              onClick={handleSave}
              disabled={saving || !pipelineName}
              className="px-6 py-2 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 disabled:opacity-40 transition-colors"
            >
              {saving ? "Saving..." : isEdit ? "Update pipeline" : "Save pipeline"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
