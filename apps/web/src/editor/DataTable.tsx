import { useId } from "react";
import type { CellValue, Dataset, ProjectDocument } from "@/data/types";
import { LIMITS } from "@/data/limits";
import { newId } from "@/data/samples";

interface Props {
  dataset: Dataset;
  /** Cell messages keyed by `${recordId}:${fieldId}`. */
  cellIssues: Map<string, string>;
  onChange: (updater: (doc: ProjectDocument) => ProjectDocument, groupKey?: string) => void;
  datasetIndex: number;
}

/** Converts typed text to a number when it is numeric; otherwise keeps the text so validation can explain it. */
export function parseCell(text: string): CellValue {
  const trimmed = text.trim();
  if (trimmed === "") return null;
  const numeric = Number(trimmed);
  return Number.isFinite(numeric) && /^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?$/i.test(trimmed) ? numeric : text;
}

export function DataTable({ dataset, cellIssues, onChange, datasetIndex }: Props) {
  const captionId = useId();
  const canAddRow = dataset.records.length < LIMITS.maxRecordsPerDataset;

  const updateDataset = (fn: (ds: Dataset) => Dataset, groupKey?: string) =>
    onChange((doc) => {
      const datasets = doc.datasets.map((ds, i) => (i === datasetIndex ? fn(ds) : ds));
      return { ...doc, datasets };
    }, groupKey);

  const setCell = (recordId: string, fieldId: string, value: CellValue) =>
    updateDataset(
      (ds) => ({
        ...ds,
        records: ds.records.map((r) =>
          r.id === recordId ? { ...r, values: { ...r.values, [fieldId]: value } } : r,
        ),
      }),
      `cell:${recordId}:${fieldId}`,
    );

  const addRow = () =>
    updateDataset((ds) => ({
      ...ds,
      records: [
        ...ds.records,
        { id: newId("r"), values: Object.fromEntries(ds.fields.map((f) => [f.id, null])) },
      ],
    }));

  const removeRow = (recordId: string) =>
    updateDataset((ds) => ({ ...ds, records: ds.records.filter((r) => r.id !== recordId) }));

  const renameField = (fieldId: string, name: string) =>
    updateDataset(
      (ds) => ({
        ...ds,
        fields: ds.fields.map((f) => (f.id === fieldId ? { ...f, name } : f)),
      }),
      `field:${fieldId}`,
    );

  return (
    <section aria-labelledby={captionId}>
      <h3 id={captionId} style={{ margin: "0 0 8px", fontSize: "1rem" }}>
        {dataset.name}
      </h3>
      <div className="data-grid-wrap">
        <table className="data-grid">
          <thead>
            <tr>
              <th scope="col" aria-label="Row number">
                #
              </th>
              {dataset.fields.map((field) => (
                <th scope="col" key={field.id}>
                  <label style={{ display: "grid", gap: 2 }}>
                    <span className="status">{field.role === "measure" ? "Number" : "Label"}</span>
                    <input
                      value={field.name}
                      aria-label={`Column name for ${field.role} field`}
                      onChange={(event) => renameField(field.id, event.target.value)}
                      maxLength={LIMITS.maxNameLength}
                    />
                  </label>
                </th>
              ))}
              <th scope="col">
                <span className="status">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {dataset.records.map((record, index) => {
              return (
                <tr key={record.id}>
                  <td className="status">{index + 1}</td>
                  {dataset.fields.map((field) => {
                    const raw = record.values[field.id];
                    const text = raw === null || raw === undefined ? "" : String(raw);
                    const problem = cellIssues.get(`${record.id}:${field.id}`);
                    return (
                      <td key={field.id}>
                        <input
                          value={text}
                          inputMode={field.role === "measure" ? "decimal" : "text"}
                          aria-label={`${field.name}, row ${index + 1}`}
                          aria-invalid={problem !== undefined}
                          title={problem}
                          maxLength={LIMITS.maxCellTextLength}
                          onChange={(event) => setCell(record.id, field.id, parseCell(event.target.value))}
                        />
                      </td>
                    );
                  })}
                  <td>
                    <button
                      type="button"
                      className="danger"
                      aria-label={`Delete row ${index + 1}`}
                      onClick={() => removeRow(record.id)}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="row" style={{ marginTop: 10 }}>
        <button type="button" onClick={addRow} disabled={!canAddRow}>
          ＋ Add row
        </button>
        {!canAddRow ? <span className="status">The row limit of {LIMITS.maxRecordsPerDataset} is reached.</span> : null}
      </div>
    </section>
  );
}
