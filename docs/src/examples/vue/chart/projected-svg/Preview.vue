<script setup lang="ts">
import { computed, ref, useId } from 'vue';
import { useChart } from '@sectile/vue/chart';
import type { ChartDefinition } from '@sectile/chart/definition';

type Mode = 'line' | 'scatter' | 'bar' | 'heatmap' | 'pie' | 'donut';
type Shape =
  | { kind: 'line'; points: string }
  | { kind: 'point'; x: number; y: number }
  | { kind: 'rectangle'; x: number; y: number; width: number; height: number; intensity: number }
  | { kind: 'arc'; path: string };
const mode = ref<Mode>('line');
const revised = ref(false);
const stepped = ref(false);
const clipID = useId();
const day = 86_400_000;
const monday = Date.UTC(2026, 10, 30);
const deployment = { start: monday + 1.5 * day, end: monday + 2.75 * day };
const target = 20;
const deliveries = computed(() => [
  { id: 'mon', day: 1, label: 'Monday', count: 12 },
  { id: 'tue', day: 2, label: 'Tuesday', count: 18 },
  { id: 'wed', day: 3, label: 'Wednesday', count: revised.value ? 26 : 14 },
  { id: 'thu', day: 4, label: 'Thursday', count: 24 },
  { id: 'fri', day: 5, label: 'Friday', count: 20 },
]);
const definition = computed<ChartDefinition<(typeof deliveries.value)[number], string>>(() => {
  if (mode.value === 'pie' || mode.value === 'donut')
    return {
      coordinate: { kind: 'radial' },
      layers: [
        {
          id: 'deliveries',
          kind: mode.value,
          data: deliveries.value,
          valueField: 'count',
          labelField: 'label',
          ...(mode.value === 'donut' ? { innerRadius: 0.6 } : {}),
        },
      ],
    };
  return {
    coordinate: {
      kind: 'cartesian',
      axes: [
        mode.value === 'bar' || mode.value === 'heatmap'
          ? {
              id: 'day',
              orientation: 'x',
              scale: 'categorical',
              field: 'label',
              domain: { kind: 'categorical', values: deliveries.value.map((row) => row.label) },
            }
          : {
              id: 'day',
              orientation: 'x',
              scale: 'temporal',
              getValue: (row) => monday + (row.day - 1) * day,
              domain: { kind: 'temporal', minimum: monday - day / 2, maximum: monday + 4.5 * day },
            },
        mode.value === 'heatmap'
          ? {
              id: 'count',
              orientation: 'y',
              scale: 'categorical',
              getValue: () => 'Week',
              domain: { kind: 'categorical', values: ['Week'] },
            }
          : {
              id: 'count',
              orientation: 'y',
              scale: 'linear',
              field: 'count',
              domain: { kind: 'numeric', minimum: 0, maximum: 30 },
            },
      ],
    },
    layers: [
      {
        id: 'deliveries',
        kind: mode.value,
        data: deliveries.value,
        xAxis: 'day',
        yAxis: 'count',
        ...(mode.value === 'line' && stepped.value ? { interpolation: 'step-after' as const } : {}),
        ...(mode.value === 'heatmap' ? { valueField: 'count' } : {}),
      },
    ],
  };
});
const chart = useChart({ definition, viewCapabilities: () => mode.value === 'line' ? [{ axisID: 'day', minimumSpan: day }] : [] });
const projection = computed(() => {
  // The snapshot invalidates drawing when the controller accepts a definition update.
  void chart.snapshot.value;
  return chart.controller.project({
    viewport: { width: 360, height: 220 },
    insets: { top: 16, right: 16, bottom: 16, left: 16 },
  });
});
const layout = computed(() => projection.value.ok ? projection.value.value.layout : undefined);
const guides = computed(() => {
  const current = layout.value;
  if (current === undefined || mode.value !== 'line') return null;
  const time = current.axes.find(({ axis }) => axis.id === 'day');
  const count = current.axes.find(({ axis }) => axis.id === 'count');
  if (time?.axis.domain.kind !== 'temporal' || count?.axis.domain.kind !== 'numeric') return null;
  const { plot } = current;
  const targetDomain = count.axis.domain;
  const threshold = target >= targetDomain.minimum && target <= targetDomain.maximum ? count.scale.normalize(target) : null;
  const start = Math.max(deployment.start, time.axis.domain.minimum);
  const end = Math.min(deployment.end, time.axis.domain.maximum);
  const x = start < end ? time.scale.normalize(start) : null;
  const right = start < end ? time.scale.normalize(end) : null;
  return {
    plot,
    threshold,
    band: x === null || right === null ? null : { x, width: right - x, clipped: start !== deployment.start || end !== deployment.end },
  };
});
const shapes = computed(() => {
  if (!projection.value.ok) return [];
  return projection.value.value.batches.flatMap<Shape>((batch) => {
    if (batch.type === 'polyline') {
      if (batch.draw !== undefined) {
        const segments = batch.draw.segments;
        return Array.from({ length: segments.length / 4 }, (_, index) => {
          const at = index * 4;
          return { kind: 'line' as const, points: `${segments[at]},${segments[at + 1]} ${segments[at + 2]},${segments[at + 3]}` };
        });
      }
      return Array.from(batch.offsets.slice(0, -1), (start, index) => ({
        kind: 'line' as const,
        points: Array.from({ length: (batch.offsets[index + 1] ?? start) - start }, (_, offset) => {
          const point = (start + offset) * 2;
          return `${batch.positions[point]},${batch.positions[point + 1]}`;
        }).join(' '),
      }));
    }
    if (batch.type === 'point') {
      return Array.from(batch.identityIndices, (_, index) => ({
        kind: 'point' as const,
        x: batch.positions[index * 2] ?? 0,
        y: batch.positions[index * 2 + 1] ?? 0,
      }));
    }
    if (batch.type === 'rectangle') {
      return Array.from(batch.identityIndices, (_, index) => ({
        kind: 'rectangle' as const,
        x: batch.rectangles[index * 4] ?? 0,
        y: batch.rectangles[index * 4 + 1] ?? 0,
        width: batch.rectangles[index * 4 + 2] ?? 0,
        height: batch.rectangles[index * 4 + 3] ?? 0,
        intensity: 1,
      }));
    }
    if (batch.type === 'cell') {
      return Array.from(batch.identityIndices, (_, index) => ({
        kind: 'rectangle' as const,
        x: batch.cells[index * 5] ?? 0,
        y: batch.cells[index * 5 + 1] ?? 0,
        width: batch.cells[index * 5 + 2] ?? 0,
        height: batch.cells[index * 5 + 3] ?? 0,
        intensity: Math.max(0.25, Math.min(1, (batch.cells[index * 5 + 4] ?? 0) / 30)),
      }));
    }
    if (batch.type === 'arc') {
      return Array.from(batch.identityIndices, (_, index) => {
        const offset = index * 6;
        const [cx = 0, cy = 0, inner = 0, outer = 0, start = 0, end = 0] = batch.arcs.slice(
          offset,
          offset + 6,
        );
        const point = (radius: number, angle: number) =>
          `${cx + radius * Math.cos(angle)},${cy + radius * Math.sin(angle)}`;
        const large = end - start > Math.PI ? 1 : 0;
        const outside = `M ${point(outer, start)} A ${outer},${outer} 0 ${large} 1 ${point(outer, end)}`;
        const inside =
          inner > 0
            ? `L ${point(inner, end)} A ${inner},${inner} 0 ${large} 0 ${point(inner, start)}`
            : `L ${cx},${cy}`;
        return { kind: 'arc' as const, path: `${outside} ${inside} Z` };
      });
    }
    return [];
  });
});
</script>

