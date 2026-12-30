import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactElement } from "react";
import { projectsApi, type ProjectDetail } from "@/api/projects";
import { ApiError } from "@/api/client";
import { getArtefact } from "@/artefacts/registry";
import { newId } from "@/data/samples";
import type { Artefact, ArtefactStyle, ArtefactTypeId, Dataset } from "@/data/types";
import { LIMITS } from "@/data/limits";
import { validateArtefact, type Issue } from "@/data/validation";
import { downloadBlob, downloadText, safeFilename, serialiseSvg } from "@/export/svg";
import { svgToPngBlob } from "@/export/raster";
import { useDocumentHistory } from "./useDocumentHistory";
import { useProjectSync, type SaveStatus } from "./useProjectSync";
import { DataTable } from "./DataTable";
import { ArtefactList } from "./ArtefactList";
import { Inspector } from "./Inspector";
import { Preview, PREVIEW_SIZE, usePreview } from "./Preview";
import { VersionsPanel } from "./VersionsPanel";
import { ImportPanel } from "./ImportPanel";

export function EditorPage({ projectId }: { projectId: string }) {
  const [detail, setDetail] = useState<ProjectDetail | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setLoadError(null);
      setDetail(await projectsApi.get(projectId));
    } catch (err) {
      setLoadError(err instanceof ApiError && err.status === 404 ? "This project does not exist or was moved to trash." : err instanceof Error ? err.message : "The project could not be loaded.");
    }
  }, [projectId]);

  useEffect(() => { void load(); }, [load]);

  if (loadError) {
    return <div className="page"><div className="card load-error-card"><span className="error-mark">!</span><h1>Project unavailable</h1><p role="alert" className="field-error">{loadError}</p><a className="button primary" href="#/">Back to projects</a></div></div>;
  }
  if (!detail) return <div className="page"><p className="status" role="status">Loading project…</p></div>;

  return <Workspace key={detail.id} detail={detail} />;
}

