<script lang="ts">
export interface DriveRow {
  id: string
  parentId: string | null
  depth: number
  name: string
  owner: string
}
</script>

<script setup lang="ts">
import { defineComponentHandlers } from '@sectile/opus'
import { ChevronRight } from '@lucide/vue'
import { computed, reactive, ref } from 'vue'

const { rows } = defineProps<{ rows: readonly DriveRow[] }>()

// The name of the item that was renamed last, for a status line outside the grid.
const renamed = defineModel<string>('renamed', { default: '' })

const names = reactive(new Map(rows.map(row => [row.id, row.name])))
const treeRows = computed(() => rows.map(row => ({ id: row.id, parentID: row.parentId, cells: [`${row.id}:name`, `${row.id}:owner`] })))
const parents = computed(() => new Set(rows.flatMap(row => row.parentId === null ? [] : [row.parentId])))

function read(id: string) {
  const [rowID, column] = id.split(':') as [string, string]
  return column === 'name' ? names.get(rowID) ?? '' : rows.find(row => row.id === rowID)?.owner ?? ''
}

function write(id: string, value: string) {
  const rowID = id.split(':')[0]!
  const name = value.trim()
  if (name === '') return
  names.set(rowID, name)
  renamed.value = name
}

const highlighted = ref<string | null>(null)
const editMode = ref<'navigation' | 'editing'>('navigation')

const startEditing = (id: string) => defineComponentHandlers('TabularEditTrigger', {
  click() {
    highlighted.value = id
    editMode.value = 'editing'
  },
})
</script>

<template>
  <UITreeGrid
    v-model:highlighted-value="highlighted" v-model:edit-mode="editMode" :rows="treeRows" :headers="['이름', '소유자']"
    :get-cell-value="read" :set-cell-value="write" :default-expanded-value="['drive-001']" aria-label="이름을 바꿀 수 있는 드라이브"
  >
    <UITreeGridHeader />
    <template v-for="folder in rows.filter(row => row.parentId === null)" :key="folder.id">
      <UITreeGridRow :value="folder.id" :row-index="rows.indexOf(folder) + 1" :level="1" :expandable="parents.has(folder.id)">
        <UITreeGridCell :value="`${folder.id}:name`" :column-index="1">
          <UITreeGridDisclosure v-if="parents.has(folder.id)" as="button" type="button" :for="folder.id" :aria-label="`${names.get(folder.id)} 하위 항목`">
            <ChevronRight aria-hidden="true" />
          </UITreeGridDisclosure>
          <UITabularEditTrigger :aria-label="`${names.get(folder.id)} 이름 바꾸기`" v-bind="startEditing(`${folder.id}:name`)">
            <span class="drive-name">{{ names.get(folder.id) }}</span>
          </UITabularEditTrigger>
          <UITreeGridEditor :for="`${folder.id}:name`" :label="`${folder.name} 새 이름`" />
        </UITreeGridCell>
        <UITreeGridCell :value="`${folder.id}:owner`" :column-index="2">{{ folder.owner }}</UITreeGridCell>
      </UITreeGridRow>
      <UITreeGridGroup v-if="parents.has(folder.id)" :for="folder.id">
        <UITreeGridRow
          v-for="child in rows.filter(row => row.parentId === folder.id)" :key="child.id"
          :value="child.id" :row-index="rows.indexOf(child) + 1" :level="2"
        >
          <UITreeGridCell :value="`${child.id}:name`" :column-index="1">
            <UITabularEditTrigger :aria-label="`${names.get(child.id)} 이름 바꾸기`" v-bind="startEditing(`${child.id}:name`)">
              <span class="drive-name">{{ names.get(child.id) }}</span>
            </UITabularEditTrigger>
            <UITreeGridEditor :for="`${child.id}:name`" :label="`${child.name} 새 이름`" />
          </UITreeGridCell>
          <UITreeGridCell :value="`${child.id}:owner`" :column-index="2">{{ child.owner }}</UITreeGridCell>
        </UITreeGridRow>
      </UITreeGridGroup>
    </template>
  </UITreeGrid>
</template>

<style scoped>
.drive-name {
  display: block;
  min-inline-size: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
