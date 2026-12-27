<script lang="ts">
export interface DriveRow {
  id: string
  parentID: string | null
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
const byID = computed(() => new Map(rows.map(row => [row.id, row])))

const megabytes = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 1 })
const modified = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Seoul' })

function formatSize(bytes: number) {
  if (bytes >= 1e9) return `${megabytes.format(bytes / 1e9)}GB`
  if (bytes >= 1e6) return `${megabytes.format(bytes / 1e6)}MB`
  return `${megabytes.format(bytes / 1e3)}KB`
}

const treeRows = computed(() => rows.map(row => ({
  id: row.id,
  parentID: row.parentID,
  cells: columns.map(column => `${row.id}:${column}`),
})))

// The grid tells which rows its open folders show; this adds what the drive knows of each.
const entries = (shown: readonly { id: string; expandable: boolean }[]) =>
  shown.map(({ id, expandable }) => ({ ...byID.value.get(id)!, expandable }))
</script>

<template>
  <UITreeGrid
    :rows="treeRows" :headers readonly :default-expanded-values="['drive-001']" aria-label="내 드라이브"
    v-slot="{ rows: shown }"
  >
    <UITreeGridHeader>
      <UITreeGridHeaderCell v-for="(_, index) in headers" :key="index" :column-index="index + 1" class="drive-head" :data-opus-tabular-align="columns[index] === 'size' ? 'end' : undefined" />
    </UITreeGridHeader>
    <UITabularRows>
      <UITreeGridRow v-for="row in entries(shown)" :key="row.id" :value="row.id">
        <UITreeGridCell :value="`${row.id}:name`">
          <UITreeGridDisclosure v-if="row.expandable" as="button" type="button" :for="row.id" :aria-label="`${row.name} 하위 항목`">
            <ChevronRight aria-hidden="true" />
          </UITreeGridDisclosure>
          <span class="drive-name">{{ row.name }}</span>
        </UITreeGridCell>
        <UITreeGridCell :value="`${row.id}:kind`">{{ row.kind }}</UITreeGridCell>
        <UITreeGridCell :value="`${row.id}:size`" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ formatSize(row.sizeBytes) }}</UITreeGridCell>
        <UITreeGridCell :value="`${row.id}:modified`" data-opus-tabular-numeric>{{ modified.format(new Date(row.modifiedAt)) }}</UITreeGridCell>
        <UITreeGridCell :value="`${row.id}:owner`">{{ row.owner }}</UITreeGridCell>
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
