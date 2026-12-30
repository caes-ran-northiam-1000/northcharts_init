import { useEffect, useState } from "react";
import { ErrorBoundary } from "./ErrorBoundary";
import { ProjectsPage } from "@/projects/ProjectsPage";
import { EditorPage } from "@/editor/EditorPage";

type Route = { name: "projects" } | { name: "editor"; projectId: string };

/** Hash routes: '#/' lists projects, '#/projects/<id>' opens the editor. */
export function parseRoute(hash: string): Route {
  const match = /^#\/projects\/([A-Za-z0-9_-]+)$/.exec(hash);
  if (match) return { name: "editor", projectId: match[1] };
  return { name: "projects" };
}

export function App() {
  const [route, setRoute] = useState<Route>(() => parseRoute(window.location.hash));

  useEffect(() => {
    const onChange = () => setRoute(parseRoute(window.location.hash));
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <main id="main">
        <ErrorBoundary label="This page">
          {route.name === "editor" ? (
            <EditorPage key={route.projectId} projectId={route.projectId} />
          ) : (
            <ProjectsPage />
          )}
        </ErrorBoundary>
      </main>
    </>
  );
}
