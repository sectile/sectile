<script setup lang="ts">
import { createDenseTrackGridLayout, createUniformExtentIndex, trackGridLayoutStrategy } from "@connextable/ui";

defineProps<{ slug: string }>();

const viewport = { x: 0, y: 0, width: 320, height: 130 };
const activities = ["문서 게시", "담당자 변경", "검토 완료", "일정 등록"];
const rows = Array.from({ length: 240 }, (_, index) => ({ id: index + 1, name: activities[index % activities.length]! }));
const products = ["휴대용 조명", "유리 물병", "수납 바구니", "책상 매트", "종이 노트"];
const stock = Array.from({ length: 120 }, (_, index) => ({
  id: index + 1,
  title: products[index % products.length]!,
  quantity: 8 + (index * 17) % 90,
}));
const shelves = Array.from({ length: 96 }, (_, index) => {
  const column = index % 8;
  const row = Math.floor(index / 8);
  return { id: `${String.fromCharCode(65 + row)}${column + 1}`, x: 8 + column * 72 + Math.floor(column / 2) * 12,
    y: 8 + row * 43, width: 64, height: 35, checked: index % 5 !== 2 };
});
const tracks = 24;
const worksheet = createDenseTrackGridLayout({
  rows: createUniformExtentIndex(tracks, { kind: "exact", value: 32 }),
  columns: createUniformExtentIndex(tracks, { kind: "exact", value: 76 }),
  ids: Array.from({ length: tracks * tracks }, (_, index) => `${String.fromCharCode(65 + index % tracks)}${Math.floor(index / tracks) + 1}`),
});
</script>

<template>
  <div class="guide-virtual-preview">
    <template v-if="slug === 'virtual-list'">
      <div class="guide-virtual-preview__heading"><strong>변경 기록</strong><small>{{ rows.length }}건</small></div>
      <UIVirtualList :items="rows" :get-i-d="item => item.id" :item-size="32" :initial-viewport="viewport" :overscan="0">
        <template #item="{ value }"><span>{{ value.name }}</span><small>#{{ value.id.toString().padStart(3, "0") }}</small></template>
      </UIVirtualList>
    </template>
    <template v-else-if="slug === 'virtual-grid'">
      <div class="guide-virtual-preview__heading"><strong>품목별 재고</strong><small>{{ stock.length }}개 품목</small></div>
      <UIVirtualGrid :items="stock" :get-i-d="item => item.id" :lanes="2" :lane-gap="6" :row-gap="6"
        :item-size="62" :initial-viewport="viewport" :overscan="0">
        <template #item="{ value }">
          <strong>{{ value.title }}</strong>
          <small>재고 {{ value.quantity }}개</small>
        </template>
      </UIVirtualGrid>
    </template>
    <template v-else-if="slug === 'virtual-spatial'">
      <div class="guide-virtual-preview__heading"><strong>창고 선반 배치</strong><small>{{ shelves.length }}개 구역</small></div>
      <UIVirtualSpatial :items="shelves" :get-i-d="item => item.id" :get-rect="item => item" size-ownership="declared"
        :initial-viewport="viewport" :overscan="0">
        <template #item="{ value }"><UIBadge dot :tone="value.checked ? 'success' : 'warning'">{{ value.id }}</UIBadge></template>
      </UIVirtualSpatial>
    </template>
    <template v-else-if="slug === 'virtualizer'">
      <div class="guide-virtual-preview__heading"><strong>워크시트</strong><small>{{ tracks }}행 × {{ tracks }}열</small></div>
      <UIVirtualizer :initial-viewport="viewport" :default-state="worksheet" :strategy="trackGridLayoutStrategy" :overscan="0" v-slot="{ placements }">
        <UIVirtualizerSurface>
          <UIVirtualizerItem v-for="item in placements" :key="item.id" :placement="item" size="both">{{ item.id }}</UIVirtualizerItem>
        </UIVirtualizerSurface>
      </UIVirtualizer>
    </template>
  </div>
</template>

<style scoped>
.guide-virtual-preview {
  display: grid;
  gap: var(--ui-space-xs);
  inline-size: min(100%, 20rem);
  min-inline-size: 0;
}

.guide-virtual-preview__heading {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: baseline;
  gap: var(--ui-space-xs) var(--ui-space-sm);
}

.guide-virtual-preview small { color: var(--ui-color-text-muted); }

.guide-virtual-preview :deep([data-scope="virtualizer"][data-part="root"]) {
  --ui-virtual-height: 8.25rem;

  overflow: hidden;
}

.guide-virtual-preview :deep([data-part="item"]) { padding: var(--ui-space-xs) var(--ui-space-sm); }
.guide-virtual-preview :deep([data-scope="virtual-list"][data-part="item"]) { justify-content: space-between; }
.guide-virtual-preview :deep([data-scope="virtual-grid"][data-part="item"]) { display: grid; align-content: center; }
.guide-virtual-preview :deep([data-scope="virtual-spatial"][data-part="item"]) {
  display: grid;
  place-items: center;
  padding-inline: 0;
}
</style>