<template>
  <div data-example-chart-svg>
    <div data-example-control-row>
      <label>
        Drawing
        <select v-model="mode">
          <option value="line">Line</option>
          <option value="scatter">Scatter</option>
          <option value="bar">Bar</option>
          <option value="heatmap">Heatmap</option>
          <option value="pie">Pie</option>
          <option value="donut">Donut</option>
        </select>
      </label>
      <button type="button" @click="revised = !revised">
        {{ revised ? 'Restore Wednesday' : 'Update Wednesday' }}
      </button>
      <template v-if="mode === 'line'">
        <label><input v-model="stepped" type="checkbox" /> Stepped line</label>
        <button type="button" @click="chart.dispatch({ type: 'zoom-axis-view', axisID: 'day', factor: 4, anchor: 0.5 })">Zoom around Wednesday</button>
        <button type="button" @click="chart.dispatch({ type: 'pan-axis-view', axisID: 'day', fraction: -1 })">Pan earlier</button>
        <button type="button" @click="chart.dispatch({ type: 'reset-axis-view', axisID: 'day' })">Reset dates</button>
      </template>
    </div>
    <svg viewBox="0 0 360 220" aria-hidden="true" focusable="false">
      <defs v-if="layout"><clipPath :id="clipID"><rect v-bind="layout.plot" /></clipPath></defs>
      <g v-if="guides?.band" data-deployment-band>
        <rect :x="guides.band.x" :y="guides.plot.y" :width="guides.band.width" :height="guides.plot.height" fill-opacity="0.16" />
        <text :x="guides.band.x + 3" :y="guides.plot.y + 13" fill="currentColor" font-size="10">Deployment</text>
      </g>
      <g v-if="guides && guides.threshold !== null" data-delivery-target>
        <line :x1="guides.plot.x" :y1="guides.threshold" :x2="guides.plot.x + guides.plot.width" :y2="guides.threshold"
          stroke="currentColor" stroke-dasharray="4 3" />
        <text :x="guides.plot.x + 3" :y="guides.threshold - 4" fill="currentColor" font-size="10">SLA target</text>
      </g>
      <g :clip-path="layout ? `url(#${clipID})` : undefined">
        <template v-for="(shape, index) in shapes" :key="index">
          <polyline v-if="shape.kind === 'line'" :points="shape.points" />
          <circle v-else-if="shape.kind === 'point'" :cx="shape.x" :cy="shape.y" r="4" />
          <rect
            v-else-if="shape.kind === 'rectangle'"
            :x="shape.x"
            :y="shape.y"
            :width="shape.width"
            :height="shape.height"
            :fill-opacity="shape.intensity"
          />
          <path v-else :d="shape.path" />
        </template>
      </g>
    </svg>
    <p v-if="!projection.ok" role="alert">The chart could not be projected.</p>
    <p v-if="guides" role="status">
      SLA target is {{ target }} deliveries. The deployment ran from Tuesday at noon to Wednesday at 18:00 UTC.
      {{ guides.band === null ? 'The deployment is outside the visible dates.' : guides.band.clipped ? 'Part of the deployment is visible.' : 'The whole deployment is visible.' }}
    </p>
    <table>
      <caption>Weekday deliveries</caption>
      <thead>
        <tr>
          <th scope="col">Day</th>
          <th scope="col">Deliveries</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in deliveries" :key="row.id">
          <th scope="row">{{ row.label }}</th>
          <td>{{ row.count }}</td>
        </tr>
      </tbody>
    </table>
    <p>
      Sectile projects the data; the application draws its borrowed geometry without modifying it.
      This SVG uses documentation color tokens. Heatmap intensity uses a fixed 0–30 scale, so
      updating data does not rescale the other cells. The table supplies the exact values.
    </p>
  </div>
</template>
