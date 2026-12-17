<script setup lang="ts">
import { createDenseTrackGridLayout, createUniformExtentIndex, trackGridLayoutStrategy } from '@sectile/opus'
import { rowCount } from '../catalog/sources/virtual-list.vue'
import { nodeCount } from '../catalog/sources/virtual-spatial.vue'
import { count } from '../catalog/sources/virtualizer.vue'

defineProps<{ slug: string }>()

// The thumbnails show the first screen of each representative example with the same records. A server render has
// no measured viewport, so each one starts from this fixed viewport instead.
const viewport = { x: 0, y: 0, width: 400, height: 144 }

const rows = Array.from({ length: rowCount }, (_, index) => index + 1)
const documents = ['주간 회의록', '배포 체크리스트', '요금 정책', '온보딩 안내', '장애 보고서', '디자인 가이드', '분기 계획']
const changes = ['게시', '담당자 변경', '검토 완료', '일정 등록', '수정']
const editors = ['김서연', '이준호', '박지민', '최유진', '정민수', '한지우']
function activityOf(id: number) {
  const time = new Date(Date.UTC(2026, 11, 14, 18) - (id - 1) * 7 * 60_000)
  const minutes = String(time.getUTCMinutes()).padStart(2, '0')
  return {
    title: `${documents[id % documents.length]} ${changes[id % changes.length]}`,
    detail: `${editors[id * 5 % editors.length]}, ${time.getUTCMonth() + 1}월 ${time.getUTCDate()}일 ${time.getUTCHours()}:${minutes}`,
  }
}

const shelves = Array.from({ length: nodeCount }, (_, index) => ({
  id: `${'ABCD'[Math.floor(index / 18 / 14)]}${String(Math.floor(index / 18) % 14 + 1).padStart(2, '0')}-${String(index % 18 + 1).padStart(2, '0')}`,
  x: 12 + (index % 18) * 132 + Math.floor(index % 18 / 3) * 18,
  y: 12 + Math.floor(index / 18) * 76,
  width: 120,
  height: 64,
  checked: index % 5 !== 0,
}))

const cells = createDenseTrackGridLayout({
  rows: createUniformExtentIndex(count, { kind: 'exact', value: 36 }),
  columns: createUniformExtentIndex(count, { kind: 'exact', value: 96 }),
  ids: Array.from({ length: count * count }, (_, index) => `${Math.floor(index / count) + 1}행 ${index % count + 1}열`),
})
</script>

<template>
  <div class="guide-virtual-preview">
    <UIVirtualList v-if="slug === 'virtual-list'" class="guide-virtual-preview__viewport" :items="rows" :get-i-d="id => id"
      :item-size="48" :initial-viewport="viewport" :overscan="0">
      <template #item="{ value }">
        <span class="guide-virtual-preview__activity">
          <strong>{{ activityOf(value).title }}</strong>
          <span>{{ activityOf(value).detail }}</span>
        </span>
      </template>
    </UIVirtualList>
    <UIVirtualSpatial v-else-if="slug === 'virtual-spatial'" class="guide-virtual-preview__viewport" :items="shelves"
      :get-i-d="(node: typeof shelves[number]) => node.id" :get-rect="node => node" size-ownership="declared"
      :initial-viewport="viewport" :overscan="0">
      <template #item="{ value: node }">
        <strong>{{ node.id }}</strong>
        <UIBadge dot :tone="node.checked ? 'success' : 'warning'">{{ node.checked ? '점검 완료' : '점검 대기' }}</UIBadge>
      </template>
    </UIVirtualSpatial>
    <UIVirtualizer v-else-if="slug === 'virtualizer'" class="guide-virtual-preview__viewport" :initial-viewport="viewport"
      :default-state="cells" :strategy="trackGridLayoutStrategy" :overscan="0" v-slot="{ placements }">
      <UIVirtualizerSurface>
        <UIVirtualizerItem v-for="item in placements" :key="item.id" :placement="item" size="both">{{ item.id }}</UIVirtualizerItem>
      </UIVirtualizerSurface>
    </UIVirtualizer>
  </div>
</template>

<style scoped>
.guide-virtual-preview {
  /* The fixed viewport, the scrollport border, the padding and this frame's border. */
  --preview-viewport-width: calc(400px + 2 * var(--opus-space-sm) + 4px);

  display: grid;
  grid-template-columns: minmax(0, 1fr);
  inline-size: min(100%, var(--preview-viewport-width));
  min-inline-size: 0;
  padding: var(--opus-space-sm);
  box-sizing: border-box;
  border: 1px solid var(--opus-color-divider);
  border-radius: var(--opus-radius-lg);
  background: var(--opus-color-surface-readonly);
}

@supports (zoom: calc(1px / 1px)) {
  .guide-virtual-preview {
    inline-size: var(--preview-viewport-width);
    zoom: min(1, calc(100cqw / var(--preview-viewport-width)));
  }
}

.guide-virtual-preview :deep(.guide-virtual-preview__viewport) {
  block-size: 146px;
}

.guide-virtual-preview__activity {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: space-between;
  gap: var(--opus-space-sm);
}

.guide-virtual-preview__activity > span {
  color: var(--opus-color-text-muted);
  font-variant-numeric: tabular-nums;
}
</style>
