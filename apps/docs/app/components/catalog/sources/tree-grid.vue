<script lang="ts">
export interface DriveRow {
  id: string
  parentId: string | null
  depth: number
  name: string
  kind: string
  sizeBytes: number
  modifiedAt: string
  owner: string
  shared: boolean
}
</script>

<script setup lang="ts">
import { ChevronRight } from '@lucide/vue'
import { computed } from 'vue'

const { rows } = defineProps<{ rows: readonly DriveRow[] }>()

const headers = ['이름', '종류', '크기', '수정일', '소유자']
const columns = ['name', 'kind', 'size', 'modified', 'owner'] as const
const byId = computed(() => new Map(rows.map(row => [row.id, row])))

const megabytes = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 1 })
const modified = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Seoul' })

function formatSize(bytes: number) {
  if (bytes >= 1e9) return `${megabytes.format(bytes / 1e9)}GB`
  if (bytes >= 1e6) return `${megabytes.format(bytes / 1e6)}MB`
  return `${megabytes.format(bytes / 1e3)}KB`
}

const treeRows = computed(() => rows.map(row => ({
  id: row.id,
  parentID: row.parentId,
  cells: columns.map(column => `${row.id}:${column}`),
})))

const values = computed(() => new Map(rows.flatMap(row => [
  [`${row.id}:name`, row.name],
  [`${row.id}:kind`, row.kind],
  [`${row.id}:size`, formatSize(row.sizeBytes)],
  [`${row.id}:modified`, modified.format(new Date(row.modifiedAt))],
  [`${row.id}:owner`, row.owner],
])))

const hasChildren = computed(() => new Set(rows.flatMap(row => row.parentId === null ? [] : [row.parentId])))

// A row shows while every folder above it is open.
function shown(row: DriveRow, expanded: readonly string[]) {
  for (let parent = row.parentId; parent !== null; parent = byId.value.get(parent)!.parentId) {
    if (!expanded.includes(parent)) return false
  }
  return true
}
</script>

<template>
  <UITreeGrid
    :rows="treeRows" :headers readonly :default-expanded-value="['drive-001']" aria-label="내 드라이브"
    :get-cell-value="id => values.get(id) ?? ''" :set-cell-value="() => {}" v-slot="{ expandedValue }"
  >
    <UITreeGridHeader>
      <UITreeGridHeaderCell v-for="(_, index) in headers" :key="index" :column-index="index + 1" class="drive-head" :data-opus-tabular-align="columns[index] === 'size' ? 'end' : undefined" />
    </UITreeGridHeader>
    <UITabularRows>
      <UITreeGridRow
        v-for="(row, index) in rows.filter(row => shown(row, expandedValue))" :key="row.id"
        :value="row.id" :row-index="index + 1" :level="row.depth + 1" :expandable="hasChildren.has(row.id)"
      >
        <UITreeGridCell :value="`${row.id}:name`" :column-index="1">
          <UITreeGridDisclosure v-if="hasChildren.has(row.id)" as="button" type="button" :for="row.id" :aria-label="`${row.name} 하위 항목`">
            <ChevronRight aria-hidden="true" />
          </UITreeGridDisclosure>
          <span class="drive-name">{{ row.name }}</span>
        </UITreeGridCell>
        <UITreeGridCell :value="`${row.id}:kind`" :column-index="2">{{ row.kind }}</UITreeGridCell>
        <UITreeGridCell :value="`${row.id}:size`" :column-index="3" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ formatSize(row.sizeBytes) }}</UITreeGridCell>
        <UITreeGridCell :value="`${row.id}:modified`" :column-index="4" data-opus-tabular-numeric>{{ modified.format(new Date(row.modifiedAt)) }}</UITreeGridCell>
        <UITreeGridCell :value="`${row.id}:owner`" :column-index="5">{{ row.owner }}</UITreeGridCell>
      </UITreeGridRow>
    </UITabularRows>
  </UITreeGrid>
</template>

<style scoped>
.drive-head {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.drive-name {
  display: inline-block;
  max-inline-size: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  vertical-align: bottom;
  white-space: nowrap;
}
</style>
