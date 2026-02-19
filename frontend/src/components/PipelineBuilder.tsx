import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  PointerSensor,
  useSensor,
  useSensors,
  useDroppable,
  useDraggable,
} from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import { useState } from "react";
import type { PipelineMapping, PostgresColumn } from "../types";

// ─── Draggable Source Field ───────────────────────────────────────────────────

function SourceField({ field, mapped }: { field: string; mapped: boolean }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } =
    useDraggable({ id: `src:${field}` });

  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-sm font-mono cursor-grab select-none transition-all
        ${isDragging ? "opacity-30" : ""}
        ${mapped
          ? "border-green-300 bg-green-50 text-green-700"
          : "border-gray-200 bg-white text-gray-700 hover:border-blue-300 hover:shadow-sm"
        }`}
      style={{ transform: CSS.Translate.toString(transform) }}
    >
      <span className="w-2 h-2 rounded-full flex-shrink-0 bg-current opacity-60" />
      {field}
      {mapped && (
        <span className="ml-auto text-xs text-green-500 font-sans">mapped</span>
      )}
    </div>
  );
}

// ─── Droppable Target Column ──────────────────────────────────────────────────

interface TargetColumnProps {
  column: PostgresColumn;
  mappedSource: string | undefined;
  onClear: () => void;
}

function TargetColumn({ column, mappedSource, onClear }: TargetColumnProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: `tgt:${column.column_name}`,
  });

  return (
    <div className="flex items-center gap-2">
      {/* Column info */}
      <div className="w-52 flex-shrink-0">
        <div className="text-sm font-mono text-gray-800">{column.column_name}</div>
        <div className="text-xs text-gray-400">{column.data_type}</div>
      </div>

      {/* Arrow */}
      <div className="text-gray-300 text-lg select-none">←</div>

      {/* Drop zone */}
      <div
        ref={setNodeRef}
        className={`flex-1 min-h-[40px] rounded-lg border-2 border-dashed transition-all flex items-center px-3
          ${isOver ? "border-blue-400 bg-blue-50" : mappedSource ? "border-green-300 bg-green-50" : "border-gray-200 bg-gray-50"}
        `}
      >
        {mappedSource ? (
          <div className="flex items-center justify-between w-full">
            <span className="text-sm font-mono text-green-700">{mappedSource}</span>
            <button
              onClick={onClear}
              className="ml-2 text-gray-400 hover:text-red-500 transition-colors text-xs"
              title="Remove mapping"
            >
              ✕
            </button>
          </div>
        ) : (
          <span className="text-xs text-gray-400 select-none">
            {isOver ? "Drop here" : "Drag a field here"}
          </span>
        )}
      </div>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

interface Props {
  sourceFields: string[];
  targetColumns: PostgresColumn[];
  mappings: PipelineMapping[];
  onChange: (mappings: PipelineMapping[]) => void;
}

export default function PipelineBuilder({
  sourceFields,
  targetColumns,
  mappings,
  onChange,
}: Props) {
  const [activeField, setActiveField] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } })
  );

  const mappingMap = Object.fromEntries(
    mappings.map((m) => [m.targetColumn, m.sourceField])
  );
  const mappedSources = new Set(mappings.map((m) => m.sourceField));

  const handleDragStart = (e: DragStartEvent) => {
    const id = String(e.active.id);
    if (id.startsWith("src:")) setActiveField(id.slice(4));
  };

  const handleDragEnd = (e: DragEndEvent) => {
    setActiveField(null);
    const srcId = String(e.active.id);
    const dstId = e.over ? String(e.over.id) : null;

    if (!srcId.startsWith("src:") || !dstId?.startsWith("tgt:")) return;

    const sourceField = srcId.slice(4);
    const targetColumn = dstId.slice(4);

    const filtered = mappings.filter(
      (m) => m.targetColumn !== targetColumn && m.sourceField !== sourceField
    );
    onChange([...filtered, { sourceField, targetColumn }]);
  };

  const clearMapping = (targetColumn: string) => {
    onChange(mappings.filter((m) => m.targetColumn !== targetColumn));
  };

  const clearAll = () => onChange([]);

  return (
    <DndContext
      sensors={sensors}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <div className="flex gap-6">
        {/* Left: Source Fields */}
        <div className="w-56 flex-shrink-0">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold text-gray-700 text-sm uppercase tracking-wide">
              Source Fields
            </h3>
            <span className="text-xs text-gray-400">
              {mappings.length}/{targetColumns.length} mapped
            </span>
          </div>
          <div className="flex flex-col gap-2 max-h-[500px] overflow-y-auto pr-1">
            {sourceFields.map((f) => (
              <SourceField key={f} field={f} mapped={mappedSources.has(f)} />
            ))}
          </div>
        </div>

        {/* Right: Target Columns */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold text-gray-700 text-sm uppercase tracking-wide">
              Target Columns
            </h3>
            {mappings.length > 0 && (
              <button
                onClick={clearAll}
                className="text-xs text-red-400 hover:text-red-600 transition-colors"
              >
                Clear all
              </button>
            )}
          </div>
          <div className="flex flex-col gap-3 max-h-[500px] overflow-y-auto pr-1">
            {targetColumns.map((col) => (
              <TargetColumn
                key={col.column_name}
                column={col}
                mappedSource={mappingMap[col.column_name]}
                onClear={() => clearMapping(col.column_name)}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Drag overlay */}
      <DragOverlay>
        {activeField && (
          <div className="px-3 py-2 rounded-lg border border-blue-400 bg-blue-50 text-sm font-mono text-blue-700 shadow-lg cursor-grabbing">
            {activeField}
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}
