import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ProjectsPage } from "@/projects/ProjectsPage";
import { parseRoute } from "@/app/App";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("routing", () => {
  it("parses the project list and editor routes", () => {
    expect(parseRoute("")).toEqual({ name: "projects" });
    expect(parseRoute("#/")).toEqual({ name: "projects" });
    expect(parseRoute("#/projects/01JABC")).toEqual({ name: "editor", projectId: "01JABC" });
    expect(parseRoute("#/projects/../../etc")).toEqual({ name: "projects" });
  });
});

describe("ProjectsPage", () => {
  it("lists projects returned by the API", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify([
          {
            id: "01",
            name: "Revenue Review",
            description: null,
            revision: 3,
            artefactCount: 2,
            createdAt: "2026-01-01T00:00:00Z",
            updatedAt: "2026-01-02T00:00:00Z",
            deletedAt: null,
          },
        ]),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    render(<ProjectsPage />);
    await waitFor(() => expect(screen.getByRole("link", { name: "Revenue Review" })).toBeInTheDocument());
    expect(screen.getByText(/2 charts/)).toBeInTheDocument();
  });

  it("shows a clear message when the server cannot be reached", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("Failed to fetch"));
    render(<ProjectsPage />);
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Cannot reach the NorthCharts server"));
  });
});
