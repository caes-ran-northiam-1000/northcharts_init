import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { DataTable, parseCell } from "@/editor/DataTable";
import { sampleDocument } from "@/data/samples";
import type { ProjectDocument } from "@/data/types";

describe("parseCell", () => {
  it("parses plain numbers and keeps other text for validation", () => {
    expect(parseCell("12.5")).toBe(12.5);
    expect(parseCell("-3")).toBe(-3);
    expect(parseCell("")).toBeNull();
    expect(parseCell("n/a")).toBe("n/a");
    expect(parseCell("1e3")).toBe("1e3");
  });
});

describe("DataTable", () => {
  it("reports cell edits as grouped document updates", () => {
    const onChange = vi.fn();
    const doc = sampleDocument("Test");
    render(<DataTable dataset={doc.datasets[0]} cellIssues={new Map()} onChange={onChange} datasetIndex={0} />);

    const input = screen.getByLabelText("Revenue, row 1") as HTMLInputElement;
    expect(input.value).toBe("45");
    fireEvent.change(input, { target: { value: "50" } });

    expect(onChange).toHaveBeenCalledTimes(1);
    const [updater, groupKey] = onChange.mock.calls[0] as [(d: ProjectDocument) => ProjectDocument, string];
    expect(groupKey).toBe("cell:r_1:f_revenue");
    const updated = updater(doc);
    expect(updated.datasets[0].records[0].values.f_revenue).toBe(50);
    expect(doc.datasets[0].records[0].values.f_revenue).toBe(45);
  });

  it("adds and deletes rows", () => {
    const onChange = vi.fn();
    const doc = sampleDocument("Test");
    render(<DataTable dataset={doc.datasets[0]} cellIssues={new Map()} onChange={onChange} datasetIndex={0} />);

    fireEvent.click(screen.getByRole("button", { name: "Add row" }));
    const added = onChange.mock.calls[0][0](doc) as ProjectDocument;
    expect(added.datasets[0].records).toHaveLength(4);

    fireEvent.click(screen.getByRole("button", { name: "Delete row 1" }));
    const removed = onChange.mock.calls[1][0](doc) as ProjectDocument;
    expect(removed.datasets[0].records.map((r) => r.id)).toEqual(["r_2", "r_3"]);
  });

  it("marks invalid cells for assistive technology", () => {
    const doc = sampleDocument("Test");
    const issues = new Map([["r_1:f_revenue", "\"x\" is not a number."]]);
    render(
      <DataTable
        dataset={{ ...doc.datasets[0], fields: doc.datasets[0].fields }}
        cellIssues={issues}
        onChange={vi.fn()}
        datasetIndex={0}
      />,
    );
    expect(screen.getByLabelText("Revenue, row 1")).toHaveAttribute("aria-invalid", "true");
  });
});
