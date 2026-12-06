<script setup lang="ts">
import { CHART_ARC_STRIDE, CHART_RECTANGLE_STRIDE, type ChartProjection } from "@sectile/chart/projection";
import { computed } from "vue";
import type { ChartID } from "./chart-data";

const props = defineProps<{
  projection: ChartProjection | null;
  layout: "hierarchy" | "flow";
  getLabel: (id: ChartID) => string;
  parentOf?: (id: ChartID) => ChartID | null | undefined;
}>();

const labels = computed(() => {
  const projection = props.projection;
  if (!projection) return [];
  const { width, height } = projection.viewport;
  const marks: { id: ChartID; text: string; group?: string; x: number; y: number; width: number; align: "start" | "end" | "center" }[] = [];
  const parents = new Set<ChartID>();
  if (props.parentOf) {
    for (const batch of projection.batches) {
      if (batch.type !== "rectangle") continue;
      for (const identity of batch.identityIndices) {
        const parent = props.parentOf(projection.identities[identity]);
        if (parent != null) parents.add(parent);
      }
    }
  }
  for (const batch of projection.batches) {
    if (batch.type !== "rectangle" && batch.type !== "arc") continue;
    for (const [mark, identity] of batch.identityIndices.entries()) {
      const id = projection.identities[identity];
      if (batch.type === "rectangle" && parents.has(id)) continue;
      const text = props.getLabel(id);
      if (!text) continue;
      if (batch.type === "arc") {
        const [x, y, inner, outer, start, end] = batch.arcs.subarray(mark * CHART_ARC_STRIDE, (mark + 1) * CHART_ARC_STRIDE);
        const radius = (inner + outer) / 2;
        const angle = (start + end) / 2;
        const room = Math.min(100, radius * (end - start), (outer - inner) * 1.7);
        if (outer - inner >= 22 && room >= 38) {
          marks.push({ id, text, x: x + Math.cos(angle) * radius, y: y + Math.sin(angle) * radius, width: room, align: "center" });
        }
        continue;
      }
      const [x, y, w, h] = batch.rectangles.subarray(mark * CHART_RECTANGLE_STRIDE, (mark + 1) * CHART_RECTANGLE_STRIDE);
      if (h < 22) continue;
      if (props.layout === "flow") {
        const end = x + w / 2 > width / 2;
        marks.push({ id, text, x: end ? x - 6 : x + w + 6, y: y + h / 2, width: Math.min(120, width / 5), align: end ? "end" : "start" });
      } else if (w >= 48 && h >= 36) {
        const parent = props.parentOf?.(id);
        const group = parent != null && h >= 54 ? props.getLabel(parent) : undefined;
        marks.push({ id, text, group, x: x + 14, y: y + (group ? 27 : 20), width: w - 28, align: "start" });
      }
    }
  }
  return marks.map(mark => ({
    ...mark,
    style: { left: `${mark.x / width * 100}%`, top: `${mark.y / height * 100}%`, maxWidth: `${mark.width}px` },
  }));
});
</script>

<template>
  <div class="ui-chart-mark-labels" aria-hidden="true">
    <span v-for="mark in labels" :key="mark.id" :style="mark.style" :data-align="mark.align">
      <small v-if="mark.group">{{ mark.group }}</small>
      {{ mark.text }}
    </span>
  </div>
</template>
