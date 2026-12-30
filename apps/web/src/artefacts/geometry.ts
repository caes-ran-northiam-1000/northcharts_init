/** Pure geometry helpers. No DOM access, so every function is deterministic and testable. */

export interface Size {
  width: number;
  height: number;
}

export interface Point2D {
  x: number;
  y: number;
}

const numberFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });

/** Fixed locale keeps exports identical across machines. */
export function formatNumber(value: number, unit?: string): string {
  const text = numberFormat.format(value);
  if (!unit) return text;
  return unit === "%" ? `${text}%` : `${text} ${unit}`;
}

/** Share of the whole, as a percentage with one decimal at most. */
export function share(value: number, total: number): number {
  return total === 0 ? 0 : (value / total) * 100;
}

/**
 * Point on a circle. Angle 0 is 12 o'clock and increases clockwise,
 * which matches how people read pie charts.
 */
export function polar(cx: number, cy: number, radius: number, angle: number): Point2D {
  const theta = angle - Math.PI / 2;
  return { x: cx + radius * Math.cos(theta), y: cy + radius * Math.sin(theta) };
}

/**
 * SVG path for an annular sector. innerRadius 0 gives a plain pie slice.
 * Angles are in radians and must satisfy end > start.
 */
export function sectorPath(
  cx: number,
  cy: number,
  outerRadius: number,
  innerRadius: number,
  startAngle: number,
  endAngle: number,
): string {
  const sweep = endAngle - startAngle;
  const largeArc = sweep > Math.PI ? 1 : 0;
  const outerStart = polar(cx, cy, outerRadius, startAngle);
  const outerEnd = polar(cx, cy, outerRadius, endAngle);
  const f = (n: number) => n.toFixed(3);

  if (innerRadius <= 0) {
    return [
      `M ${f(cx)} ${f(cy)}`,
      `L ${f(outerStart.x)} ${f(outerStart.y)}`,
      `A ${f(outerRadius)} ${f(outerRadius)} 0 ${largeArc} 1 ${f(outerEnd.x)} ${f(outerEnd.y)}`,
      "Z",
    ].join(" ");
  }

  const innerEnd = polar(cx, cy, innerRadius, endAngle);
  const innerStart = polar(cx, cy, innerRadius, startAngle);
  return [
    `M ${f(outerStart.x)} ${f(outerStart.y)}`,
    `A ${f(outerRadius)} ${f(outerRadius)} 0 ${largeArc} 1 ${f(outerEnd.x)} ${f(outerEnd.y)}`,
    `L ${f(innerEnd.x)} ${f(innerEnd.y)}`,
    `A ${f(innerRadius)} ${f(innerRadius)} 0 ${largeArc} 0 ${f(innerStart.x)} ${f(innerStart.y)}`,
    "Z",
  ].join(" ");
}

/**
 * A round upper bound for axis scales, so the tallest bar does not touch the top.
 * Returns a value of the form 1, 2, 2.5, 5 or 10 times a power of ten.
 */
export function niceCeiling(value: number): number {
  if (value <= 0) return 1;
  const exponent = Math.floor(Math.log10(value));
  const base = 10 ** exponent;
  const fraction = value / base;
  const step = fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 2.5 ? 2.5 : fraction <= 5 ? 5 : 10;
  return step * base;
}

/** Evenly spaced tick values from 0 to max, inclusive. */
export function ticks(max: number, count: number): number[] {
  return Array.from({ length: count + 1 }, (_, i) => (max / count) * i);
}

/** A readable zero-inclusive extent for charts that may contain negative values. */
export function niceExtent(values: readonly number[], count = 4): { min: number; max: number; ticks: number[] } {
  const minValue = Math.min(0, ...values);
  const maxValue = Math.max(0, ...values);
  const bound = niceCeiling(Math.max(Math.abs(minValue), Math.abs(maxValue)));
  const min = minValue < 0 ? -bound : 0;
  const max = maxValue > 0 ? bound : 0;
  const safeMax = min === 0 && max === 0 ? 1 : max;
  const safeMin = min === 0 && max === 0 ? 0 : min;
  return {
    min: safeMin,
    max: safeMax,
    ticks: Array.from({ length: count + 1 }, (_, index) => safeMin + ((safeMax - safeMin) / count) * index),
  };
}

export function truncate(text: string, maxLength: number): string {
  return text.length <= maxLength ? text : `${text.slice(0, Math.max(1, maxLength - 1))}…`;
}
