import { useState } from "react";
import FileDropZone from "../components/FileDropZone";
import { uploadFile } from "../api/client";
import type { Dataset } from "../types";
import { Link } from "react-router-dom";

interface UploadResult {
  file: string;
  success: boolean;
  dataset?: Dataset;
  error?: string;
}

export default function UploadPage() {
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<UploadResult[]>([]);

  const handleFiles = async (files: File[]) => {
    setLoading(true);
    setResults([]);

    const newResults: UploadResult[] = [];
    for (const file of files) {
      try {
        const { data } = await uploadFile(file);
        newResults.push({
          file: file.name,
          success: true,
          dataset: data.dataset,
        });
      } catch (err) {
        const message =
          (err as { response?: { data?: { error?: string } } })?.response?.data?.error ??
          "Upload failed";
        newResults.push({ file: file.name, success: false, error: message });
      }
    }

    setResults(newResults);
    setLoading(false);
  };

  const formatLabel: Record<string, string> = {
    csv: "CSV",
    tsv: "TSV",
    json: "JSON",
    excel: "Excel",
    unknown: "Unknown",
  };

  return (
    <div className="max-w-2xl mx-auto">
      <h1 className="text-2xl font-bold text-gray-900 mb-2">Upload Vendor Data</h1>
      <p className="text-gray-500 mb-6">
        Upload files in any format — CSV, TSV, JSON, or Excel. They'll be
        normalized to JSON and ready for pipeline processing.
      </p>

      <FileDropZone onFiles={handleFiles} loading={loading} />

      {results.length > 0 && (
        <div className="mt-6 space-y-3">
          {results.map((r, i) => (
            <div
              key={i}
              className={`rounded-lg border p-4 ${
                r.success
                  ? "border-green-200 bg-green-50"
                  : "border-red-200 bg-red-50"
              }`}
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className={`font-medium text-sm ${r.success ? "text-green-800" : "text-red-800"}`}>
                    {r.success ? "✓" : "✗"} {r.file}
                  </p>
                  {r.success && r.dataset && (
                    <p className="text-sm text-green-600 mt-1">
                      {r.dataset.recordCount.toLocaleString()} records &middot;{" "}
                      {r.dataset.fields.length} fields &middot;{" "}
                      {formatLabel[r.dataset.format]}
                    </p>
                  )}
                  {!r.success && (
                    <p className="text-sm text-red-600 mt-1">{r.error}</p>
                  )}
                </div>
                {r.success && r.dataset && (
                  <Link
                    to={`/data/${r.dataset.id}`}
                    className="text-sm text-blue-600 hover:text-blue-800 whitespace-nowrap"
                  >
                    View data →
                  </Link>
                )}
              </div>
            </div>
          ))}

          <div className="flex gap-3 pt-2">
            <Link
              to="/data"
              className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors"
            >
              View all datasets
            </Link>
            <button
              onClick={() => setResults([])}
              className="px-4 py-2 bg-white text-gray-700 text-sm font-medium rounded-lg border border-gray-300 hover:bg-gray-50 transition-colors"
            >
              Upload more
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
