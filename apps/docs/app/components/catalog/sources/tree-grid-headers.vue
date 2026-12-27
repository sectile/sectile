<script lang="ts">
export interface DriveRow {
  id: string
  parentID: string | null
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
  parentID: row.parentID,
  cells: [`${row.id}:name`, `${row.id}:size`, `${row.id}:shared`],
})))
const byID = computed(() => new Map(rows.map(row => [row.id, row])))

// The grid tells which rows its open folders show; this adds what the drive knows of each.
const entries = (shown: readonly { id: string; expandable: boolean }[]) =>
  shown.map(({ id, expandable }) => ({ ...byID.value.get(id)!, expandable }))
</script>

<template>
  <UITreeGrid
    v-model:highlighted-value="highlighted" :rows="treeRows" :headers="['이름', '크기', '공유']" readonly :default-expanded-values="['drive-001']" aria-label="공유 상태"
    v-slot="{ rows: shown }"
  >
    <UITreeGridHeader>
      <UITreeGridHeaderCell :column-index="1">이름</UITreeGridHeaderCell>
      <UITreeGridHeaderCell :column-index="2" data-opus-tabular-align="end">크기</UITreeGridHeaderCell>
      <UITreeGridHeaderCell :column-index="3">
        <Share2 aria-hidden="true" width="14" height="14" /> 공유
      </UITreeGridHeaderCell>
    </UITreeGridHeader>
    <UITabularRows>
      <UITreeGridRow v-for="row in entries(shown)" :key="row.id" :value="row.id">
        <UITreeGridCell :value="`${row.id}:name`">
          <UITreeGridDisclosure v-if="row.expandable" as="button" type="button" :for="row.id" :aria-label="`${row.name} 하위 항목`">
            <ChevronRight aria-hidden="true" />
          </UITreeGridDisclosure>
          <span class="drive-name">{{ row.name }}</span>
        </UITreeGridCell>
        <UITreeGridCell :value="`${row.id}:size`" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ formatSize(row.sizeBytes) }}</UITreeGridCell>
        <UITreeGridCell :value="`${row.id}:shared`">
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
