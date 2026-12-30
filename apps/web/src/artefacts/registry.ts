import type { ArtefactTypeId } from "@/data/types";
import { renderPie, describePie } from "./charts/pie";
import { describeBars, renderBars } from "./charts/bars";
import { describeLine, renderLine } from "./charts/line";
import { describeArea, renderArea } from "./charts/area";
import { describeKpi, renderKpi } from "./charts/kpi";
import { describeTable, renderTable } from "./charts/table";
import { describeRadar, renderRadar } from "./charts/radar";
import { describeFunnel, renderFunnel } from "./charts/funnel";
import { describeWaterfall, renderWaterfall } from "./charts/waterfall";
import { describeTreemap, renderTreemap } from "./charts/treemap";
import { describeLollipop, renderLollipop } from "./charts/lollipop";
import type { ArtefactDefinition } from "./types";

/**
 * The single list of artefact types the editor understands. Adding a chart
 * means adding one entry here; the editor, history, persistence and export
 * need no changes.
 */
export const ARTEFACTS: readonly ArtefactDefinition[] = [
  {
    id: "pie",
    label: "Pie chart",
    family: "part-to-whole",
    description: "Shares of a whole. Best for 2 to 6 categories.",
    requireNonNegative: true,
    minPoints: 1,
    render: (input, size) => renderPie(input, size, 0, "pie"),
    describe: describePie,
  },
  {
    id: "donut",
    label: "Donut chart",
    family: "part-to-whole",
    description: "Shares of a whole with the centre open.",
    requireNonNegative: true,
    minPoints: 1,
    render: (input, size) => renderPie(input, size, 0.58, "donut"),
    describe: (input) => describePie(input).replace("Pie chart", "Donut chart"),
  },
  {
    id: "bar-vertical",
    label: "Bar chart (vertical)",
    family: "comparison",
    description: "Compare values across categories.",
    requireNonNegative: false,
    minPoints: 1,
    render: (input, size) => renderBars("vertical", input, size),
    describe: (input) => describeBars("vertical", input),
  },
  {
    id: "bar-horizontal",
    label: "Bar chart (horizontal)",
    family: "comparison",
    description: "Compare values when category names are long.",
    requireNonNegative: false,
    minPoints: 1,
    render: (input, size) => renderBars("horizontal", input, size),
    describe: (input) => describeBars("horizontal", input),
  },
  {
    id: "lollipop",
    label: "Lollipop chart",
    family: "comparison",
    description: "A clean dot-and-stem comparison, including positive and negative values.",
    requireNonNegative: false,
    minPoints: 1,
    render: renderLollipop,
    describe: describeLollipop,
  },
  {
    id: "line",
    label: "Line chart",
    family: "change-over-time",
    description: "Change across ordered categories such as months.",
    requireNonNegative: false,
    minPoints: 2,
    render: (input, size) => renderLine(input, size),
    describe: describeLine,
  },
  {
    id: "area",
    label: "Area chart",
    family: "change-over-time",
    description: "Volume over ordered categories, with the area under the line filled.",
    requireNonNegative: false,
    minPoints: 2,
    render: renderArea,
    describe: describeArea,
  },
  {
    id: "kpi",
    label: "KPI cards",
    family: "metrics",
    description: "One figure per row, with its share of the combined total.",
    requireNonNegative: false,
    minPoints: 1,
    render: renderKpi,
    describe: describeKpi,
  },
  {
    id: "table",
    label: "Table",
    family: "metrics",
    description: "Labels and values in a readable grid. Exports as a graphic.",
    requireNonNegative: false,
    minPoints: 1,
    render: renderTable,
    describe: describeTable,
  },
  {
    id: "radar",
    label: "Radar chart",
    family: "comparison",
    description: "Compare a set of dimensions on a radial scale. Best with 3–8 categories.",
    requireNonNegative: true,
    minPoints: 3,
    render: renderRadar,
    describe: describeRadar,
  },
  {
    id: "funnel",
    label: "Funnel chart",
    family: "flow",
    description: "Show ordered stages such as visits, leads, and conversions.",
    requireNonNegative: true,
    minPoints: 2,
    render: renderFunnel,
    describe: describeFunnel,
  },
  {
    id: "waterfall",
    label: "Waterfall chart",
    family: "flow",
    description: "Show how positive and negative changes build to a final total.",
    requireNonNegative: false,
    minPoints: 2,
    render: renderWaterfall,
    describe: describeWaterfall,
  },
  {
    id: "treemap",
    label: "Treemap",
    family: "part-to-whole",
    description: "Compare category contributions using proportional areas.",
    requireNonNegative: true,
    minPoints: 1,
    render: renderTreemap,
    describe: describeTreemap,
  },
];

export function getArtefact(id: ArtefactTypeId): ArtefactDefinition {
  const found = ARTEFACTS.find((definition) => definition.id === id);
  if (!found) throw new Error(`Unknown artefact type: ${id}`);
  return found;
}
