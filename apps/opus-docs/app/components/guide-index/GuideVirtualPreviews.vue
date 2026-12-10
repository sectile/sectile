<script setup lang="ts">
import { createDenseTrackGridLayout, createUniformExtentIndex, trackGridLayoutStrategy } from "@connextable/ui";

defineProps<{ slug: string }>();

const viewport = { x: 0, y: 0, width: 400, height: 148 };
const viewportStyle = { "--ui-virtual-height": `${viewport.height + 2}px` };
const rowHeight = 37;
const activities = [
  { name: "정산 보고서 검토 완료", time: "14:32" },
  { name: "검토 담당자 변경", time: "14:18" },
  { name: "배송 일정 게시", time: "13:54" },
  { name: "월간 보고서 등록", time: "13:26" },
];
const rows = Array.from({ length: 240 }, (_, index) => ({ id: index + 1, ...activities[index % activities.length]! }));

const zone = [
  { name: "입고", x: 12, y: 12, width: 120, height: 52 },
  { name: "검수", x: 146, y: 12, width: 92, height: 52 },
  { name: "출고", x: 290, y: 12, width: 98, height: 52 },
  { name: "보관 A", x: 12, y: 82, width: 144, height: 54 },
  { name: "보관 B", x: 171, y: 82, width: 104, height: 54 },
  { name: "포장", x: 290, y: 82, width: 98, height: 54 },
];
const areas = Array.from({ length: 16 }, (_, index) => zone.map((area, areaIndex) => ({
  ...area,
  id: index * zone.length + areaIndex,
  x: area.x + (index % 4) * viewport.width,
  y: area.y + Math.floor(index / 4) * viewport.height,
}))).flat();

const sheetSize = 24;
const tracks = sheetSize + 1;
const columnWidth = 80;
const cells = Array.from({ length: tracks * tracks }, (_, id) => {
  const row = Math.floor(id / tracks);
  const column = id % tracks;
  const heading = row === 0 || column === 0;
  const label = row === 0 ? (column === 0 ? "" : String.fromCharCode(64 + column))
    : column === 0 ? row : 24 + (row * 17 + column * 29) % 150;
  return { id, heading, label };
});
const worksheet = createDenseTrackGridLayout({
  rows: createUniformExtentIndex(tracks, { kind: "exact", value: rowHeight }),
  columns: createUniformExtentIndex(tracks, { kind: "exact", value: columnWidth }),
  ids: cells.map(cell => cell.id),
});

const visibleRows = viewport.height / rowHeight;
const visibleCells = (visibleRows - 1) * (viewport.width / columnWidth - 1);
</script>

<template>
  <div class="guide-virtual-preview" :style="{
    '--preview-viewport-width': `${viewport.width + 2}px`,
  }">
    <template v-if="slug === 'virtual-list'">
      <div class="guide-virtual-preview__heading"><strong>변경 기록</strong><small>전체 {{ rows.length }}건</small></div>
      <UIVirtualList :items="rows" :get-i-d="item => item.id" :item-size="rowHeight" :initial-viewport="viewport" :overscan="0" :style="viewportStyle">
        <template #item="{ value }">
          <div class="guide-virtual-preview__log-entry"><span>{{ value.name }}</span><small>{{ value.time }}</small></div>
        </template>
      </UIVirtualList>
      <small>처음 {{ visibleRows }}행 렌더링</small>
    </template>
    <template v-else-if="slug === 'virtual-spatial'">
      <div class="guide-virtual-preview__heading"><strong>물류 센터 배치도</strong><small>전체 {{ areas.length }}곳</small></div>
      <UIVirtualSpatial :items="areas" :get-i-d="item => item.id" :get-rect="item => item"
        size-ownership="declared" :initial-viewport="viewport" :overscan="0" :style="viewportStyle">
        <template #item="{ value }">{{ value.name }}</template>
      </UIVirtualSpatial>
      <small>첫 화면에 {{ zone.length }}곳 렌더링</small>
    </template>
    <template v-else-if="slug === 'virtualizer'">
      <div class="guide-virtual-preview__heading"><strong>워크시트</strong><small>전체 {{ sheetSize }}행 × {{ sheetSize }}열</small></div>
      <UIVirtualizer :initial-viewport="viewport" :default-state="worksheet" :strategy="trackGridLayoutStrategy" :overscan="0"
        :style="viewportStyle" v-slot="{ placements }">
        <UIVirtualizerSurface>
          <UIVirtualizerItem v-for="item in placements" :key="item.id" :placement="item" size="both">
            <strong v-if="cells[Number(item.id)]?.heading">{{ cells[Number(item.id)]?.label }}</strong>
            <template v-else>{{ cells[Number(item.id)]?.label }}</template>
          </UIVirtualizerItem>
        </UIVirtualizerSurface>
      </UIVirtualizer>
      <small>데이터 셀 {{ visibleCells }}개 렌더링</small>
    </template>
  </div>
</template>

<style scoped>
.guide-virtual-preview {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--ui-space-md);
  inline-size: min(100%, var(--preview-viewport-width));
  min-inline-size: 0;
}

@supports (zoom: calc(1px / 1px)) {
  .guide-virtual-preview {
    inline-size: var(--preview-viewport-width);
    zoom: min(1, calc(100cqw / var(--preview-viewport-width)));
  }
}

.guide-virtual-preview__heading {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: baseline;
  gap: var(--ui-space-xs) var(--ui-space-sm);
}

.guide-virtual-preview small { color: var(--ui-color-text-muted); }

.guide-virtual-preview__log-entry {
  display: flex;
  flex: 1;
  justify-content: space-between;
  gap: var(--ui-space-md);
}

.guide-virtual-preview__log-entry small { font-variant-numeric: tabular-nums; }

</style>
