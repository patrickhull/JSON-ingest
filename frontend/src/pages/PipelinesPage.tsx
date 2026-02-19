import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getPipelines, deletePipeline, runPipeline } from "../api/client";
import type { Pipeline, PipelineRunResult } from "../types";

export default function PipelinesPage() {
  const [pipelines, setPipelines] = useState<Pipeline[]>([]);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState<string | null>(null);
  const [runResult, setRunResult] = useState<{ id: string; result: PipelineRunResult } | null>(null);

  const load = async () => {
    const { data } = await getPipelines();
    setPipelines(data);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this pipeline?")) return;
    await deletePipeline(id);
    setPipelines((prev) => prev.filter((p) => p.id !== id));
  };

  const handleRun = async (id: string) => {
    setRunning(id);
    setRunResult(null);
    try {
      const { data } = await runPipeline(id);
      setRunResult({ id, result: data });
      await load(); // refresh to get updated last run status
    } finally {
      setRunning(null);
    }
  };

  if (loading) return <div className="text-gray-500">Loading...</div>;

  if (pipelines.length === 0) {
    return (
      <div className="text-center py-20">
        <p className="text-gray-400 text-lg mb-4">No pipelines yet</p>
        <Link
          to="/data"
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          Start from a dataset
        </Link>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Pipelines</h1>
        <Link
          to="/data"
          className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors"
        >
          + New pipeline
        </Link>
      </div>

      {runResult && (
        <div
          className={`mb-4 rounded-lg border p-4 ${
            runResult.result.success
              ? "border-green-200 bg-green-50 text-green-800"
              : "border-red-200 bg-red-50 text-red-800"
          }`}
        >
          <p className="font-medium">
            {runResult.result.success ? "✓" : "✗"} {runResult.result.message}
          </p>
          {runResult.result.errors && runResult.result.errors.length > 0 && (
            <ul className="mt-2 text-sm list-disc list-inside space-y-0.5">
              {runResult.result.errors.map((e, i) => <li key={i}>{e}</li>)}
            </ul>
          )}
          <button
            onClick={() => setRunResult(null)}
            className="mt-2 text-xs underline opacity-70 hover:opacity-100"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="grid gap-4">
        {pipelines.map((p) => (
          <div
            key={p.id}
            className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm hover:shadow-md transition-shadow"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1 min-w-0">
                <h2 className="font-semibold text-gray-900">{p.name}</h2>
                <p className="text-sm text-gray-500 mt-1">
                  {p.connection.host}:{p.connection.port}/{p.connection.database} → {p.targetTable}
                </p>
                <p className="text-sm text-gray-400 mt-0.5">
                  {p.mappings.length} field mappings
                </p>
                {p.lastRunAt && (
                  <p
                    className={`text-xs mt-1 ${
                      p.lastRunStatus === "success" ? "text-green-600" : "text-red-500"
                    }`}
                  >
                    Last run: {new Date(p.lastRunAt).toLocaleString()} — {p.lastRunMessage}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 flex-shrink-0">
                <button
                  onClick={() => handleRun(p.id)}
                  disabled={running === p.id}
                  className="px-3 py-1.5 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
                >
                  {running === p.id ? "Running..." : "Run"}
                </button>
                <Link
                  to={`/pipelines/${p.id}/edit`}
                  className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors text-gray-700"
                >
                  Edit
                </Link>
                <button
                  onClick={() => handleDelete(p.id)}
                  className="px-3 py-1.5 text-sm text-red-500 border border-red-100 rounded-lg hover:bg-red-50 transition-colors"
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
