import type { ChartAxisLayout, ChartPlotRect } from "@sectile/chart/layout";
import type { ChartCommand, ChartState } from "@sectile/chart/interaction";
import { getChartDatumInfo } from "@sectile/chart/model";
import {
  CHART_ARC_STRIDE,
  CHART_CELL_STRIDE,
  CHART_POINT_STRIDE,
  CHART_RECTANGLE_STRIDE,
  getChartDataBatch,
  type ChartProjection,
  type ChartProjectionBatch,
  type ChartRadialGuideLayout,
} from "@sectile/chart/projection";
import type { ChartRootProps, ChartRootSlotProps } from "@sectile/vue/chart";
import { readCssDuration } from "../../style/css-duration";
import { observeElementIntersection } from "../../utils/element-intersection";
import { observeReducedMotion, prefersReducedMotion } from "../../utils/reduced-motion";
import { chartSeriesColor, chartSeriesCount, type ChartColorPresentation } from "./chart-colors";
import { chartTreemapMarks } from "./chart-treemap";
import { projectCandlestickMarks, type ChartCandlestickLayers } from "./chart-candlesticks";
import {
  alignChartTimeTicks,
  barBaseline,
  chartScrollingAxis,
  chartTransitionDurationToken,
  createChartFrameTween,
  easeChartProgress,
  easeInOutChartProgress,
  intersectsChartPlot,
  paintDatumID,
  sameChartAxis,
  sameChartAxes,
  sameChartViewport,
  type ChartPaintFrame,
  type ChartPaintBatch,
  type ChartPaintLayout,
} from "./chart-motion";

type ChartDOM = NonNullable<ChartRootProps["dom"]>;
type Renderer = Exclude<NonNullable<ChartDOM["renderer"]>, string>;
export const chartOverlayDefaults = { axes: "renderer", grid: "renderer", legend: "renderer" } as const;
type ViewPhase = Extract<ChartCommand, { type: "view-phase" }>["phase"];
export type ChartTickFormatter = (value: string | number, axis: ChartAxisLayout["axis"]) => string | undefined;
export type ChartGrid = "auto" | "x" | "y" | "both" | "none";
type GridOpacity = Readonly<{ x: number; y: number; categorical: number }>;

export function chartAxisTitle(label?: string, unit?: string) {
  return label && unit ? `${label} (${unit})` : label || unit || "";
}

const dateFormatter = new Intl.DateTimeFormat("en-US", { month: "numeric", day: "numeric", timeZone: "UTC" });
const yearFormatter = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "numeric", day: "numeric", timeZone: "UTC" });
const timeFormatter = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
const secondsFormatter = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: "UTC" });
const numberFormatter = new Intl.NumberFormat(undefined, { maximumSignificantDigits: 5 });
const compactNumberFormatter = new Intl.NumberFormat(undefined, { notation: "compact", maximumSignificantDigits: 3 });

type MarkEmphasis = "hover" | "active" | "selected" | undefined;
type MarkHighlighter = (index: number) => MarkEmphasis;
type MarkColor = (index: number) => string | undefined;
interface MarkColors {
  surface: string;
  focus: string;
}

function readChartPaintStyle(canvas: HTMLCanvasElement, projection: ChartPaintFrame, configuration?: ChartColorPresentation) {
  const css = getComputedStyle(canvas);
  const read = (name: string) => css.getPropertyValue(name).trim();
  const heatmap = projection.batches.some(batch => batch.type === "cell");
  const low = heatmap ? read("--ui-chart-heatmap-low") : "";
  const middle = heatmap ? read("--ui-chart-heatmap-mid") : "";
  const high = heatmap ? read("--ui-chart-heatmap-high") : "";
  return {
    kind: canvas.closest('[data-scope="chart"][data-part="root"]')?.getAttribute("data-ui-chart-kind"),
    palette: Array.from({ length: configuration?.count ?? chartSeriesCount }, (_, index) => read(chartSeriesColor(index, configuration?.count))),
    customPalette: configuration?.customPalette,
    markColors: new Map(Array.from(configuration?.marks ?? [], ([id, name]) => [id, read(name)] as const)),
    grid: read("--ui-chart-grid"),
    label: read("--ui-chart-label"),
    font: `500 ${css.fontSize} ${css.fontFamily}`,
    direction: css.direction === "rtl" ? "rtl" as const : "ltr" as const,
    textHeight: Number.parseFloat(css.fontSize),
    colors: { surface: read("--ui-color-surface"), focus: read("--ui-color-focus") },
    waterfall: [read("--ui-chart-rise"), read("--ui-chart-fall"), read("--ui-chart-total")],
    ramp: heatmap ? Array.from({ length: 17 }, (_, index) => index <= 8
      ? `color-mix(in oklab, ${middle} ${index * 12.5}%, ${low})`
      : `color-mix(in oklab, ${high} ${(index - 8) * 12.5}%, ${middle})`) : [],
    histogram: read("--ui-chart-adjoining-bars") === "1",
    rise: read("--ui-chart-rise"),
    fall: read("--ui-chart-fall"),
    duration: {
      "--ui-motion-fast": readCssDuration(css, "--ui-motion-fast"),
      "--ui-motion-standard": readCssDuration(css, "--ui-motion-standard"),
      "--ui-chart-category-duration": readCssDuration(css, "--ui-chart-category-duration"),
    },
  };
}

type ChartPaintStyle = ReturnType<typeof readChartPaintStyle>;
type AxisContext = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

function emphasizeMark(context: CanvasRenderingContext2D, emphasis: MarkEmphasis, colors: MarkColors) {
  if (!emphasis) return;
  const opacity = context.globalAlpha;
  context.save();
  context.clip();
  if (emphasis === "hover") {
    context.fillStyle = colors.surface;
    context.globalAlpha = opacity * 0.22;
    context.fill();
    context.globalAlpha = opacity * 0.65;
    context.strokeStyle = colors.focus;
    context.lineWidth = 1.5;
    context.stroke();
  } else {
    context.strokeStyle = colors.surface;
    context.lineWidth = emphasis === "active" ? 3 : 4.5;
    context.stroke();
    context.strokeStyle = colors.focus;
    context.lineWidth = emphasis === "active" ? 1.25 : 2;
    context.stroke();
  }
  context.restore();
}

function tickLabel(axis: ChartAxisLayout["axis"], value: number | string, formatter: Intl.DateTimeFormat) {
  if (typeof value === "string" || axis.scale === "categorical") return String(value);
  if (axis.scale === "temporal" && Number.isFinite(new Date(value).getTime())) return formatter.format(value);
  return numberFormatter.format(value);
}

function fitAxisText(context: AxisContext, text: string, limit: number) {
  const width = context.measureText(text).width;
  if (width <= limit) return { text, width };
  const ellipsis = "…";
  if (context.measureText(ellipsis).width > limit) return;
  const characters = Array.from(text);
  let start = 0;
  let end = characters.length;
  while (start < end) {
    const middle = Math.ceil((start + end) / 2);
    if (context.measureText(characters.slice(0, middle).join("") + ellipsis).width <= limit) start = middle;
    else end = middle - 1;
  }
  const fitted = characters.slice(0, start).join("") + ellipsis;
  return { text: fitted, width: context.measureText(fitted).width };
}

