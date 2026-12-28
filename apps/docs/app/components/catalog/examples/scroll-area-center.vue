<script setup lang="ts">
import { defineComponentHandlers, type ScrollAreaController } from '@sectile/opus'
import { ref, useTemplateRef } from 'vue'

const inspections = [
  '출입문 잠금장치 점검',
  '비상조명 배터리 교체',
  '소화기 압력 확인',
  '환기 필터 교체',
  '승강기 정기 점검',
  '냉방기 가동 상태 확인',
  '옥상 배수구 청소',
  '전기 분전반 열화 점검',
  '화재 감지기 작동 확인',
  '난방기 시운전',
  '외부 배관 보온재 보수',
  '동파 방지 장치 점검',
].map((detail, index) => ({ id: String(index + 1), month: `${index + 1}월`, detail }))
const months = inspections.map(({ id, month }) => ({ id, label: month, parentID: null }))
const selected = ref<string>()
const scrollArea = useTemplateRef<Pick<ScrollAreaController, 'scrollToElement'>>('scrollArea')
const rows = new Map<string, HTMLElement>()

function setRow(id: string, element: unknown) {
  if (element instanceof HTMLElement) rows.set(id, element)
  else rows.delete(id)
}

const monthHandlers = defineComponentHandlers('MenuButton', {
  'invoke'(id) {
    const row = rows.get(id)
    if (!row) return
    selected.value = id
    scrollArea.value?.scrollToElement(row, { axis: 'vertical', align: 'center', behavior: 'smooth' })
  },
})
</script>

<template>
  <div class="inspection-history">
    <div class="inspection-history__toolbar">
      <strong>시설 점검 기록</strong>
      <UIMenuButton :items="months" label="점검 월 선택" trigger-label="월로 이동" align="end" v-bind="monthHandlers" />
    </div>
    <UIScrollArea ref="scrollArea" label="월별 시설 점검 기록">
      <ol class="inspection-history__list" role="list">
        <li v-for="entry in inspections" :key="entry.id" :ref="element => setRow(entry.id, element)"
          :aria-current="entry.id === selected ? 'true' : undefined">
          <strong>{{ entry.month }}</strong>
          <span>{{ entry.detail }}</span>
        </li>
      </ol>
    </UIScrollArea>
  </div>
</template>

<style scoped>
.inspection-history {
  --opus-scroll-area-max-height: 15rem;

  display: grid;
  gap: var(--opus-space-sm);
  inline-size: min(100%, 36rem);
}

.inspection-history__toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: var(--opus-space-sm);
}

.inspection-history__list {
  margin: 0;
  padding: var(--opus-space-xs);
  list-style: none;
}

.inspection-history__list li {
  display: grid;
  grid-template-columns: 3rem minmax(0, 1fr);
  gap: var(--opus-space-sm);
  padding: var(--opus-space-sm) var(--opus-space-md);
  /* The rows sit one list padding inside the area's 1px frame, so they follow its corners. */
  border-radius: max(0px, calc(var(--opus-radius-lg) - var(--opus-space-xs) - 1px));
}

.inspection-history__list li[aria-current="true"] {
  background: var(--opus-color-accent-soft);
  color: var(--opus-color-accent-ink);
}
</style>
