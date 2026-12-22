<script lang="ts">
export interface DriveRow {
  id: string
  parentID: string | null
  depth: number
  name: string
  kind: string
  modifiedAt: string
}
</script>

<script setup lang="ts">
import { ChevronRight, File, FileImage, FileText, Folder, Music, Table2, Video } from '@lucide/vue'
import { computed } from 'vue'

const { rows } = defineProps<{ rows: readonly DriveRow[] }>()

// The open folders belong to the application, so a toolbar can open or close them all.
const expanded = defineModel<readonly string[]>('expanded', { default: () => [] })

const folders = computed(() => rows.filter(row => row.kind === '폴더').map(row => row.id))

const allOpen = computed({
  get: () => folders.value.every(id => expanded.value.includes(id)),
  set: open => { expanded.value = open ? folders.value : [] },
})

const icons: Readonly<Record<string, typeof File>> = {
  폴더: Folder, 'PDF 문서': FileText, 문서: FileText, 스프레드시트: Table2, 이미지: FileImage, 동영상: Video, 오디오: Music,
}
const modified = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'medium', timeZone: 'Asia/Seoul' })

const byID = computed(() => new Map(rows.map(row => [row.id, row])))
const parents = computed(() => new Set(rows.flatMap(row => row.parentID === null ? [] : [row.parentID])))
const treeRows = computed(() => rows.map(row => ({ id: row.id, parentID: row.parentID, cells: [`${row.id}:name`, `${row.id}:modified`] })))
const values = computed(() => new Map(rows.flatMap(row => [
  [`${row.id}:name`, row.name], [`${row.id}:modified`, modified.format(new Date(row.modifiedAt))],
])))

function shown(row: DriveRow, open: readonly string[]) {
  for (let parent = row.parentID; parent !== null; parent = byID.value.get(parent)!.parentID) {
    if (!open.includes(parent)) return false
  }
  return true
}
</script>

<template>
  <div class="drive-toolbar">
    <UISwitch v-model="allOpen" label="모든 폴더 펼치기" size="sm" />
  </div>
  <UITreeGrid
    v-model:expanded-value="expanded" :rows="treeRows" :headers="['이름', '수정일']" readonly aria-label="드라이브 폴더"
    :get-cell-value="id => values.get(id) ?? ''" :set-cell-value="() => {}"
  >
    <UITreeGridHeader>
      <UITreeGridHeaderCell :column-index="1" />
      <UITreeGridHeaderCell :column-index="2" />
    </UITreeGridHeader>
    <UITabularRows>
      <UITreeGridRow
        v-for="(row, index) in rows.filter(row => shown(row, expanded))" :key="row.id"
        :value="row.id" :row-index="index + 1" :level="row.depth + 1" :expandable="parents.has(row.id)"
      >
        <UITreeGridCell :value="`${row.id}:name`" :column-index="1">
          <UITreeGridDisclosure v-if="parents.has(row.id)" as="button" type="button" :for="row.id" :aria-label="`${row.name} 하위 항목`">
            <ChevronRight aria-hidden="true" />
          </UITreeGridDisclosure>
          <span class="drive-name">
            <component :is="icons[row.kind] ?? File" class="drive-name__icon" aria-hidden="true" />
            <span class="drive-name__label">{{ row.name }}</span>
          </span>
        </UITreeGridCell>
        <UITreeGridCell :value="`${row.id}:modified`" :column-index="2" data-opus-tabular-numeric>{{ modified.format(new Date(row.modifiedAt)) }}</UITreeGridCell>
      </UITreeGridRow>
    </UITabularRows>
  </UITreeGrid>
</template>

<style scoped>
.drive-toolbar {
  display: flex;
  margin-block-end: var(--opus-space-sm);
}

.drive-name {
  display: inline-flex;
  align-items: center;
  gap: var(--opus-space-xs);
  min-inline-size: 0;
}

.drive-name__label {
  min-inline-size: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.drive-name__icon {
  flex: none;
  inline-size: 1rem;
  block-size: 1rem;
  color: var(--opus-color-text-muted);
}
</style>
