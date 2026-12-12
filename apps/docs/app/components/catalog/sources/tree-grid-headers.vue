<script lang="ts">
export interface DriveRow {
  id: string
  parentId: string | null
  depth: number
  name: string
  kind: string
  sizeBytes: number
  owner: string
  shared: boolean
}
</script>

<script setup lang="ts">
import { ChevronRight, Share2 } from '@lucide/vue'
import { computed } from 'vue'

const { rows } = defineProps<{ rows: readonly DriveRow[] }>()

// The cell that has the keyboard focus, as `<row id>:<column>`, for the application to show.
const highlighted = defineModel<string | null>('highlighted', { default: null })

const megabytes = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 1 })
const formatSize = (bytes: number) => bytes >= 1e9 ? `${megabytes.format(bytes / 1e9)}GB`
  : bytes >= 1e6 ? `${megabytes.format(bytes / 1e6)}MB` : `${megabytes.format(bytes / 1e3)}KB`

const treeRows = computed(() => rows.map(row => ({
  id: row.id,
  parentID: row.parentId,
  cells: [`${row.id}:name`, `${row.id}:size`, `${row.id}:shared`],
})))
const values = computed(() => new Map(rows.flatMap(row => [
  [`${row.id}:name`, row.name], [`${row.id}:size`, formatSize(row.sizeBytes)], [`${row.id}:shared`, row.shared ? '공유 중' : '나만 보기'],
])))
const parents = computed(() => new Set(rows.flatMap(row => row.parentId === null ? [] : [row.parentId])))
</script>

<template>
  <UITreeGrid
    v-model:highlighted-value="highlighted" :rows="treeRows" :headers="['이름', '크기', '공유']" readonly :default-expanded-value="['drive-001']" aria-label="공유 상태"
    :get-cell-value="id => values.get(id) ?? ''" :set-cell-value="() => {}" v-slot="{ expandedValue }"
  >
    <UITreeGridHeader>
      <UITreeGridHeaderCell :column-index="1">이름</UITreeGridHeaderCell>
      <UITreeGridHeaderCell :column-index="2" data-opus-tabular-align="end">크기</UITreeGridHeaderCell>
      <UITreeGridHeaderCell :column-index="3">
        <Share2 aria-hidden="true" width="14" height="14" /> 공유
      </UITreeGridHeaderCell>
    </UITreeGridHeader>
    <UITabularRows>
      <UITreeGridRow
        v-for="(row, index) in rows.filter(row => row.parentId === null || expandedValue.includes(row.parentId))" :key="row.id"
        :value="row.id" :row-index="index + 1" :level="row.depth + 1" :expandable="parents.has(row.id)"
      >
        <UITreeGridCell :value="`${row.id}:name`" :column-index="1">
          <UITreeGridDisclosure v-if="parents.has(row.id)" as="button" type="button" :for="row.id" :aria-label="`${row.name} 하위 항목`">
            <ChevronRight aria-hidden="true" />
          </UITreeGridDisclosure>
          <span class="drive-name">{{ row.name }}</span>
        </UITreeGridCell>
        <UITreeGridCell :value="`${row.id}:size`" :column-index="2" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ formatSize(row.sizeBytes) }}</UITreeGridCell>
        <UITreeGridCell :value="`${row.id}:shared`" :column-index="3">
          <UIBadge dot :tone="row.shared ? 'success' : 'neutral'">{{ row.shared ? '공유 중' : '나만 보기' }}</UIBadge>
        </UITreeGridCell>
      </UITreeGridRow>
    </UITabularRows>
  </UITreeGrid>
</template>

<style scoped>
.drive-name {
  display: inline-block;
  max-inline-size: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  vertical-align: bottom;
  white-space: nowrap;
}
</style>
