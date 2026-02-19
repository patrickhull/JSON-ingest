import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getDatasets, deleteDataset } from "../api/client";
import type { Dataset } from "../types";

const formatBadge: Record<string, string> = {
  csv: "bg-emerald-100 text-emerald-700",
  tsv: "bg-teal-100 text-teal-700",
  json: "bg-blue-100 text-blue-700",
  excel: "bg-violet-100 text-violet-700",
  unknown: "bg-gray-100 text-gray-600",
};

export default function DataPage() {
  const [datasets, setDatasets] = useState<Dataset[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState<string | null>(null);

  const load = async () => {
    try {
      const { data } = await getDatasets();
      setDatasets(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this dataset and all its records?")) return;
    setDeleting(id);
    try {
      await deleteDataset(id);
      setDatasets((prev) => prev.filter((d) => d.id !== id));
    } finally {
      setDeleting(null);
    }
  };

  if (loading) {
    return <div className="text-gray-500">Loading...</div>;
  }

  if (datasets.length === 0) {
    return (
      <div className="text-center py-20">
        <p className="text-gray-400 text-lg mb-4">No datasets yet</p>
        <Link
          to="/upload"
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          Upload your first file
        </Link>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Datasets</h1>
        <Link
          to="/upload"
          className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors"
        >
          + Upload
        </Link>
      </div>

      <div className="grid gap-4">
        {datasets.map((d) => (
          <div
            key={d.id}
            className="bg-white rounded-xl border border-gray-200 p-5 flex items-center gap-4 shadow-sm hover:shadow-md transition-shadow"
          >
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <span
                  className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                    formatBadge[d.format] ?? formatBadge.unknown
                  }`}
                >
                  {d.format.toUpperCase()}
                </span>
                <h2 className="font-semibold text-gray-900 truncate">{d.name}</h2>
              </div>
              <p className="text-sm text-gray-500">
                {d.recordCount.toLocaleString()} records &middot; {d.fields.length} fields
                &middot; uploaded {new Date(d.uploadedAt).toLocaleDateString()}
              </p>
              <p className="text-xs text-gray-400 mt-1 truncate">
                Fields: {d.fields.slice(0, 8).join(", ")}
                {d.fields.length > 8 && ` +${d.fields.length - 8} more`}
              </p>
            </div>

            <div className="flex items-center gap-2 flex-shrink-0">
              <Link
                to={`/data/${d.id}`}
                className="px-3 py-1.5 text-sm text-blue-600 border border-blue-200 rounded-lg hover:bg-blue-50 transition-colors"
              >
                View
              </Link>
              <Link
                to={`/pipelines/new?datasetId=${d.id}`}
                className="px-3 py-1.5 text-sm text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
              >
                Build pipeline
              </Link>
              <button
                onClick={() => handleDelete(d.id)}
                disabled={deleting === d.id}
                className="px-3 py-1.5 text-sm text-red-500 border border-red-100 rounded-lg hover:bg-red-50 transition-colors disabled:opacity-50"
              >
                {deleting === d.id ? "..." : "Delete"}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
