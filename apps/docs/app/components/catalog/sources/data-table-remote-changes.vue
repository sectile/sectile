<script setup lang="ts">
import { createRemoteTableData, useActionBinding, type DataSource, type RemoteTableAnswer, type RemoteTableRequest } from '@sectile/opus'
import { ref, useTemplateRef } from 'vue'

const { source, holdBooks } = defineProps<{
  source: DataSource<RemoteTableRequest, RemoteTableAnswer>
  /** Asks the library to take these books out of the lending collection. */
  holdBooks: (ids: readonly string[]) => Promise<void>
}>()

const books = createRemoteTableData({
  columns: [
    { id: 'title', label: '도서명' },
    { id: 'branch', label: '소장 도서관', sortable: false },
    { id: 'status', label: '대출 상태', sortable: false },
  ],
  source,
})

const table = useTemplateRef('table')
const selected = ref<readonly string[]>([])
const failed = defineModel<boolean>('failed', { default: false })
const saving = ref(false)

// The selection holds the ids of every page. After the change the table asks for the page it shows once more.
const hold = useActionBinding({
  pending: saving,
  canInvoke: () => selected.value.length > 0 && !saving.value,
  async invoke() {
    saving.value = true
    failed.value = false
    try {
      await holdBooks(selected.value)
      selected.value = []
      table.value?.reload()
    } catch {
      failed.value = true
    } finally {
      saving.value = false
    }
  },
})
</script>

<template>
  <div class="actions">
    <UIButton size="sm" :action="hold">선택한 도서를 정리 중으로 바꾸기</UIButton>
  </div>
  <UIDataTable
    ref="table"
    v-model:selected="selected"
    :data="books"
    label="소장 도서"
    :page-size="6"
    selection-mode="multiple"
    :is-row-selectable="row => row.cells.status !== '정리 중'"
  />
</template>

<style scoped>
.actions {
  display: flex;
  padding-block-end: var(--opus-space-sm);
}
</style>
