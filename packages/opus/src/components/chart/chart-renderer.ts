import type { ChartAxisLayout, ChartPlotRect } from "@sectile/chart/layout";
import type { ChartCommand, ChartState } from "@sectile/chart/interaction";
import {
  CHART_ARC_STRIDE,
  CHART_CELL_STRIDE,
  CHART_POINT_STRIDE,
  CHART_RECTANGLE_STRIDE,
  type ChartProjection,
  type ChartProjectionBatch,
} from "@sectile/chart/projection";
import type { ChartRootProps } from "@sectile/vue/chart";
import { chartSeriesColor, chartSeriesCount } from "./chart-colors";
import { projectCandlestickMarks, type ChartCandlestickLayers } from "./chart-candlesticks";
import {
  alignChartTimeTicks,
  chartScrollingAxis,
  chartTransitionDurationToken,
  createChartFrameTween,
  easeChartProgress,
  intersectsChartPlot,
  sameChartAxis,
  sameChartAxes,
  sameChartViewport,
  type ChartPaintFrame,
  type ChartPaintLayout,
} from "./chart-motion";

type ChartDOM = NonNullable<ChartRootProps["dom"]>;
type Renderer = Exclude<NonNullable<ChartDOM["renderer"]>, string>;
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
interface MarkColors {
  surface: string;
  focus: string;
}

function readChartPaintStyle(canvas: HTMLCanvasElement, projection: ChartPaintFrame) {
  const css = getComputedStyle(canvas);
  const read = (name: string) => css.getPropertyValue(name).trim();
  const duration = (name: string) => {
    const token = read(name);
    return Number.parseFloat(token) * (token.endsWith("ms") ? 1 : 1000);
  };
  const heatmap = projection.batches.some(batch => batch.type === "cell");
  const low = heatmap ? read("--ui-chart-heatmap-low") : "";
  const high = heatmap ? read("--ui-chart-heatmap-high") : "";
  return {
    palette: Array.from({ length: chartSeriesCount }, (_, index) => read(chartSeriesColor(index))),
    grid: read("--ui-chart-grid"),
    label: read("--ui-chart-label"),
    font: `500 ${css.fontSize} ${css.fontFamily}`,
    textHeight: Number.parseFloat(css.fontSize),
    colors: { surface: read("--ui-color-surface"), focus: read("--ui-color-focus") },
    ramp: heatmap ? Array.from({ length: 17 }, (_, index) => `color-mix(in srgb, ${high} ${index * 6.25}%, ${low})`) : [],
    histogram: read("--ui-chart-adjoining-bars") === "1",
    rise: read("--ui-chart-rise"),
    fall: read("--ui-chart-fall"),
    duration: {
      "--ui-motion-standard": duration("--ui-motion-standard"),
      "--ui-chart-category-duration": duration("--ui-chart-category-duration"),
    },
  };
}

type ChartPaintStyle = ReturnType<typeof readChartPaintStyle>;

