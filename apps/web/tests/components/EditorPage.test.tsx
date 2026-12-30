import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EditorPage } from "@/editor/EditorPage";
import { sampleDocument } from "@/data/samples";

function detail(revision = 0) {
  return {
    id: "01PROJECT",
    name: "Sample",
    description: null,
    revision,
    artefactCount: 1,
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-01T00:00:00Z",
    deletedAt: null,
    document: sampleDocument("Sample"),
  };
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("EditorPage", () => {
  it("loads a project, edits a value, and undoes the edit", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith("/versions")) return json([]);
      if (url.endsWith("/draft") && init?.method === "PUT") return json(detail(1));
      return json(detail());
    });

    render(<EditorPage projectId="01PROJECT" />);

    const cell = (await screen.findByLabelText("Revenue, row 1")) as HTMLInputElement;
    expect(cell.value).toBe("45");

    const undo = screen.getByRole("button", { name: "Undo" });
    expect(undo).toBeDisabled();

    fireEvent.change(cell, { target: { value: "60" } });
    expect((screen.getByLabelText("Revenue, row 1") as HTMLInputElement).value).toBe("60");
    expect(undo).toBeEnabled();

    fireEvent.click(undo);
    await waitFor(() =>
      expect((screen.getByLabelText("Revenue, row 1") as HTMLInputElement).value).toBe("45"),
    );
  });

  it("shows a helpful message when the project does not exist", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      json({ error: { code: "NOT_FOUND", message: "Project not found.", details: [] } }, 404),
    );
    render(<EditorPage projectId="01MISSING" />);
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent("does not exist or was moved to trash"),
    );
  });
});