function wrapAxisText(context: AxisContext, text: string, limit: number) {
  if (context.measureText(text).width <= limit) return [text];
  const lines: string[] = [];
  let line = "";
  for (const word of text.trim().split(/\s+/u)) {
    const joined = line ? `${line} ${word}` : word;
    if (context.measureText(joined).width <= limit) {
      line = joined;
      continue;
    }
    if (line) lines.push(line);
    line = word;
    if (context.measureText(word).width <= limit) continue;
    line = "";
    for (const character of word) {
      if (line && context.measureText(line + character).width > limit) {
        lines.push(line);
        line = "";
      }
      line += character;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function gridOpacity(layout: ChartPaintLayout | undefined, grid: ChartGrid): GridOpacity {
  if (grid === "auto") {
    const hasY = layout?.axes.some(({ axis }) => axis.orientation === "y" && axis.scale !== "categorical");
    return { x: hasY ? 0 : 1, y: hasY ? 1 : 0, categorical: 0 };
  }
  return { x: grid === "both" || grid === "x" ? 1 : 0, y: grid === "both" || grid === "y" ? 1 : 0, categorical: 1 };
}

function paintGrid(
  context: CanvasRenderingContext2D,
  layout: ChartPaintLayout,
  color: string,
  visibility: GridOpacity,
) {
  const { plot } = layout;
  context.save();
  context.strokeStyle = color;
  context.lineWidth = 1;
  for (const { axis, ticks } of layout.axes) {
    const opacityScale = visibility[axis.orientation] * (axis.scale === "categorical" ? visibility.categorical : 1);
    if (!opacityScale) continue;
    for (const { position, opacity = 1 } of ticks) {
      const start = axis.orientation === "y" ? plot.y : plot.x;
      const end = start + (axis.orientation === "y" ? plot.height : plot.width);
      if (opacity <= 0 || position < start - 0.5 || position > end + 0.5) continue;
      context.globalAlpha = opacity * opacityScale;
      const baseline = position >= end - 0.5 || position <= start + 0.5;
      context.setLineDash(baseline ? [] : [3, 4]);
      context.beginPath();
      if (axis.orientation === "y") {
        context.moveTo(plot.x, position);
        context.lineTo(plot.x + plot.width, position);
      } else {
        context.moveTo(position, plot.y);
        context.lineTo(position, plot.y + plot.height);
      }
      context.stroke();
    }
  }
  context.restore();
}

function paintAxes(
  context: AxisContext,
  layout: ChartPaintLayout,
  style: ChartPaintStyle,
  hasExternalTitles: boolean,
  formatTick?: ChartTickFormatter,
) {
  const { plot, viewport } = layout;
  const plotEndY = plot.y + plot.height;
  context.save();
  context.fillStyle = style.label;
  const lineHeight = Math.ceil(style.textHeight * 1.15);
  const edge = 4;
  const tickGap = 8;
  for (const { axis, descriptor, ticks } of layout.axes) {
    const horizontal = axis.orientation === "x";
    const right = !horizontal && axis.side === "right";
    const axisX = right ? plot.x + plot.width : plot.x;
    const tickDirection = right ? 1 : -1;
    const categorical = axis.scale === "categorical";
    const labelWidth = horizontal ? Math.min(120, viewport.width - 2 * edge)
      : (right ? viewport.width - axisX : axisX) - tickGap - edge;
    const order = [...ticks].sort((first, second) => (second.opacity ?? 1) - (first.opacity ?? 1) || first.position - second.position);
    let formatter = dateFormatter;
    if (axis.scale === "temporal") {
      const { minimum, maximum } = descriptor.geometryDomain;
      const span = maximum - minimum;
      if (span < 3_600_000) {
        formatter = secondsFormatter;
      } else if (span < 86_400_000) {
        formatter = timeFormatter;
      } else if (new Date(minimum).getUTCFullYear() !== new Date(maximum).getUTCFullYear()) {
        formatter = yearFormatter;
      }
    }
    const plotStart = horizontal ? plot.x : plot.y;
    const plotEnd = plotStart + (horizontal ? plot.width : plot.height);
    const occupied: { start: number; end: number }[] = [];

    for (const { value, position, opacity = 1 } of order) {
      if (opacity < 0.12 || position < plotStart - 0.5 || position > plotEnd + 0.5) continue;
      const customLabel = formatTick?.(value, axis);
      let label = customLabel ?? tickLabel(axis, value, formatter);
      if (!label) continue;
      if (customLabel === undefined && typeof value === "number" && (axis.scale === "linear" || axis.scale === "logarithmic")
        && context.measureText(label).width > labelWidth) label = compactNumberFormatter.format(value);
      const lines = categorical ? wrapAxisText(context, label, labelWidth) : [label];
      if (!lines.length) continue;
      const width = Math.max(...lines.map(line => context.measureText(line).width));
      const height = lines.length * lineHeight;
      const top = horizontal ? plotEndY + tickGap : position - height / 2;
      const left = Math.max(edge, Math.min(position - width / 2, viewport.width - width - edge));
      if (width > labelWidth || top < edge || top + height > viewport.height - edge) continue;
      const start = horizontal ? left : top;
      const end = start + (horizontal ? width : height);
      if (occupied.some(interval => start < interval.end + tickGap && end > interval.start - tickGap)) continue;
      occupied.push({ start, end });
      context.globalAlpha = opacity;
      context.strokeStyle = style.label;
      context.lineWidth = 1;
      context.beginPath();
      if (horizontal) {
        context.moveTo(position, plotEndY);
        context.lineTo(position, plotEndY + 3);
      } else {
        context.moveTo(axisX, position);
        context.lineTo(axisX + tickDirection * 3, position);
      }
      context.stroke();
      context.textAlign = horizontal ? "center" : right ? "left" : "right";
      context.textBaseline = "top";
      lines.forEach((line, index) => {
        context.fillText(line, horizontal ? left + width / 2 : axisX + tickDirection * tickGap, top + index * lineHeight);
      });
    }

    if (hasExternalTitles) continue;
    const label = chartAxisTitle(axis.label, axis.unit);
    if (!label) continue;
    const fitted = fitAxisText(context, label, plot.width);
    if (!fitted) continue;
    context.globalAlpha = 1;
    context.textAlign = horizontal ? "center" : right ? "right" : "left";
    context.textBaseline = "middle";
    context.fillText(fitted.text, horizontal ? plot.x + plot.width / 2 : axisX, horizontal ? plotEndY + 32 : plot.y / 2);
  }
  context.restore();
}

function paintRadialGrid(context: CanvasRenderingContext2D, guides: ChartRadialGuideLayout, style: ChartPaintStyle) {
  const { center, radius, spokes, ticks } = guides;
  context.save();
  context.strokeStyle = style.grid;
  context.lineWidth = 1;
  const ring = (size: number) => {
    context.beginPath();
    if (spokes.length < 3) {
      context.arc(center.x, center.y, size, 0, Math.PI * 2);
    } else {
      for (const { x, y } of spokes) context.lineTo(center.x + x * size, center.y + y * size);
      context.closePath();
    }
  };
  ring(radius);
  context.fillStyle = `color-mix(in oklab, ${style.grid} 22%, transparent)`;
  context.fill();
  context.stroke();
  context.setLineDash([3, 4]);
  for (const { position } of ticks) {
    if (position > 0 && position < radius - 0.5) {
      ring(position);
      context.stroke();
    }
  }
  context.setLineDash([]);
  context.beginPath();
  for (const { x, y } of spokes) {
    context.moveTo(center.x, center.y);
    context.lineTo(center.x + x * radius, center.y + y * radius);
  }
  context.stroke();
  context.restore();
}

function paintRadialAxes(context: AxisContext, guides: ChartRadialGuideLayout, style: ChartPaintStyle, width: number) {
  const { center, radius, spokes, ticks } = guides;
  context.save();
  context.fillStyle = style.label;
  context.textBaseline = "middle";
  for (const { x, y, label } of spokes) {
    const labelX = center.x + x * (radius + 13);
    const labelY = center.y + y * (radius + 13);
    context.textAlign = x < -0.15 ? "right" : x > 0.15 ? "left" : "center";
    const available = context.textAlign === "right" ? labelX : context.textAlign === "left" ? width - labelX
      : 2 * Math.min(labelX, width - labelX);
    const fitted = fitAxisText(context, label, available - 4);
    if (fitted) context.fillText(fitted.text, labelX, labelY);
  }
  const minimum = ticks.at(0)?.value;
  const maximum = ticks.at(-1)?.value;
  if (minimum !== undefined && maximum !== undefined && minimum < maximum) {
    context.textAlign = "left";
    context.textBaseline = "bottom";
    context.fillText(`${numberFormatter.format(minimum)}–${numberFormatter.format(maximum)}`,
      Math.max(4, center.x - radius), Math.max(style.textHeight + 4, center.y - radius));
  }
  context.restore();
}

function paintLineRange(
  context: CanvasRenderingContext2D,
  positions: Float32Array,
  start: number,
  end: number,
  baseline?: number,
) {
  context.beginPath();
  context.moveTo(positions[start], positions[start + 1]);
  for (let index = start + CHART_POINT_STRIDE; index < end; index += CHART_POINT_STRIDE) {
    context.lineTo(positions[index], positions[index + 1]);
  }
  context.stroke();
  if (baseline === undefined) return;

  context.lineTo(positions[end - CHART_POINT_STRIDE], baseline);
  context.lineTo(positions[start], baseline);
  context.closePath();
  fillLineArea(context);
}

function fillLineArea(context: CanvasRenderingContext2D) {
  context.save();
  const gradient = context.createLinearGradient(0, 0, 0, context.canvas.clientHeight);
  gradient.addColorStop(0, context.fillStyle as string);
  gradient.addColorStop(1, "transparent");
  context.fillStyle = gradient;
  context.globalAlpha *= 0.23;
  context.fill();
  context.restore();
}

function paintLine(
  context: CanvasRenderingContext2D,
  batch: Extract<ChartProjectionBatch, { type: "polyline" }>,
  plot: ChartPlotRect | undefined,
  baseline: number | undefined,
  segmentColors: Uint8Array | undefined,
) {
  if (batch.draw) {
    const { segments } = batch.draw;
    const base = context.strokeStyle;
    let stroke: typeof base | undefined;
    for (let index = 0; index < segments.length; index += 4) {
      const color = chartMarkColor(segmentColors, index / 4) ?? base;
      if (color !== stroke) {
        if (stroke !== undefined) context.stroke();
        context.strokeStyle = stroke = color;
        context.beginPath();
      }
      context.moveTo(segments[index], segments[index + 1]);
      context.lineTo(segments[index + 2], segments[index + 3]);
    }
    if (stroke !== undefined) context.stroke();
    if (baseline !== undefined) {
      context.beginPath();
      for (let index = 0; index < segments.length; index += 4) {
        const [x1, y1, x2, y2] = segments.subarray(index, index + 4);
        if (x1 === x2) continue;
        context.moveTo(x1, baseline);
        context.lineTo(x1, y1);
        context.lineTo(x2, y2);
        context.lineTo(x2, baseline);
        context.closePath();
      }
      fillLineArea(context);
    }
    return;
  }
  const { offsets, positions } = batch;
  for (let segment = 0; segment + 1 < offsets.length; segment++) {
    const start = offsets[segment] * CHART_POINT_STRIDE;
    const end = offsets[segment + 1] * CHART_POINT_STRIDE;
    if (end - start < 2 * CHART_POINT_STRIDE) continue;
    if (!plot) {
      paintLineRange(context, positions, start, end, baseline);
      continue;
    }

    let runStart: number | undefined;
    let pathLength = 0;
    let measuredThrough = start;
    for (let index = start + CHART_POINT_STRIDE; index < end; index += CHART_POINT_STRIDE) {
      const previous = index - CHART_POINT_STRIDE;
      const x = positions[index], beforeX = positions[previous];
      const y = positions[index + 1], beforeY = positions[previous + 1];
      const left = Math.min(x, beforeX) - 2;
      const top = Math.min(y, beforeY, baseline ?? y) - 2;
      const bottom = Math.max(y, beforeY, baseline ?? y) + 2;
      if (intersectsChartPlot(plot, left, top, Math.abs(x - beforeX) + 4, bottom - top)) {
        if (runStart === undefined) {
          runStart = previous;
          if (batch.layerIndex !== 0) {
            for (; measuredThrough < previous; measuredThrough += CHART_POINT_STRIDE) {
              const next = measuredThrough + CHART_POINT_STRIDE;
              pathLength += Math.hypot(positions[next] - positions[measuredThrough], positions[next + 1] - positions[measuredThrough + 1]);
            }
            context.lineDashOffset = -pathLength;
          }
        }
      } else if (runStart !== undefined) {
        paintLineRange(context, positions, runStart, index, baseline);
        runStart = undefined;
      }
    }
    if (runStart !== undefined) paintLineRange(context, positions, runStart, end, baseline);
  }
}

function chartMarkColor(colors: Uint8Array | undefined, index: number) {
  const at = index * 4;
  if (colors && at + 3 < colors.length) return `rgba(${colors[at]}, ${colors[at + 1]}, ${colors[at + 2]}, ${colors[at + 3] / 255})`;
}

function paintPolygon(
  context: CanvasRenderingContext2D,
  batch: Extract<ChartPaintBatch, { type: "polygon" }>,
  color: string,
  emphasisColor: string,
  progress: number,
  kind: ChartPaintStyle["kind"],
  palette: readonly string[],
  usePalette: boolean | undefined,
  markColor?: MarkColor,
  highlight?: MarkHighlighter,
) {
  const { positions, triangles } = batch;
  function appendTriangle(index: number, path: Path2D | CanvasRenderingContext2D = context) {
    const at = index * 3;
    const first = triangles[at] * CHART_POINT_STRIDE;
    const second = triangles[at + 1] * CHART_POINT_STRIDE;
    const third = triangles[at + 2] * CHART_POINT_STRIDE;
    path.moveTo(positions[first], positions[first + 1]);
    path.lineTo(positions[second], positions[second + 1]);
    path.lineTo(positions[third], positions[third + 1]);
    path.closePath();
  }
  const count = triangles.length / 3;
  const baseColor = (usePalette || kind === "radar" || kind === "band" ? undefined : chartMarkColor(batch.colors, 0)) ?? color;
  const baseOpacity = kind === "sankey" ? 0.62 : kind === "radar" ? 0.14 : batch.opacity ?? 1;
  if (kind === "sankey" || batch.markOpacity) {
    const paths = new Map<string, { color: string; opacity: number; path: Path2D }>();
    for (let index = 0; index < count; index++) {
      const fill = kind === "sankey" ? markColor?.(index) ?? palette[batch.identityIndices[index] % palette.length] : baseColor;
      const opacity = batch.markOpacity?.[index] ?? 1;
      if (opacity <= 0) continue;
      const key = batch.markOpacity ? `${opacity}:${fill}` : fill;
      let group = paths.get(key);
      if (!group) paths.set(key, group = { color: fill, opacity, path: new Path2D() });
      appendTriangle(index, group.path);
    }
    paths.forEach(({ path, color, opacity }) => {
      context.globalAlpha = baseOpacity * progress * opacity;
      context.fillStyle = color;
      context.fill(path);
    });
  } else {
    context.globalAlpha = baseOpacity * progress;
    context.fillStyle = baseColor;
    context.beginPath();
    for (let index = 0; index < count; index++) appendTriangle(index);
    context.fill();
  }
  if (highlight) {
    context.beginPath();
    for (let index = 0; index < count; index++) if (highlight(index) && (batch.markOpacity?.[index] ?? 1) > 0) appendTriangle(index);
    context.globalAlpha = progress * 0.25;
    context.fillStyle = emphasisColor;
    context.fill();
  }
}

function paintLineMarkers(
  context: CanvasRenderingContext2D,
  positions: Float32Array,
  colors: MarkColors,
  highlight: MarkHighlighter | undefined,
  plot?: ChartPlotRect,
  markColor?: MarkColor,
) {
  const sparse = positions.length / CHART_POINT_STRIDE <= 16;
  if (!sparse && !highlight && !markColor) return;

  // Projection positions are Float32, so compare against bounds at the same precision.
  const left = plot ? Math.fround(plot.x) : -Infinity;
  const right = plot ? Math.fround(plot.x + plot.width) : Infinity;
  const top = plot ? Math.fround(plot.y) : -Infinity;
  const bottom = plot ? Math.fround(plot.y + plot.height) : Infinity;
  const radius = 3.3;
  const seriesColor = context.fillStyle;
  context.save();
  context.setLineDash([]);
  context.lineWidth = 1.5;
  context.strokeStyle = colors.surface;
  for (let index = 0; index < positions.length; index += CHART_POINT_STRIDE) {
    const x = positions[index];
    const y = positions[index + 1];
    if (x < left || x > right || y < top || y > bottom) continue;
    const mark = index / CHART_POINT_STRIDE;
    const emphasis = highlight?.(mark);
    const color = markColor?.(mark);
    if (!sparse && !emphasis && !color) continue;
    context.fillStyle = color ?? seriesColor;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
    context.stroke();
    emphasizeMark(context, emphasis, colors);
  }
  context.restore();
}

function paintCells(
  context: CanvasRenderingContext2D,
  { cells, reduction, markOpacity }: Extract<ChartPaintBatch, { type: "cell" }>,
  ramp: readonly string[],
  colors: MarkColors,
  plot: ChartPlotRect | undefined,
  highlight?: MarkHighlighter,
) {
  const opacity = context.globalAlpha;
  let minimum = Infinity;
  let maximum = -Infinity;
  for (let index = 4; index < cells.length; index += CHART_CELL_STRIDE) {
    minimum = Math.min(minimum, cells[index]);
    maximum = Math.max(maximum, cells[index]);
  }
  for (let index = 0; index < cells.length; index += CHART_CELL_STRIDE) {
    if (markOpacity) context.globalAlpha = opacity * markOpacity[index / CHART_CELL_STRIDE];
    const x = cells[index];
    const y = cells[index + 1];
    const width = Math.max(2, cells[index + 2]);
    const height = Math.max(2, cells[index + 3]);
    const radius = reduction === "density" ? Math.min(13, 2 + Math.sqrt(cells[index + 4]) * 1.7) : 0;
    const inset = Math.min(2, width / 8, height / 8);
    const left = x + (radius ? width / 2 - radius : inset);
    const top = y + (radius ? height / 2 - radius : inset);
    const markWidth = radius ? 2 * radius : width - inset * 2;
    const markHeight = radius ? 2 * radius : height - inset * 2;
    if (!intersectsChartPlot(plot, left, top, markWidth, markHeight)) continue;
    const fraction = maximum === minimum ? 0.5 : (cells[index + 4] - minimum) / (maximum - minimum);
    context.fillStyle = ramp[Math.round(fraction * (ramp.length - 1))];
    context.beginPath();
    if (radius) {
      context.arc(x + width / 2, y + height / 2, radius, 0, Math.PI * 2);
    } else {
      context.roundRect(left, top, markWidth, markHeight, 3);
    }
    context.fill();
    emphasizeMark(context, highlight?.(index / CHART_CELL_STRIDE), colors);
  }
}

function paintArcs(
  context: CanvasRenderingContext2D,
  batch: Extract<ChartProjectionBatch, { type: "arc" }>,
  palette: readonly string[],
  colors: MarkColors,
  arcColors: Uint8Array | undefined,
  markColor?: MarkColor,
  highlight?: MarkHighlighter,
  progress = 1,
) {
  const { arcs, identityIndices } = batch;
  const sweep = progress === 1 ? Infinity : arcs[4] + (arcs[arcs.length - 1] - arcs[4]) * progress;
  context.lineWidth = 2;
  context.strokeStyle = colors.surface;
  for (let index = 0; index < arcs.length; index += CHART_ARC_STRIDE) {
    const [x, y, inner, outer, start, endAngle] = arcs.subarray(index, index + CHART_ARC_STRIDE);
    const end = Math.min(endAngle, sweep);
    if (outer <= 0 || end <= start) continue;
    const fullCircle = end - start >= 2 * Math.PI - 1e-6;
    const mark = index / CHART_ARC_STRIDE;
    context.fillStyle = markColor?.(mark) ?? chartMarkColor(arcColors, mark) ?? palette[identityIndices[mark] % palette.length];
    context.beginPath();
    context.arc(x, y, outer, start, end);
    if (inner > 0) {
      if (fullCircle) context.moveTo(x + inner * Math.cos(end), y + inner * Math.sin(end));
      context.arc(x, y, inner, end, start, true);
    } else if (!fullCircle) {
      context.lineTo(x, y);
    }
    context.closePath();
    context.fill();
    context.stroke();
    emphasizeMark(context, highlight?.(mark), colors);
  }
}

function paintCandles(
  context: CanvasRenderingContext2D,
  marks: NonNullable<ReturnType<typeof projectCandlestickMarks>>["marks"],
  { rise, fall, colors }: ChartPaintStyle,
  plot: ChartPlotRect | undefined,
  emphasisFor: (id: ChartProjectionBatchID | undefined) => MarkEmphasis,
) {
  for (const [index, { x, open, high, low, close, ids, opacity }] of marks.entries()) {
    if (opacity <= 0) continue;
    const previous = marks[index - 1];
    const next = marks[index + 1];
    const spacing = Math.min(previous ? x - previous.x : Infinity, next ? next.x - x : Infinity);
    const width = Math.min(14, spacing * 0.64);
    const top = Math.min(open, high, close, low);
    const bottom = Math.max(open, high, close, low);
    if (!intersectsChartPlot(plot, x - width / 2, top, width, Math.max(1.25, bottom - top))) continue;
    const color = close <= open ? rise : fall;
    context.globalAlpha = opacity;
    context.strokeStyle = color;
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(x, high);
    context.lineTo(x, low);
    context.stroke();
    context.fillStyle = color;
    context.beginPath();
    context.rect(x - width / 2, Math.min(open, close), width, Math.max(1.25, Math.abs(close - open)));
    context.fill();
    const emphasis = ids.map(emphasisFor);
    emphasizeMark(context, emphasis.find(value => value === "selected") ?? emphasis.find(Boolean), colors);
  }
}

type ChartProjectionBatchID = ChartCandlestickLayers["open"];

interface ChartUpdateAnimation {
  kind: "update";
  end: number;
  scrollingAxis?: ChartAxisLayout["axis"];
  at(now: number): { frame: ChartPaintFrame; grid: GridOpacity };
}

interface ChartMarkAnimation {
  kind: "marks";
  projection: ChartProjection;
  frame: ChartPaintFrame;
  grid: GridOpacity | undefined;
  from: number;
  to: 0 | 1;
  start: number;
  end: number;
}

interface ChartViewportMotion {
  enterDelay?: () => number | undefined;
  leave?: () => boolean;
  threshold?: () => number;
}

function hasChartMarks(projection: ChartProjection) {
  return projection.batches.some(batch => batch.identityIndices.length > 0);
}

export function createUIChartRenderer(
  getCanvas: () => HTMLCanvasElement | null,
  hasAreaFill: () => boolean,
  getController: () => ChartRootSlotProps["controller"] | undefined,
  getCandlesticks: () => ChartCandlestickLayers | undefined,
  shouldAnimate: () => boolean,
  getGrid: () => ChartGrid,
  getTickFormatter: () => ChartTickFormatter | undefined,
  motion: ChartViewportMotion = {},
  overlay: NonNullable<ChartDOM["overlay"]> = chartOverlayDefaults,
  getColors?: () => ChartColorPresentation,
): Renderer & { handleCommand(command: ChartCommand): void; refreshAppearance(): void; paintPending(): void } {
  let canvas: HTMLCanvasElement | null = null;
  let context: CanvasRenderingContext2D | null = null;
  let root: HTMLElement | null = null;
  let stopObserving: (() => void) | undefined;
  let observedThreshold: number | undefined;
  let visible = true;
  let inRange = true;
  let needsPaint = false;
  let style: ChartPaintStyle | undefined;
  let paintFont: { requested: string; applied: string } | undefined;
  let axisLayer: OffscreenCanvasRenderingContext2D | null | undefined;
  let drawCalls = 0;
  let shown: ChartPaintFrame | undefined;
  let target: ChartProjection | undefined;
  let targetDefinition: ChartPaintFrame["definition"];
  let shownGrid: GridOpacity | undefined;
  let targetGrid: GridOpacity | undefined;
  let lastView: ChartState["view"] | undefined;
  let viewPhase: ViewPhase | undefined;
  let frameId: number | undefined;
  let delayId: number | undefined;
  let animation: ChartMarkAnimation | ChartUpdateAnimation | undefined;
  let stopMotionPreference: (() => void) | undefined;
  let entered = false;
  let markProgress = 0;

  function stopAnimation() {
    const view = canvas?.ownerDocument.defaultView;
    animation = undefined;
    stopMotionPreference?.();
    stopMotionPreference = undefined;
    if (delayId !== undefined) view?.clearTimeout(delayId);
    if (frameId !== undefined) view?.cancelAnimationFrame(frameId);
    delayId = undefined;
    frameId = undefined;
  }

  function settle() {
    if (!animation && !needsPaint) return;
    stopAnimation();
    if (target) paintFinal(target);
  }

  function settleEnter() {
    if (inRange && animation?.kind === "marks" && animation.to === 1) settle();
  }

  function isChartTarget(node: EventTarget | null) {
    return node === root || (node instanceof HTMLElement && node.matches('[role="option"]')
      && node.closest('[data-scope="chart"][data-part="root"]') === root);
  }

  function settleForChartKey(event: KeyboardEvent) {
    if (event.shiftKey || !/^(Arrow(Up|Down|Left|Right)|Home|End|Enter| )$/.test(event.key)) return;
    if (isChartTarget(event.target)) settle();
  }

  function settleForChartFocus(event: FocusEvent) {
    if (isChartTarget(event.target)) settleEnter();
  }

  function observeViewport() {
    const threshold = motion.threshold?.() ?? 0;
    if (!canvas || threshold === observedThreshold) return;
    stopObserving?.();
    observedThreshold = threshold;
    stopObserving = observeElementIntersection(canvas, entries => {
      for (const entry of entries) {
        const nextVisible = entry.isIntersecting;
        const nextInRange = nextVisible && entry.intersectionRatio >= threshold;
        if (visible === nextVisible && inRange === nextInRange) continue;
        visible = nextVisible;
        inRange = nextInRange;
        if (!visible) {
          needsPaint ||= animation !== undefined || motion.leave?.() === true;
          if (motion.leave?.()) {
            entered = false;
            markProgress = 0;
          }
          stopAnimation();
          style = undefined;
          axisLayer = undefined;
        } else if (target && !paintMarkMotion(target) && needsPaint) {
          paintFinal(target);
        }
      }
    }, threshold > 0 ? { threshold: [0, threshold] } : undefined);
    if (!stopObserving) visible = inRange = true;
  }

  function attach(element: HTMLCanvasElement | null) {
    stopAnimation();
    stopObserving?.();
    stopObserving = undefined;
    observedThreshold = undefined;
    canvas?.removeEventListener("pointerdown", settle, true);
    canvas?.removeEventListener("pointermove", settleEnter, true);
    root?.removeEventListener("keydown", settleForChartKey, true);
    root?.removeEventListener("focusin", settleForChartFocus, true);
    canvas = element;
    root = canvas?.closest<HTMLElement>("[data-ui-chart-themed]") ?? null;
    context = canvas?.getContext("2d") ?? null;
    canvas?.addEventListener("pointerdown", settle, true);
    canvas?.addEventListener("pointermove", settleEnter, true);
    root?.addEventListener("keydown", settleForChartKey, true);
    root?.addEventListener("focusin", settleForChartFocus, true);
    shown = undefined;
    target = undefined;
    targetDefinition = undefined;
    shownGrid = undefined;
    targetGrid = undefined;
    lastView = undefined;
    viewPhase = undefined;
    style = undefined;
    paintFont = undefined;
    axisLayer = undefined;
    needsPaint = false;
    visible = inRange = false;
    markProgress = 0;
  }

  function paint(projection: ChartPaintFrame, visibility = gridOpacity(projection.layout, getGrid()), progress = 1) {
    const { viewport, layout, batches, identities, radialGuides } = projection;
    if (!canvas || !context) return;
    needsPaint = false;
    markProgress = progress;
    canvas.toggleAttribute("data-ui-chart-marks-hidden", progress === 0 && !inRange);
    shown = projection;
    shownGrid = visibility;
    const controller = getController();
    const state = controller?.getSnapshot().state;
    const selection = state?.selection;
    const selected = selection?.type === "points" && selection.ids.length ? new Set(selection.ids) : undefined;
    const active = root?.hasAttribute("data-ui-chart-shared-tooltip") ? undefined : state?.activeDatum ?? undefined;
    const cursor = state?.cursor ?? undefined;
    const hasEmphasis = selected !== undefined || active !== undefined || cursor !== undefined;
    const emphasisFor = (id: ChartProjectionBatchID | undefined): MarkEmphasis => {
      if (id === undefined) return;
      if (selected?.has(id)) return "selected";
      if (id === active) return "active";
      if (id === cursor) return "hover";
    };
    root?.toggleAttribute("data-ui-chart-region", progress > 0 && !!selection && selection.type !== "points");
    const candleLayers = getCandlesticks();
    const candles = progress > 0 && candleLayers ? projectCandlestickMarks(projection, candleLayers) : undefined;
    const appearance = style ??= readChartPaintStyle(canvas, projection, getColors?.());
    const { palette, grid, colors, ramp, histogram, kind, customPalette } = appearance;
    const treemap = chartTreemapMarks(projection);
    const { width, height } = viewport;
    context.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    context.clearRect(0, 0, width, height);
    const plot = layout?.plot;
    const plotClip = plot && new Path2D();
    if (layout && plot && plotClip) {
      if (overlay.grid === "renderer") paintGrid(context, layout, grid, visibility);
      plotClip.rect(plot.x, plot.y, plot.width, plot.height);
    }
    if (radialGuides && overlay.grid === "renderer" && getGrid() !== "none") paintRadialGrid(context, radialGuides, appearance);
    const lineReveal = progress > 0 && progress < 1 ? new Path2D() : undefined;
    lineReveal?.rect(plot?.x ?? 0, plot?.y ?? 0, (plot?.width ?? width) * progress, plot?.height ?? height);

    const verticalAxis = layout?.axes.find(({ axis }) => axis.orientation === "y");
    const bottom = layout ? layout.plot.y + layout.plot.height : height;
    const areaFill = hasAreaFill();
    drawCalls = 0;
    for (const batch of progress > 0 ? batches : []) {
      if (candles?.layerIndices.has(batch.layerIndex)) continue;
      const batchOpacity = batch.transitionOpacity ?? 1;
      if (batchOpacity <= 0) continue;
      drawCalls++;
      const highlight = hasEmphasis && !batch.departing
        ? (index: number) => emphasisFor(identities[batch.identityIndices[index]])
          ?? (batch.type === "polygon" && batch.otherIdentityIndices ? emphasisFor(identities[batch.otherIdentityIndices[index]]) : undefined)
        : undefined;
      const color = palette[batch.layerIndex % palette.length];
      const markColor = appearance.markColors.size
        ? (index: number) => {
          const id = paintDatumID(projection, batch, index);
          return id === undefined ? undefined : appearance.markColors.get(id) || undefined;
        }
        : undefined;
      const definition = batch.departing ? batch.departing.definition : projection.definition;
      const layer = definition?.layers[batch.layerIndex];
      context.fillStyle = color;
      context.save();
      if (plotClip) context.clip(plotClip);
      context.strokeStyle = color;
      context.globalAlpha = batchOpacity;
      if (batch.type === "polyline") {
        if (lineReveal) context.clip(lineReveal);
        context.lineWidth = 2.5;
        context.lineJoin = "round";
        context.lineCap = "round";
        context.setLineDash(batch.draw || batch.layerIndex === 0 ? [] : [5, 4]);
        let baseline: number | undefined;
        if (areaFill && (layer === undefined ? batch.hit !== "radial" : layer.kind === "line")) {
          const axisID = layer?.yAxis ?? getChartDataBatch(projection, batch)?.yAxisID;
          const axis = layout?.axes.find(({ axis }) => axis.id === axisID) ?? verticalAxis;
          baseline = Math.max(plot?.y ?? 0, Math.min(bottom, axis?.geometryScale.normalize(0) ?? bottom));
        }
        const lineColors = customPalette || kind === "radar" || kind === "distribution" || layer?.kind === "line" ? undefined : batch.draw?.colors;
        paintLine(context, batch, plot, baseline, lineColors);
      } else if (batch.type === "point") {
        const pointColors = customPalette ? undefined : batch.colors;
        const accentedPoints = !pointColors && (markColor || batch.markOpacity)
          ? new Map<string, { path: Path2D; fill: string; opacity: number }>() : undefined;
        const opacity = progress * batchOpacity;
        context.globalAlpha = opacity;
        if (batch.clip) {
          context.beginPath();
          context.rect(batch.clip.x, batch.clip.y, batch.clip.width, batch.clip.height);
          context.clip();
        }
        context.beginPath();
        for (let index = 0; index < batch.positions.length; index += CHART_POINT_STRIDE) {
          const mark = index / CHART_POINT_STRIDE;
          const x = batch.positions[index];
          const y = batch.positions[index + 1];
          const radius = batch.radii?.[mark] ?? 3.5;
          const strength = batch.markOpacity?.[mark] ?? 1;
          if (strength <= 0) continue;
          if (!intersectsChartPlot(plot, x - radius, y - radius, radius * 2, radius * 2)) continue;
          const accent = markColor?.(mark);
          if (pointColors) {
            context.beginPath();
            context.globalAlpha = opacity * strength;
            context.fillStyle = accent ?? chartMarkColor(pointColors, mark) ?? color;
          }
          let path: CanvasRenderingContext2D | Path2D = context;
          if (accentedPoints && (accent || strength < 1)) {
            const fill = accent ?? color;
            const key = `${strength}:${fill}`;
            let marked = accentedPoints.get(key);
            if (!marked) accentedPoints.set(key, marked = { path: new Path2D(), fill, opacity: strength });
            path = marked.path;
          }
          path.moveTo(x + radius, y);
          path.arc(x, y, radius, 0, Math.PI * 2);
          if (pointColors) context.fill();
        }
        if (!pointColors) context.fill();
        if (accentedPoints) {
          for (const { fill, path, opacity: strength } of accentedPoints.values()) {
            context.globalAlpha = opacity * strength;
            context.fillStyle = fill;
            context.fill(path);
          }
        }
        if (highlight) {
          for (let index = 0; index < batch.positions.length; index += CHART_POINT_STRIDE) {
            const mark = index / CHART_POINT_STRIDE;
            const emphasis = highlight(mark);
            if (!emphasis) continue;
            context.globalAlpha = opacity * (batch.markOpacity?.[mark] ?? 1);
            const x = batch.positions[index];
            const y = batch.positions[index + 1];
            const radius = batch.radii?.[index / CHART_POINT_STRIDE] ?? 3.5;
            if (!intersectsChartPlot(plot, x - radius, y - radius, radius * 2, radius * 2)) continue;
            context.beginPath();
            context.arc(x, y, radius, 0, Math.PI * 2);
            emphasizeMark(context, emphasis, colors);
          }
        }
      } else if (batch.type === "rectangle") {
        const { rectangles } = batch;
        const hierarchy = kind === "hierarchy";
        const interval = kind === "interval";
        const waterfall = layer?.kind === "waterfall";
        const markColors = customPalette || hierarchy || interval || kind === "distribution" || layer?.kind === "bar" ? undefined : batch.colors;
        const bar = plot !== undefined && (layer ? layer.kind === "bar" : batch.hit !== "exact");
        const horizontalBars = batch.hit ? batch.hit === "category-y" : verticalAxis?.axis.scale === "categorical";
        const opacity = batchOpacity * (bar ? 1 : progress * (layer?.kind === "box" && !batch.colors ? 0.25 : 1));
        context.globalAlpha = opacity;
        let barZero: number | null | undefined;
        if (bar && progress < 1) {
          const data = getChartDataBatch(projection, batch);
          const axisId = horizontalBars ? data?.xAxisID ?? layer?.xAxis : data?.yAxisID ?? layer?.yAxis;
          const valueAxis = layout?.axes.find(({ axis }) => axis.id === axisId)
            ?? (horizontalBars ? layout?.axes.find(({ axis }) => axis.orientation === "x") : verticalAxis);
          barZero = valueAxis?.geometryScale.normalize(0);
        }
        let previousBalance: { x: number; y: number } | undefined;
        for (let index = 0; index < rectangles.length; index += CHART_RECTANGLE_STRIDE) {
          const width = rectangles[index + 2];
          const height = rectangles[index + 3];
          if (width <= 0 || (height <= 0 && !waterfall)) continue;
          const mark = index / CHART_RECTANGLE_STRIDE;
          if (batch.markOpacity) context.globalAlpha = opacity * batch.markOpacity[mark];
          const node = treemap?.get(identities[batch.identityIndices[mark]]);
          const shortSide = horizontalBars ? height : width;
          const inset = bar ? (histogram ? Math.min(0.75, shortSide / 4) : Math.max(shortSide * 0.17, (shortSide - 48) / 2)) : 0;
          const insetX = waterfall ? Math.max(width * 0.18, (width - 64) / 2) : horizontalBars ? 0 : inset;
          const insetY = interval ? Math.max(height * 0.18, (height - 28) / 2) : horizontalBars ? inset : 0;
          let x = rectangles[index] + insetX;
          let y = rectangles[index + 1] + insetY;
          let barWidth = width - insetX * 2;
          let barHeight = height - insetY * 2;
          if (bar && progress < 1) {
            const start = horizontalBars ? x : y;
            const size = horizontalBars ? barWidth : barHeight;
            const origin = barBaseline(start, size, barZero, horizontalBars);
            const offset = (origin - start) * (1 - progress);
            if (horizontalBars) {
              x += offset;
              barWidth *= progress;
            } else {
              y += offset;
              barHeight *= progress;
            }
          }
          let fill = chartMarkColor(markColors, mark) ?? color;
          if (waterfall && definition?.model) {
            const info = getChartDatumInfo(definition.model, identities[batch.identityIndices[mark]]);
            const change = info?.role === "change";
            const delta = info?.delta ?? 0;
            const endpoint = delta < 0 || (!change && (info?.balance ?? 0) < 0) ? y + barHeight : y;
            const start = change ? (delta < 0 ? y : y + barHeight) : endpoint;
            fill = appearance.waterfall[change ? (delta < 0 ? 1 : 0) : 2];
            if (previousBalance && Math.abs(previousBalance.y - start) < 1) {
              context.strokeStyle = appearance.label;
              context.lineWidth = 1;
              context.setLineDash([3, 3]);
              context.beginPath();
              context.moveTo(previousBalance.x, previousBalance.y);
              context.lineTo(x, previousBalance.y);
              context.stroke();
              context.setLineDash([]);
            }
            previousBalance = { x: x + barWidth, y: endpoint };
            if (barHeight < 2) {
              y -= 1;
              barHeight = 2;
            }
          }
          if (!intersectsChartPlot(plot, x, y, barWidth, barHeight)) continue;
          context.beginPath();
          const radius = hierarchy ? 8 : interval ? 6 : bar && histogram ? 2 : 4;
          context.roundRect(x, y, barWidth, barHeight, hierarchy || interval || bar || waterfall ? radius : 0);
          if (hierarchy) fill = (node && appearance.markColors.get(node.branch)) ?? palette[(node?.colorIndex ?? batch.identityIndices[mark]) % palette.length];
          fill = markColor?.(mark) ?? fill;
          if (hierarchy || interval) {
            context.fillStyle = `color-mix(in oklab, ${fill} ${node?.group ? 11 : hierarchy ? 24 : 29}%, ${colors.surface})`;
            context.fill();
            const borderTone = node?.group ? 58 : hierarchy ? 42 : 48;
            context.strokeStyle = `color-mix(in oklab, ${fill} ${borderTone}%, ${colors.surface})`;
            context.lineWidth = 1;
            context.stroke();
          } else {
            context.fillStyle = fill;
            context.fill();
          }
          emphasizeMark(context, highlight?.(mark), colors);
        }
      } else if (batch.type === "cell") {
        context.globalAlpha = progress * batchOpacity;
        paintCells(context, batch, ramp, colors, plot, highlight);
      } else if (batch.type === "polygon") {
        paintPolygon(context, batch, color, colors.focus, progress * batchOpacity, kind, palette, customPalette, markColor, highlight);
      } else {
        const arcColors = customPalette || kind === "hierarchy" || layer?.kind === "pie" || layer?.kind === "donut" ? undefined : batch.colors;
        paintArcs(context, batch, palette, colors, arcColors, markColor, highlight, progress);
      }
      context.restore();
      if (batch.type === "polyline" && batch.offsets.length > 1) {
        context.save();
        context.globalAlpha = batchOpacity;
        if (lineReveal) {
          context.clip(lineReveal);
        }
        paintLineMarkers(context, batch.positions, colors, highlight, layout?.plot, markColor);
        context.restore();
      }
    }
    if (candles) {
      context.save();
      if (plotClip) context.clip(plotClip);
      if (lineReveal) context.clip(lineReveal);
      paintCandles(context, candles.departingMarks, appearance, plot, () => undefined);
      paintCandles(context, candles.marks, appearance, plot, emphasisFor);
      context.restore();
    }
    if ((layout || radialGuides) && overlay.axes === "renderer") {
      // Measuring text on the display canvas can force document layout whenever
      // the chart DOM or adjacent content changes during a transition.
      if (axisLayer === undefined && animation) {
        const Offscreen = canvas.ownerDocument.defaultView?.OffscreenCanvas;
        axisLayer = Offscreen ? new Offscreen(canvas.width, canvas.height).getContext("2d") : null;
      }
      const axes = axisLayer ?? context;
      if (axisLayer) {
        const layer = axisLayer.canvas;
        if (layer.width !== canvas.width) layer.width = canvas.width;
        if (layer.height !== canvas.height) layer.height = canvas.height;
        axes.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
        axes.clearRect(0, 0, width, height);
        axes.direction = appearance.direction;
      }
      // Setting a Canvas font can force layout. Keep it across paints and
      // restore it when resizing the bitmap has reset the context state.
      if (paintFont?.requested !== appearance.font || axes.font !== paintFont.applied) {
        axes.font = appearance.font;
        paintFont = { requested: appearance.font, applied: axes.font };
      }
      if (layout) paintAxes(axes, layout, appearance, canvas.parentElement?.classList.contains("ui-chart-plot__stage") === true, getTickFormatter());
      if (radialGuides) paintRadialAxes(axes, radialGuides, appearance, width);
      if (axisLayer) context.drawImage(axisLayer.canvas, 0, 0, width, height);
    }
  }

  function alignFrame(projection: ChartProjection, definition = targetDefinition): ChartPaintFrame {
    const frame = shouldAnimate() ? alignChartTimeTicks(projection) : projection;
    return definition ? { ...frame, definition } : frame;
  }

  function hideMarks() {
    return !inRange && (motion.leave?.() === true || (!entered && motion.enterDelay?.() !== undefined));
  }

  function paintFinal(projection: ChartProjection) {
    const hidden = hideMarks();
    const hasMarks = !hidden && hasChartMarks(projection);
    entered = !hidden && (entered || hasMarks);
    paint(alignFrame(projection), undefined, hasMarks ? 1 : 0);
  }

  function progressAt(transition: ChartMarkAnimation, now: number) {
    const elapsed = delayId === undefined ? now - transition.start : 0;
    const fraction = Math.min(1, Math.max(0, elapsed / (transition.end - transition.start)));
    const progress = transition.to === 1 ? 1 - (1 - fraction) ** 3 : easeInOutChartProgress(fraction);
    return transition.from + (transition.to - transition.from) * progress;
  }

  function paintMarkFrame(transition: ChartMarkAnimation, now: number) {
    const progress = progressAt(transition, now);
    if (progress > 0) entered = true;
    paint(transition.frame, transition.grid, progress);
  }

  function paintMarkMotion(projection: ChartProjection, appearanceChanged = false) {
    const hidden = hideMarks();
    const previous = animation?.kind === "marks" ? animation : undefined;
    const enterDelay = motion.enterDelay?.();
    const leave = motion.leave?.() === true;
    if (!hidden && !previous && (entered || (enterDelay === undefined && !leave))) return false;

    const view = canvas?.ownerDocument.defaultView;
    const enabled = hidden ? leave : enterDelay !== undefined;
    if (!enabled || !canvas || !view || !hasChartMarks(projection) || prefersReducedMotion(canvas.ownerDocument)) {
      stopAnimation();
      paintFinal(projection);
      return true;
    }
    const now = view.performance.now();
    const to = hidden ? 0 : 1;
    if (previous?.to === to) {
      if (previous.projection !== projection || appearanceChanged) {
        previous.projection = projection;
        previous.frame = alignFrame(projection);
        previous.grid = targetGrid;
      }
      paintMarkFrame(previous, now);
      return true;
    }
    const from = previous ? progressAt(previous, now) : markProgress;
    const durationToken = to === 1 ? "--ui-motion-standard" : "--ui-motion-fast";
    const duration = (style ??= readChartPaintStyle(canvas, projection, getColors?.())).duration[durationToken] * Math.abs(to - from);
    const current = animation?.kind === "update" ? animation.at(now) : previous;
    stopAnimation();
    if (!Number.isFinite(duration) || duration <= 0) {
      paintFinal(projection);
      return true;
    }
    const transition: ChartMarkAnimation = {
      kind: "marks", projection, frame: current?.frame ?? alignFrame(projection), grid: current?.grid ?? targetGrid,
      from, to, start: now, end: now + duration,
    };
    animation = transition;
    stopMotionPreference = observeReducedMotion(canvas.ownerDocument, reduced => { if (reduced) settle(); });
    paintMarkFrame(transition, now);
    const delay = to === 1 && from === 0 ? enterDelay ?? 0 : 0;
    if (delay === 0) frameId = view.requestAnimationFrame(drawAnimation);
    else {
      delayId = view.setTimeout(() => {
        delayId = undefined;
        transition.start = view.performance.now();
        transition.end = transition.start + duration;
        frameId = view.requestAnimationFrame(drawAnimation);
      }, delay);
    }
    return true;
  }

  function drawAnimation(now: number) {
    frameId = undefined;
    if (!animation || !target) return;
    const enabled = animation.kind === "marks"
      ? (animation.to === 1 ? motion.enterDelay?.() !== undefined : motion.leave?.()) : shouldAnimate();
    if (now >= animation.end || prefersReducedMotion(canvas?.ownerDocument) || !enabled) {
      settle();
      return;
    }
    if (animation.kind === "marks") paintMarkFrame(animation, now);
    else {
      const { frame, grid } = animation.at(now);
      paint(frame, grid);
    }
    frameId = canvas?.ownerDocument.defaultView?.requestAnimationFrame(drawAnimation);
  }

  function render(projection: ChartProjection, appearanceChanged = false) {
    const element = getCanvas();
    if (element !== canvas) attach(element);
    if (!canvas || !context) return;
    observeViewport();

    const previousTarget = target;
    const previousDefinition = targetDefinition;
    const previousGrid = targetGrid;
    const nextGrid = gridOpacity(projection.layout, getGrid());
    const gridChanged = !targetGrid || targetGrid.x !== nextGrid.x || targetGrid.y !== nextGrid.y
      || targetGrid.categorical !== nextGrid.categorical;
    targetGrid = nextGrid;
    const controller = getController();
    const currentView = controller?.getSnapshot().state.view;
    const viewChanged = lastView !== currentView;
    const directViewChange = viewChanged && viewPhase !== undefined && viewPhase !== "settled";
    const settledViewChange = viewChanged && viewPhase === "settled";
    lastView = currentView;
    viewPhase = undefined;
    target = projection;
    targetDefinition = controller?.getDefinition() ?? undefined;
    if (!visible) {
      needsPaint = true;
      return;
    }
    if (appearanceChanged) style = undefined;
    if (paintMarkMotion(projection, appearanceChanged)) return;
    const view = canvas.ownerDocument.defaultView;
    const animate = shouldAnimate() && view && !prefersReducedMotion(canvas.ownerDocument);

    // An axis-only change can keep Sectile's data generation unchanged.
    const geometryChanged = animate && !directViewChange && (previousTarget?.generation !== projection.generation
      || (!!previousTarget && !sameChartAxes(previousTarget, projection)));
    if (animate && animation?.kind === "update" && previousTarget && !geometryChanged && !gridChanged
      && !viewChanged && sameChartViewport(previousTarget, projection)) {
      if (appearanceChanged && shown) {
        style = undefined;
        paint(shown, shownGrid);
      }
      return;
    }

    style = undefined;
    if (animate && shown && shownGrid && (geometryChanged || gridChanged)) {
      const next = alignFrame(projection);
      const start = view.performance.now();
      const running = animation?.kind === "update" && start < animation.end ? animation : undefined;
      // Sample the prior transition at the update time, including time since the last paint.
      const current = running?.at(start) ?? (animation && previousTarget && previousGrid
        ? { frame: alignFrame(previousTarget, previousDefinition), grid: previousGrid }
        : { frame: shown, grid: shownGrid });
      const newScroll = chartScrollingAxis(previousTarget, next);
      const previousScroll = running?.scrollingAxis;
      const continuesScroll = !newScroll && !settledViewChange && previousScroll
        && next.layout?.axes.some(({ axis }) => sameChartAxis(previousScroll, axis));
      const appearance = style = readChartPaintStyle(canvas, next, getColors?.());
      const baseDuration = appearance.duration[chartTransitionDurationToken(previousTarget, projection)];
      // A value update in a rolling window keeps the axis on its original easing curve.
      const end = baseDuration > 0 && running && continuesScroll ? running.end : start + baseDuration;
      const duration = end - start;
      const tween = duration > 0 && (geometryChanged || current.frame !== previousTarget)
        ? createChartFrameTween(current.frame, next, settledViewChange, previousScroll?.id)
        : undefined;
      if (duration > 0 && (tween || gridChanged)) {
        animation = {
          kind: "update",
          end,
          scrollingAxis: newScroll ?? (continuesScroll ? previousScroll : undefined),
          at(now) {
            const eased = easeChartProgress(Math.min(1, Math.max(0, (now - start) / duration)));
            return { frame: tween?.(eased) ?? next, grid: {
              x: current.grid.x + (nextGrid.x - current.grid.x) * eased,
              y: current.grid.y + (nextGrid.y - current.grid.y) * eased,
              categorical: current.grid.categorical + (nextGrid.categorical - current.grid.categorical) * eased,
            } };
          },
        };
        frameId ??= view.requestAnimationFrame(drawAnimation);
        return;
      }
    }
    stopAnimation();
    paintFinal(projection);
  }

  return {
    capabilities: { canvas2d: true, webgl2: false, asynchronousGPUTiming: false },
    getDiagnostics: () => ({ mode: "canvas2d", uploadedBytes: 0, drawCalls, liveResources: context ? 1 : 0 }),
    handleCommand(command) {
      if (command.type === "view-phase" && command.changed) viewPhase = command.phase;
    },
    refreshAppearance() {
      if (target) render(target, true);
    },
    render(projection) {
      render(projection);
    },
    paintPending() {
      if (needsPaint || animation?.kind === "marks") settle();
    },
    flush: settle,
    disconnect: () => attach(null),
  };
}