function emphasizeMark(context: CanvasRenderingContext2D, emphasis: MarkEmphasis, colors: MarkColors) {
  if (!emphasis) return;
  context.save();
  context.clip();
  if (emphasis === "hover") {
    context.fillStyle = colors.surface;
    context.globalAlpha = 0.22;
    context.fill();
    context.globalAlpha = 0.65;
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

function fitAxisText(context: CanvasRenderingContext2D, text: string, limit: number) {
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

function wrapAxisText(context: CanvasRenderingContext2D, text: string, limit: number) {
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
  context: CanvasRenderingContext2D,
  layout: ChartPaintLayout,
  style: ChartPaintStyle,
  hasExternalTitles: boolean,
  formatTick?: ChartTickFormatter,
) {
  const { plot, viewport } = layout;
  const plotEndY = plot.y + plot.height;
  context.save();
  context.fillStyle = style.label;
  context.font = style.font;
  const lineHeight = Math.ceil(style.textHeight * 1.15);
  const edge = 4;
  const tickGap = 8;
  for (const { axis, descriptor, ticks } of layout.axes) {
    const horizontal = axis.orientation === "x";
    const categorical = axis.scale === "categorical";
    const labelWidth = horizontal ? Math.min(120, viewport.width - 2 * edge) : plot.x - tickGap - edge;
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
        context.moveTo(plot.x, position);
        context.lineTo(plot.x - 3, position);
      }
      context.stroke();
      context.textAlign = horizontal ? "center" : "right";
      context.textBaseline = "top";
      lines.forEach((line, index) => {
        context.fillText(line, horizontal ? left + width / 2 : plot.x - tickGap, top + index * lineHeight);
      });
    }

    if (hasExternalTitles) continue;
    const label = chartAxisTitle(axis.label, axis.unit);
    if (!label) continue;
    const fitted = fitAxisText(context, label, plot.width);
    if (!fitted) continue;
    context.globalAlpha = 1;
    context.textAlign = horizontal ? "center" : "left";
    context.textBaseline = "middle";
    context.fillText(fitted.text, horizontal ? plot.x + plot.width / 2 : plot.x, horizontal ? plot.y + plot.height + 32 : plot.y / 2);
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

  context.save();
  context.lineTo(positions[end - CHART_POINT_STRIDE], baseline);
  context.lineTo(positions[start], baseline);
  context.closePath();
  const gradient = context.createLinearGradient(0, 0, 0, context.canvas.clientHeight);
  gradient.addColorStop(0, context.fillStyle as string);
  gradient.addColorStop(1, "transparent");
  context.fillStyle = gradient;
  context.globalAlpha = 0.23;
  context.fill();
  context.restore();
}

function paintLine(
  context: CanvasRenderingContext2D,
  batch: Extract<ChartProjectionBatch, { type: "polyline" }>,
  plot: ChartPlotRect | undefined,
  baseline?: number,
) {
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

function paintLineMarkers(
  context: CanvasRenderingContext2D,
  positions: Float32Array,
  colors: MarkColors,
  highlight: MarkHighlighter | undefined,
  plot?: ChartPlotRect,
) {
  const sparse = positions.length / CHART_POINT_STRIDE <= 16;
  if (!sparse && !highlight) return;

  // Projection positions are Float32, so compare against bounds at the same precision.
  const left = plot ? Math.fround(plot.x) : -Infinity;
  const right = plot ? Math.fround(plot.x + plot.width) : Infinity;
  const top = plot ? Math.fround(plot.y) : -Infinity;
  const bottom = plot ? Math.fround(plot.y + plot.height) : Infinity;
  const radius = 3.3;
  context.save();
  context.setLineDash([]);
  context.lineWidth = 1.5;
  context.strokeStyle = colors.surface;
  for (let index = 0; index < positions.length; index += CHART_POINT_STRIDE) {
    const x = positions[index];
    const y = positions[index + 1];
    if (x < left || x > right || y < top || y > bottom) continue;
    const emphasis = highlight?.(index / CHART_POINT_STRIDE);
    if (!sparse && !emphasis) continue;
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
  { cells, reduction }: Extract<ChartProjectionBatch, { type: "cell" }>,
  ramp: readonly string[],
  colors: MarkColors,
  plot: ChartPlotRect | undefined,
  highlight?: MarkHighlighter,
) {
  let minimum = Infinity;
  let maximum = -Infinity;
  for (let index = 4; index < cells.length; index += CHART_CELL_STRIDE) {
    minimum = Math.min(minimum, cells[index]);
    maximum = Math.max(maximum, cells[index]);
  }
  for (let index = 0; index < cells.length; index += CHART_CELL_STRIDE) {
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
  highlight?: MarkHighlighter,
) {
  const { arcs, identityIndices } = batch;
  context.lineWidth = 2;
  context.strokeStyle = colors.surface;
  for (let index = 0; index < arcs.length; index += CHART_ARC_STRIDE) {
    const [x, y, inner, outer, start, end] = arcs.subarray(index, index + CHART_ARC_STRIDE);
    if (outer <= 0 || end <= start) continue;
    const fullCircle = end - start >= 2 * Math.PI - 1e-6;
    context.fillStyle = palette[identityIndices[index / CHART_ARC_STRIDE] % chartSeriesCount];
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
    emphasizeMark(context, highlight?.(index / CHART_ARC_STRIDE), colors);
  }
}

function paintCandles(
  context: CanvasRenderingContext2D,
  marks: NonNullable<ReturnType<typeof projectCandlestickMarks>>["marks"],
  { rise, fall, colors }: ChartPaintStyle,
  plot: ChartPlotRect | undefined,
  emphasisFor: (id: ChartProjectionBatchID | undefined) => MarkEmphasis,
) {
  for (const [index, { x, open, high, low, close, ids }] of marks.entries()) {
    const previous = marks[index - 1];
    const next = marks[index + 1];
    const spacing = Math.min(previous ? x - previous.x : Infinity, next ? next.x - x : Infinity);
    const width = Math.min(14, spacing * 0.64);
    const top = Math.min(open, high, close, low);
    const bottom = Math.max(open, high, close, low);
    if (!intersectsChartPlot(plot, x - width / 2, top, width, Math.max(1.25, bottom - top))) continue;
    const color = close <= open ? rise : fall;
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

interface ChartAnimation {
  end: number;
  scrollingAxis?: ChartAxisLayout["axis"];
  at(now: number): { frame: ChartPaintFrame; grid: GridOpacity };
}

export function createUIChartRenderer(
  getCanvas: () => HTMLCanvasElement | null,
  hasAreaFill: () => boolean,
  getState: () => ChartState | undefined,
  getCandlesticks: () => ChartCandlestickLayers | undefined,
  shouldAnimate: () => boolean,
  getGrid: () => ChartGrid,
  getTickFormatter: () => ChartTickFormatter | undefined,
): Renderer & { handleCommand(command: ChartCommand): void; refreshAppearance(): void; paintPending(): void } {
  let canvas: HTMLCanvasElement | null = null;
  let context: CanvasRenderingContext2D | null = null;
  let root: HTMLElement | null = null;
  let observer: IntersectionObserver | undefined;
  let visible = true;
  let needsPaint = false;
  let style: ChartPaintStyle | undefined;
  let reducedMotion: MediaQueryList | undefined;
  let drawCalls = 0;
  let shown: ChartPaintFrame | undefined;
  let target: ChartProjection | undefined;
  let shownGrid: GridOpacity | undefined;
  let targetGrid: GridOpacity | undefined;
  let lastView: ChartState["view"] | undefined;
  let viewPhase: ViewPhase | undefined;
  let frameId: number | undefined;
  let animation: ChartAnimation | undefined;

  function stopAnimation() {
    animation = undefined;
    if (frameId === undefined) return;
    canvas?.ownerDocument.defaultView?.cancelAnimationFrame(frameId);
    frameId = undefined;
  }

  function settle() {
    if (!animation && !needsPaint) return;
    stopAnimation();
    if (target) paintFinal(target);
  }

  function settleForChartKey(event: KeyboardEvent) {
    if (event.shiftKey || !/^(Arrow(Up|Down|Left|Right)|Home|End|Enter| )$/.test(event.key)) return;
    const node = event.target;
    if (node === root || (node instanceof HTMLElement && node.matches('[role="option"]')
      && node.closest('[data-scope="chart"][data-part="root"]') === root)) settle();
  }

  function attach(element: HTMLCanvasElement | null) {
    stopAnimation();
    observer?.disconnect();
    observer = undefined;
    canvas?.removeEventListener("pointerdown", settle, true);
    root?.removeEventListener("keydown", settleForChartKey, true);
    canvas = element;
    const view = canvas?.ownerDocument.defaultView;
    reducedMotion = view?.matchMedia?.("(prefers-reduced-motion: reduce)");
    root = canvas?.closest<HTMLElement>("[data-ui-chart-themed]") ?? null;
    context = canvas?.getContext("2d") ?? null;
    canvas?.addEventListener("pointerdown", settle, true);
    root?.addEventListener("keydown", settleForChartKey, true);
    shown = undefined;
    target = undefined;
    shownGrid = undefined;
    targetGrid = undefined;
    lastView = undefined;
    viewPhase = undefined;
    style = undefined;
    needsPaint = false;
    visible = !view?.IntersectionObserver;
    if (canvas && view?.IntersectionObserver) {
      observer = new view.IntersectionObserver(entries => {
        for (const entry of entries) {
          if (entry.target !== canvas || visible === entry.isIntersecting) continue;
          visible = entry.isIntersecting;
          if (!visible) {
            needsPaint ||= animation !== undefined;
            stopAnimation();
            style = undefined;
          } else if (needsPaint && target) {
            paintFinal(target);
          }
        }
      });
      observer.observe(canvas);
    }
  }

  function paint(projection: ChartPaintFrame, visibility = gridOpacity(projection.layout, getGrid())) {
    const { viewport, layout, batches, identities } = projection;
    if (!canvas || !context) return;
    needsPaint = false;
    shown = projection;
    shownGrid = visibility;
    const state = getState();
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
    root?.toggleAttribute("data-ui-chart-region", !!selection && selection.type !== "points");
    const candleLayers = getCandlesticks();
    const candles = candleLayers && projectCandlestickMarks(projection, candleLayers);
    const appearance = style ??= readChartPaintStyle(canvas, projection);
    const { palette, grid, colors, ramp, histogram } = appearance;
    const { width, height } = viewport;
    context.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    context.clearRect(0, 0, width, height);
    const plot = layout?.plot;
    const plotClip = plot && new Path2D();
    if (layout && plot && plotClip) {
      paintGrid(context, layout, grid, visibility);
      plotClip.rect(plot.x, plot.y, plot.width, plot.height);
    }

    const verticalAxis = layout?.axes.find(({ axis }) => axis.orientation === "y");
    const horizontalBars = verticalAxis?.axis.scale === "categorical";
    const bottom = layout ? layout.plot.y + layout.plot.height : height;
    const zero = verticalAxis?.geometryScale.normalize(0) ?? bottom;
    const baseline = hasAreaFill() ? Math.max(layout?.plot.y ?? 0, Math.min(bottom, zero)) : undefined;
    drawCalls = 0;
    for (const batch of batches) {
      if (candles?.layerIndices.has(batch.layerIndex)) continue;
      drawCalls++;
      const highlight = hasEmphasis
        ? (index: number) => emphasisFor(identities[batch.identityIndices[index]])
        : undefined;
      const color = palette[batch.layerIndex % chartSeriesCount];
      context.fillStyle = color;
      context.save();
      if (plotClip) context.clip(plotClip);
      context.strokeStyle = color;
      if (batch.type === "polyline") {
        context.lineWidth = 2.5;
        context.lineJoin = "round";
        context.lineCap = "round";
        context.setLineDash(batch.layerIndex === 0 ? [] : [5, 4]);
        paintLine(context, batch, plot, baseline);
      } else if (batch.type === "point") {
        context.beginPath();
        for (let index = 0; index < batch.positions.length; index += CHART_POINT_STRIDE) {
          const x = batch.positions[index];
          const y = batch.positions[index + 1];
          if (!intersectsChartPlot(plot, x - 3.5, y - 3.5, 7, 7)) continue;
          context.moveTo(x + 3.5, y);
          context.arc(x, y, 3.5, 0, Math.PI * 2);
        }
        context.fill();
        if (highlight) {
          for (let index = 0; index < batch.positions.length; index += CHART_POINT_STRIDE) {
            const emphasis = highlight(index / CHART_POINT_STRIDE);
            if (!emphasis) continue;
            const x = batch.positions[index];
            const y = batch.positions[index + 1];
            if (!intersectsChartPlot(plot, x - 3.5, y - 3.5, 7, 7)) continue;
            context.beginPath();
            context.arc(x, y, 3.5, 0, Math.PI * 2);
            emphasizeMark(context, emphasis, colors);
          }
        }
      } else if (batch.type === "rectangle") {
        const { rectangles } = batch;
        for (let index = 0; index < rectangles.length; index += CHART_RECTANGLE_STRIDE) {
          const width = rectangles[index + 2];
          const height = rectangles[index + 3];
          if (width <= 0 || height <= 0) continue;
          const shortSide = horizontalBars ? height : width;
          const inset = histogram ? Math.min(0.5, shortSide / 4) : Math.max(shortSide * 0.17, (shortSide - 48) / 2);
          const x = rectangles[index] + (horizontalBars ? 0 : inset);
          const y = rectangles[index + 1] + (horizontalBars ? inset : 0);
          const barWidth = width - (horizontalBars ? 0 : inset * 2);
          const barHeight = height - (horizontalBars ? inset * 2 : 0);
          if (!intersectsChartPlot(plot, x, y, barWidth, barHeight)) continue;
          context.beginPath();
          context.roundRect(x, y, barWidth, barHeight, histogram ? 0 : 4);
          context.fill();
          emphasizeMark(context, highlight?.(index / CHART_RECTANGLE_STRIDE), colors);
        }
      } else if (batch.type === "cell") {
        paintCells(context, batch, ramp, colors, plot, highlight);
      } else {
        paintArcs(context, batch, palette, colors, highlight);
      }
      context.restore();
      if (batch.type === "polyline") {
        paintLineMarkers(context, batch.positions, colors, highlight, layout?.plot);
      }
    }
    if (candles) {
      context.save();
      if (plotClip) context.clip(plotClip);
      paintCandles(context, candles.marks, appearance, plot, emphasisFor);
      context.restore();
    }
    if (layout) {
      paintAxes(context, layout, appearance, canvas.parentElement?.classList.contains("ui-chart-plot__stage") === true, getTickFormatter());
    }
  }

  function paintFinal(projection: ChartProjection) {
    paint(shouldAnimate() ? alignChartTimeTicks(projection) : projection);
  }

  function drawAnimation(now: number) {
    frameId = undefined;
    if (!animation || !target) return;
    if (now >= animation.end || reducedMotion?.matches || !shouldAnimate()) {
      settle();
      return;
    }
    const { frame, grid } = animation.at(now);
    paint(frame, grid);
    frameId = canvas?.ownerDocument.defaultView?.requestAnimationFrame(drawAnimation);
  }

  function render(projection: ChartProjection, appearanceChanged = false) {
    const element = getCanvas();
    if (element !== canvas) attach(element);
    if (!canvas || !context) return;

    const previousTarget = target;
    const previousGrid = targetGrid;
    const nextGrid = gridOpacity(projection.layout, getGrid());
    const gridChanged = !targetGrid || targetGrid.x !== nextGrid.x || targetGrid.y !== nextGrid.y
      || targetGrid.categorical !== nextGrid.categorical;
    targetGrid = nextGrid;
    const currentView = getState()?.view;
    const viewChanged = lastView !== currentView;
    const directViewChange = viewChanged && viewPhase !== undefined && viewPhase !== "settled";
    const settledViewChange = viewChanged && viewPhase === "settled";
    lastView = currentView;
    viewPhase = undefined;
    target = projection;
    if (!visible) {
      needsPaint = true;
      return;
    }
    const view = canvas.ownerDocument.defaultView;
    const animate = shouldAnimate() && view && !reducedMotion?.matches;

    // An axis-only change can keep Sectile's data generation unchanged.
    const geometryChanged = animate && !directViewChange && (previousTarget?.generation !== projection.generation
      || (!!previousTarget && !sameChartAxes(previousTarget, projection)));
    if (animate && animation && previousTarget && !geometryChanged && !gridChanged
      && !viewChanged && sameChartViewport(previousTarget, projection)) {
      if (appearanceChanged && shown) {
        style = undefined;
        paint(shown, shownGrid);
      }
      return;
    }

    style = undefined;
    if (animate && shown && shownGrid && (geometryChanged || gridChanged)) {
      const next = alignChartTimeTicks(projection);
      const start = view.performance.now();
      const running = animation && start < animation.end ? animation : undefined;
      // Sample the prior transition at the update time, including time since the last paint.
      const current = running?.at(start) ?? (animation && previousTarget && previousGrid
        ? { frame: alignChartTimeTicks(previousTarget), grid: previousGrid }
        : { frame: shown, grid: shownGrid });
      const newScroll = chartScrollingAxis(previousTarget, next);
      const previousScroll = running?.scrollingAxis;
      const continuesScroll = !newScroll && !settledViewChange && previousScroll
        && next.layout?.axes.some(({ axis }) => sameChartAxis(previousScroll, axis));
      const appearance = style = readChartPaintStyle(canvas, next);
      const baseDuration = appearance.duration[chartTransitionDurationToken(previousTarget, projection)];
      // A value update in a rolling window keeps the axis on its original easing curve.
      const end = baseDuration > 0 && running && continuesScroll ? running.end : start + baseDuration;
      const duration = end - start;
      const tween = duration > 0 && (geometryChanged || current.frame !== previousTarget)
        ? createChartFrameTween(current.frame, next, settledViewChange, previousScroll?.id)
        : undefined;
      if (duration > 0 && (tween || gridChanged)) {
        animation = {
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
      if (needsPaint) settle();
    },
    flush: settle,
    disconnect: () => attach(null),
  };
}
