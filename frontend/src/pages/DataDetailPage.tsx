import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { getDataset, getRecords } from "../api/client";
import DataTable from "../components/DataTable";
import type { Dataset } from "../types";

export default function DataDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [dataset, setDataset] = useState<Dataset | null>(null);
  const [records, setRecords] = useState<Record<string, unknown>[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const limit = 100;

  useEffect(() => {
    if (!id) return;
    Promise.all([getDataset(id), getRecords(id, 1, limit)]).then(
      ([{ data: ds }, { data: recs }]) => {
        setDataset(ds);
        setRecords(recs.records);
        setTotal(recs.total);
        setLoading(false);
      }
    );
  }, [id]);

  const loadPage = async (p: number) => {
    if (!id) return;
    const { data } = await getRecords(id, p, limit);
    setRecords(data.records);
    setPage(p);
  };

  if (loading) return <div className="text-gray-500">Loading...</div>;
  if (!dataset) return <div className="text-red-500">Dataset not found</div>;

  const totalPages = Math.ceil(total / limit);

  return (
    <div>
      <div className="flex items-center gap-3 mb-1">
        <Link to="/data" className="text-blue-600 hover:text-blue-800 text-sm">
          ← Datasets
        </Link>
      </div>

      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{dataset.name}</h1>
          <p className="text-sm text-gray-500 mt-1">
            {total.toLocaleString()} records &middot; {dataset.fields.length} fields &middot;{" "}
            {dataset.format.toUpperCase()} &middot; uploaded{" "}
            {new Date(dataset.uploadedAt).toLocaleDateString()}
          </p>
        </div>
        <Link
          to={`/pipelines/new?datasetId=${dataset.id}`}
          className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors"
        >
          Build Pipeline
        </Link>
      </div>

      {/* Fields summary */}
      <div className="bg-blue-50 border border-blue-100 rounded-lg p-4 mb-5 flex flex-wrap gap-2">
        {dataset.fields.map((f) => (
          <span
            key={f}
            className="px-2 py-1 bg-white border border-blue-200 rounded text-xs font-mono text-blue-700"
          >
            {f}
          </span>
        ))}
      </div>

      <DataTable fields={dataset.fields} records={records} />

      {totalPages > 1 && (
        <div className="flex items-center gap-2 mt-4 justify-end">
          <button
            onClick={() => loadPage(page - 1)}
            disabled={page === 1}
            className="px-3 py-1.5 text-sm border rounded-lg disabled:opacity-40 hover:bg-gray-50 transition-colors"
          >
            ← Prev
          </button>
          <span className="text-sm text-gray-600">
            Page {page} of {totalPages}
          </span>
          <button
            onClick={() => loadPage(page + 1)}
            disabled={page === totalPages}
            className="px-3 py-1.5 text-sm border rounded-lg disabled:opacity-40 hover:bg-gray-50 transition-colors"
          >
            Next →
          </button>
        </div>
      )}
    </div>
  );
}
