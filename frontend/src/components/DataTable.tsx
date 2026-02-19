interface Props {
  fields: string[];
  records: Record<string, unknown>[];
}

function cellValue(v: unknown): string {
  if (v === null || v === undefined) return "";
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

export default function DataTable({ fields, records }: Props) {
  if (records.length === 0) {
    return <p className="text-gray-500 text-sm">No records</p>;
  }

  return (
    <div className="overflow-auto rounded-lg border border-gray-200 shadow-sm">
      <table className="min-w-full divide-y divide-gray-200 text-sm">
        <thead className="bg-gray-50 sticky top-0">
          <tr>
            {fields.map((f) => (
              <th
                key={f}
                className="px-3 py-2 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider whitespace-nowrap"
              >
                {f}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="bg-white divide-y divide-gray-100">
          {records.map((row, i) => (
            <tr key={i} className="hover:bg-gray-50">
              {fields.map((f) => (
                <td
                  key={f}
                  className="px-3 py-2 text-gray-700 max-w-xs truncate"
                  title={cellValue(row[f])}
                >
                  {cellValue(row[f]) || (
                    <span className="text-gray-300 italic">null</span>
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
