<script lang="ts">
export const noteCount = 210
</script>

<script setup lang="ts">
import { NotebookPen } from '@lucide/vue'
import { computed, watch } from 'vue'

const kinds = ['검토', '인터뷰', '현장 기록'] as const

const selected = defineModel<(typeof kinds)[number]>('selected')

const notes = [
  '첫 화면에서 현재 작업의 상태와 다음 동작을 바로 찾을 수 있었다.',
  '두 번째 참가자는 안내가 짧아서 좋다고 했다. 세 번째 참가자는 목록에서 현재 상태를 먼저 보고 싶다고 답했다.',
  '좁은 화면에서 필터 영역이 한 줄씩 접히는지 확인했다.',
  '변경 전에 저장한 값을 복구했다. 스크롤을 다시 올리지 않고 다음 기록을 읽을 수 있었다.',
]

const researchers = ['김서연', '박도윤', '이하은', '최민준']

const items = Array.from({ length: noteCount }, (_, index) => ({
  id: index + 1, kind: kinds[index % kinds.length]!, note: notes[index % notes.length]!,
  detail: `${researchers[index % researchers.length]}, 12월 ${1 + Math.floor(index / 8) % 28}일`,
}))

// One choice at a time; `전체` clears the filter.
const filters = ['전체', ...kinds].map(value => ({ value, label: value }))

const filter = computed<string | null>({
  get: () => selected.value ?? '전체',
  set: (value) => { selected.value = kinds.find(kind => kind === value) },
})

const shown = computed(() => selected.value ? items.filter(item => item.kind === selected.value) : items)

const visibleCount = defineModel<number>('visibleCount', { default: noteCount })

watch(shown, notes => { visibleCount.value = notes.length })
</script>

<template>
  <div class="note-filter">
    <UIRadioGroup v-model="filter" variant="segmented" :options="filters" label="메모 분류" size="sm" />
  </div>
  <UIVirtualMasonry :items="shown" :get-i-d="item => item.id"
    :initial-viewport="{ x: 0, y: 0, width: 708, height: 270 }"
    :min-lane-size="165" :max-lanes="4" :lane-gap="8" :item-gap="8"
    :estimate-item-size="item => 87 + Math.ceil(item.note.length / 14) * 21"
    aria-label="분류별 조사 메모">
    <template #item="{ value }">
      <span class="example-label">
        <span class="example-label__icon" aria-hidden="true"><NotebookPen /></span>
        <span class="example-label__text">
          <strong>{{ value.kind }}</strong>
          <span class="example-label__detail">{{ value.detail }}</span>
        </span>
      </span>
      <p>{{ value.note }}</p>
    </template>
  </UIVirtualMasonry>
</template>

<style scoped>
.example-label {
  display: inline-flex;
  align-items: center;
  gap: var(--opus-space-sm);
  min-inline-size: 0;
}

.example-label__icon {
  display: inline-grid;
  flex: none;
  place-items: center;
  inline-size: 1.75rem;
  aspect-ratio: 1;
  border-radius: var(--opus-radius-sm);
  background: var(--opus-color-accent-soft);
  color: var(--opus-color-accent-ink);
}

.example-label__icon > svg {
  inline-size: 1rem;
  block-size: 1rem;
  stroke-width: 2;
}

.example-label__text {
  display: grid;
  min-inline-size: 0;
  overflow-wrap: anywhere;
}

:where(.example-label strong) {
  font-weight: 650;
}

.example-label__detail {
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-caption);
}
</style>

<style scoped>
.note-filter {
  display: flex;
}
</style>
