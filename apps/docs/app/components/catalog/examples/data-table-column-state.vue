<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { createInternalLibraryTitles } from '~/data/internal-subjects'
import { internalLeafRows } from '~/utils/internal-preview-harness'
import Example, { initialSizes, initialState, labels, type ColumnState } from '../sources/data-table-column-state.vue'

const rows = internalLeafRows(createInternalLibraryTitles(6))

const columnState = ref<ColumnState>(structuredClone(initialState))
const columnSizeState = ref<Record<string, number>>({ ...initialSizes })
const saved = ref<string | null>(null)

const describe = (state: ColumnState, sizes: Record<string, number>) =>
  `${state.order.map(id => labels[id as keyof typeof labels]).join(' > ')}, 도서명 ${sizes.title ?? initialSizes.title}px`

const current = computed(() => describe(columnState.value, columnSizeState.value))
const previous = computed(() => {
  if (saved.value === null) return null
  const stored = JSON.parse(saved.value) as { state: ColumnState; sizes: Record<string, number> }
  return describe(stored.state, stored.sizes)
})

const summary = computed(() => {
  if (previous.value === null) return `지금 열 상태: ${current.value} (저장한 상태 없음)`
  return previous.value === current.value ? `저장한 상태와 같습니다: ${current.value}` : `지금 열 상태: ${current.value}. 저장한 상태: ${previous.value}`
})

// Resizing and reordering change the summary on every step, so only saving and returning to the saved state are announced.
const announcement = ref('')
watch([saved, () => previous.value === current.value], ([next, same], [before, wasSame]) => {
  if (next !== before) announcement.value = '현재 열 상태를 저장했습니다.'
  else if (same && !wasSame) announcement.value = '저장한 열 상태로 돌아왔습니다.'
  // Clearing between steps lets the same message be announced again next time.
  else if (!same) announcement.value = ''
})
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:column-state="columnState" v-model:column-size-state="columnSizeState" v-model:saved="saved" :rows />
    <template #footer>
      <output aria-live="off">{{ summary }}</output>
      <span role="status" class="column-state-announcement">{{ announcement }}</span>
    </template>
  </InternalExample>
</template>

<style scoped>
.column-state-announcement {
  position: absolute;
  inline-size: 1px;
  block-size: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
</style>
