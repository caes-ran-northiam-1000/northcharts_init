import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { projectsApi, type ProjectSummary } from "@/api/projects";
import { ApiError } from "@/api/client";
import { sampleDocument, templateDocument, type TemplateId } from "@/data/samples";
import type { ProjectDocument } from "@/data/types";
import { ProjectDocumentSchema } from "@/data/schema";
import { LIMITS } from "@/data/limits";

const TEMPLATES: Array<{ id: TemplateId; name: string; description: string; kind: string; badge: string }> = [
  { id: "revenue", name: "Revenue breakdown", description: "A clean part-to-whole view for product or category shares.", kind: "Pie chart", badge: "Popular" },
  { id: "monthly", name: "Monthly performance", description: "Track movement and patterns across a year of results.", kind: "Line chart", badge: "Trend" },
  { id: "regional", name: "Regional comparison", description: "Compare performance across regions or business units.", kind: "Bar chart", badge: "Compare" },
  { id: "executive", name: "Executive snapshot", description: "Put important business measures into a compact scorecard.", kind: "KPI cards", badge: "Summary" },
  { id: "funnel", name: "Conversion journey", description: "Understand the drop-off from first contact to customer.", kind: "Funnel", badge: "Process" },
  { id: "profit", name: "Profit movement", description: "Explain how individual drivers build to a final result.", kind: "Waterfall", badge: "Finance" },
];

const formatDate = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Recently updated" : new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(date);
};

