<script setup lang="ts">
import { Chart as UIChart } from "@connextable/ui";
import { nextTick, shallowReactive } from "vue";

const samples = Array.from({ length: 4_800 }, (_, id) => {
  const time = id / 4;
  const bursts = Math.exp(-(((time - 360) / 75) ** 2)) + 0.8 * Math.exp(-(((time - 810) / 100) ** 2));
  return {
    id,
    time,
    amplitude: (0.16 + bursts) * Math.sin(id * 0.16) + 0.12 * Math.sin(id * 0.63),
  };
});
const views = [
  { label: "기본 Canvas 해상도", scale: 1 },
  { label: "낮은 해상도", scale: 0.25 },
];
const number = new Intl.NumberFormat("ko-KR");
const voltage = new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 3 });
const timeDomain = { kind: "numeric", minimum: 0, maximum: 1200 } as const;
const amplitudeDomain = { kind: "numeric", minimum: -1.5, maximum: 1.5 } as const;
type ChartInstance = InstanceType<typeof UIChart>;
type Projection = NonNullable<Parameters<NonNullable<ChartInstance["$slots"]["default"]>>[0]["projection"]>;
type Viewport = Projection["viewport"];
type Plot = NonNullable<Projection["layout"]>["plot"];
const copied = new WeakMap<HTMLCanvasElement, string>();
const charts = new Map<number, ChartInstance>();
const details = new Map<number, HTMLCanvasElement>();
const bitmapSizes = shallowReactive<Partial<Record<number, string>>>({});

function remember<T>(elements: Map<number, T>, scale: number, value: T | null) {
  if (value) elements.set(scale, value);
  else elements.delete(scale);
}

function bitmapSize(viewport: Viewport) {
  const ratio = viewport.devicePixelRatio ?? 1;
  const width = Math.round(viewport.width * ratio);
  const height = Math.round(viewport.height * ratio);
  return `${number.format(width)} × ${number.format(height)} px (${number.format(width * height)} 픽셀)`;
}

function detailBounds(plot: Plot) {
  const width = Math.min(64, plot.width);
  const height = Math.min(32, plot.height);
  return {
    x: Math.max(plot.x, plot.x + plot.width * 0.3 - width / 2),
    y: Math.max(plot.y, plot.y + plot.height * 0.19 - height / 2),
    width,
    height,
  };
}

function detailStyle(plot: Plot) {
  const { x, y, width, height } = detailBounds(plot);
  return { left: `${x}px`, top: `${y}px`, width: `${width}px`, height: `${height}px` };
}

function copyDetail(scale: number, { layout, viewport }: Projection) {
  bitmapSizes[scale] = bitmapSize(viewport);
  if (!layout) return;
  void nextTick(() => {
    const source = charts.get(scale)?.getCanvas();
    const detail = details.get(scale);
    const context = detail?.getContext("2d");
    if (!source || !detail || !context) return;

    const bounds = detailBounds(layout.plot);
    const scaleX = source.width / viewport.width;
    const scaleY = source.height / viewport.height;
    const x = Math.round(bounds.x * scaleX);
    const y = Math.round(bounds.y * scaleY);
    const width = Math.max(1, Math.round((bounds.x + bounds.width) * scaleX) - x);
    const height = Math.max(1, Math.round((bounds.y + bounds.height) * scaleY) - y);
    const key = `${source.width},${source.height},${x},${y},${width},${height}`;
    if (copied.get(detail) === key) return;

    context.clearRect(0, 0, detail.width, detail.height);
    context.imageSmoothingEnabled = false;
    context.drawImage(source, x, y, width, height, 0, 0, detail.width, detail.height);
    copied.set(detail, key);
  });
}
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }" wide>
    <div class="canvas-comparison">
      <div v-for="view in views" :key="view.scale">
        <UIChart
          :ref="element => remember(charts, view.scale, element as ChartInstance | null)"
          v-slot="{ projection }"
          :dom="{
            accessibilityLabel: `진동 센서 파형 (${view.label})`,
            accessibilityLimit: 48,
            renderPolicy: { type: 'fixed', renderScale: view.scale, maximumRepresentatives: 2_400 },
            onProjectionChange: next => copyDetail(view.scale, next),
            getAccessibleDatumLabel: id => {
              const sample = samples[Number(id)];
              return sample ? `${sample.time} ms에서 ${voltage.format(sample.amplitude)} V` : String(id);
            },
          }"
        >
          <UIChartLegend :items="[{ label: view.label, value: `${view.scale}×` }]" />
          <UIChartCartesian>
            <UIChartXAxis id="time" scale="linear" field="time" :domain="timeDomain" :ticks="4" label="시간 (ms)" />
            <UIChartYAxis id="amplitude" scale="linear" field="amplitude" :domain="amplitudeDomain" :ticks="5" label="진폭 (V)" />
            <UIChartLine id="waveform" :data="samples" x-axis="time" y-axis="amplitude" label="진폭 (V)" />
          </UIChartCartesian>
          <UIChartPlot>
            <UIChartRenderer />
            <span v-if="projection?.layout" class="canvas-comparison__area" :style="detailStyle(projection.layout.plot)" aria-hidden="true" />
          </UIChartPlot>
        </UIChart>
        <figure class="canvas-comparison__closeup">
          <figcaption>점선 영역 확대</figcaption>
          <canvas
            :ref="element => remember(details, view.scale, element as HTMLCanvasElement | null)"
            class="canvas-comparison__detail"
            width="384"
            height="192"
            role="img"
            :aria-label="`${view.label}에서 그린 파형의 픽셀 확대`"
          />
        </figure>
      </div>
    </div>
    <template #footer>
      <template v-for="view in views" :key="view.scale">
        <output v-if="bitmapSizes[view.scale]" aria-live="off">{{ view.label }} {{ bitmapSizes[view.scale] }}</output>
      </template>
    </template>
  </PlaygroundExample>
</template>

<style scoped>
.canvas-comparison {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 20rem), 1fr));
  gap: calc(2 * var(--ui-space-md));
}

.canvas-comparison__area {
  position: absolute;
  box-sizing: border-box;
  border: 1px dashed var(--ui-color-accent);
  pointer-events: none;
}

.canvas-comparison__closeup {
  display: grid;
  gap: var(--ui-space-xs);
  margin: var(--ui-space-md) 0 0;
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-body-sm);
}

.canvas-comparison__detail {
  display: block;
  box-sizing: border-box;
  inline-size: 100%;
  block-size: auto;
  border: 1px solid var(--ui-color-divider);
  border-radius: var(--ui-radius-md);
  image-rendering: pixelated;
}
</style>
