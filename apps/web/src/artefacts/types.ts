import type { ReactElement } from "react";
import type { ArtefactStyle, ArtefactTypeId } from "@/data/types";
import type { CategoricalPoint } from "@/data/validation";
import type { Size } from "./geometry";

export interface RenderInput {
  points: CategoricalPoint[];
  unit: string;
  style: ArtefactStyle;
}

/**
 * Everything the editor needs to offer a chart type. Definitions are pure:
 * the same input and size always produce the same SVG.
 */
export interface ArtefactDefinition {
  id: ArtefactTypeId;
  label: string;
  family: "part-to-whole" | "comparison" | "change-over-time" | "metrics" | "distribution" | "flow";
  description: string;
  /** Pie-like charts cannot show negative values. */
  requireNonNegative: boolean;
  minPoints: number;
  render(input: RenderInput, size: Size): ReactElement;
  describe(input: RenderInput): string;
}