export function ProjectsPage() {
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [query, setQuery] = useState("");
  const [showTrash, setShowTrash] = useState(false);
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const requestSequence = useRef(0);
  const importInput = useRef<HTMLInputElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onShortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchInput.current?.focus();
      }
    };
    window.addEventListener("keydown", onShortcut);
    return () => window.removeEventListener("keydown", onShortcut);
  }, []);

  const refresh = useCallback(async () => {
    const request = ++requestSequence.current;
    setLoading(true);
    try {
      const rows = await projectsApi.list(query.trim() || undefined, showTrash);
      if (request === requestSequence.current) {
        setProjects(rows);
        setError(null);
      }
    } catch (err) {
      if (request === requestSequence.current) {
        setError(err instanceof ApiError ? err.message : "Could not load projects.");
      }
    } finally {
      if (request === requestSequence.current) setLoading(false);
    }
  }, [query, showTrash]);

  useEffect(() => {
    const timer = window.setTimeout(() => void refresh(), 180);
    return () => window.clearTimeout(timer);
  }, [refresh]);

  const totalCharts = useMemo(() => projects.reduce((sum, project) => sum + project.artefactCount, 0), [projects]);
  const lastUpdated = projects[0] ? formatDate(projects[0].updatedAt) : "No activity yet";

  const create = async (event?: FormEvent, template?: TemplateId) => {
    event?.preventDefault();
    const trimmed = name.trim();
    if (!template && !trimmed) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const projectName = template ? TEMPLATES.find((item) => item.id === template)?.name ?? "New project" : trimmed;
      const document = template ? templateDocument(projectName, template) : sampleDocument(projectName);
      const created = await projectsApi.create(projectName, document);
      window.location.hash = `#/projects/${created.id}`;
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not create the project.");
    } finally {
      setBusy(false);
    }
  };

  const importProject = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      if (file.size > 2 * 1024 * 1024) throw new Error("This project file is larger than the 2 MB project limit.");
      const parsedJson: unknown = JSON.parse(await file.text());
      const parsed = ProjectDocumentSchema.safeParse(parsedJson);
      if (!parsed.success) {
        const issue = parsed.error.issues[0];
        throw new Error(`This is not a supported NorthCharts project file${issue ? `: ${issue.message}` : "."}`);
      }
      const document = parsed.data as ProjectDocument;
      const created = await projectsApi.create(document.name, document);
      window.location.hash = `#/projects/${created.id}`;
    } catch (err) {
      setError(err instanceof Error ? err.message : "The project file could not be imported.");
    } finally {
      setBusy(false);
      if (importInput.current) importInput.current.value = "";
    }
  };

  const trash = async (project: ProjectSummary) => {
    if (!window.confirm(`Move “${project.name}” to trash? It will be kept for 30 days.`)) return;
    setBusy(true);
    setError(null);
    try {
      await projectsApi.trash(project.id);
      setNotice(`“${project.name}” was moved to the trash.`);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "The project could not be moved to the trash.");
    } finally {
      setBusy(false);
    }
  };

  const restore = async (project: ProjectSummary) => {
    setBusy(true);
    setError(null);
    try {
      await projectsApi.restore(project.id);
      setNotice(`“${project.name}” was restored.`);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "The project could not be restored.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="home-layout">
      <aside className="home-sidebar" aria-label="Main navigation">
        <a className="brand-lockup" href="#/" aria-label="NorthChartsApp home">
          <span className="brand-mark" aria-hidden="true"><span /></span>
          <span className="brand-copy"><strong>NorthCharts</strong><small>Visualise · Analyse · Inspire</small></span>
        </a>
        <button type="button" className="primary sidebar-create" onClick={() => document.getElementById("new-project-name")?.focus()}>
          <span aria-hidden="true">＋</span> Create new
        </button>
        <nav className="side-nav">
          <a href="#/" className="active"><span aria-hidden="true">▦</span> My projects</a>
          <a href="#templates"><span aria-hidden="true">✦</span> Templates</a>
          <button type="button" onClick={() => importInput.current?.click()} disabled={busy}><span aria-hidden="true">⇧</span> Import project</button>
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-art" aria-hidden="true"><span className="mountain mountain-back" /><span className="mountain mountain-front" /></div>
          <strong>Your workspace, your work.</strong>
          <p>Projects are stored locally on this machine.</p>
          <span className="privacy-pill"><i /> Local workspace</span>
        </div>
      </aside>

      <div className="home-main">
        <header className="home-topbar">
          <div>
            <span className="eyebrow">YOUR CREATIVE WORKSPACE</span>
            <h1>Good work starts with good perspective.</h1>
          </div>
          <div className="topbar-actions">
            <label className="search-field">
              <span aria-hidden="true">⌕</span>
              <input ref={searchInput} aria-label="Search projects" type="search" value={query} placeholder="Search your projects…" onChange={(event) => setQuery(event.target.value)} />
              <kbd>⌘ K</kbd>
            </label>
            <button type="button" className="icon-button" title="Import project file" aria-label="Import project file" onClick={() => importInput.current?.click()} disabled={busy}>⇧</button>
          </div>
        </header>

        <section className="welcome-hero" aria-labelledby="welcome-title">
          <div className="hero-copy">
            <span className="hero-kicker">NORTHCHARTS STUDIO</span>
            <h2 id="welcome-title">Turn your data into something worth seeing.</h2>
            <p>Build clear charts, uncover patterns, and shape your ideas into visual stories. Start with a dataset or make a project from a template.</p>
            <div className="hero-points"><span>✦ Thoughtful visualisations</span><span>↗ Export-ready results</span><span>◈ Saved locally</span></div>
          </div>
          <div className="hero-visual" aria-hidden="true">
            <div className="hero-chart-card">
              <div className="hero-chart-heading"><span>Performance overview</span><span className="chart-dot" /></div>
              <div className="hero-chart-bars"><i style={{ height: "37%" }} /><i style={{ height: "53%" }} /><i style={{ height: "46%" }} /><i style={{ height: "69%" }} /><i style={{ height: "62%" }} /><i style={{ height: "84%" }} /><i style={{ height: "96%" }} /></div>
              <div className="hero-chart-foot"><span>Jan</span><span>Mar</span><span>May</span><span>Jul</span><span>Sep</span><span>Dec</span></div>
            </div>
            <div className="hero-orbit orbit-one" /><div className="hero-orbit orbit-two" />
            <div className="hero-floating-badge"><span>↗</span><strong>+24.8%</strong><small>Growth insight</small></div>
          </div>
        </section>

        <section className="metrics-row" aria-label="Workspace summary">
          <div className="metric-card"><span className="metric-icon">▦</span><div><strong>{projects.length}</strong><span>{showTrash ? "Projects in trash" : "Active projects"}</span></div></div>
          <div className="metric-card"><span className="metric-icon blue">◫</span><div><strong>{totalCharts}</strong><span>Charts and artefacts</span></div></div>
          <div className="metric-card"><span className="metric-icon violet">◷</span><div><strong className="metric-date">{projects[0] ? "Recent" : "—"}</strong><span>{lastUpdated}</span></div></div>
        </section>

        <section className="section-block" aria-labelledby="new-project-heading">
          <div className="section-heading"><div><span className="eyebrow">A FRESH CANVAS</span><h2 id="new-project-heading">Create a project</h2></div><span className="section-note">A project can hold many visual artefacts.</span></div>
          <form className="create-project-card" onSubmit={(event) => void create(event)}>
            <div className="create-icon">＋</div>
            <label htmlFor="new-project-name"><strong>Start with a new project</strong><span>Give your work a name. You can change it at any time.</span></label>
            <input id="new-project-name" aria-label="New project name" value={name} maxLength={LIMITS.maxNameLength} placeholder="e.g. Annual performance review" onChange={(event) => setName(event.target.value)} />
            <button type="submit" className="primary" disabled={!name.trim() || busy}>{busy ? "Creating…" : "Create project"}<span aria-hidden="true"> →</span></button>
          </form>
        </section>

        <section className="section-block" id="templates" aria-labelledby="templates-heading">
          <div className="section-heading"><div><span className="eyebrow">A HEAD START</span><h2 id="templates-heading">Start from a template</h2></div><span className="section-note">Real sample data. Fully editable.</span></div>
          <div className="template-grid">
            {TEMPLATES.map((template, index) => (
              <article className="template-card" key={template.id}>
                <div className={`template-preview template-preview-${index + 1}`} aria-hidden="true">
                  <TemplateGlyph kind={template.id} />
                  <span className="template-badge">{template.badge}</span>
                </div>
                <div className="template-card-body"><span className="template-kind">{template.kind}</span><h3>{template.name}</h3><p>{template.description}</p><button type="button" onClick={() => void create(undefined, template.id)} disabled={busy}>Use template <span aria-hidden="true">→</span></button></div>
              </article>
            ))}
          </div>
        </section>

        <section className="section-block" aria-labelledby="projects-heading">
          <div className="section-heading"><div><span className="eyebrow">YOUR LIBRARY</span><h2 id="projects-heading">{showTrash ? "Trash" : "Recent projects"}</h2></div><label className="trash-toggle"><input type="checkbox" checked={showTrash} onChange={(event) => setShowTrash(event.target.checked)} /> Show trash</label></div>
          {error ? <p className="inline-alert" role="alert">{error}</p> : null}
          {notice ? <p className="inline-notice" role="status">{notice}</p> : null}
          {loading ? <p className="loading-state" role="status">Loading your projects…</p> : null}
          {!loading && projects.length === 0 ? <div className="empty-state"><span>◈</span><strong>{showTrash ? "Your trash is empty" : "Your project library is ready"}</strong><p>{showTrash ? "Projects you move here stay available for 30 days." : "Create a project above or choose a template to make your first visualisation."}</p></div> : null}
          {projects.length > 0 ? (
            <div className="project-grid">
              {projects.map((project, index) => (
                <article className="project-card" key={project.id}>
                  <div className={`project-thumb project-thumb-${index % 4}`} aria-hidden="true"><ProjectGlyph index={index} /></div>
                  <div className="project-card-content">
                    <div className="project-card-title-row">
                      {showTrash ? <strong>{project.name}</strong> : <a href={`#/projects/${project.id}`}>{project.name}</a>}
                      <span className="project-menu-dot" aria-hidden="true">•••</span>
                    </div>
                    <div className="project-meta"><span>{project.artefactCount} {project.artefactCount === 1 ? "chart" : "charts"}</span><i /> <span>Edited {formatDate(project.updatedAt)}</span></div>
                    <div className="project-card-actions">
                      {showTrash ? <button type="button" onClick={() => void restore(project)} disabled={busy}>Restore project</button> : <a href={`#/projects/${project.id}`}>Open project <span aria-hidden="true">→</span></a>}
                      {!showTrash ? <button type="button" className="text-button danger-text" onClick={() => void trash(project)} disabled={busy}>Move to trash</button> : null}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : null}
        </section>

        <footer className="home-footer"><span>NorthChartsApp</span><span>Made for clear thinking and beautiful work.</span><span>Local-first · Private by default</span></footer>
      </div>
      <input ref={importInput} className="visually-hidden" type="file" accept="application/json,.json" aria-label="Choose a NorthCharts project JSON file" onChange={(event) => void importProject(event.target.files?.[0])} />
    </div>
  );
}

function TemplateGlyph({ kind }: { kind: TemplateId }) {
  if (kind === "revenue") return <svg viewBox="0 0 180 104"><path d="M85 13a35 35 0 1 0 35 35H85Z" fill="#2f78d8"/><path d="M85 13a35 35 0 0 1 35 35H85Z" fill="#73b9ec"/><path d="M85 48h35a35 35 0 0 1-52 30Z" fill="#8a91e8"/><circle cx="85" cy="48" r="13" fill="#fff"/></svg>;
  if (kind === "monthly") return <svg viewBox="0 0 180 104"><path d="M12 82H168M12 54H168M12 26H168" stroke="#d5e3f5"/><path d="M16 74 42 61 66 66 91 42 116 49 142 24 164 18" fill="none" stroke="#2879d8" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/><path d="M16 74 42 61 66 66 91 42 116 49 142 24 164 18V84H16Z" fill="#6eb4ed" opacity=".18"/></svg>;
  if (kind === "regional") return <svg viewBox="0 0 180 104">{[42,64,51,82,69].map((height, i) => <rect key={i} x={22 + i * 29} y={88 - height} width="17" height={height} rx="4" fill={i === 3 ? "#226bd0" : "#83b9ed"}/>)}</svg>;
  if (kind === "executive") return <svg viewBox="0 0 180 104">{[0,1,2].map((n) => <g key={n}><rect x={12+n*55} y="18" width="47" height="68" rx="7" fill="#fff" stroke="#cbdcf0"/><rect x={20+n*55} y="27" width="22" height="5" rx="2" fill="#9ab5d7"/><rect x={20+n*55} y="44" width="31" height="14" rx="3" fill={n===1?"#2879d8":"#6ca9e4"}/><rect x={20+n*55} y="68" width="27" height="4" rx="2" fill="#d9e7f7"/></g>)}</svg>;
  if (kind === "funnel") return <svg viewBox="0 0 180 104"><path d="M24 16H156L143 34H37Z" fill="#2c78d6"/><path d="M37 39H143L129 57H51Z" fill="#579fe2"/><path d="M51 62H129L115 80H65Z" fill="#86bde9"/></svg>;
  return <svg viewBox="0 0 180 104"><path d="M18 20H85V42H18Z" fill="#2e79d5"/><path d="M89 20H161V42H89Z" fill="#73a9df"/><path d="M18 46H64V84H18Z" fill="#80b5e8"/><path d="M68 46H161V84H68Z" fill="#bdd8f3"/></svg>;
}

function ProjectGlyph({ index }: { index: number }) {
  if (index % 4 === 1) return <svg viewBox="0 0 220 116"><circle cx="110" cy="55" r="36" fill="none" stroke="#dbeafe" strokeWidth="19"/><path d="M110 19a36 36 0 0 1 33 50" fill="none" stroke="#2879d8" strokeWidth="19" strokeLinecap="round"/><path d="M110 19a36 36 0 0 0-35 46" fill="none" stroke="#7db7e9" strokeWidth="19" strokeLinecap="round"/></svg>;
  if (index % 4 === 2) return <svg viewBox="0 0 220 116">{[34,51,43,72,65,88].map((height, i) => <rect key={i} x={35 + i * 25} y={98 - height} width="14" height={height} rx="3" fill={i===5?"#2879d8":"#82b8e8"}/>)}</svg>;
  if (index % 4 === 3) return <svg viewBox="0 0 220 116"><path d="M22 83 59 58 92 64 126 34 160 45 195 17" fill="none" stroke="#2879d8" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/><path d="M22 83 59 58 92 64 126 34 160 45 195 17V99H22Z" fill="#76b6ec" opacity=".18"/></svg>;
  return <svg viewBox="0 0 220 116"><rect x="26" y="20" width="168" height="76" rx="10" fill="#ffffff" stroke="#d7e6f7"/><path d="M42 78H178M42 60H178M42 42H178" stroke="#e7eff9"/>{[24,37,30,52,46,63].map((height, i) => <rect key={i} x={49 + i * 19} y={82 - height} width="11" height={height} rx="3" fill={i===5?"#2879d8":"#8bbce9"}/>)}</svg>;
}