function Workspace({ detail }: { detail: ProjectDetail }) {
  const history = useDocumentHistory(detail.document);
  const { doc, isDirty } = history;
  const sync = useProjectSync({
    projectId: detail.id,
    initialRevision: detail.revision,
    doc,
    isDirty,
    markSaved: history.markSaved,
  });

  const [selectedId, setSelectedId] = useState<string | null>(doc.artefacts[0]?.id ?? null);
  const [activeDatasetId, setActiveDatasetId] = useState<string | null>(doc.datasets[0]?.id ?? null);
  const [showImport, setShowImport] = useState(false);
  const selected = doc.artefacts.find((artefact) => artefact.id === selectedId) ?? doc.artefacts[0];
  const dataset: Dataset | undefined =
    doc.datasets.find((item) => item.id === activeDatasetId) ??
    doc.datasets.find((item) => item.id === selected?.datasetId) ?? doc.datasets[0];
  const datasetIndex = dataset ? doc.datasets.findIndex((item) => item.id === dataset.id) : -1;
  const selectedDataset = doc.datasets.find((item) => item.id === selected?.datasetId) ?? dataset;

  const lastValid = useRef<{ key: string; element: ReactElement } | null>(null);
  const previewKey = `${selected?.id ?? "none"}:${selected?.type ?? "none"}:${selectedDataset?.id ?? "none"}`;
  const writeLastValid = useCallback((element: ReactElement) => { lastValid.current = { key: previewKey, element }; }, [previewKey]);
  const preview = usePreview(selected, selectedDataset, lastValid, previewKey, writeLastValid);
  const previewRef = useRef<HTMLDivElement>(null);
  const [exportMessage, setExportMessage] = useState<string | null>(null);
  const [reloading, setReloading] = useState(false);

  const cellIssues = useMemo(() => {
    const map = new Map<string, string>();
    if (!selected || !dataset || !selectedDataset || dataset.id !== selectedDataset.id) return map;
    const issues: Issue[] = validateArtefact(selectedDataset, selected, {
      requireNonNegative: getArtefact(selected.type).requireNonNegative,
      minPoints: getArtefact(selected.type).minPoints,
    });
    for (const issue of issues) {
      if (issue.recordId && issue.fieldId && !map.has(`${issue.recordId}:${issue.fieldId}`)) {
        map.set(`${issue.recordId}:${issue.fieldId}`, issue.message);
      }
    }
    return map;
  }, [selected, dataset, selectedDataset]);

  // Protect unsaved work on navigation or browser close. The API autosaves as well.
  useEffect(() => {
    const warnBeforeLeave = (event: BeforeUnloadEvent) => {
      if (!history.isDirty) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warnBeforeLeave);
    return () => window.removeEventListener("beforeunload", warnBeforeLeave);
  }, [history.isDirty]);

  const dirtyRef = useRef(isDirty);
  dirtyRef.current = isDirty;
  const saveRef = useRef(sync.save);
  saveRef.current = sync.save;
  const saveIfNeeded = useCallback(async () => (dirtyRef.current ? saveRef.current() : true), []);

  const addArtefact = (type: ArtefactTypeId) => {
    if (!dataset) {
      setExportMessage("Import a dataset before adding an artefact.");
      return;
    }
    const definition = getArtefact(type);
    const category = dataset.fields.find((field) => field.role === "category");
    const measure = dataset.fields.find((field) => field.role === "measure");
    if (!category || !measure) {
      setExportMessage("Add a label column and a number column before adding a visualisation.");
      return;
    }
    if (doc.artefacts.length >= LIMITS.maxArtefactsPerProject) {
      setExportMessage(`A project can hold at most ${LIMITS.maxArtefactsPerProject} artefacts.`);
      return;
    }
    const artefact: Artefact = {
      id: newId("art"),
      type,
      datasetId: dataset.id,
      mapping: { category: category.id, measure: measure.id },
      style: {
        title: `${dataset.name}`,
        palette: "indigo",
        legend: definition.family === "part-to-whole",
        showValues: true,
      },
    };
    history.edit((document) => ({ ...document, artefacts: [...document.artefacts, artefact] }));
    setSelectedId(artefact.id);
    setExportMessage(null);
  };

  const selectArtefact = (id: string) => {
    setSelectedId(id);
    const chosen = doc.artefacts.find((artefact) => artefact.id === id);
    if (chosen) setActiveDatasetId(chosen.datasetId);
  };

  const importDataset = (imported: Dataset) => {
    if (doc.datasets.length >= LIMITS.maxDatasetsPerProject) {
      setExportMessage(`A project can hold at most ${LIMITS.maxDatasetsPerProject} datasets.`);
      return;
    }
    history.edit((document) => ({ ...document, datasets: [...document.datasets, imported] }));
    setActiveDatasetId(imported.id);
    setShowImport(false);
    setExportMessage(`Dataset “${imported.name}” created with ${imported.records.length} rows.`);
  };

  const removeArtefact = (id: string) => {
    const remaining = doc.artefacts.filter((artefact) => artefact.id !== id);
    history.edit((document) => ({ ...document, artefacts: remaining }));
    if (selectedId === id) {
      const next = remaining[0];
      setSelectedId(next?.id ?? null);
      if (next) setActiveDatasetId(next.datasetId);
    }
  };

  const updateSelected = (patch: (artefact: Artefact) => Artefact, groupKey?: string) => {
    if (!selected) return;
    history.edit(
      (document) => ({ ...document, artefacts: document.artefacts.map((artefact) => artefact.id === selected.id ? patch(artefact) : artefact) }),
      groupKey,
    );
  };

  const changeType = (type: ArtefactTypeId) => updateSelected((artefact) => ({ ...artefact, type }));
  const changeStyle = (partial: Partial<ArtefactStyle>, groupKey: string) =>
    updateSelected((artefact) => ({ ...artefact, style: { ...artefact.style, ...partial } }), groupKey);
  const changeMapping = (partial: Partial<Artefact["mapping"]>) =>
    updateSelected((artefact) => ({ ...artefact, mapping: { ...artefact.mapping, ...partial } }));
  const updateDocName = (name: string) => history.edit((document) => ({ ...document, name }), "doc:name");

  const getPreviewSvg = () => previewRef.current?.querySelector("svg") as SVGSVGElement | null;
  const exportSvg = () => {
    const svg = getPreviewSvg();
    if (!svg) return setExportMessage("There is no valid chart preview to export.");
    downloadText(safeFilename(doc.name, "svg"), serialiseSvg(svg), "image/svg+xml");
    setExportMessage("SVG exported successfully.");
  };
  const exportPng = async () => {
    const svg = getPreviewSvg();
    if (!svg) return setExportMessage("There is no valid chart preview to export.");
    try {
      const blob = await svgToPngBlob(serialiseSvg(svg), PREVIEW_SIZE.width, PREVIEW_SIZE.height, 2);
      downloadBlob(safeFilename(doc.name, "png"), blob);
      setExportMessage("PNG exported at 2× resolution.");
    } catch (err) { setExportMessage(err instanceof Error ? err.message : "PNG export failed."); }
  };
  const exportPdf = async () => {
    const svg = getPreviewSvg();
    if (!svg) return setExportMessage("There is no valid chart preview to export.");
    try {
      const { svgToPdfBlob } = await import("@/export/pdf");
      const blob = await svgToPdfBlob(svg, PREVIEW_SIZE.width, PREVIEW_SIZE.height);
      downloadBlob(safeFilename(doc.name, "pdf"), blob);
      setExportMessage("PDF exported successfully.");
    } catch (err) { setExportMessage(err instanceof Error ? `PDF export failed: ${err.message}` : "PDF export failed."); }
  };
  const exportJson = () => {
    downloadText(safeFilename(doc.name, "json"), JSON.stringify(doc, null, 2), "application/json");
    setExportMessage("Portable project JSON exported.");
  };
  const exportCsv = () => {
    if (!dataset) return setExportMessage("Choose a dataset before exporting CSV.");
    const quote = (value: unknown) => `"${String(value ?? "").replace(/"/g, '""')}"`;
    const lines = [
      dataset.fields.map((field) => quote(field.name)).join(","),
      ...dataset.records.map((record) => dataset.fields.map((field) => quote(record.values[field.id])).join(",")),
    ];
    downloadText(safeFilename(dataset.name, "csv"), `\uFEFF${lines.join("\r\n")}`, "text/csv");
    setExportMessage("Dataset CSV exported.");
  };

  const reloadLatest = async () => {
    setReloading(true);
    try {
      const latest = await projectsApi.get(detail.id);
      history.reset(latest.document);
      sync.resumeAfterReload(latest.revision, latest.document);
      setSelectedId(latest.document.artefacts[0]?.id ?? null);
      setActiveDatasetId(latest.document.datasets[0]?.id ?? null);
      setExportMessage("Latest saved version loaded.");
    } catch (err) {
      setExportMessage(err instanceof Error ? err.message : "The latest project could not be loaded.");
    } finally { setReloading(false); }
  };

  const restoredFromVersion = useCallback(async () => {
    const latest = await projectsApi.get(detail.id);
    history.reset(latest.document);
    sync.resumeAfterReload(latest.revision, latest.document);
    setSelectedId(latest.document.artefacts[0]?.id ?? null);
    setActiveDatasetId(latest.document.datasets[0]?.id ?? null);
  }, [detail.id, history, sync]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const mod = event.ctrlKey || event.metaKey;
    const target = event.target as HTMLElement;
    const inText = target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT" || target.isContentEditable;
    const key = event.key.toLowerCase();
    if (mod && key === "s") {
      event.preventDefault();
      void sync.save();
    } else if (mod && key === "z" && !inText) {
      event.preventDefault();
      if (event.shiftKey) history.redo(); else history.undo();
    } else if (mod && key === "y" && !inText) {
      event.preventDefault();
      history.redo();
    }
  };

  return (
    <div className="editor-shell" onKeyDown={onKeyDown}>
      <header className="app-header editor-header">
        <a href="#/" className="editor-brand" aria-label="Back to NorthCharts projects">
          <span className="brand-mark" aria-hidden="true"><span /></span>
          <span><strong>NorthCharts</strong><small>STUDIO</small></span>
        </a>
        <span className="header-divider" />
        <div className="header-project-field">
          <label htmlFor="project-name">PROJECT</label>
          <input id="project-name" value={doc.name} maxLength={LIMITS.maxNameLength} onChange={(event) => updateDocName(event.target.value)} />
        </div>
        <div className="header-tools">
          <div className="history-tools">
            <button type="button" onClick={history.undo} disabled={!history.canUndo} aria-keyshortcuts="Control+Z Meta+Z" title="Undo (Ctrl/Cmd+Z)" aria-label="Undo">↶</button>
            <button type="button" onClick={history.redo} disabled={!history.canRedo} aria-keyshortcuts="Control+Shift+Z Control+Y" title="Redo (Ctrl/Cmd+Shift+Z)" aria-label="Redo">↷</button>
          </div>
          <StatusText status={sync.status} message={sync.message} />
          <button type="button" className="primary save-button" onClick={() => void sync.save()} disabled={sync.status === "saving" || sync.status === "conflict"} aria-keyshortcuts="Control+S Meta+S">{sync.status === "saving" ? "Saving…" : "Save"}</button>
        </div>
        <div className="export-tools" aria-label="Export options">
          <button type="button" onClick={exportSvg} disabled={!selected} title="Export vector SVG">SVG</button>
          <button type="button" onClick={() => void exportPng()} disabled={!selected} title="Export high-resolution PNG">PNG</button>
          <button type="button" onClick={() => void exportPdf()} disabled={!selected} title="Export PDF">PDF</button>
          <button type="button" onClick={exportJson} title="Export project JSON">JSON</button>
        </div>
      </header>

      {sync.status === "conflict" ? (
        <div className="banner conflict-banner" role="alert">
          <div><strong>Another version was saved elsewhere.</strong><span>{sync.message} Export your current work as JSON before reloading if you need to preserve it.</span></div>
          <div className="row"><button type="button" onClick={exportJson}>Export my changes</button><button type="button" className="primary" onClick={() => void reloadLatest()} disabled={reloading}>{reloading ? "Reloading…" : "Reload latest"}</button></div>
        </div>
      ) : null}

      {showImport ? <ImportPanel onImport={importDataset} onClose={() => setShowImport(false)} /> : null}
      {exportMessage ? <p className="editor-message" role="status">{exportMessage}<button type="button" aria-label="Dismiss message" onClick={() => setExportMessage(null)}>×</button></p> : null}

      <div className="editor-workspace">
        <aside className="panel artefact-panel" aria-label="Artefacts and versions">
          <ArtefactList artefacts={doc.artefacts} selectedId={selected?.id ?? null} onSelect={selectArtefact} onAdd={addArtefact} onRemove={removeArtefact} />
          <div className="panel-separator" />
          <details className="versions-details">
            <summary><span>Project versions</span><small>Restore earlier work</small></summary>
            <VersionsPanel projectId={detail.id} onSaveRequested={saveIfNeeded} getRevision={sync.getRevision} onRestored={restoredFromVersion} />
          </details>
        </aside>

        <div className="editor-center-column">
          <section className="panel preview-panel" aria-label="Live chart preview">
            <div className="panel-topline">
              <div><span className="eyebrow">CANVAS</span><h2>Live preview</h2></div>
              <div className="preview-meta"><span className="live-indicator" /> Live rendering <span className="meta-separator">·</span>{selected ? getArtefact(selected.type).label : "No artefact selected"}</div>
            </div>
            <Preview artefact={selected} dataset={selectedDataset} result={preview} containerRef={previewRef} />
          </section>

          <section className="panel data-panel" aria-label="Dataset editor">
            <div className="panel-topline data-panel-heading">
              <div><span className="eyebrow">DATA STUDIO</span><h2>Dataset</h2></div>
              <div className="row data-actions"><button type="button" onClick={() => setShowImport((open) => !open)} aria-expanded={showImport}>＋ Import data</button><button type="button" onClick={exportCsv} disabled={!dataset}>↓ CSV</button></div>
            </div>
            {doc.datasets.length > 1 ? (
              <label className="field dataset-select">Active dataset
                <select value={dataset?.id ?? ""} onChange={(event) => setActiveDatasetId(event.target.value)}>
                  {doc.datasets.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
              </label>
            ) : null}
            {dataset ? <DataTable dataset={dataset} cellIssues={cellIssues} datasetIndex={datasetIndex} onChange={history.edit} /> : <div className="empty-data"><strong>No dataset yet</strong><p>Import CSV, TSV, or spreadsheet data to begin.</p><button type="button" className="primary" onClick={() => setShowImport(true)}>Import a dataset</button></div>}
          </section>
        </div>

        <aside className="panel inspector-panel" aria-label="Artefact properties">
          <div className="panel-topline"><div><span className="eyebrow">DESIGN CONTROLS</span><h2>Properties</h2></div><span className="properties-icon">◈</span></div>
          <Inspector artefact={selected} onChangeType={changeType} onChangeStyle={changeStyle} onChangeMapping={changeMapping} categoryOptions={doc.datasets.find((item) => item.id === selected?.datasetId)?.fields.filter((field) => field.role === "category") ?? []} measureOptions={doc.datasets.find((item) => item.id === selected?.datasetId)?.fields.filter((field) => field.role === "measure") ?? []} />
          <div className="inspector-footnote"><span>✦</span><p>Changes update your preview instantly. Your project saves automatically, and you can undo any edit.</p></div>
        </aside>
      </div>
      <footer className="editor-statusbar"><span><i className="status-dot" /> {sync.status === "saved" ? "All changes saved" : sync.status === "dirty" ? "Changes pending" : sync.status === "saving" ? "Saving project" : sync.status === "offline" ? "Offline · changes stay in this tab" : sync.status === "conflict" ? "Save conflict" : "Save needs attention"}</span><span>{doc.datasets.length} datasets <i /> {doc.artefacts.length} artefacts</span><span>NorthCharts Studio <i /> Local workspace</span></footer>
    </div>
  );
}

function StatusText({ status, message }: { status: SaveStatus; message: string | null }) {
  const labels: Record<SaveStatus, string> = {
    saved: "All changes saved",
    dirty: "Unsaved changes",
    saving: "Saving…",
    error: "Not saved",
    conflict: "Conflict",
    offline: "Offline · kept in this tab",
  };
  const cls = status === "saved" ? "status ok save-status" : status === "error" || status === "conflict" ? "status error save-status" : "status save-status";
  return <span className={cls} role="status" aria-live="polite" title={message ?? undefined}><i className="status-dot" />{labels[status]}</span>;
}
